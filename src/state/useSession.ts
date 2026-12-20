import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyze } from '../core/analyze.ts';
import { generateBrief, toDraft, type BriefDraft, type DraftField, type DraftLine } from '../core/brief.ts';
import { generateQuestions } from '../core/questions.ts';
import type { Analysis, ProjectType } from '../core/types.ts';
import { requestAi } from '../lib/api.ts';

export type Stage = 'input' | 'review';

export type AiState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'done'; provider: string; model: string; proposals: unknown[] }
  | { status: 'failed'; reason: string };

const AI_PREF = 'briefready:ai';

/** Carry user work (edited fields, added lines, ticks) across a re-analysis. */
export function mergeDraft(prev: BriefDraft | null, next: BriefDraft): BriefDraft {
  if (!prev) return next;
  const prevFields = new Map(prev.fields.map((f) => [f.decisionId, f]));
  const fields = next.fields.map((f): DraftField => {
    const p = prevFields.get(f.decisionId);
    return p && p.origin === 'user' ? { ...f, value: p.value, origin: 'user' } : f;
  });
  const ticked = new Set(prev.deliverables.filter((d) => d.checked).map((d) => d.id));
  const userLines = prev.deliverables.filter((d) => d.origin === 'user');
  const deliverables: DraftLine[] = [...next.deliverables.map((d) => ({ ...d, checked: ticked.has(d.id) })), ...userLines];
  const picks = new Map(prev.openPoints.map((p) => [p.itemId, p.choice]));
  const openPoints = next.openPoints.map((p) => ({ ...p, choice: picks.get(p.itemId) }));
  return { ...next, fields, deliverables, openPoints };
}

function readAiPref(): boolean {
  try {
    return localStorage.getItem(AI_PREF) !== 'off';
  } catch {
    return true;
  }
}

export function useSession(initialText?: string) {
  const [stage, setStage] = useState<Stage>(initialText ? 'review' : 'input');
  const [text, setText] = useState(initialText ?? '');
  const [analysis, setAnalysis] = useState<Analysis | null>(() => (initialText ? analyze(initialText) : null));
  const [draft, setDraft] = useState<BriefDraft | null>(() => (analysis ? toDraft(generateBrief(analysis)) : null));
  const [typeOverride, setTypeOverride] = useState<ProjectType | null>(null);
  const [aiEnabled, setAiEnabledState] = useState(readAiPref);
  const [ai, setAi] = useState<AiState>({ status: 'off' });
  const runId = useRef(0);
  const [active, setActiveState] = useState<{ id: string; from: 'source' | 'list' } | null>(null);
  const history = useRef<BriefDraft[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const setActive = useCallback((id: string | null, from: 'source' | 'list' = 'list') => {
    setActiveState((cur) => (id === null || (cur?.id === id && from === 'list') ? null : { id, from }));
  }, []);

  /** User edits go through here so they can be undone. */
  const editDraft = useCallback((fn: (d: BriefDraft) => BriefDraft) => {
    setDraft((d) => {
      if (!d) return d;
      history.current = [...history.current.slice(-49), d];
      setCanUndo(true);
      return fn(d);
    });
  }, []);

  const undo = useCallback(() => {
    const prev = history.current.pop();
    if (prev) setDraft(prev);
    setCanUndo(history.current.length > 0);
  }, []);

  const setAiEnabled = useCallback((on: boolean) => {
    setAiEnabledState(on);
    try {
      localStorage.setItem(AI_PREF, on ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  }, []);

  const apply = useCallback((source: string, projectType: ProjectType | undefined, proposals: unknown[] | undefined, keepDraft: boolean) => {
    const a = analyze(source, { projectType, ai: proposals ? { items: proposals } : undefined });
    setAnalysis(a);
    setDraft((prev) => mergeDraft(keepDraft ? prev : null, toDraft(generateBrief(a))));
    return a;
  }, []);

  /** Rules-only result immediately; the verified AI pass upgrades it when (if) it arrives. */
  const start = useCallback(
    async (source: string, useAi: boolean) => {
      const id = ++runId.current;
      setTypeOverride(null);
      setActiveState(null);
      history.current = [];
      setCanUndo(false);
      apply(source, undefined, undefined, false);
      if (!useAi) {
        setAi({ status: 'off' });
        return;
      }
      setAi({ status: 'loading' });
      const out = await requestAi(source);
      if (id !== runId.current) return; // a newer review started meanwhile
      if (out.ok) {
        setAi({ status: 'done', provider: out.provider, model: out.model, proposals: out.items });
        apply(source, undefined, out.items, true);
      } else {
        setAi({ status: 'failed', reason: out.reason });
      }
    },
    [apply],
  );

  const review = useCallback(
    (source: string) => {
      setStage('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void start(source, aiEnabled);
    },
    [start, aiEnabled],
  );

  // Deep-linked sample: kick off the AI pass once on mount.
  const started = useRef(false);
  useEffect(() => {
    if (initialText && !started.current) {
      started.current = true;
      void start(initialText, readAiPref());
    }
  }, [initialText, start]);

  const changeType = useCallback(
    (t: ProjectType) => {
      if (!analysis) return;
      setTypeOverride(t === analysis.detectedType ? null : t);
      apply(analysis.source, t, ai.status === 'done' ? ai.proposals : undefined, true);
    },
    [analysis, ai, apply],
  );

  const backToInput = useCallback(() => setStage('input'), []);
  const resetEdits = useCallback(() => {
    if (analysis) editDraft(() => toDraft(generateBrief(analysis)));
  }, [analysis, editDraft]);

  /** Pick (or un-pick) a concrete option for an Unclear item. */
  const choose = useCallback(
    (itemId: string, option: string) => {
      const item = analysis?.items.find((i) => i.id === itemId);
      if (!item) return;
      editDraft((d) => {
        const field = item.decisionId ? d.fields.find((f) => f.decisionId === item.decisionId) : undefined;
        if (field) {
          const off = field.value === option;
          return { ...d, fields: d.fields.map((f) => (f === field ? { ...f, value: off ? '' : option, origin: off ? 'tbc' : 'user' } : f)) };
        }
        return { ...d, openPoints: d.openPoints.map((p) => (p.itemId === itemId ? { ...p, choice: p.choice === option ? undefined : option } : p)) };
      });
    },
    [analysis, editDraft],
  );

  const choices = useMemo(() => {
    const out: Record<string, string> = {};
    if (!analysis || !draft) return out;
    for (const p of draft.openPoints) if (p.choice) out[p.itemId] = p.choice;
    for (const i of analysis.items) {
      const f = i.decisionId && draft.fields.find((x) => x.decisionId === i.decisionId);
      if (f && f.origin === 'user' && i.options?.includes(f.value)) out[i.id] = f.value;
    }
    return out;
  }, [analysis, draft]);

  const questions = useMemo(() => {
    if (!analysis || !draft) return [];
    const filled = new Set(draft.fields.filter((f) => f.origin === 'user' && f.value.trim()).map((f) => f.decisionId));
    return generateQuestions(analysis, { filledDecisionIds: filled, choices });
  }, [analysis, draft, choices]);

  return {
    stage,
    text,
    setText,
    analysis,
    draft,
    setDraft: editDraft,
    undo,
    canUndo,
    active,
    setActive,
    choose,
    choices,
    typeOverride,
    review,
    changeType,
    backToInput,
    resetEdits,
    questions,
    aiEnabled,
    setAiEnabled,
    ai,
  };
}

export type Session = ReturnType<typeof useSession>;
