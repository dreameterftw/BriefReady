import { findQuote, overlaps } from './normalize.ts';
import type { Analysis, Span } from './types.ts';
import { quoteInvariantHolds } from './verify.ts';

/** A hand-labelled golden case. Phrases are located in the text case-insensitively. */
export interface GoldenCase {
  id: string;
  type: string;
  lang: string;
  text: string;
  unclear: string[];
  confirmed: string[];
  missing: string[];
}

export interface CaseScore {
  id: string;
  typeCorrect: boolean;
  quotesValid: boolean;
  confirmedItems: number;
  falseConfirmed: string[];
  missingFound: number;
  missingExpected: number;
  unclearFound: number;
  unclearExpected: number;
  confirmedFound: number;
  confirmedExpected: number;
}

const spanOf = (c: GoldenCase, phrase: string): Span => {
  const s = findQuote(c.text, phrase);
  if (!s) throw new Error(`[${c.id}] label "${phrase}" not found in text`);
  return s;
};

/**
 * False-Confirmed: a Confirmed item that overlaps a phrase labelled Unclear, or that claims
 * to settle a decision labelled Missing. These are exactly "assumptions shown as facts".
 */
export function scoreCase(c: GoldenCase, a: Analysis): CaseScore {
  const unclearSpans = c.unclear.map((p) => spanOf(c, p));
  const confirmedSpans = c.confirmed.map((p) => spanOf(c, p));
  const confirmed = a.items.filter((i) => i.status === 'confirmed');
  const unclear = a.items.filter((i) => i.status === 'unclear');
  const missingIds = new Set(a.items.filter((i) => i.status === 'missing').map((i) => i.decisionId));

  const falseConfirmed = confirmed
    .filter((i) => unclearSpans.some((s) => overlaps(s, i.span!)) || (i.decisionId && c.missing.includes(i.decisionId)))
    .map((i) => `${i.text} «${i.quote}»`);

  return {
    id: c.id,
    typeCorrect: a.projectType === c.type,
    quotesValid: quoteInvariantHolds(c.text, a.items),
    confirmedItems: confirmed.length,
    falseConfirmed,
    missingFound: c.missing.filter((d) => missingIds.has(d)).length,
    missingExpected: c.missing.length,
    unclearFound: unclearSpans.filter((s) => unclear.some((i) => overlaps(s, i.span!))).length,
    unclearExpected: unclearSpans.length,
    confirmedFound: confirmedSpans.filter((s) => confirmed.some((i) => overlaps(s, i.span!))).length,
    confirmedExpected: confirmedSpans.length,
  };
}

export interface Summary {
  cases: number;
  quoteValidity: number;
  falseConfirmedRate: number;
  falseConfirmedCount: number;
  confirmedItems: number;
  missingRecall: number;
  unclearRecall: number;
  confirmedRecall: number;
  typeAccuracy: number;
}

const ratio = (a: number, b: number) => (b ? a / b : 1);

export function summarize(scores: CaseScore[]): Summary {
  const sum = (f: (s: CaseScore) => number) => scores.reduce((n, s) => n + f(s), 0);
  const falseCount = sum((s) => s.falseConfirmed.length);
  return {
    cases: scores.length,
    quoteValidity: ratio(scores.filter((s) => s.quotesValid).length, scores.length),
    falseConfirmedRate: ratio(falseCount, sum((s) => s.confirmedItems)),
    falseConfirmedCount: falseCount,
    confirmedItems: sum((s) => s.confirmedItems),
    missingRecall: ratio(sum((s) => s.missingFound), sum((s) => s.missingExpected)),
    unclearRecall: ratio(sum((s) => s.unclearFound), sum((s) => s.unclearExpected)),
    confirmedRecall: ratio(sum((s) => s.confirmedFound), sum((s) => s.confirmedExpected)),
    typeAccuracy: ratio(scores.filter((s) => s.typeCorrect).length, scores.length),
  };
}
