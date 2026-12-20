import { motion } from 'motion/react';
import { useRef } from 'react';
import { cx } from '../lib/cx.ts';
import { spring } from '../lib/motion.ts';

export interface TabDef<T extends string> {
  id: T;
  label: string;
  badge?: React.ReactNode;
}

/** WAI-ARIA tabs with arrow-key navigation and an animated pill. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  idPrefix,
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (t: T) => void;
  idPrefix: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + tabs.length) % tabs.length;
    onChange(tabs[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" className="inline-flex rounded-xl bg-zinc-900/[0.04] p-1 ring-1 ring-zinc-900/5 dark:bg-white/[0.04] dark:ring-white/5">
      {tabs.map((t, i) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cx(
              'relative flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors',
              active ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
            )}
          >
            {active && (
              <motion.span
                layoutId={`${idPrefix}-pill`}
                transition={spring}
                className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-zinc-900/5 dark:bg-zinc-800 dark:ring-white/10"
              />
            )}
            <span className="relative">{t.label}</span>
            {t.badge !== undefined && <span className="relative">{t.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
