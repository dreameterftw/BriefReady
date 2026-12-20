import { CircleCheck, CircleDashed, CircleHelp } from 'lucide-react';
import type { Status } from '../core/types.ts';
import { cx } from '../lib/cx.ts';

export const STATUS_META: Record<Status, { label: string; icon: typeof CircleCheck; chip: string; dot: string }> = {
  confirmed: {
    label: 'Confirmed',
    icon: CircleCheck,
    chip: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25',
    dot: 'bg-emerald-500',
  },
  unclear: {
    label: 'Unclear',
    icon: CircleHelp,
    chip: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25',
    dot: 'bg-amber-500',
  },
  missing: {
    label: 'Missing',
    icon: CircleDashed,
    chip: 'bg-rose-50 text-rose-800 ring-rose-600/20 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/25',
    dot: 'bg-rose-500',
  },
};

export function StatusChip({ status, className }: { status: Status; className?: string }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
        m.chip,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {m.label}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: 'blocker' | 'nice' }) {
  return priority === 'blocker' ? (
    <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase dark:bg-white dark:text-zinc-900">
      Blocker
    </span>
  ) : (
    <span className="rounded-md bg-zinc-900/5 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-zinc-600 uppercase dark:bg-white/10 dark:text-zinc-300">
      Nice to know
    </span>
  );
}
