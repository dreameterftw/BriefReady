import type { Span } from './types.ts';

/**
 * Normalised view of a text plus a map back to the original.
 * Rules: lower-case, typographic quotes/dashes → ASCII, whitespace runs → one space, trimmed.
 * Nothing else is changed, so a match in normalised space is still an exact quote.
 */
export interface Normalized {
  text: string;
  /** For each normalised code unit: start offset of the original character it came from. */
  starts: number[];
  /** For each normalised code unit: end offset (exclusive) of the original character(s). */
  ends: number[];
}

const CHAR_MAP: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201A': "'",
  '\u201B': "'",
  '\u2032': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u201E': '"',
  '\u2033': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
};

export function normalize(input: string): Normalized {
  let text = '';
  const starts: number[] = [];
  const ends: number[] = [];
  let ws: Span | null = null;
  let i = 0;

  for (const ch of input) {
    const start = i;
    i += ch.length;
    if (/\s/u.test(ch)) {
      if (ws) ws.end = i;
      else ws = { start, end: i };
      continue;
    }
    if (ws) {
      if (text.length > 0) {
        text += ' ';
        starts.push(ws.start);
        ends.push(ws.end);
      }
      ws = null;
    }
    const mapped = (CHAR_MAP[ch] ?? ch).toLowerCase();
    for (let k = 0; k < mapped.length; k++) {
      text += mapped[k];
      starts.push(start);
      ends.push(i);
    }
  }
  return { text, starts, ends };
}

export function normalizeText(input: string): string {
  return normalize(input).text;
}

const WORD = /[\p{L}\p{N}]/u;
const isWordChar = (c: string | undefined) => c !== undefined && WORD.test(c);

/**
 * Locate `quote` in `source` after normalising both. The match must not cut a word in half
 * ("app" will not match inside "apple"). Returns the span in ORIGINAL offsets, or null.
 */
export function findQuote(
  source: string,
  quote: string | null | undefined,
  ns: Normalized = normalize(source),
): Span | null {
  if (!quote) return null;
  const q = normalizeText(quote);
  if (q.length < 2) return null;

  let from = 0;
  for (;;) {
    const idx = ns.text.indexOf(q, from);
    if (idx < 0) return null;
    const end = idx + q.length;
    const cutsStart = isWordChar(ns.text[idx - 1]) && isWordChar(ns.text[idx]);
    const cutsEnd = isWordChar(ns.text[end - 1]) && isWordChar(ns.text[end]);
    if (!cutsStart && !cutsEnd) {
      return { start: ns.starts[idx]!, end: ns.ends[end - 1]! };
    }
    from = idx + 1;
  }
}

export const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
export const contains = (outer: Span, inner: Span) => outer.start <= inner.start && inner.end <= outer.end;
