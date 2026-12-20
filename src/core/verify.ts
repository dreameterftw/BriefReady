import { AiItemSchema, AiResponseSchema, toCategory } from './schema.ts';
import { contains, findQuote, normalize, overlaps } from './normalize.ts';
import type { Decision, Item, Rejection } from './types.ts';
import { extractAll } from '../rules/extract.ts';

/**
 * The verifier: the only path by which anything becomes an Item.
 *
 * 1. AI proposals are schema-checked one by one (a bad item never sinks the rest).
 * 2. Every Confirmed/Unclear proposal must quote the request exactly (after normalising
 *    whitespace, case and typographic quotes). If it doesn't, it is rejected. It cannot
 *    survive as Unclear, because Unclear also requires a real quote. Its decision then
 *    shows as Missing.
 * 3. The stored quote is always re-sliced from the original text, so it is exact by construction.
 * 4. Rule flags win: a Confirmed proposal overlapping a rule-flagged vague/ambiguous phrase
 *    becomes Unclear.
 * 5. Any checklist decision without a Confirmed item becomes a Missing item.
 */
export interface VerifyInput {
  source: string;
  ai: unknown;
  ruleItems: Item[];
  checklist: Decision[];
}

export interface VerifyOutput {
  items: Item[];
  rejected: Rejection[];
  /** False when the AI envelope itself was not `{ items: [...] }`. */
  schemaValid: boolean;
}

const digitsIn = (s: string) => (s.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []);

/** Every number in the AI's wording must appear in its quote (guards against invented figures). */
export function numbersSupported(text: string, quote: string): boolean {
  const inQuote = new Set(digitsIn(quote));
  return digitsIn(text).every((n) => inQuote.has(n));
}

const NUMBER = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|single)\b/i;

/**
 * Value-type decisions are only settled by a quote that contains the value itself:
 * "website for my gym" cannot settle Pages, "quote a fixed price" cannot settle Budget.
 */
export function quoteCanSettle(decisionId: string, quote: string): boolean {
  const kinds = () => extractAll(quote).map((x) => x.kind);
  switch (decisionId) {
    case 'deadline':
      return kinds().some((k) => k === 'date' || k === 'duration' || k === 'relative_date');
    case 'budget':
      return kinds().includes('money') || /\d/.test(quote);
    case 'pages':
    case 'quantity':
    case 'concepts':
    case 'revisions':
    case 'length':
      return NUMBER.test(quote);
    default:
      return true;
  }
}

export function verify({ source, ai, ruleItems, checklist }: VerifyInput): VerifyOutput {
  const ns = normalize(source);
  const decisionIds = new Set(checklist.map((d) => d.id));
  const rejected: Rejection[] = [];
  const aiItems: Item[] = [];
  const extraMissing: Item[] = [];

  const envelope = AiResponseSchema.safeParse(ai);
  const rawItems = envelope.success ? envelope.data.items : [];

  rawItems.forEach((raw, i) => {
    const parsed = AiItemSchema.safeParse(raw);
    if (!parsed.success) {
      rejected.push({ reason: 'schema', raw });
      return;
    }
    const a = parsed.data;
    const decisionId = a.decision && decisionIds.has(a.decision) ? a.decision : undefined;
    const category = toCategory(a.category);

    if (a.status === 'missing') {
      if (decisionId) return; // the checklist owns its decisions
      extraMissing.push({ id: `ai-missing-${i}`, category, text: a.text, status: 'missing', quote: null, span: null, source: 'ai', priority: 'nice' });
      return;
    }
    if (!a.quote || !a.quote.trim()) {
      rejected.push({ reason: 'empty_quote', raw });
      return;
    }
    const span = findQuote(source, a.quote, ns);
    if (!span) {
      rejected.push({ reason: 'quote_not_found', raw });
      return;
    }
    if (aiItems.some((x) => x.span!.start === span.start && x.span!.end === span.end && x.status === a.status)) {
      rejected.push({ reason: 'duplicate', raw });
      return;
    }
    const quote = source.slice(span.start, span.end);
    const settles = !decisionId || a.status !== 'confirmed' || quoteCanSettle(decisionId, quote);
    const keepText = a.status !== 'confirmed' || numbersSupported(a.text, quote);
    aiItems.push({
      id: `ai-${i}`,
      category,
      text: keepText ? a.text : quote,
      status: a.status,
      quote,
      span,
      source: 'ai',
      decisionId: settles ? decisionId : undefined,
      note: !keepText
        ? 'Wording replaced by the exact quote: the proposal contained numbers not in the request.'
        : !settles
          ? 'Stated, but the quote has no concrete value, so it does not settle a checklist decision.'
          : undefined,
    });
  });

  // Rules win: vague or ambiguous phrases cannot sit inside a Confirmed item.
  const ruleFlags = ruleItems.filter((r) => r.status === 'unclear' && r.span);
  for (const it of aiItems) {
    if (it.status !== 'confirmed') continue;
    const flag = ruleFlags.find((r) => overlaps(r.span!, it.span!));
    if (!flag) continue;
    it.status = 'unclear';
    it.note = `"${flag.quote}" is unclear${flag.note ? `: ${flag.note}` : '.'}`;
    it.options ??= flag.options;
    it.termId ??= flag.termId;
  }

  // Merge rule items: fold into an overlapping AI item when they describe the same thing.
  const merged: Item[] = [...aiItems];
  for (const r of ruleItems) {
    if (r.termId) {
      const host = aiItems.find(
        (a) => a.status === 'unclear' && contains(a.span!, r.span!) && (!a.termId || a.termId === r.termId),
      );
      if (host) {
        host.termId = r.termId;
        host.options ??= r.options;
        host.note ??= r.note;
        host.decisionId ??= r.decisionId;
        continue;
      }
    } else {
      const twin = aiItems.find(
        (a) =>
          overlaps(a.span!, r.span!) &&
          (a.decisionId && r.decisionId ? a.decisionId === r.decisionId : a.category === r.category),
      );
      if (twin) {
        if (r.status === 'unclear' && twin.status === 'confirmed') twin.status = 'unclear';
        twin.decisionId ??= r.decisionId;
        twin.options ??= r.options;
        continue;
      }
    }
    merged.push({ ...r });
  }

  const settled = new Set(merged.filter((i) => i.status === 'confirmed' && i.decisionId).map((i) => i.decisionId!));
  const missing: Item[] = checklist
    .filter((d) => !settled.has(d.id))
    .map((d) => ({
      id: `missing-${d.id}`,
      category: d.category,
      text: d.label,
      status: 'missing',
      quote: null,
      span: null,
      source: 'rules',
      decisionId: d.id,
      priority: d.priority,
      relatedIds: merged.filter((i) => i.status === 'unclear' && i.decisionId === d.id).map((i) => i.id),
    }));
  missing.sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'blocker' ? -1 : 1));

  merged.sort((a, b) => a.span!.start - b.span!.start || a.span!.end - b.span!.end);
  return { items: [...merged, ...missing, ...extraMissing], rejected, schemaValid: envelope.success };
}

/** Invariant used by tests and the metrics script: quotes are exact, Missing has none. */
export function quoteInvariantHolds(source: string, items: Item[]): boolean {
  return items.every((i) =>
    i.status === 'missing'
      ? i.quote === null && i.span === null
      : !!i.span && !!i.quote && source.slice(i.span.start, i.span.end) === i.quote,
  );
}
