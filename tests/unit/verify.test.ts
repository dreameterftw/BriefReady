import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { numbersSupported, quoteInvariantHolds } from '../../src/core/verify.ts';

const SRC = 'Hi! Need a website for my bakery with a contact form. Budget ₹20,000. Make it modern.';
const ai = (...items: unknown[]) => ({ items });
const byText = (a: ReturnType<typeof analyze>, text: string) => a.items.find((i) => i.text === text);

describe('verifier: quotes', () => {
  it('keeps a valid quote and re-slices it from the original text', () => {
    const a = analyze(SRC, { ai: ai({ category: 'deliverable', text: 'Bakery website', status: 'confirmed', quote: 'WEBSITE  for my bakery' }) });
    const it = byText(a, 'Bakery website')!;
    expect(it.status).toBe('confirmed');
    expect(it.quote).toBe('website for my bakery');
  });

  it('rejects a Confirmed item whose quote is not in the request', () => {
    const a = analyze(SRC, { ai: ai({ category: 'feature', text: 'Online ordering', status: 'confirmed', quote: 'online ordering system' }) });
    expect(byText(a, 'Online ordering')).toBeUndefined();
    expect(a.rejected).toEqual([expect.objectContaining({ reason: 'quote_not_found' })]);
  });

  it('rejects Confirmed and Unclear items with empty quotes', () => {
    const a = analyze(SRC, {
      ai: ai(
        { category: 'feature', text: 'Gallery', status: 'confirmed', quote: '' },
        { category: 'other', text: 'Style', status: 'unclear', quote: null },
      ),
    });
    expect(byText(a, 'Gallery')).toBeUndefined();
    expect(byText(a, 'Style')).toBeUndefined();
    expect(a.rejected.map((r) => r.reason)).toEqual(['empty_quote', 'empty_quote']);
  });

  it('a rejected Confirmed claim leaves its decision Missing', () => {
    const a = analyze('Need a website with a contact form.', {
      ai: ai({ category: 'date', text: 'Deadline 1 May', status: 'confirmed', quote: 'by 1 May', decision: 'deadline' }),
    });
    expect(a.items.find((i) => i.decisionId === 'deadline')!.status).toBe('missing');
  });

  it('replaces wording that contains numbers not in the quote', () => {
    const a = analyze(SRC, { ai: ai({ category: 'budget', text: 'Budget ₹25,000', status: 'confirmed', quote: 'Budget ₹20,000', decision: 'budget' }) });
    const it = a.items.find((i) => i.source === 'ai')!;
    expect(it.text).toBe('Budget ₹20,000');
    expect(it.note).toMatch(/numbers not in the request/);
  });

  it('drops schema-invalid items individually and survives garbage input', () => {
    const a = analyze(SRC, { ai: ai({ status: 'confirmed' }, 42, { category: 'feature', text: 'Contact form', status: 'CONFIRMED', quote: 'contact form' }) });
    expect(a.rejected.filter((r) => r.reason === 'schema')).toHaveLength(2);
    expect(a.items.some((i) => i.source === 'ai' && i.status === 'confirmed')).toBe(true);
    for (const garbage of [null, 'oops', { items: 'nope' }, { foo: [] }]) {
      expect(() => analyze(SRC, { ai: garbage })).not.toThrow();
    }
  });
});

describe('verifier: rules win', () => {
  it('downgrades an AI Confirmed item that contains a vague term', () => {
    const a = analyze(SRC, { ai: ai({ category: 'constraint', text: 'Modern design', status: 'confirmed', quote: 'Make it modern' }) });
    const it = byText(a, 'Modern design')!;
    expect(it.status).toBe('unclear');
    expect(it.termId).toBe('modern');
    expect(it.options!.length).toBeGreaterThanOrEqual(2);
  });

  it('downgrades an AI Confirmed range budget', () => {
    const src = 'Website for my shop, budget is 10-15k, need a gallery.';
    const a = analyze(src, { ai: ai({ category: 'budget', text: 'Budget 10-15k', status: 'confirmed', quote: 'budget is 10-15k', decision: 'budget' }) });
    expect(byText(a, 'Budget 10-15k')!.status).toBe('unclear');
    expect(a.items.find((i) => i.id === 'missing-budget')).toBeDefined();
  });

  it('merges a rule item into the matching AI item instead of duplicating it', () => {
    const a = analyze(SRC, { ai: ai({ category: 'feature', text: 'Contact form for enquiries', status: 'confirmed', quote: 'a contact form', decision: 'features' }) });
    expect(a.items.filter((i) => i.quote?.toLowerCase().includes('contact form'))).toHaveLength(1);
  });

  it('ignores AI decision ids that are not in the checklist', () => {
    const a = analyze(SRC, { ai: ai({ category: 'feature', text: 'For a bakery', status: 'confirmed', quote: 'for my bakery', decision: 'made_up' }) });
    expect(a.items.find((i) => i.source === 'ai')!.decisionId).toBeUndefined();
  });

  it('AI Missing items for checklist decisions do not duplicate the checklist', () => {
    const a = analyze(SRC, { ai: ai({ category: 'date', text: 'Deadline', status: 'missing', decision: 'deadline' }) });
    expect(a.items.filter((i) => i.decisionId === 'deadline')).toHaveLength(1);
  });
});

describe('verifier: the brief example', () => {
  const a = analyze('Build a modern website quickly.');

  it('"modern" and "quickly" are Unclear with quotes', () => {
    const unclear = a.items.filter((i) => i.status === 'unclear').map((i) => i.quote);
    expect(unclear).toEqual(['modern', 'quickly']);
  });

  it('pages, features, content owner, deadline, revisions, budget and definition of done are Missing', () => {
    const missing = a.items.filter((i) => i.status === 'missing').map((i) => i.decisionId);
    expect(missing).toEqual(
      expect.arrayContaining(['pages', 'features', 'content_owner', 'deadline', 'revisions', 'budget', 'definition_of_done']),
    );
  });

  it('the Missing deadline points to "quickly"', () => {
    const deadline = a.items.find((i) => i.id === 'missing-deadline')!;
    const related = a.items.find((i) => i.id === deadline.relatedIds![0]);
    expect(related!.quote).toBe('quickly');
  });

  it('is flagged as too little to review', () => {
    expect(a.tooShort).toBe(true);
  });
});

describe('invariants', () => {
  const samples = [
    'Build a modern website quickly.',
    SRC,
    'Need an app like Zomato, android and ios, budget 2-3 lakh, launch by next month. No login needed!',
    'Logo chahiye, 3 concepts, files PNG and SVG, kal tak. Budget Rs 5000/-',
    'Edit 10 reels of 30-60 seconds for Instagram. I will send the footage weekly.',
  ];
  it.each(samples)('every quote is exact and Missing has none: %s', (s) => {
    const a = analyze(s, { ai: ai({ category: 'other', text: 'x', status: 'confirmed', quote: s.slice(0, 12) }) });
    expect(quoteInvariantHolds(s, a.items)).toBe(true);
  });

  it('numbersSupported compares digits ignoring thousands separators', () => {
    expect(numbersSupported('Budget 20000', 'budget ₹20,000')).toBe(true);
    expect(numbersSupported('5 pages', 'five pages')).toBe(false);
    expect(numbersSupported('Contact form', 'contact form')).toBe(true);
  });
});

describe('verifier: value-type decisions need the value in the quote', () => {
  it('"website for my gym" cannot settle Pages; "quote a fixed price" cannot settle Budget', () => {
    const src = 'Need a website for my gym. Please quote a fixed price. We need 4 pages.';
    const a = analyze(src, {
      ai: ai(
        { category: 'deliverable', text: 'Gym website', status: 'confirmed', quote: 'website for my gym', decision: 'pages' },
        { category: 'budget', text: 'Fixed price', status: 'confirmed', quote: 'quote a fixed price', decision: 'budget' },
      ),
    });
    expect(byText(a, 'Gym website')!.decisionId).toBeUndefined();
    expect(byText(a, 'Fixed price')!.decisionId).toBeUndefined();
    expect(a.items.find((i) => i.id === 'missing-budget')).toBeDefined();
    expect(a.items.find((i) => i.id === 'missing-pages')).toBeUndefined(); // "4 pages" (rules) still settles it
  });
});
