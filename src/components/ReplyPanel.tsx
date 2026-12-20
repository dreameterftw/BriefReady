import { CornerDownLeft, Loader2, MessageSquareReply, Sparkles, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { MAX_INPUT_CHARS } from '../core/limits.ts';
import { changeRequestNote } from '../core/reply.ts';
import type { Item } from '../core/types.ts';
import { EASE } from '../lib/motion.ts';
import { SAMPLES } from '../samples.ts';
import type { Session } from '../state/useSession.ts';
import { CopyButton } from './CopyButton.tsx';
import { Button, SectionTitle } from './ui.tsx';

export function ReplyPanel({ s, onShowBrief }: { s: Session; onShowBrief: () => void }) {
  const [text, setText] = useState('');
  const items = s.analysis?.items ?? [];
  const sample = SAMPLES.find((x) => x.text === s.analysis?.source);
  const tooLong = text.length > MAX_INPUT_CHARS;
  const submit = () => {
    if (!text.trim() || tooLong) return;
    void s.addReply(text);
    setText('');
  };
  const newScope = items.filter((i) => i.newScope);

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm text-zinc-500">
          Paste the client's answer. Each confirmed detail must quote the reply, and matching "To be confirmed" fields turn Confirmed with that quote as evidence.
        </p>
        <div className="mt-3 rounded-xl border border-zinc-900/10 bg-white/70 p-1.5 focus-within:ring-2 focus-within:ring-indigo-500/40 dark:border-white/10 dark:bg-white/[0.03]">
          <label htmlFor="reply-input" className="sr-only">
            Client reply
          </label>
          <textarea
            id="reply-input"
            value={text}
            rows={4}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="e.g. Budget is ₹18,000 fixed. 2 rounds of revisions is fine…"
            className="block w-full resize-y bg-transparent px-3 py-2 text-[15px] leading-relaxed placeholder:text-zinc-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1">
            {sample ? (
              <Button variant="ghost" size="sm" onClick={() => setText(sample.reply)}>
                <Sparkles className="size-3.5" aria-hidden /> Use sample reply
              </Button>
            ) : (
              <span />
            )}
            <Button variant="primary" size="sm" disabled={!text.trim() || tooLong} onClick={submit}>
              <MessageSquareReply className="size-3.5" aria-hidden /> Apply reply
              <CornerDownLeft className="size-3 opacity-60" aria-hidden />
            </Button>
          </div>
        </div>
      </section>

      <AnimatePresence initial={false}>
        {s.replies.map((r, i) => {
          const mine = items.filter((it) => it.replyIndex === i);
          const settled = mine.filter((it) => it.status === 'confirmed' && it.decisionId && !it.newScope);
          const resolved = items.filter((it) => it.resolvedBy && mine.some((m) => m.id === it.resolvedBy));
          return (
            <motion.section
              key={`${i}-${r.text.slice(0, 20)}`}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: EASE } }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Reply {i + 1}</h3>
                  <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400" role="status">
                    {r.ai === 'loading' && (
                      <span className="mr-1 inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                        <Loader2 className="size-3.5 animate-spin" aria-hidden /> AI check running ·
                      </span>
                    )}
                    {settled.length} decision{settled.length === 1 ? '' : 's'} confirmed
                    {resolved.length > 0 && `, ${resolved.length} unclear point${resolved.length === 1 ? '' : 's'} resolved`}
                    {newScope.filter((n) => n.replyIndex === i).length > 0 && `, ${newScope.filter((n) => n.replyIndex === i).length} new scope`}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => s.removeReply(i)} aria-label={`Remove reply ${i + 1}`}>
                  <Trash2 className="size-3.5" aria-hidden />
                </Button>
              </div>
              {settled.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {settled.map((it) => (
                    <ReplyLine key={it.id} it={it} label={s.analysis?.checklist.find((d) => d.id === it.decisionId)?.label} onSelect={() => s.setActive(it.id, 'list')} />
                  ))}
                </ul>
              )}
              {settled.length > 0 && (
                <Button variant="subtle" size="sm" className="mt-3" onClick={onShowBrief}>
                  See the updated brief
                </Button>
              )}
            </motion.section>
          );
        })}
      </AnimatePresence>

      {newScope.length > 0 && (
        <section>
          <SectionTitle aside={<CopyButton size="sm" label="Copy change-request note" getText={() => changeRequestNote(newScope)} />}>
            New scope in replies ({newScope.length})
          </SectionTitle>
          <p className="mb-2 text-sm text-zinc-500">These were not in the original request and answer no open question. They usually change price and timeline.</p>
          <ul className="space-y-1.5">
            {newScope.map((it) => (
              <li key={it.id} className="flex flex-wrap items-baseline gap-2 rounded-xl border border-violet-500/25 bg-violet-500/[0.05] px-3 py-2">
                <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">New scope</span>
                <span className="font-medium">{it.text}</span>
                <q className="text-[13px] text-zinc-500 italic">{it.quote}</q>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ReplyLine({ it, label, onSelect }: { it: Item; label?: string; onSelect: () => void }) {
  return (
    <motion.li initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="font-semibold text-emerald-700 dark:text-emerald-400">✓ {label ?? it.category}:</span>
      <button onClick={onSelect} className="text-left underline decoration-emerald-500/40 underline-offset-2 hover:decoration-emerald-500">
        “{it.quote}”
      </button>
    </motion.li>
  );
}
