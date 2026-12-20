import { describe, expect, it } from 'vitest';
import { findQuote, normalize } from '../../src/core/normalize.ts';

describe('normalize', () => {
  it('lower-cases, collapses whitespace, trims and maps typographic quotes', () => {
    expect(normalize('  Hello\n\n  WORLD’s  “best” – site ').text).toBe(`hello world's "best" - site`);
  });

  it('keeps a map back to original offsets', () => {
    const n = normalize('A  B');
    expect(n.text).toBe('a b');
    expect(n.starts).toEqual([0, 1, 3]);
    expect(n.ends).toEqual([1, 3, 4]);
  });
});

describe('findQuote', () => {
  const src = 'Hi,\nWe need a   Modern website by Friday. It’s urgent.';

  it('finds an exact quote and returns original offsets', () => {
    const span = findQuote(src, 'Modern website')!;
    expect(src.slice(span.start, span.end)).toBe('Modern website');
  });

  it('tolerates case and whitespace differences only', () => {
    const span = findQuote(src, 'we need a modern website')!;
    expect(src.slice(span.start, span.end)).toBe('We need a   Modern website');
  });

  it('tolerates straight vs curly apostrophes', () => {
    const span = findQuote(src, "It's urgent")!;
    expect(src.slice(span.start, span.end)).toBe('It’s urgent');
  });

  it('rejects paraphrases and invented text', () => {
    expect(findQuote(src, 'a modern site')).toBeNull();
    expect(findQuote(src, 'by next Friday')).toBeNull();
  });

  it('rejects empty, whitespace and one-character quotes', () => {
    expect(findQuote(src, '')).toBeNull();
    expect(findQuote(src, '   ')).toBeNull();
    expect(findQuote(src, null)).toBeNull();
    expect(findQuote(src, 'a')).toBeNull();
  });

  it('does not match inside a word', () => {
    expect(findQuote('We sell apples', 'app')).toBeNull();
    expect(findQuote('We sell apples', 'apples')).not.toBeNull();
  });

  it('skips a mid-word occurrence and finds a later whole-word one', () => {
    const s = 'apples and an app';
    const span = findQuote(s, 'app')!;
    expect(span.start).toBe(14);
  });
});
