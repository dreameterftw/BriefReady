import type { Analysis, Item, Priority } from './types.ts';

export interface Question {
  id: string;
  text: string;
  priority: Priority;
  decisionId?: string;
  /** Items this question would resolve. */
  itemIds: string[];
}

export interface QuestionOptions {
  /** Decisions the user already filled in themselves; no need to ask. */
  filledDecisionIds?: ReadonlySet<string>;
  maxNice?: number;
  /** Options the user picked for Unclear items (itemId → option): ask the client to confirm instead. */
  choices?: Readonly<Record<string, string>>;
}

const quoteList = (qs: string[]) => qs.map((q) => `"${q}"`).join(' and ');

/**
 * A short, prioritised list: one question per open checklist decision (merged with any
 * vague words that hint at it), then questions about other vague phrases.
 */
export function generateQuestions(a: Analysis, opts: QuestionOptions = {}): Question[] {
  const filled = opts.filledDecisionIds ?? new Set<string>();
  const byId = new Map(a.items.map((i) => [i.id, i]));
  const covered = new Set<string>();
  const out: Question[] = [];

  for (const m of a.items.filter((i) => i.status === 'missing')) {
    if (m.decisionId && filled.has(m.decisionId)) continue;
    const decision = a.checklist.find((d) => d.id === m.decisionId);
    const related = (m.relatedIds ?? []).map((id) => byId.get(id)).filter((i): i is Item => !!i);
    related.forEach((r) => covered.add(r.id));
    const base = decision?.question ?? `Could you tell me more about: ${m.text}?`;
    out.push({
      id: `q-${m.id}`,
      text: related.length ? `You mentioned ${quoteList(related.map((r) => r.quote!))}. ${base}` : base,
      priority: m.priority ?? 'nice',
      decisionId: m.decisionId,
      itemIds: [m.id, ...related.map((r) => r.id)],
    });
  }

  for (const u of a.items.filter((i) => i.status === 'unclear' && !i.resolvedBy && !covered.has(i.id))) {
    if (u.decisionId && filled.has(u.decisionId)) continue;
    const pick = opts.choices?.[u.id];
    const ask = pick
      ? ` Shall we go with: ${pick}?`
      : u.options?.length
        ? ` Which fits best: ${u.options.join('; ')}?`
        : ' Could you be more specific?';
    out.push({
      id: `q-${u.id}`,
      text: `You wrote "${u.quote}".${ask}`,
      priority: 'nice',
      decisionId: u.decisionId,
      itemIds: [u.id],
    });
  }

  const blockers = out.filter((q) => q.priority === 'blocker');
  const nice = out.filter((q) => q.priority === 'nice').slice(0, opts.maxNice ?? 6);
  return [...blockers, ...nice];
}
