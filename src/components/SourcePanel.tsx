import { FileText } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { coverage, segment } from '../core/segments.ts';
import type { Item } from '../core/types.ts';
import { cx } from '../lib/cx.ts';
import { Card } from './ui.tsx';

const MARK: Record<'confirmed' | 'unclear', string> = {
  confirmed: 'bg-emerald-500/10 decoration-emerald-500/70 hover:bg-emerald-500/20 dark:bg-emerald-400/10 dark:decoration-emerald-400/70',
  unclear: 'bg-amber-500/15 decoration-amber-500 decoration-wavy hover:bg-amber-500/25 dark:bg-amber-400/15 dark:decoration-amber-400',
};
const BAR: Record<'confirmed' | 'unclear', string> = { confirmed: 'bg-emerald-500', unclear: 'bg-amber-500' };

export interface SourceBlock {
  key: string;
  title: string;
  text: string;
  items: Item[];
}

function Block({ b, activeId, onSelect }: { b: SourceBlock; activeId: string | null; onSelect: (id: string) => void }) {
  const segs = useMemo(() => segment(b.text, b.items), [b.text, b.items]);
  const cov = useMemo(() => coverage(segs), [segs]);
  const total = b.text.length || 1;
  return (
    <div>
      {/* Evidence coverage strip: which parts of the text the review rests on */}
      <div className="mb-3">
        <div className="flex h-1.5 overflow-hidden rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.06]" aria-hidden>
          {segs.map((s) => (
            <span key={s.start} style={{ width: `${((s.end - s.start) / total) * 100}%` }} className={cx(s.status ? BAR[s.status] : 'bg-transparent', 'opacity-80')} />
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-500">
          {Math.round(cov * 100)}% of this text is used as evidence. Unmarked text produced no item.
        </p>
      </div>
      <div className="text-[15px] leading-[1.85] whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
        {segs.map((s) => {
          if (!s.status) return <span key={s.start}>{s.text}</span>;
          const isActive = !!activeId && s.itemIds.includes(activeId);
          return (
            <mark
              key={s.start}
              data-items={s.itemIds.join(' ')}
              role="button"
              tabIndex={0}
              onClick={() => onSelect(s.itemIds[s.itemIds.length - 1]!)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(s.itemIds[s.itemIds.length - 1]!);
                }
              }}
              aria-label={`${s.text} (${s.status}). Show item`}
              className={cx(
                'cursor-pointer rounded-[3px] px-0.5 text-inherit underline decoration-2 underline-offset-4 transition-[background-color,box-shadow] duration-200',
                MARK[s.status],
                isActive && 'animate-[evidence_1.2s_ease-out] bg-indigo-500/20 ring-2 ring-indigo-500 dark:bg-indigo-400/25',
              )}
            >
              {s.text}
            </mark>
          );
        })}
      </div>
    </div>
  );
}

export function SourcePanel({ blocks, activeId, onSelect }: { blocks: SourceBlock[]; activeId: string | null; onSelect: (id: string) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!activeId || !scroller.current) return;
    const el = scroller.current.querySelector(`[data-items~="${CSS.escape(activeId)}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeId]);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-900/5 px-4 py-3 dark:border-white/5">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FileText className="size-4 text-zinc-400" aria-hidden />
          Original wording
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
      <div ref={scroller} className="max-h-[72vh] space-y-6 overflow-auto px-4 py-4">
        {blocks.map((b) => (
          <section key={b.key} aria-label={b.title}>
            {blocks.length > 1 && <h3 className="mb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase">{b.title}</h3>}
            <Block b={b} activeId={activeId} onSelect={onSelect} />
          </section>
        ))}
        <p className="text-[11px] text-zinc-400">Tip: click a highlighted phrase to see its item, or an item to find its words here.</p>
      </div>
    </Card>
  );
}
