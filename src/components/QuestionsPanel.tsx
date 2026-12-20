import type { Question } from '../core/questions.ts';
import { questionsToText } from '../core/format.ts';
import { CopyButton } from './CopyButton.tsx';
import { PriorityTag } from './StatusChip.tsx';
import { SectionTitle } from './ui.tsx';

export function QuestionsPanel({ questions }: { questions: Question[] }) {
  const groups = [
    { key: 'blocker' as const, title: 'Blockers', hint: 'Answer these before quoting a price.' },
    { key: 'nice' as const, title: 'Nice to know', hint: 'Useful, but they will not stop the work.' },
  ];
  if (!questions.length) {
    return <p className="text-sm text-zinc-500">No open questions. Every key decision is settled.</p>;
  }
  let n = 0;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-500">A short, prioritised list to send to the client.</p>
        <CopyButton size="sm" label="Copy questions" getText={() => questionsToText(questions)} />
      </div>
      {groups.map((g) => {
        const list = questions.filter((q) => q.priority === g.key);
        if (!list.length) return null;
        return (
          <section key={g.key}>
            <SectionTitle aside={<span className="text-xs text-zinc-400">{g.hint}</span>}>
              {g.title} ({list.length})
            </SectionTitle>
            <ol className="space-y-2">
              {list.map((q) => (
                <li key={q.id} className="flex gap-3 rounded-xl border border-zinc-900/[0.06] bg-white/60 p-3 dark:border-white/[0.06] dark:bg-white/[0.02]">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-zinc-900/5 text-xs font-semibold tabular-nums dark:bg-white/10">
                    {++n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] leading-relaxed">{q.text}</p>
                    <div className="mt-1.5">
                      <PriorityTag priority={q.priority} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
