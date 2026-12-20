import { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import { analyze } from '../core/analyze.ts';
import { generateBrief, toDraft, type BriefDraft, type DraftField, type DraftLine } from '../core/brief.ts';
import { generateQuestions } from '../core/questions.ts';
import { analyzeReply, withReplies } from '../core/reply.ts';
import type { Analysis, ProjectType } from '../core/types.ts';
import { requestAi } from '../lib/api.ts';
import type { SharePayload } from '../lib/share.ts';

export type Stage = 'input' | 'review';

export type AiState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'done'; provider: string; model: string }
  | { status: 'failed'; reason: string };

export interface ReplyEntry {
  text: string;
  proposals?: unknown[];
  ai: AiState['status'];
}

/** Everything the analysis is derived from. Recomputed as a whole, so it never drifts. */
interface Inputs {
  source: string;
  proposals?: unknown[];
  type?: ProjectType;
  replies: ReplyEntry[];
}

const AI_PREF = 'briefready:ai';

function build(inp: Inputs): Analysis {
  const base = analyze(inp.source, { projectType: inp.type, ai: inp.proposals ? { items: inp.proposals } : undefined });
  if (!inp.replies.length) return base;
  const replyItems = inp.replies.map((r, i) => analyzeReply(r.text, i, base.checklist, r.proposals ? { items: r.proposals } : undefined).items);
  return withReplies(base, replyItems);
}

/** Carry user work (edited fields, added lines, ticks, picks) across a re-analysis. */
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

export function useSession(initialText?: string, initialReply?: string) {
  const initialInputs = useMemo<Inputs | null>(
    () => (initialText ? { source: initialText, replies: initialReply ? [{ text: initialReply, ai: 'off' }] : [] } : null),
    [initialText, initialReply],
  );
  const initial = useMemo(() => (initialInputs ? build(initialInputs) : null), [initialInputs]);
  const [stage, setStage] = useState<Stage>(initialText ? 'review' : 'input');
  const [text, setText] = useState(initialText ?? '');
  const [inputs, setInputs] = useState<Inputs | null>(initialInputs);
  const [analysis, setAnalysis] = useState<Analysis | null>(initial);
  const [draft, setDraft] = useState<BriefDraft | null>(() => (initial ? toDraft(generateBrief(initial)) : null));
  const [aiEnabled, setAiEnabledState] = useState(readAiPref);
  const [ai, setAi] = useState<AiState>({ status: 'off' });
  const [active, setActiveState] = useState<{ id: string; from: 'source' | 'list' } | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const history = useRef<BriefDraft[]>([]);
  const inputsRef = useRef<Inputs | null>(inputs);
  const runId = useRef(0);

  const recompute = useCallback((next: Inputs, fresh = false) => {
    inputsRef.current = next;
    setInputs(next);
    const a = build(next);
    setAnalysis(a);
    setDraft((prev) => mergeDraft(fresh ? null : prev, toDraft(generateBrief(a))));
  }, []);

  /** Functional update against the latest inputs (safe across awaits). */
  const update = useCallback(
    (fn: (cur: Inputs) => Inputs) => {
      if (inputsRef.current) recompute(fn(inputsRef.current));
    },
    [recompute],
  );

  const setAiEnabled = useCallback((on: boolean) => {
    setAiEnabledState(on);
    try {
      localStorage.setItem(AI_PREF, on ? 'on' : 'off');
    } catch {
      /* ignore */
    }
  }, []);

  const setActive = useCallback((id: string | null, from: 'source' | 'list' = 'list') => {
    setActiveState((cur) => (id === null || (cur?.id === id && from === 'list') ? null : { id, from }));
  }, []);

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

  /** Rules-only result immediately; the verified AI pass upgrades it when (if) it arrives. */
  const start = useCallback(
    async (source: string, useAi: boolean) => {
      const id = ++runId.current;
      setActiveState(null);
      history.current = [];
      setCanUndo(false);
      recompute({ source, replies: [] }, true);
      if (!useAi) return setAi({ status: 'off' });
      setAi({ status: 'loading' });
      const out = await requestAi(source);
      if (id !== runId.current) return;
      if (out.ok) {
        setAi({ status: 'done', provider: out.provider, model: out.model });
        update((cur) => ({ ...cur, proposals: out.items }));
      } else {
        setAi({ status: 'failed', reason: out.reason });
      }
    },
    [recompute, update],
  );

  const review = useCallback(
    (source: string) => {
      setStage('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void start(source, aiEnabled);
    },
    [start, aiEnabled],
  );

  const started = useRef(false);
  useEffect(() => {
    if (initialText && !initialReply && !started.current) {
      started.current = true;
      void start(initialText, readAiPref());
    }
  }, [initialText, initialReply, start]);

  const changeType = useCallback(
    (t: ProjectType) => update((cur) => ({ ...cur, type: analysis && t === analysis.detectedType ? undefined : t })),
    [update, analysis],
  );

  /** Reply loop: verify the client's answer against its own text and fold it in. */
  const addReply = useCallback(
    async (replyText: string) => {
      const cur = inputsRef.current;
      if (!cur || !replyText.trim()) return;
      const index = cur.replies.length;
      const run = runId.current;
      update((c) => ({ ...c, replies: [...c.replies, { text: replyText, ai: aiEnabled ? 'loading' : 'off' }] }));
      if (!aiEnabled) return;
      const out = await requestAi(replyText, analysis?.projectType);
      if (run !== runId.current) return;
      update((c) => ({
        ...c,
        replies: c.replies.map((r, i) => (i === index ? { ...r, proposals: out.ok ? out.items : undefined, ai: out.ok ? 'done' : 'failed' } : r)),
      }));
    },
    [update, aiEnabled, analysis?.projectType],
  );

  const sharePayload = useCallback((): SharePayload | null => {
    const cur = inputsRef.current;
    if (!cur || !draft) return null;
    return { v: 1, source: cur.source, proposals: cur.proposals, type: cur.type, replies: cur.replies.map((r) => ({ text: r.text, proposals: r.proposals })), draft };
  }, [draft]);

  const loadShared = useCallback(
    (p: SharePayload) => {
      ++runId.current;
      setText(p.source);
      recompute({ source: p.source, proposals: p.proposals, type: p.type, replies: p.replies.map((r) => ({ ...r, ai: r.proposals ? 'done' : 'off' })) }, true);
      setDraft(p.draft);
      setAi(p.proposals ? { status: 'done', provider: 'shared', model: '' } : { status: 'off' });
      setStage('review');
    },
    [recompute],
  );

  const removeReply = useCallback((index: number) => update((c) => ({ ...c, replies: c.replies.filter((_, i) => i !== index) })), [update]);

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
    replies: inputs?.replies ?? [],
    addReply,
    removeReply,
    sharePayload,
    loadShared,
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
