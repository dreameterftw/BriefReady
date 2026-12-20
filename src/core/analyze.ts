import { detectProjectType, getChecklist, runRules } from '../rules/index.ts';
import { MIN_WORDS_FOR_REVIEW, countWords } from './limits.ts';
import type { Analysis, ProjectType } from './types.ts';
import { verify } from './verify.ts';

export interface AnalyzeOptions {
  /** User override of the detected project type. */
  projectType?: ProjectType;
  /** Raw AI proposal (unknown on purpose: the verifier validates it). Omit for rules-only mode. */
  ai?: unknown;
}

/** One code path for both modes: rules-only is simply "the AI proposed nothing". */
export function analyze(source: string, opts: AnalyzeOptions = {}): Analysis {
  const detectedType = detectProjectType(source).type;
  const projectType = opts.projectType ?? detectedType;
  const checklist = getChecklist(projectType);
  const ruleItems = runRules(source, checklist);
  const { items, rejected } = verify({ source, ai: opts.ai ?? { items: [] }, ruleItems, checklist });
  const wordCount = countWords(source);
  return {
    source,
    projectType,
    detectedType,
    items,
    checklist,
    wordCount,
    tooShort: wordCount < MIN_WORDS_FOR_REVIEW,
    mode: opts.ai === undefined ? 'rules' : 'ai',
    rejected,
  };
}
