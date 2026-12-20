import { z } from 'zod';
import { CATEGORIES, type Category } from './types.ts';

/**
 * Shape the AI proposer must return. Deliberately lenient on casing and category
 * spelling (models drift); strict on everything the verifier relies on.
 */
const STATUS = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.enum(['confirmed', 'unclear', 'missing']),
);

export const AiItemSchema = z.object({
  id: z.string().optional(),
  category: z.string().default('other'),
  text: z.string().trim().min(1).max(300),
  status: STATUS,
  quote: z.string().max(500).nullable().optional(),
  /** Optional checklist decision id (provided to the model in the prompt). */
  decision: z.string().nullable().optional(),
});
export type AiItem = z.infer<typeof AiItemSchema>;

export const AiResponseSchema = z.object({
  items: z.array(z.unknown()).max(80),
});

const CATEGORY_ALIASES: Record<string, Category> = {
  deliverables: 'deliverable',
  features: 'feature',
  constraints: 'constraint',
  dates: 'date',
  deadline: 'date',
  timeline: 'date',
  budgets: 'budget',
  price: 'budget',
  responsibilities: 'responsibility',
  owner: 'responsibility',
};

export function toCategory(raw: string): Category {
  const c = raw.trim().toLowerCase();
  if ((CATEGORIES as readonly string[]).includes(c)) return c as Category;
  return CATEGORY_ALIASES[c] ?? 'other';
}
