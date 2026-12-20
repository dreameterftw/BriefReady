import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { generateBrief, toDraft } from '../../src/core/brief.ts';
import { generateQuestions } from '../../src/core/questions.ts';
import { analyzeReply, changeRequestNote, withReplies } from '../../src/core/reply.ts';
import { quoteInvariantHolds } from '../../src/core/verify.ts';
import { SAMPLES } from '../../src/samples.ts';

const bakery = SAMPLES.find((s) => s.id === 'bakery')!;
const base = analyze(bakery.text);
const r = analyzeReply(bakery.reply, 0, base.checklist);
const merged = withReplies(base, [r.items]);
const byDecision = (id: string) => merged.items.filter((i) => i.decisionId === id);

describe('reply loop', () => {
  it('reply quotes are exact substrings of the reply', () => {
    expect(r.items.length).toBeGreaterThan(0);
    expect(quoteInvariantHolds(bakery.reply, r.items)).toBe(true);
    expect(r.items.every((i) => i.source === 'reply' && i.replyIndex === 0)).toBe(true);
  });

  it('settles Missing decisions with Confirmed reply evidence', () => {
    for (const id of ['budget', 'definition_of_done', 'revisions', 'hosting_domain']) {
      expect(base.items.some((i) => i.id === `missing-${id}`)).toBe(true);
      expect(byDecision(id).some((i) => i.status === 'missing')).toBe(false);
      expect(byDecision(id).some((i) => i.status === 'confirmed' && i.source === 'reply')).toBe(true);
    }
  });

  it('marks related Unclear request items as resolved', () => {
    const around = merged.items.find((i) => i.quote === 'around 15k')!;
    expect(around.resolvedBy).toBeDefined();
    expect(generateQuestions(merged).some((q) => q.text.includes('around 15k'))).toBe(false);
  });

  it('flags new scope that answers no open question', () => {
    const scope = merged.items.filter((i) => i.newScope);
    expect(scope.map((i) => i.text.toLowerCase())).toEqual(['online payments']);
    expect(changeRequestNote(scope)).toContain('- Online payments');
  });

  it('brief fields resolved by the reply are labelled as such', () => {
    const d = toDraft(generateBrief(merged));
    const budget = d.fields.find((f) => f.decisionId === 'budget')!;
    expect(budget).toMatchObject({ origin: 'reply', value: '₹18,000' });
    expect(budget.evidence[0]!.quote).toBe('₹18,000');
  });

  it('a reply with nothing confirmable changes nothing', () => {
    const empty = withReplies(base, [analyzeReply('Ok thanks, will get back soon!', 0, base.checklist).items]);
    expect(empty.items.filter((i) => i.status === 'missing')).toHaveLength(base.items.filter((i) => i.status === 'missing').length);
  });

  it('rejects AI reply claims that quote the original request instead of the reply', () => {
    const out = analyzeReply(bakery.reply, 0, base.checklist, {
      items: [{ category: 'date', text: 'Deadline', status: 'confirmed', quote: '15 March 2027', decision: 'deadline' }],
    });
    expect(out.rejected.map((x) => x.reason)).toEqual(['quote_not_found']);
  });
});

describe('new scope in the brief', () => {
  it('is kept out of agreed fields and marked in the checklist', () => {
    const d = toDraft(generateBrief(merged));
    expect(d.fields.find((f) => f.decisionId === 'features')!.value).not.toMatch(/payments/i);
    expect(d.deliverables.map((l) => l.text)).toContain('Online payments (new scope: agree price and timeline)');
  });
});
