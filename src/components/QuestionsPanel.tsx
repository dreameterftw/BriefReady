import { Mail, MessageCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { questionsToEmail, questionsToText, questionsToWhatsApp } from '../core/format.ts';
import type { Question } from '../core/questions.ts';
import { cx } from '../lib/cx.ts';
import { CopyButton } from './CopyButton.tsx';
import { PriorityTag } from './StatusChip.tsx';
import { SectionTitle } from './ui.tsx';

type View = 'list' | 'whatsapp' | 'email';

export function QuestionsPanel({ questions }: { questions: Question[] }) {
  const [view, setView] = useState<View>('list');
  if (!questions.length) {
    return <p className="text-sm text-zinc-500">No open questions. Every key decision is settled.</p>;
  }
  const groups = [
    { key: 'blocker' as const, title: 'Blockers', hint: 'Answer these before quoting a price.' },
    { key: 'nice' as const, title: 'Nice to know', hint: 'Useful, but they will not stop the work.' },
  ];
  let n = 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-zinc-900/[0.04] p-0.5 text-[13px] dark:bg-white/[0.05]" role="group" aria-label="Preview format">
          {(['list', 'whatsapp', 'email'] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cx(
                'rounded-md px-2.5 py-1 font-medium capitalize transition-colors',
                view === v ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
              )}
            >
              {v === 'whatsapp' ? 'WhatsApp' : v}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <CopyButton size="sm" label="Copy as WhatsApp" icon={<MessageCircle className="size-4" aria-hidden />} getText={() => questionsToWhatsApp(questions)} />
          <CopyButton size="sm" label="Copy as Email" icon={<Mail className="size-4" aria-hidden />} getText={() => questionsToEmail(questions)} />
          <CopyButton size="sm" variant="ghost" label="Copy list" getText={() => questionsToText(questions)} />
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {view === 'list' ? (
            <div className="space-y-8">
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
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-zinc-900/5 text-xs font-semibold tabular-nums dark:bg-white/10">{++n}</span>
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
          ) : (
            <pre
              className={cx(
                'rounded-none p-4 font-sans text-[14px] leading-relaxed whitespace-pre-wrap',
                view === 'whatsapp'
                  ? 'max-w-lg bg-[#dcf8c6] text-zinc-900 shadow-sm dark:bg-[#005c4b] dark:text-zinc-50'
                  : 'border border-zinc-900/10 bg-white text-zinc-800 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-200',
              )}
            >
              {view === 'whatsapp' ? questionsToWhatsApp(questions) : questionsToEmail(questions)}
            </pre>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
