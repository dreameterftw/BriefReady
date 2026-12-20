import { PROJECT_TYPE_LABELS } from '../rules/checklists.ts';
import type { Analysis, Item, Priority, ProjectType } from './types.ts';

export const TBC = 'To be confirmed';

export interface Evidence {
  itemId: string;
  quote: string;
  fromReply?: boolean;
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
  const unclear = a.items.filter((i) => i.status === 'unclear' && !i.resolvedBy);
  const listed = new Set<string>();

  const fields = a.checklist.map((d): BriefField => {
    // New scope from a reply is not silently merged into agreed fields; it is listed separately.
    const facts = confirmed.filter((i) => i.decisionId === d.id && !i.newScope);
    facts.forEach((f) => listed.add(f.id));
    return {
      decisionId: d.id,
      label: d.label,
      priority: d.priority,
      value: facts.length ? facts.map((f) => f.text).join('; ') : TBC,
      confirmed: facts.length > 0,
      evidence: facts.map((f) => ({ itemId: f.id, quote: f.quote!, fromReply: f.source === 'reply' || undefined })),
      unclearQuotes: unclear.filter((u) => u.decisionId === d.id).map((u) => u.quote!),
    };
  });

  const deliverables = confirmed
    .filter((i) => i.category === 'deliverable' || i.category === 'feature')
    .map((i) => ({ ...line(i), text: i.newScope ? `${i.text} (new scope: agree price and timeline)` : i.text }));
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

// ---------------------------------------------------------------- editable draft

export type FieldOrigin = 'request' | 'reply' | 'user' | 'tbc';

export interface DraftField {
  decisionId: string;
  label: string;
  priority: Priority;
  /** Empty string means "To be confirmed". */
  value: string;
  origin: FieldOrigin;
  evidence: Evidence[];
  unclearQuotes: string[];
}

export interface DraftLine {
  id: string;
  text: string;
  quote: string | null;
  checked: boolean;
  origin: 'request' | 'reply' | 'user';
}

export interface BriefDraft {
  projectTypeLabel: string;
  fields: DraftField[];
  deliverables: DraftLine[];
  otherDetails: BriefLine[];
  openPoints: (BriefLine & { options: string[]; choice?: string })[];
}

export function toDraft(b: Brief): BriefDraft {
  return {
    projectTypeLabel: b.projectTypeLabel,
    fields: b.fields.map((f) => ({
      decisionId: f.decisionId,
      label: f.label,
      priority: f.priority,
      value: f.confirmed ? f.value : '',
      origin: !f.confirmed ? 'tbc' : f.evidence.every((e) => e.fromReply) ? 'reply' : 'request',
      evidence: f.evidence,
      unclearQuotes: f.unclearQuotes,
    })),
    deliverables: b.deliverables.map((d) => ({ id: d.itemId, text: d.text, quote: d.quote, checked: false, origin: 'request' })),
    otherDetails: b.otherDetails,
    openPoints: b.openPoints,
  };
}

export const blockersOpen = (d: BriefDraft) => d.fields.filter((f) => f.priority === 'blocker' && !f.value.trim()).length;

/** Plain-text/Markdown rendering for copying. */
export function draftToMarkdown(d: BriefDraft, opts: { footer?: boolean } = {}): string {
  const out: string[] = [`# Project brief (draft): ${d.projectTypeLabel}`, ''];
  out.push('## Key decisions');
  for (const f of d.fields) {
    const v = f.value.trim();
    const extra = !v && f.unclearQuotes.length ? ` (client said: ${f.unclearQuotes.map((q) => `"${q}"`).join(', ')})` : '';
    out.push(`- **${f.label}:** ${v || TBC}${extra}`);
  }
  out.push('', '## Deliverables checklist');
  const lines = d.deliverables.filter((l) => l.text.trim());
  if (lines.length) lines.forEach((l) => out.push(`- [${l.checked ? 'x' : ' '}] ${l.text.trim()}`));
  else out.push(`- ${TBC}`);
  if (d.otherDetails.length) {
    out.push('', '## Other confirmed details');
    d.otherDetails.forEach((l) => out.push(`- ${l.text}`));
  }
  if (d.openPoints.length) {
    out.push('', '## Open points');
    d.openPoints.forEach((p) => out.push(`- "${p.quote}": ${p.choice ? `${p.choice} (proposed, to confirm)` : TBC}`));
  }
  if (opts.footer !== false) out.push('', DISCLAIMER);
  return out.join('\n');
}

export const DISCLAIMER = '_Draft aid, not a contract or legal advice._';

export const briefToMarkdown = (b: Brief) => draftToMarkdown(toDraft(b));
