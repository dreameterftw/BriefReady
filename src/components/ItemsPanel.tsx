import { Check, Crosshair, Quote } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { Item, Status } from '../core/types.ts';
import { cx } from '../lib/cx.ts';
import { EASE } from '../lib/motion.ts';
import { PriorityTag, STATUS_META, StatusChip } from './StatusChip.tsx';

const ORDER: Status[] = ['unclear', 'missing', 'confirmed'];
type Filter = 'all' | Status;

interface CardProps {
  item: Item;
  active: boolean;
  onSelect: (id: string) => void;
  choice?: string;
  onChoose: (id: string, option: string) => void;
}

export function ItemCard({ item, active, onSelect, choice, onChoose }: CardProps) {
  const hasQuote = !!item.quote;
  return (
    <article
      data-item-id={item.id}
      onClick={(e) => {
        if (hasQuote && !(e.target as HTMLElement).closest('button')) onSelect(item.id);
      }}
      className={cx(
        'relative rounded-xl border bg-white/60 p-3.5 transition-[border-color,box-shadow,background-color] duration-200 dark:bg-white/[0.02]',
        hasQuote && 'cursor-pointer',
        active
          ? 'border-indigo-400 shadow-[0_0_0_3px_rgb(99_102_241/0.15)] dark:border-indigo-400/70'
          : 'border-zinc-900/[0.06] hover:border-zinc-900/15 dark:border-white/[0.06] dark:hover:border-white/15',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={item.status} />
        {item.priority && <PriorityTag priority={item.priority} />}
        <span className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">{item.category}</span>
        {item.source === 'ai' && <span className="text-[11px] text-zinc-400">· AI-proposed, quote verified</span>}
        {item.source === 'reply' && <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">· From client reply</span>}
        {item.newScope && <span className="rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">New scope</span>}
        {item.resolvedBy && <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Resolved by reply</span>}
        {hasQuote && (
          <button
            onClick={() => onSelect(item.id)}
            aria-pressed={active}
            aria-label={`Show "${item.quote}" in the original text`}
            className="ml-auto grid size-7 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-900/5 hover:text-indigo-600 dark:hover:bg-white/10"
          >
            <Crosshair className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="mt-2 text-[15px] font-medium text-zinc-900 dark:text-zinc-100">{item.text}</p>
      {hasQuote ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          <Quote className="mt-0.5 size-3.5 shrink-0 text-zinc-400" aria-hidden />
          <span>
            <span className="sr-only">Exact quote: </span>
            <q className="italic">{item.quote}</q>
          </span>
        </p>
      ) : (
        <p className="mt-1.5 text-sm text-zinc-500 italic">Not mentioned</p>
      )}
      {item.note && (
        <p className="mt-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
          <span className="font-semibold text-zinc-600 dark:text-zinc-300">{item.status === 'unclear' ? 'Why unclear: ' : 'Note: '}</span>
          {item.note}
        </p>
      )}
      {item.status === 'unclear' && !item.resolvedBy && item.options && item.options.length > 0 && (
        <div className="mt-2.5">
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">Pick one to propose</p>
          <div className="flex flex-wrap gap-1.5">
            {item.options.map((o) => {
              const on = choice === o;
              return (
                <motion.button
                  key={o}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onChoose(item.id, o)}
                  aria-pressed={on}
                  className={cx(
                    'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-left text-[13px] ring-1 transition-colors ring-inset',
                    on
                      ? 'bg-indigo-600 text-white ring-indigo-600 dark:bg-indigo-500 dark:ring-indigo-500'
                      : 'bg-zinc-900/[0.03] text-zinc-700 ring-zinc-900/10 hover:bg-zinc-900/[0.07] dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10 dark:hover:bg-white/10',
                  )}
                >
                  {on && <Check className="size-3.5" aria-hidden />}
                  {o}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}

interface PanelProps {
  items: Item[];
  active: { id: string; from: 'source' | 'list' } | null;
  onSelect: (id: string) => void;
  choices: Record<string, string>;
  onChoose: (id: string, option: string) => void;
}

export function ItemsPanel({ items, active, onSelect, choices, onChoose }: PanelProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const root = useRef<HTMLDivElement>(null);
  const counts = Object.fromEntries(ORDER.map((s) => [s, items.filter((i) => i.status === s).length])) as Record<Status, number>;
  const groups = ORDER.filter((s) => filter === 'all' || filter === s);

  useEffect(() => {
    if (active?.from !== 'source') return;
    const item = items.find((i) => i.id === active.id);
    if (item && filter !== 'all' && filter !== item.status) setFilter('all');
    requestAnimationFrame(() =>
      root.current?.querySelector(`[data-item-id="${CSS.escape(active.id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
    );
  }, [active, items, filter]);

  return (
    <div ref={root}>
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
                      initial="hidden"
                      animate="show"
                      exit={{ opacity: 0, scale: 0.98 }}
                    >
                      <ItemCard item={it} active={active?.id === it.id} onSelect={onSelect} choice={choices[it.id]} onChoose={onChoose} />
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
