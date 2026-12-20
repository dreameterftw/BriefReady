import { useCallback, useMemo, useState } from 'react';
import { analyze } from '../core/analyze.ts';
import { generateBrief, toDraft, type BriefDraft, type DraftField, type DraftLine } from '../core/brief.ts';
import { generateQuestions } from '../core/questions.ts';
import type { Analysis, ProjectType } from '../core/types.ts';

export type Stage = 'input' | 'review';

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
  const deliverables: DraftLine[] = [
    ...next.deliverables.map((d) => ({ ...d, checked: ticked.has(d.id) })),
    ...userLines,
  ];
  return { ...next, fields, deliverables };
}

function initialState(text?: string) {
  if (!text) return { analysis: null, draft: null };
  const analysis = analyze(text);
  return { analysis, draft: toDraft(generateBrief(analysis)) };
}

export function useSession(initialText?: string) {
  const [init] = useState(() => initialState(initialText));
  const [stage, setStage] = useState<Stage>(init.analysis ? 'review' : 'input');
  const [text, setText] = useState(initialText ?? '');
  const [analysis, setAnalysis] = useState<Analysis | null>(init.analysis);
  const [draft, setDraft] = useState<BriefDraft | null>(init.draft);
  const [typeOverride, setTypeOverride] = useState<ProjectType | null>(null);

  const run = useCallback((source: string, projectType?: ProjectType, keepDraft = true) => {
    const a = analyze(source, { projectType });
    setAnalysis(a);
    setDraft((prev) => mergeDraft(keepDraft ? prev : null, toDraft(generateBrief(a))));
    return a;
  }, []);

  const review = useCallback(
    (source: string) => {
      setTypeOverride(null);
      run(source, undefined, false);
      setStage('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [run],
  );

  const changeType = useCallback(
    (t: ProjectType) => {
      if (!analysis) return;
      setTypeOverride(t === analysis.detectedType ? null : t);
      run(analysis.source, t);
    },
    [analysis, run],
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

  return { stage, text, setText, analysis, draft, setDraft, typeOverride, review, changeType, backToInput, resetEdits, questions };
}

export type Session = ReturnType<typeof useSession>;
