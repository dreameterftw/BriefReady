import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { blockersOpen, draftToMarkdown, generateBrief, toDraft } from '../../src/core/brief.ts';
import { generateQuestions } from '../../src/core/questions.ts';
import { redact } from '../../src/core/redact.ts';
import { segment } from '../../src/core/segments.ts';

describe('redact', () => {
  it('replaces emails and phone numbers', () => {
    const r = redact('Mail me at riya.k@example.co.in or call +91 98765 43210 / (022) 2345-6789.');
    expect(r.text).toBe('Mail me at [email] or call [phone] / [phone].');
    expect(r).toMatchObject({ emails: 1, phones: 2 });
  });

  it('leaves dates, money and short numbers alone', () => {
    const s = 'Deadline 2027-03-15, budget ₹20,000, 5 pages, order 12345.';
    expect(redact(s).text).toBe(s);
  });
});

describe('segment', () => {
  it('covers the whole text and prefers Unclear on overlap', () => {
    const src = 'Build a modern website quickly.';
    const a = analyze(src);
    const segs = segment(src, a.items);
    expect(segs.map((s) => s.text).join('')).toBe(src);
    expect(segs.find((s) => s.text === 'modern')!.status).toBe('unclear');
    expect(segs.find((s) => s.text === 'website')!.status).toBe('confirmed');
  });
});

describe('generateQuestions', () => {
  const a = analyze('Build a modern website quickly.');
  const qs = generateQuestions(a);

  it('puts blockers first and merges vague hints into the decision question', () => {
    expect(qs[0]!.priority).toBe('blocker');
    const deadline = qs.find((q) => q.decisionId === 'deadline')!;
    expect(deadline.text).toMatch(/^You mentioned "quickly"\. What is the exact date/);
    expect(qs.filter((q) => q.text.includes('"quickly"'))).toHaveLength(1);
  });

  it('asks about vague words not tied to a decision, with options', () => {
    expect(qs.find((q) => q.text.startsWith('You wrote "modern"'))!.text).toMatch(/Which fits best/);
  });

  it('skips decisions the user already filled in', () => {
    const filled = generateQuestions(a, { filledDecisionIds: new Set(['deadline']) });
    expect(filled.find((q) => q.decisionId === 'deadline')).toBeUndefined();
  });
});

describe('draft', () => {
  it('counts open blockers and renders user edits', () => {
    const d = toDraft(generateBrief(analyze('Build a modern website quickly.')));
    const before = blockersOpen(d);
    expect(before).toBeGreaterThan(0);
    d.fields.find((f) => f.decisionId === 'deadline')!.value = '1 May 2027';
    expect(blockersOpen(d)).toBe(before - 1);
    expect(draftToMarkdown(d)).toContain('**Deadline:** 1 May 2027');
  });
});
