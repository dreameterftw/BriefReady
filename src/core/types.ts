/** Shared domain types. Every status decision in BriefReady flows through these. */

export type Status = 'confirmed' | 'unclear' | 'missing';

export const CATEGORIES = [
  'deliverable',
  'feature',
  'constraint',
  'date',
  'budget',
  'responsibility',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type Priority = 'blocker' | 'nice';

export const PROJECT_TYPES = ['website', 'mobile_app', 'design', 'content', 'automation', 'general'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

/** Half-open character range [start, end) into the ORIGINAL request text. */
export interface Span {
  start: number;
  end: number;
}

export interface Item {
  id: string;
  category: Category;
  text: string;
  status: Status;
  /**
   * Exact substring of the original request (`source.slice(span.start, span.end)`).
   * Always null for Missing items, never null otherwise.
   */
  quote: string | null;
  span: Span | null;
  source: 'rules' | 'ai' | 'reply';
  /** Checklist decision this item speaks to (only ids from the active checklist). */
  decisionId?: string;
  /** Lexicon term id when this item was flagged as vague. */
  termId?: string;
  /** 2-3 concrete choices offered for an Unclear item. */
  options?: string[];
  /** Only on Missing items. */
  priority?: Priority;
  /** Only on Missing items: ids of Unclear items that hint at this decision (e.g. "quickly" → deadline). */
  relatedIds?: string[];
  /** Short plain-language reason, e.g. why something is Unclear or how the verifier changed it. */
  note?: string;
  /** Reply items: which client reply (0-based) the span points into. */
  replyIndex?: number;
  /** Reply items: a deliverable/feature that was not in the original request. */
  newScope?: boolean;
  /** Request items whose decision a later reply settled (id of the settling item). */
  resolvedBy?: string;
}

export interface Decision {
  id: string;
  label: string;
  priority: Priority;
  /** Client-facing question, used when this decision is Missing. */
  question: string;
  category: Category;
}

export interface Rejection {
  reason: 'schema' | 'empty_quote' | 'quote_not_found' | 'duplicate';
  raw: unknown;
}

export interface Analysis {
  source: string;
  projectType: ProjectType;
  detectedType: ProjectType;
  items: Item[];
  checklist: Decision[];
  wordCount: number;
  tooShort: boolean;
  mode: 'rules' | 'ai';
  /** AI proposals the verifier refused, kept for metrics and debugging (never shown as facts). */
  rejected: Rejection[];
}
