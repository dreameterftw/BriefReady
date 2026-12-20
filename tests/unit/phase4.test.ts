import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { draftToMarkdown, generateBrief, toDraft } from '../../src/core/brief.ts';
import { questionsToEmail, questionsToWhatsApp } from '../../src/core/format.ts';
import { generateQuestions } from '../../src/core/questions.ts';
import { coverage, segment } from '../../src/core/segments.ts';

const a = analyze('Build a modern website quickly.');
const qs = generateQuestions(a);

describe('question formats', () => {
  it('WhatsApp groups blockers first with *bold* headings and continuous numbering', () => {
    const w = questionsToWhatsApp(qs);
    expect(w).toMatch(/^Hi!/);
    expect(w.indexOf('*Need these first*')).toBeLessThan(w.indexOf('*Good to know*'));
    expect(w).toContain(`${qs.length}. `);
  });

  it('Email has a subject, greeting and sign-off', () => {
    const e = questionsToEmail(qs);
    expect(e.split('\n')[0]).toBe('Subject: A few questions about your project');
    expect(e).toContain('Needed before we start:');
    expect(e.trim().endsWith('Best regards,')).toBe(true);
  });
});

describe('option picks', () => {
  it('turns the question into a confirmation question', () => {
    const modern = a.items.find((i) => i.quote === 'modern')!;
    const pick = modern.options![0]!;
    const q = generateQuestions(a, { choices: { [modern.id]: pick } }).find((x) => x.itemIds.includes(modern.id))!;
    expect(q.text).toBe(`You wrote "modern". Shall we go with: ${pick}?`);
  });

  it('marks a picked open point as proposed, never as confirmed', () => {
    const d = toDraft(generateBrief(a));
    d.openPoints[0]!.choice = 'Minimal';
    expect(draftToMarkdown(d)).toContain('"modern": Minimal (proposed, to confirm)');
  });
});

describe('coverage', () => {
  it('measures how much text is used as evidence', () => {
    const src = 'Build a modern website quickly.';
    const c = coverage(segment(src, a.items));
    expect(c).toBeGreaterThan(0.5);
    expect(c).toBeLessThan(1);
    expect(coverage(segment('hello there', []))).toBe(0);
  });
});
