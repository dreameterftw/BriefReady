import { Download, Link2, Plus, Printer, Quote, RotateCcw, Undo2, X } from 'lucide-react';
import { downloadText } from '../lib/download.ts';
import { encodeShare, type SharePayload } from '../lib/share.ts';
import { AnimatePresence, motion } from 'motion/react';
import { TBC, draftToMarkdown, type BriefDraft, type DraftField } from '../core/brief.ts';
import { cx } from '../lib/cx.ts';
import { EASE } from '../lib/motion.ts';
import { CopyButton } from './CopyButton.tsx';
import { PriorityTag } from './StatusChip.tsx';
import { Button, SectionTitle } from './ui.tsx';

interface Props {
  draft: BriefDraft;
  setDraft: (fn: (d: BriefDraft) => BriefDraft) => void;
  onReset: () => void;
  onUndo: () => void;
  canUndo: boolean;
  getShare: () => SharePayload | null;
}

const ORIGIN: Record<DraftField['origin'], { label: string; cls: string }> = {
  request: { label: 'From request', cls: 'text-emerald-700 dark:text-emerald-400' },
  reply: { label: 'From client reply', cls: 'text-emerald-700 dark:text-emerald-400' },
  user: { label: 'Edited by you', cls: 'text-indigo-600 dark:text-indigo-400' },
  tbc: { label: TBC, cls: 'text-rose-700 dark:text-rose-400' },
};

function FieldRow({ f, onChange }: { f: DraftField; onChange: (v: string) => void }) {
  const empty = !f.value.trim();
  const id = `field-${f.decisionId}`;
  const origin = ORIGIN[empty ? 'tbc' : f.origin];
  return (
    <motion.div
      key={f.origin}
      initial={f.origin === 'reply' ? { scale: 0.98, boxShadow: '0 0 0 4px rgb(16 185 129 / 0.35)' } : false}
      animate={{ scale: 1, boxShadow: '0 0 0 0px rgb(16 185 129 / 0)' }}
      transition={{ duration: 0.9, ease: EASE }}
      className={cx(
        'rounded-xl border p-3 transition-colors',
        empty
          ? 'border-dashed border-rose-300 bg-[repeating-linear-gradient(135deg,transparent,transparent_8px,rgb(244_63_94/0.04)_8px,rgb(244_63_94/0.04)_16px)] dark:border-rose-400/30'
          : 'border-zinc-900/[0.07] bg-white/60 dark:border-white/[0.07] dark:bg-white/[0.02]',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {f.label}
        </label>
        <div className="flex items-center gap-2">
          <span className={cx('text-xs font-semibold', origin.cls)}>{origin.label}</span>
          <PriorityTag priority={f.priority} />
        </div>
      </div>
      <textarea
        id={id}
        rows={1}
        value={f.value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`${TBC}: type to fill in`}
        className={cx(
          'mt-1.5 block w-full resize-none rounded-lg bg-transparent px-2 py-1.5 text-[15px] [field-sizing:content] focus:bg-white focus:ring-2 focus:ring-indigo-500/40 focus:outline-none dark:focus:bg-zinc-900',
          empty && 'font-semibold placeholder:text-rose-700/80 dark:placeholder:text-rose-300/80',
        )}
      />
      {!empty && f.evidence.length > 0 && f.origin !== 'user' && (
        <p className="mt-1 flex items-start gap-1.5 px-2 text-[13px] text-zinc-500">
          <Quote className="mt-0.5 size-3 shrink-0" aria-hidden />
          <span>
            <span className="sr-only">Evidence: </span>
            {f.evidence.map((e) => `“${e.quote}”${e.fromReply ? ' (client reply)' : ''}`).join(', ')}
          </span>
        </p>
      )}
      {empty && f.unclearQuotes.length > 0 && (
        <p className="mt-1 px-2 text-[13px] text-amber-800 dark:text-amber-300">
          Client said {f.unclearQuotes.map((q) => `“${q}”`).join(', ')}, which is unclear.
        </p>
      )}
    </motion.div>
  );
}

export function BriefEditor({ draft, setDraft, onReset, onUndo, canUndo, getShare }: Props) {
  const setField = (id: string, value: string) =>
    setDraft((d) => ({
      ...d,
      fields: d.fields.map((f) => (f.decisionId === id ? { ...f, value, origin: 'user' } : f)),
    }));
  const setLine = (id: string, patch: Partial<{ text: string; checked: boolean }>) =>
    setDraft((d) => ({
      ...d,
      deliverables: d.deliverables.map((l) =>
        l.id === id ? { ...l, ...patch, origin: patch.text !== undefined ? 'user' : l.origin } : l,
      ),
    }));
  const removeLine = (id: string) => setDraft((d) => ({ ...d, deliverables: d.deliverables.filter((l) => l.id !== id) }));
  const addLine = () =>
    setDraft((d) => ({
      ...d,
      deliverables: [...d.deliverables, { id: `user-${Date.now()}`, text: '', quote: null, checked: false, origin: 'user' }],
    }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-500">Only confirmed details are filled in. Click any field to edit.</p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={onUndo} disabled={!canUndo} title="Undo last edit">
            <Undo2 className="size-3.5" aria-hidden />
            Undo
          </Button>
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="size-3.5" aria-hidden />
            Reset edits
          </Button>
          <CopyButton size="sm" variant="secondary" label="Copy brief" getText={() => draftToMarkdown(draft)} />
        </div>
      </div>
      <div className="-mt-5 flex flex-wrap gap-2">
        <Button variant="subtle" size="sm" onClick={() => downloadText('briefready-brief.md', draftToMarkdown(draft))}>
          <Download className="size-3.5" aria-hidden /> Download .md
        </Button>
        <Button variant="subtle" size="sm" onClick={() => window.print()}>
          <Printer className="size-3.5" aria-hidden /> Print / PDF
        </Button>
        <ShareButton getShare={getShare} />
      </div>

      <section>
        <SectionTitle>Key decisions</SectionTitle>
        <div className="grid gap-2.5">
          {draft.fields.map((f) => (
            <FieldRow key={f.decisionId} f={f} onChange={(v) => setField(f.decisionId, v)} />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          aside={
            <Button variant="ghost" size="sm" onClick={addLine}>
              <Plus className="size-3.5" aria-hidden /> Add item
            </Button>
          }
        >
          Deliverables checklist
        </SectionTitle>
        {draft.deliverables.length === 0 ? (
          <p className="rounded-xl border border-dashed border-rose-300 p-3 text-sm font-semibold text-rose-700 dark:border-rose-400/30 dark:text-rose-300">
            {TBC}: no deliverables are confirmed yet.
          </p>
        ) : (
          <ul className="space-y-1.5">
            <AnimatePresence initial={false}>
              {draft.deliverables.map((l) => (
                <motion.li
                  key={l.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto', transition: { duration: 0.25, ease: EASE } }}
                  exit={{ opacity: 0, height: 0, transition: { duration: 0.2 } }}
                  className="group flex items-center gap-2.5 rounded-xl border border-zinc-900/[0.06] bg-white/60 px-3 py-2 dark:border-white/[0.06] dark:bg-white/[0.02]"
                >
                  <input
                    type="checkbox"
                    checked={l.checked}
                    onChange={(e) => setLine(l.id, { checked: e.target.checked })}
                    aria-label={`Mark "${l.text || 'item'}" as done`}
                    className="size-4 shrink-0 rounded accent-indigo-600"
                  />
                  <input
                    value={l.text}
                    onChange={(e) => setLine(l.id, { text: e.target.value })}
                    placeholder="New deliverable"
                    aria-label="Deliverable"
                    autoFocus={l.origin === 'user' && !l.text}
                    className={cx('min-w-0 flex-1 bg-transparent text-[15px] focus:outline-none', l.checked && 'text-zinc-400 line-through')}
                  />
                  <span className="hidden text-xs text-zinc-400 sm:inline">{l.origin === 'user' ? 'Added by you' : l.quote ? `“${l.quote}”` : ''}</span>
                  <button
                    onClick={() => removeLine(l.id)}
                    aria-label={`Remove "${l.text || 'item'}"`}
                    className="grid size-6 place-items-center rounded-md text-zinc-400 opacity-60 transition hover:bg-zinc-900/5 hover:text-zinc-700 group-hover:opacity-100 focus:opacity-100 dark:hover:bg-white/10"
                  >
                    <X className="size-3.5" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      {draft.otherDetails.length > 0 && (
        <section>
          <SectionTitle>Other confirmed details</SectionTitle>
          <ul className="space-y-1.5 text-[15px]">
            {draft.otherDetails.map((l) => (
              <li key={l.itemId} className="flex flex-wrap items-baseline gap-x-2 px-1">
                <span>{l.text}</span>
                <span className="text-[13px] text-zinc-500">“{l.quote}”</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {draft.openPoints.length > 0 && (
        <section>
          <SectionTitle>Open points</SectionTitle>
          <ul className="space-y-1.5">
            {draft.openPoints.map((p) => (
              <li key={p.itemId} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-amber-400/60 px-3 py-2 text-[15px] dark:border-amber-400/30">
                <q className="italic">{p.quote}</q>
                {p.choice ? (
                  <span className="ml-auto text-xs font-semibold text-indigo-600 dark:text-indigo-400">Proposed: {p.choice} (to confirm)</span>
                ) : (
                  <span className="ml-auto text-xs font-semibold text-rose-700 dark:text-rose-400">{TBC}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ShareButton({ getShare }: { getShare: () => SharePayload | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      <CopyButton
        size="sm"
        variant="subtle"
        label="Copy share link"
        copiedLabel="Link copied"
        icon={<Link2 className="size-3.5" aria-hidden />}
        getTextAsync={async () => {
          const p = getShare();
          return p ? encodeShare(p) : '';
        }}
      />
      <span className="hidden text-[11px] text-zinc-400 lg:inline" title="The link carries the request text after the #, which browsers never send to servers. Anyone with the link can read it.">
        Data stays in the link, not on a server
      </span>
    </span>
  );
}
