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
  return { ...next, fields, deliverables };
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
    if (analysis) setDraft(toDraft(generateBrief(analysis)));
  }, [analysis]);

  const questions = useMemo(() => {
    if (!analysis || !draft) return [];
    const filled = new Set(draft.fields.filter((f) => f.origin === 'user' && f.value.trim()).map((f) => f.decisionId));
    return generateQuestions(analysis, { filledDecisionIds: filled });
  }, [analysis, draft]);

  return {
    stage,
    text,
    setText,
    analysis,
    draft,
    setDraft,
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
