import { FileText } from 'lucide-react';
import { useMemo } from 'react';
import { segment } from '../core/segments.ts';
import type { Item } from '../core/types.ts';
import { cx } from '../lib/cx.ts';
import { Card } from './ui.tsx';

const MARK: Record<'confirmed' | 'unclear', string> = {
  confirmed:
    'bg-emerald-500/10 decoration-emerald-500/70 dark:bg-emerald-400/10 dark:decoration-emerald-400/70',
  unclear: 'bg-amber-500/15 decoration-amber-500 decoration-wavy dark:bg-amber-400/15 dark:decoration-amber-400',
};

export function SourcePanel({ source, items }: { source: string; items: Item[] }) {
  const segs = useMemo(() => segment(source, items), [source, items]);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-900/5 px-4 py-3 dark:border-white/5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="size-4 text-zinc-400" aria-hidden />
          Original request
        </h2>
        <div className="flex items-center gap-3 text-[11px] text-zinc-500" aria-hidden>
          <span className="flex items-center gap-1">
            <span className="h-1 w-3 rounded-full bg-emerald-500" /> Confirmed
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1 w-3 rounded-full bg-amber-500" /> Unclear
          </span>
        </div>
      </div>
      <div className="max-h-[70vh] overflow-auto px-4 py-4 text-[15px] leading-[1.8] whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
        {segs.map((s) =>
          s.status ? (
            <mark
              key={s.start}
              data-items={s.itemIds.join(' ')}
              className={cx('rounded-[3px] px-0.5 text-inherit underline decoration-2 underline-offset-4', MARK[s.status])}
            >
              {s.text}
              <span className="sr-only"> ({s.status})</span>
            </mark>
          ) : (
            <span key={s.start}>{s.text}</span>
          ),
        )}
      </div>
    </Card>
  );
}
