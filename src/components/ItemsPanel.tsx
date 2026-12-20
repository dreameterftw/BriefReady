import { Quote } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { Item, Status } from '../core/types.ts';
import { cx } from '../lib/cx.ts';
import { EASE } from '../lib/motion.ts';
import { PriorityTag, STATUS_META, StatusChip } from './StatusChip.tsx';

const ORDER: Status[] = ['unclear', 'missing', 'confirmed'];
type Filter = 'all' | Status;

export function ItemCard({ item }: { item: Item }) {
  return (
    <div className="rounded-xl border border-zinc-900/[0.06] bg-white/60 p-3.5 transition-colors hover:border-zinc-900/10 dark:border-white/[0.06] dark:bg-white/[0.02] dark:hover:border-white/10">
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={item.status} />
        {item.priority && <PriorityTag priority={item.priority} />}
        <span className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{item.category}</span>
        {item.source === 'ai' && <span className="text-[11px] text-zinc-400">· AI-proposed, verified</span>}
      </div>
      <p className="mt-2 text-[15px] font-medium text-zinc-900 dark:text-zinc-100">{item.text}</p>
      {item.quote ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          <Quote className="mt-0.5 size-3.5 shrink-0 text-zinc-400" aria-hidden />
          <span>
            <span className="sr-only">Quote from the request: </span>
            <q className="italic">{item.quote}</q>
          </span>
        </p>
      ) : (
        <p className="mt-1.5 text-sm text-zinc-500 italic">Not mentioned</p>
      )}
      {item.note && <p className="mt-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">{item.note}</p>}
      {item.options && item.options.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Concrete options">
          {item.options.map((o) => (
            <li key={o} className="rounded-lg bg-zinc-900/[0.04] px-2 py-1 text-[13px] text-zinc-700 dark:bg-white/5 dark:text-zinc-300">
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ItemsPanel({ items }: { items: Item[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const counts = Object.fromEntries(ORDER.map((s) => [s, items.filter((i) => i.status === s).length])) as Record<Status, number>;
  const groups = ORDER.filter((s) => filter === 'all' || filter === s);

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {(['all', ...ORDER] as Filter[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cx(
              'flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ring-1 transition-colors ring-inset',
              filter === f
                ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-white dark:text-zinc-900 dark:ring-white'
                : 'text-zinc-600 ring-zinc-900/10 hover:bg-zinc-900/5 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/5',
            )}
          >
            {f !== 'all' && <span className={cx('size-1.5 rounded-full', STATUS_META[f].dot)} aria-hidden />}
            {f === 'all' ? 'All' : STATUS_META[f].label}
            <span className="tabular-nums opacity-60">{f === 'all' ? items.length : counts[f]}</span>
          </button>
        ))}
      </div>
      <div className="space-y-6">
        {groups.map((s) => {
          const list = items.filter((i) => i.status === s);
          if (!list.length) return null;
          return (
            <section key={s} aria-labelledby={`grp-${s}`}>
              <h3 id={`grp-${s}`} className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                <span className={cx('size-2 rounded-full', STATUS_META[s].dot)} aria-hidden />
                {STATUS_META[s].label}
                <span className="font-normal tabular-nums">({list.length})</span>
              </h3>
              <motion.ul className="space-y-2" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.03 } } }}>
                <AnimatePresence initial={false}>
                  {list.map((it) => (
                    <motion.li
                      key={it.id}
                      layout="position"
                      variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } } }}
                      exit={{ opacity: 0, scale: 0.98 }}
                    >
                      <ItemCard item={it} />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </motion.ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
