import { runRules } from '../rules/index.ts';
import { normalizeText } from './normalize.ts';
import type { Analysis, Decision, Item, Rejection } from './types.ts';
import { verify } from './verify.ts';

/**
 * Verify a client reply exactly like the request: quotes must come from the reply text.
 * Returned items carry source "reply" and the reply index their span points into.
 */
export function analyzeReply(reply: string, index: number, checklist: Decision[], ai?: unknown): { items: Item[]; rejected: Rejection[] } {
  const { items, rejected } = verify({ source: reply, ai: ai ?? { items: [] }, ruleItems: runRules(reply, checklist), checklist });
  return {
    items: items
      .filter((i) => i.status !== 'missing')
      .map((i) => ({ ...i, id: `reply${index}-${i.id}`, source: 'reply' as const, replyIndex: index })),
    rejected,
  };
}

const key = (s: string) => normalizeText(s.replace(/^(maybe|not needed):\s*/i, ''));

/**
 * Fold verified reply items into the request analysis:
 * - a Confirmed reply item settles its decision: the Missing item goes, related Unclear items are marked resolved;
 * - a hedged request item ("Maybe: blog") is resolved when the reply confirms the same thing;
 * - a Confirmed deliverable/feature that answers no open question and was not in the request is New scope.
 */
export function withReplies(base: Analysis, replies: Item[][]): Analysis {
  const replyItems = replies.flat();
  const settledBy = new Map<string, string>();
  for (const it of replyItems) {
    if (it.status === 'confirmed' && it.decisionId && !settledBy.has(it.decisionId)) settledBy.set(it.decisionId, it.id);
  }
  const confirmedReplyKeys = new Map(replyItems.filter((i) => i.status === 'confirmed').map((i) => [key(i.text), i.id]));
  const openBefore = new Set(base.items.filter((i) => i.status === 'missing' && i.decisionId).map((i) => i.decisionId!));
  const baseKeys = new Set(base.items.filter((i) => i.status !== 'missing').flatMap((i) => [key(i.text), key(i.quote ?? '')]));

  const reply = replyItems.map((i): Item => {
    const scopeLike = i.status === 'confirmed' && (i.category === 'feature' || i.category === 'deliverable');
    const answersOpenQuestion = !!i.decisionId && openBefore.has(i.decisionId);
    const known = baseKeys.has(key(i.text)) || baseKeys.has(key(i.quote ?? ''));
    return scopeLike && !answersOpenQuestion && !known ? { ...i, newScope: true } : i;
  });

  const kept: Item[] = [];
  const missing: Item[] = [];
  for (const i of base.items) {
    if (i.status === 'missing') {
      if (i.decisionId && settledBy.has(i.decisionId)) continue;
      const related = reply.filter((r) => r.status === 'unclear' && r.decisionId === i.decisionId).map((r) => r.id);
      missing.push(related.length ? { ...i, relatedIds: [...(i.relatedIds ?? []), ...related] } : i);
    } else if (i.status === 'unclear') {
      const by = (i.decisionId && settledBy.get(i.decisionId)) || confirmedReplyKeys.get(key(i.text));
      kept.push(by ? { ...i, resolvedBy: by } : i);
    } else {
      kept.push(i);
    }
  }
  return { ...base, items: [...kept, ...reply, ...missing] };
}

/** A polite note for scope that appeared in the reply (copy-ready). */
export function changeRequestNote(newScope: Item[]): string {
  const lines = newScope.map((i) => `- ${i.text}`);
  return [
    'Hi! Thanks for the update.',
    '',
    'A few things in your message were not part of the original request:',
    ...lines,
    '',
    'Happy to add them. Because they change the scope, I will send an updated quote and timeline before starting on them. Does that work for you?',
  ].join('\n');
}
