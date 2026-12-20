import { DISCLAIMER, draftToMarkdown, type BriefDraft } from './brief.ts';
import type { Question } from './questions.ts';

const split = (qs: Question[]) => ({
  blockers: qs.filter((q) => q.priority === 'blocker'),
  nice: qs.filter((q) => q.priority === 'nice'),
});

export function questionsToText(qs: Question[]): string {
  return qs.map((q, i) => `${i + 1}. ${q.text}`).join('\n');
}

/** WhatsApp: short, *bold* headings (WhatsApp markup), numbered. */
export function questionsToWhatsApp(qs: Question[]): string {
  const { blockers, nice } = split(qs);
  const out = ['Hi! Thanks for the details. A few quick questions before I share a quote and timeline:'];
  let n = 0;
  if (blockers.length) out.push('', '*Need these first*', ...blockers.map((q) => `${++n}. ${q.text}`));
  if (nice.length) out.push('', '*Good to know*', ...nice.map((q) => `${++n}. ${q.text}`));
  out.push('', 'Thank you!');
  return out.join('\n');
}

/** Email: subject line, greeting, grouped numbered questions, sign-off. */
export function questionsToEmail(qs: Question[]): string {
  const { blockers, nice } = split(qs);
  const out = ['Subject: A few questions about your project', '', 'Hi,', '', 'Thank you for reaching out. Before I can confirm a quote and timeline, could you help me with the points below?'];
  let n = 0;
  if (blockers.length) out.push('', 'Needed before we start:', ...blockers.map((q) => `${++n}. ${q.text}`));
  if (nice.length) out.push('', 'Also helpful:', ...nice.map((q) => `${++n}. ${q.text}`));
  out.push('', 'Short answers are perfectly fine.', '', 'Best regards,');
  return out.join('\n');
}

export function allToText(d: BriefDraft, qs: Question[]): string {
  const parts = [draftToMarkdown(d, { footer: false })];
  if (qs.length) parts.push(`## Questions for the client\n${questionsToText(qs)}`);
  parts.push(DISCLAIMER);
  return parts.join('\n\n');
}
