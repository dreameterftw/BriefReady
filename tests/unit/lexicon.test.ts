import { describe, expect, it } from 'vitest';
import { LEXICON, findVagueTerms } from '../../src/rules/lexicon.ts';

const ids = (s: string) => findVagueTerms(s).map((h) => h.term.id);
const quotes = (s: string) => findVagueTerms(s).map((h) => s.slice(h.span.start, h.span.end));

describe('lexicon', () => {
  it('flags the brief example', () => {
    expect(ids('Build a modern website quickly.')).toEqual(['modern', 'quickly']);
  });

  it('every term has 2-3 options and a reason, and ids are unique', () => {
    for (const t of LEXICON) {
      expect(t.options.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.options.length, t.id).toBeLessThanOrEqual(3);
      expect(t.why.length, t.id).toBeGreaterThan(5);
    }
    expect(new Set(LEXICON.map((t) => t.id)).size).toBe(LEXICON.length);
  });

  it('matches hyphen/space variants and is case-insensitive', () => {
    expect(ids('USER-FRIENDLY and user friendly')).toEqual(['user_friendly', 'user_friendly']);
    expect(ids('Need it ASAP')).toEqual(['asap']);
  });

  it('prefers the longest phrase', () => {
    expect(quotes('Add a few sections')).toEqual(['a few']);
    expect(quotes('Need it as soon as possible')).toEqual(['as soon as possible']);
    expect(quotes('Keep it safe and secure')).toEqual(['safe and secure']);
  });

  it('does not match inside other words', () => {
    expect(ids('the simplest quickness of somebody')).toEqual([]);
  });

  it('handles Hinglish', () => {
    expect(ids('website jaldi chahiye, acha sa design')).toEqual(['quickly', 'attractive']);
    expect(ids('jitna jaldi ho sake bana do')).toEqual(['asap']);
  });

  it('links timeline and budget terms to their decisions', () => {
    expect(LEXICON.find((t) => t.id === 'asap')!.relatesTo).toContain('deadline');
    expect(LEXICON.find((t) => t.id === 'cheap')!.relatesTo).toContain('budget');
  });
});

describe('adjacent terms', () => {
  it('merges adjacent hits of the same term into one', () => {
    expect(quotes('Baaki features dekh lenge baad mein.')).toEqual(['dekh lenge baad mein']);
    expect(quotes('modern, clean')).toEqual(['modern', 'clean']);
  });
});
