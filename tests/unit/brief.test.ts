import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { TBC, briefToMarkdown, generateBrief } from '../../src/core/brief.ts';

const SRC =
  'Need a website for my bakery: 5 pages, contact form, no login. Budget around 15k, need it by 15 March 2027. Make it clean.';

describe('generateBrief', () => {
  const a = analyze(SRC);
  const b = generateBrief(a);
  const field = (id: string) => b.fields.find((f) => f.decisionId === id)!;

  it('fills fields only from Confirmed items, with evidence', () => {
    expect(field('pages')).toMatchObject({ value: '5 pages', confirmed: true });
    expect(field('pages').evidence[0]!.quote).toBe('5 pages');
    expect(field('deadline').value).toBe('15 March 2027');
  });

  it('Unclear decisions read "To be confirmed" with the quote beside it', () => {
    expect(field('budget')).toMatchObject({ value: TBC, confirmed: false, unclearQuotes: ['around 15k'] });
  });

  it('Missing decisions read "To be confirmed" with no evidence', () => {
    expect(field('definition_of_done')).toMatchObject({ value: TBC, confirmed: false, evidence: [] });
  });

  it('every field value is either TBC or built from Confirmed item text', () => {
    const confirmedTexts = new Set(a.items.filter((i) => i.status === 'confirmed').map((i) => i.text));
    for (const f of b.fields) {
      if (!f.confirmed) expect(f.value).toBe(TBC);
      else for (const part of f.value.split('; ')) expect(confirmedTexts.has(part)).toBe(true);
    }
  });

  it('the deliverables checklist contains only Confirmed deliverables and features', () => {
    const ids = new Set(a.items.filter((i) => i.status === 'confirmed').map((i) => i.id));
    expect(b.deliverables.length).toBeGreaterThan(0);
    for (const d of b.deliverables) expect(ids.has(d.itemId)).toBe(true);
    expect(b.deliverables.map((d) => d.text)).not.toContain('Clean');
  });

  it('exclusions go to other details; vague style goes to open points', () => {
    expect(b.otherDetails.map((d) => d.text)).toContain('Not needed: login');
    expect(b.openPoints.map((p) => p.quote)).toContain('clean');
  });

  it('renders Markdown with TBC and the disclaimer', () => {
    const md = briefToMarkdown(b);
    expect(md).toContain('**Budget:** To be confirmed (client said: "around 15k")');
    expect(md).toContain('- [ ] 5 pages');
    expect(md).toContain('Draft aid, not a contract or legal advice.');
  });

  it('a request with nothing confirmed renders everything as TBC', () => {
    const empty = generateBrief(analyze('Can you help me with something soon?'));
    expect(empty.fields.every((f) => f.value === TBC)).toBe(true);
    expect(briefToMarkdown(empty)).toContain(`## Deliverables checklist\n- ${TBC}`);
  });
});
