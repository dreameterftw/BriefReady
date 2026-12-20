import { PROJECT_TYPE_LABELS } from '../rules/checklists.ts';
import type { Analysis, Item, Priority, ProjectType } from './types.ts';

export const TBC = 'To be confirmed';

export interface Evidence {
  itemId: string;
  quote: string;
}

export interface BriefField {
  decisionId: string;
  label: string;
  priority: Priority;
  /** Confirmed text, or exactly TBC. Users may edit it later. */
  value: string;
  confirmed: boolean;
  evidence: Evidence[];
  /** Quotes of Unclear items related to this field, shown beside "To be confirmed". */
  unclearQuotes: string[];
}

export interface BriefLine {
  itemId: string;
  text: string;
  quote: string;
}

export interface Brief {
  projectType: ProjectType;
  projectTypeLabel: string;
  fields: BriefField[];
  /** Deliverables checklist: Confirmed deliverables and features only. */
  deliverables: BriefLine[];
  /** Other Confirmed facts that answer no checklist decision (dates, exclusions…). */
  otherDetails: BriefLine[];
  /** Unclear points not tied to a checklist decision ("modern"): always TBC. */
  openPoints: (BriefLine & { options: string[] })[];
}

const line = (i: Item): BriefLine => ({ itemId: i.id, text: i.text, quote: i.quote! });

/** Builds the brief from Confirmed items only. Everything else is "To be confirmed". */
export function generateBrief(a: Analysis): Brief {
  const confirmed = a.items.filter((i) => i.status === 'confirmed');
  const unclear = a.items.filter((i) => i.status === 'unclear');
  const listed = new Set<string>();

  const fields = a.checklist.map((d): BriefField => {
    const facts = confirmed.filter((i) => i.decisionId === d.id);
    facts.forEach((f) => listed.add(f.id));
    return {
      decisionId: d.id,
      label: d.label,
      priority: d.priority,
      value: facts.length ? facts.map((f) => f.text).join('; ') : TBC,
      confirmed: facts.length > 0,
      evidence: facts.map((f) => ({ itemId: f.id, quote: f.quote! })),
      unclearQuotes: unclear.filter((u) => u.decisionId === d.id).map((u) => u.quote!),
    };
  });

  const deliverables = confirmed.filter((i) => i.category === 'deliverable' || i.category === 'feature').map(line);
  deliverables.forEach((l) => listed.add(l.itemId));

  return {
    projectType: a.projectType,
    projectTypeLabel: PROJECT_TYPE_LABELS[a.projectType],
    fields,
    deliverables,
    otherDetails: confirmed.filter((i) => !listed.has(i.id)).map(line),
    openPoints: unclear
      .filter((u) => !u.decisionId || !a.checklist.some((d) => d.id === u.decisionId))
      .map((u) => ({ ...line(u), options: u.options ?? [] })),
  };
}

/** Plain-text/Markdown rendering for "Copy all". */
export function briefToMarkdown(b: Brief): string {
  const out: string[] = [`# Project brief (draft): ${b.projectTypeLabel}`, ''];
  out.push('## Key decisions');
  for (const f of b.fields) {
    const extra = !f.confirmed && f.unclearQuotes.length ? ` (client said: ${f.unclearQuotes.map((q) => `"${q}"`).join(', ')})` : '';
    out.push(`- **${f.label}:** ${f.value}${extra}`);
  }
  out.push('', '## Deliverables checklist');
  if (b.deliverables.length) b.deliverables.forEach((d) => out.push(`- [ ] ${d.text}`));
  else out.push(`- ${TBC}`);
  if (b.otherDetails.length) {
    out.push('', '## Other confirmed details');
    b.otherDetails.forEach((d) => out.push(`- ${d.text}`));
  }
  if (b.openPoints.length) {
    out.push('', '## Open points');
    b.openPoints.forEach((p) => out.push(`- "${p.quote}": ${TBC}`));
  }
  out.push('', '_Draft aid, not a contract or legal advice._');
  return out.join('\n');
}
