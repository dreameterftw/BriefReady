import { DISCLAIMER, TBC, type BriefDraft } from '../core/brief.ts';
import type { Question } from '../core/questions.ts';

/** Only visible when printing (Print / Save as PDF). */
export function PrintBrief({ draft, questions }: { draft: BriefDraft; questions: Question[] }) {
  return (
    <div className="hidden text-[12pt] leading-relaxed text-black print:block">
      <h1 className="text-[20pt] font-bold">Project brief (draft): {draft.projectTypeLabel}</h1>
      <h2 className="mt-6 mb-2 text-[13pt] font-bold">Key decisions</h2>
      <table className="w-full border-collapse">
        <tbody>
          {draft.fields.map((f) => (
            <tr key={f.decisionId} className="border-b border-zinc-300 align-top">
              <td className="w-1/3 py-1.5 pr-3 font-semibold">{f.label}</td>
              <td className="py-1.5">{f.value.trim() ? f.value : <strong>{TBC}</strong>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="mt-6 mb-2 text-[13pt] font-bold">Deliverables checklist</h2>
      <ul>
        {draft.deliverables.filter((d) => d.text.trim()).map((d) => (
          <li key={d.id}>
            {d.checked ? '☑' : '☐'} {d.text}
          </li>
        ))}
        {!draft.deliverables.length && <li>{TBC}</li>}
      </ul>
      {draft.openPoints.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 text-[13pt] font-bold">Open points</h2>
          <ul>
            {draft.openPoints.map((p) => (
              <li key={p.itemId}>
                “{p.quote}”: {p.choice ? `${p.choice} (proposed, to confirm)` : TBC}
              </li>
            ))}
          </ul>
        </>
      )}
      {questions.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 text-[13pt] font-bold">Questions for the client</h2>
          <ol className="list-decimal pl-5">
            {questions.map((q) => (
              <li key={q.id}>{q.text}</li>
            ))}
          </ol>
        </>
      )}
      <p className="mt-8 text-[10pt] italic">{DISCLAIMER.replace(/_/g, '')}</p>
    </div>
  );
}
