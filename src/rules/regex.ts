import type { Span } from '../core/types.ts';

/** Unicode-aware word boundaries (JS \b is ASCII-only and breaks on ₹, Hindi, etc.). */
export const L = String.raw`(?<![\p{L}\p{N}])`;
export const R = String.raw`(?![\p{L}\p{N}])`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "user-friendly" matches "user friendly", "user-friendly", "user  friendly"; ' matches ’. */
export function phrasePattern(phrase: string): string {
  return phrase
    .trim()
    .split(/[\s-]+/)
    .map((w) => escape(w).replace(/'/g, "['\u2019]"))
    .join(String.raw`[\s-]+`);
}

export function phraseRegex(phrases: string[]): RegExp {
  const sorted = [...phrases].sort((a, b) => b.length - a.length);
  return new RegExp(`${L}(?:${sorted.map(phrasePattern).join('|')})${R}`, 'giu');
}

export interface Hit<T> {
  span: Span;
  value: T;
}

export function findAll<T>(source: string, re: RegExp, value: (m: RegExpExecArray) => T | null): Hit<T>[] {
  const out: Hit<T>[] = [];
  const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m: RegExpExecArray | null;
  while ((m = rx.exec(source))) {
    if (m[0].length === 0) {
      rx.lastIndex++;
      continue;
    }
    const v = value(m);
    if (v !== null) out.push({ span: { start: m.index, end: m.index + m[0].length }, value: v });
  }
  return out;
}

/** Keep non-overlapping hits: earlier-listed groups win, then longer, then earlier. */
export function pickNonOverlapping<T>(groups: Hit<T>[][]): Hit<T>[] {
  const ranked = groups.flatMap((g, rank) => g.map((h) => ({ h, rank })));
  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.h.span.end - b.h.span.start - (a.h.span.end - a.h.span.start) ||
      a.h.span.start - b.h.span.start,
  );
  const kept: Hit<T>[] = [];
  for (const { h } of ranked) {
    if (!kept.some((k) => k.span.start < h.span.end && h.span.start < k.span.end)) kept.push(h);
  }
  return kept.sort((a, b) => a.span.start - b.span.start);
}

/** Text of the current clause before `index` (stops at sentence/clause punctuation or newline). */
export function clauseBefore(source: string, index: number, max = 40): string {
  const window = source.slice(Math.max(0, index - max), index);
  const cut = Math.max(...['.', '!', '?', '\n', ';'].map((c) => window.lastIndexOf(c)));
  return cut >= 0 ? window.slice(cut + 1) : window;
}

export function clauseAfter(source: string, index: number, max = 20): string {
  const window = source.slice(index, index + max);
  const cut = window.search(/[.!?\n;]/);
  return cut >= 0 ? window.slice(0, cut) : window;
}
