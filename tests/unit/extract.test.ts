import { describe, expect, it } from 'vitest';
import { extractAll } from '../../src/rules/extract.ts';

const ex = (s: string) => extractAll(s).map((e) => ({ q: e.quote, s: e.status, k: e.kind, d: e.decisionHint }));

describe('dates', () => {
  it('confirms absolute dates in several formats', () => {
    expect(ex('Need it by 15 March 2027')).toEqual([{ q: '15 March 2027', s: 'confirmed', k: 'date', d: 'deadline' }]);
    expect(ex('Deadline March 15th, 2027')[0]).toMatchObject({ q: 'March 15th, 2027', s: 'confirmed' });
    expect(ex('due 2027-03-15')[0]).toMatchObject({ q: '2027-03-15', s: 'confirmed', d: 'deadline' });
  });

  it('marks ambiguous numeric dates Unclear with both readings', () => {
    const [e] = extractAll('Deadline 03/04/2027');
    expect(e).toMatchObject({ status: 'unclear', quote: '03/04/2027' });
    expect(e!.options).toEqual(['3 April 2027 (day first)', '4 March 2027 (month first)']);
  });

  it('confirms numeric dates with only one valid reading', () => {
    expect(ex('by 25/12/2026')[0]).toMatchObject({ s: 'confirmed' });
  });

  it('marks relative dates and month-only dates Unclear', () => {
    expect(ex('Launch by next Friday')).toEqual([{ q: 'by next Friday', s: 'unclear', k: 'relative_date', d: 'deadline' }]);
    expect(ex('kal tak chahiye')[0]).toMatchObject({ q: 'kal tak', s: 'unclear', d: 'deadline' });
    expect(ex('Need it by March')[0]).toMatchObject({ q: 'by March', s: 'unclear', d: 'deadline' });
  });

  it('does not read "may" the verb as a month', () => {
    expect(ex('You may 5 times ask, by may')).toEqual([]);
  });

  it('keeps dates without deadline context, but without a decision', () => {
    expect(ex('Our event is on 5 Feb 2027')[0]).toMatchObject({ s: 'confirmed', d: undefined });
  });
});

describe('durations', () => {
  it('confirms a single deadline duration', () => {
    expect(ex('deliver within 2 weeks')).toEqual([{ q: 'within 2 weeks', s: 'confirmed', k: 'duration', d: 'deadline' }]);
    expect(ex('2 hafte mein')[0]).toMatchObject({ s: 'confirmed', d: 'deadline' });
  });

  it('marks ranges and approximations Unclear with concrete options', () => {
    const [r] = extractAll('need it in 2-3 weeks');
    expect(r).toMatchObject({ status: 'unclear', quote: 'in 2-3 weeks' });
    expect(r!.options).toEqual(['2 weeks', '3 weeks', 'A fixed calendar date']);
    expect(ex('done in about 10 days')[0]).toMatchObject({ s: 'unclear' });
  });

  it('ignores durations that are not about the timeline', () => {
    expect(ex('We have been in business 10 years.')).toEqual([]);
  });
});

describe('money', () => {
  it('confirms exact amounts with a currency', () => {
    expect(ex('budget ₹20,000.')[0]).toMatchObject({ q: '₹20,000', s: 'confirmed', d: 'budget' });
    expect(ex('I can pay Rs 15000')[0]).toMatchObject({ q: 'Rs 15000', s: 'confirmed' });
    expect(ex('pay 500 dollars')[0]).toMatchObject({ q: '500 dollars', s: 'confirmed' });
  });

  it('confirms an upper limit', () => {
    expect(ex('up to ₹50k')[0]).toMatchObject({ q: 'up to ₹50k', s: 'confirmed' });
  });

  it('marks ranges and approximations Unclear', () => {
    expect(ex('budget is 10-15k')[0]).toMatchObject({ q: '10-15k', s: 'unclear' });
    expect(ex('Budget around $500')[0]).toMatchObject({ q: 'around $500', s: 'unclear' });
    expect(ex('₹10,000 to ₹15,000')[0]).toMatchObject({ s: 'unclear' });
  });

  it('accepts bare amounts only near budget words', () => {
    expect(ex('Our budget: 25000')[0]).toMatchObject({ q: '25000', s: 'confirmed' });
    expect(ex('We have 25000 followers')).toEqual([]);
    expect(ex('budget 15')).toEqual([]);
  });
});

describe('quantities and lengths', () => {
  it('extracts counts linked to decisions', () => {
    expect(ex('Need 5 pages and 2 rounds of revisions')).toEqual([
      { q: '5 pages', s: 'confirmed', k: 'quantity', d: 'pages' },
      { q: '2 rounds of revisions', s: 'confirmed', k: 'quantity', d: 'revisions' },
    ]);
    expect(ex('a one-page site')[0]).toMatchObject({ q: 'one-page', d: 'pages' });
    expect(ex('three logo concepts')[0]).toMatchObject({ s: 'confirmed', d: 'concepts' });
  });

  it('marks count ranges Unclear', () => {
    expect(ex('3-4 reels')[0]).toMatchObject({ s: 'unclear', d: 'quantity' });
  });

  it('extracts lengths', () => {
    expect(ex('a 60-second reel')[0]).toMatchObject({ q: '60-second', s: 'confirmed', d: 'length' });
    expect(ex('30-60 seconds')[0]).toMatchObject({ s: 'unclear', d: 'length' });
  });
});

describe('thousands separators', () => {
  it('quotes "1,500 words" whole, not "500 words"', () => {
    expect(ex('5 articles of 1,500 words each')).toContainEqual({ q: '1,500 words', s: 'confirmed', k: 'length', d: 'length' });
  });
});
