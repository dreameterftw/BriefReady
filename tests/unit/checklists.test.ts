import { describe, expect, it } from 'vitest';
import { CHECKLISTS } from '../../src/rules/checklists.ts';
import { detectProjectType, polarityAt } from '../../src/rules/detect.ts';
import { PROJECT_TYPES } from '../../src/core/types.ts';

describe('checklists', () => {
  it.each(PROJECT_TYPES)('%s has deadline, budget, definition of done and unique ids', (type) => {
    const ids = CHECKLISTS[type].map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(['deadline', 'budget', 'definition_of_done']));
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of CHECKLISTS[type]) expect(d.question.endsWith('?') || d.question.endsWith('.')).toBe(true);
  });

  it('the website checklist covers every decision from the brief example', () => {
    const ids = CHECKLISTS.website.map((d) => d.id);
    expect(ids).toEqual(
      expect.arrayContaining(['pages', 'features', 'content_owner', 'deadline', 'revisions', 'budget', 'definition_of_done']),
    );
  });
});

describe('detectProjectType', () => {
  it.each([
    ['Build a modern website quickly.', 'website'],
    ['Need an Android app for my gym, play store pe chahiye', 'mobile_app'],
    ['Logo and visiting card design for my cafe', 'design'],
    ['Edit 10 Instagram reels per month from my footage', 'content'],
    ['Automate copying orders from Gmail into a Google Sheet', 'automation'],
    ['Can you help me with something?', 'general'],
  ])('%s → %s', (text, type) => {
    expect(detectProjectType(text).type).toBe(type);
  });
});

describe('polarityAt', () => {
  const at = (s: string, word: string) => {
    const start = s.indexOf(word);
    return polarityAt(s, { start, end: start + word.length });
  };
  it('detects negation and hedging within the clause only', () => {
    expect(at('No login needed', 'login').kind).toBe('negated');
    expect(at('Maybe a blog later', 'blog').kind).toBe('hedged');
    expect(at('Not sure about payments', 'payments').kind).toBe('hedged');
    expect(at('Login nahi chahiye', 'Login').kind).toBe('negated');
    expect(at('No rush. Add a blog', 'blog').kind).toBe('plain');
    expect(at('Add a contact form', 'contact form').kind).toBe('plain');
  });
});

describe('deferral', () => {
  it('treats "X later" / "X baad mein" as not settled', async () => {
    const { analyze } = await import('../../src/core/analyze.ts');
    const a = analyze('Need a mobile app. Android first, iOS later. Budget 2 lakh.');
    const ios = a.items.find((i) => i.quote?.startsWith('iOS'))!;
    expect(ios.status).toBe('unclear');
    expect(ios.quote).toBe('iOS later');
    expect(a.items.find((i) => i.quote === 'Android')!.status).toBe('confirmed');
    const b = analyze('Website chahiye, blog baad mein.');
    expect(b.items.find((i) => i.text === 'Maybe: blog')!.quote).toBe('blog baad mein');
  });
});
