import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { scoreCase, summarize, type GoldenCase } from '../../src/core/metrics.ts';
import { CHECKLISTS } from '../../src/rules/checklists.ts';
import type { ProjectType } from '../../src/core/types.ts';

const cases = JSON.parse(readFileSync('tests/golden/cases.json', 'utf8')) as GoldenCase[];

describe('golden set', () => {
  it('has 25 cases, including Hinglish', () => {
    expect(cases).toHaveLength(25);
    expect(cases.filter((c) => c.lang === 'hinglish').length).toBeGreaterThanOrEqual(5);
  });

  it.each(cases)('labels are well-formed: $id', (c) => {
    const ids = CHECKLISTS[c.type as ProjectType].map((d) => d.id);
    for (const m of c.missing) expect(ids, `${c.id}: ${m}`).toContain(m);
    expect(() => scoreCase(c, analyze(c.text))).not.toThrow(); // every labelled phrase exists in the text
  });

  it('rules-only mode: quotes always valid, no assumption shown as fact, high missing recall', () => {
    const s = summarize(cases.map((c) => scoreCase(c, analyze(c.text))));
    expect(s.quoteValidity).toBe(1);
    expect(s.falseConfirmedRate).toBe(0);
    expect(s.missingRecall).toBeGreaterThanOrEqual(0.95);
  });
});
