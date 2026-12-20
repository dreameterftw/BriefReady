import { DISCLAIMER, draftToMarkdown, type BriefDraft } from './brief.ts';
import type { Question } from './questions.ts';

export function questionsToText(qs: Question[]): string {
  return qs.map((q, i) => `${i + 1}. ${q.text}`).join('\n');
}

export function allToText(d: BriefDraft, qs: Question[]): string {
  const parts = [draftToMarkdown(d, { footer: false })];
  if (qs.length) parts.push(`## Questions for the client\n${questionsToText(qs)}`);
  parts.push(DISCLAIMER);
  return parts.join('\n\n');
}
