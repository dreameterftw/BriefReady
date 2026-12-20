import type { Category, Decision, Item } from '../core/types.ts';
import { extractAll, type ExtractionKind } from './extract.ts';
import { findDeliverables, findFeatures, findSignals, polarityAt, type PhraseHit } from './detect.ts';
import { clauseAfter } from './regex.ts';
import { findVagueTerms } from './lexicon.ts';
import { pickNonOverlapping, type Hit } from './regex.ts';

export { LEXICON, TERM_BY_ID, findVagueTerms } from './lexicon.ts';
export { extractAll } from './extract.ts';
export { detectProjectType } from './detect.ts';
export { CHECKLISTS, PROJECT_TYPE_LABELS, getChecklist } from './checklists.ts';

/** Capitalise for display, but leave brand-style casing alone (iOS, eBay). */
const cap = (s: string) => (/^[a-z][A-Z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));

const KIND_CATEGORY: Record<ExtractionKind, Category> = {
  date: 'date',
  relative_date: 'date',
  duration: 'date',
  money: 'budget',
  quantity: 'constraint',
  length: 'constraint',
};
const DELIVERABLE_DECISIONS = new Set(['pages', 'quantity', 'concepts']);

const HEDGE_OPTIONS = ['Include it', 'Leave it out', 'Quote it as an optional extra'];

/**
 * Deterministic pass over the request. Produces Confirmed and Unclear items with exact
 * quotes. Missing items are added later by the verifier from the checklist.
 */
export function runRules(source: string, checklist: Decision[]): Item[] {
  const inChecklist = new Set(checklist.map((d) => d.id));
  const decision = (id: string | undefined) => (id && inChecklist.has(id) ? id : undefined);
  const slice = (s: number, e: number) => source.slice(s, e);
  const items: Item[] = [];

  type Cand =
    | { t: 'x'; x: ReturnType<typeof extractAll>[number] }
    | { t: 'd' | 'f'; p: PhraseHit }
    | { t: 'v'; v: ReturnType<typeof findVagueTerms>[number] };
  const picked = pickNonOverlapping<Cand>([
    extractAll(source).map((x): Hit<Cand> => ({ span: x.span, value: { t: 'x', x } })),
    findDeliverables(source).map((p): Hit<Cand> => ({ span: p.span, value: { t: 'd', p } })),
    findFeatures(source).map((p): Hit<Cand> => ({ span: p.span, value: { t: 'f', p } })),
    findVagueTerms(source).map((v): Hit<Cand> => ({ span: v.span, value: { t: 'v', v } })),
  ]);

  const seenPhrases = new Set<string>();
  for (const { span, value: c } of picked) {
    const quote = slice(span.start, span.end);
    if (c.t === 'x') {
      const dec = decision(c.x.decisionHint);
      items.push({
        id: `r-${c.x.kind}-${span.start}`,
        category: dec && DELIVERABLE_DECISIONS.has(dec) ? 'deliverable' : KIND_CATEGORY[c.x.kind],
        text: cap(quote),
        status: c.x.status,
        quote,
        span,
        source: 'rules',
        decisionId: dec,
        options: c.x.options,
        note: c.x.note,
      });
    } else if (c.t === 'v') {
      const dec = c.v.term.relatesTo?.map(decision).find(Boolean);
      items.push({
        id: `r-term-${span.start}`,
        category: dec === 'deadline' ? 'date' : dec === 'budget' ? 'budget' : 'other',
        text: cap(quote),
        status: 'unclear',
        quote,
        span,
        source: 'rules',
        decisionId: dec,
        termId: c.v.term.id,
        options: c.v.term.options,
        note: c.v.term.why,
      });
    } else {
      const isDeliverable = c.t === 'd';
      const key = `${c.t}:${quote.toLowerCase()}`;
      const pol = polarityAt(source, span);
      if (pol.kind === 'plain') {
        if (seenPhrases.has(key)) continue;
        seenPhrases.add(key);
        items.push({
          id: `r-${isDeliverable ? 'deliv' : 'feat'}-${span.start}`,
          category: isDeliverable ? 'deliverable' : 'feature',
          text: cap(quote),
          status: 'confirmed',
          quote,
          span,
          source: 'rules',
          decisionId: decision(isDeliverable ? 'deliverables' : 'features'),
        });
      } else {
        const deferredAfter = pol.kind === 'hedged' && pol.start === span.start;
        const tail = deferredAfter ? (clauseAfter(source, span.end, 20).match(/^\s*\S+(?:\s+m\S*)?/)?.[0] ?? '') : '';
        const s = { start: pol.start, end: span.end + tail.length };
        const q = slice(s.start, s.end);
        items.push(
          pol.kind === 'negated'
            ? { id: `r-not-${s.start}`, category: 'constraint', text: `Not needed: ${quote}`, status: 'confirmed', quote: q, span: s, source: 'rules' }
            : {
                id: `r-maybe-${s.start}`,
                category: isDeliverable ? 'deliverable' : 'feature',
                text: `Maybe: ${quote}`,
                status: 'unclear',
                quote: q,
                span: s,
                source: 'rules',
                options: HEDGE_OPTIONS,
                note: 'Mentioned as a possibility, not a requirement.',
              },
        );
      }
    }
  }

  for (const sig of findSignals(source)) {
    const dec = decision(sig.decision);
    if (!dec) continue; // a signal only means something for its own decision
    const quote = slice(sig.span.start, sig.span.end);
    const d = checklist.find((x) => x.id === dec)!;
    const pol = polarityAt(source, sig.span);
    if (pol.kind !== 'plain') {
      // A hedged/deferred/negated signal does not settle its decision.
      const s = { start: Math.min(pol.start, sig.span.start), end: sig.span.end };
      const after = clauseAfter(source, sig.span.end, 20).match(/^\s*\S+(?:\s+m\S*)?/)?.[0] ?? '';
      const end = pol.kind === 'hedged' && pol.start >= sig.span.start ? sig.span.end + after.length : s.end;
      items.push({
        id: `r-sig-${dec}-${s.start}`,
        category: d.category,
        text: `${pol.kind === 'negated' ? 'Not: ' : 'Not settled: '}${quote}`,
        status: 'unclear',
        quote: slice(s.start, end),
        span: { start: s.start, end },
        source: 'rules',
        decisionId: dec,
        options: HEDGE_OPTIONS,
        note: pol.kind === 'negated' ? 'Mentioned with a negation.' : 'Mentioned as possible or for later, not as a requirement.',
      });
      continue;
    }
    items.push({
      id: `r-sig-${dec}-${sig.span.start}`,
      category: d.category,
      text: sig.text || cap(quote),
      status: 'confirmed',
      quote,
      span: sig.span,
      source: 'rules',
      decisionId: dec,
    });
  }

  return items.sort((a, b) => a.span!.start - b.span!.start);
}
