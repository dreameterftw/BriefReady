import { AlertTriangle, ArrowLeft, ClipboardCopy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { blockersOpen } from '../core/brief.ts';
import { allToText } from '../core/format.ts';
import { PROJECT_TYPES, type ProjectType } from '../core/types.ts';
import { cx } from '../lib/cx.ts';
import { EASE, fadeUp, stagger } from '../lib/motion.ts';
import { PROJECT_TYPE_LABELS } from '../rules/checklists.ts';
import type { Session } from '../state/useSession.ts';
import { BriefEditor } from './BriefEditor.tsx';
import { CopyButton } from './CopyButton.tsx';
import { ItemsPanel } from './ItemsPanel.tsx';
import { ModeBadge } from './ModeBadge.tsx';
import { QuestionsPanel } from './QuestionsPanel.tsx';
import { ReplyPanel } from './ReplyPanel.tsx';
import { SourcePanel } from './SourcePanel.tsx';
import { Tabs } from './Tabs.tsx';
import { Button, Card } from './ui.tsx';

type Tab = 'review' | 'brief' | 'questions' | 'reply';

const Count = ({ n, tone }: { n: number; tone?: 'rose' }) => (
  <span
    className={cx(
      'rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums',
      tone === 'rose' && n > 0 ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300' : 'bg-zinc-900/[0.06] text-zinc-600 dark:bg-white/10 dark:text-zinc-300',
    )}
  >
    {n}
  </span>
);

export function ReviewView({ s }: { s: Session }) {
  const { analysis, draft, questions } = s;
  const [tab, setTab] = useState<Tab>(() => {
    const q = new URLSearchParams(window.location.search).get('tab');
    if (q === 'brief' || q === 'questions' || q === 'review' || q === 'reply') return q;
    return analysis?.tooShort ? 'questions' : 'review';
  });
  useEffect(() => {
    if (analysis?.tooShort) setTab('questions');
  }, [analysis?.source, analysis?.tooShort]);
  if (!analysis || !draft) return null;

  const open = blockersOpen(draft);
  const blockerQs = questions.filter((q) => q.priority === 'blocker').length;

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="space-y-5">
      {/* Toolbar */}
      <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={s.backToInput}>
          <ArrowLeft className="size-4" aria-hidden /> Edit request
        </Button>
        <div className="mx-1 h-5 w-px bg-zinc-900/10 dark:bg-white/10" aria-hidden />
        <label className="flex items-center gap-2 text-sm text-zinc-500">
          Project type
          <select
            value={analysis.projectType}
            onChange={(e) => s.changeType(e.target.value as ProjectType)}
            className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-sm font-medium text-zinc-900 shadow-sm dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
          >
            {PROJECT_TYPES.map((t) => (
              <option key={t} value={t}>
                {PROJECT_TYPE_LABELS[t]}
                {t === analysis.detectedType ? ' (detected)' : ''}
              </option>
            ))}
          </select>
        </label>
        <ModeBadge ai={s.ai} rejected={analysis.rejected.length} />
        <div className="ml-auto flex items-center gap-2">
          <motion.span
            key={open}
            initial={{ scale: 0.9, opacity: 0.4 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cx(
              'rounded-full px-3 py-1 text-sm font-semibold',
              open > 0 ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
            )}
            role="status"
          >
            {open > 0 ? `${open} blocker${open === 1 ? '' : 's'} open` : 'No blockers open'}
          </motion.span>
          <CopyButton variant="primary" size="md" label="Copy all" copiedLabel="Copied all" icon={<ClipboardCopy className="size-4" aria-hidden />} getText={() => allToText(draft, questions)} />
        </div>
      </motion.div>

      {analysis.tooShort && (
        <motion.div variants={fadeUp}>
          <Card className="flex items-start gap-3 border-amber-300/60 bg-amber-50/80 p-4 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">Too little to review</p>
              <p className="mt-0.5 text-sm text-amber-900/80 dark:text-amber-200/80">
                The request has only {analysis.wordCount} words, so most decisions are still open. Start with these questions{blockerQs ? ` (${blockerQs} blockers)` : ''}.
              </p>
            </div>
          </Card>
        </motion.div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <motion.div variants={fadeUp} className="lg:sticky lg:top-20">
          <SourcePanel
            blocks={[
              { key: 'request', title: 'Original request', text: analysis.source, items: analysis.items.filter((i) => i.source !== 'reply') },
              ...s.replies.map((r, i) => ({ key: `reply-${i}`, title: `Client reply ${i + 1}`, text: r.text, items: analysis.items.filter((it) => it.replyIndex === i) })),
            ]}
            activeId={s.active?.id ?? null}
            onSelect={(id) => {
              s.setActive(id, 'source');
              setTab('review');
            }}
          />
        </motion.div>

        <motion.div variants={fadeUp}>
          <Card className="p-4 sm:p-5">
            <Tabs<Tab>
              idPrefix="review"
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'review', label: 'Review', badge: <Count n={analysis.items.length} /> },
                { id: 'brief', label: 'Brief', badge: <Count n={open} tone="rose" /> },
                { id: 'questions', label: 'Questions', badge: <Count n={questions.length} /> },
                { id: 'reply', label: 'Reply', badge: s.replies.length ? <Count n={s.replies.length} /> : undefined },
              ]}
            />
            <div className="mt-5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  role="tabpanel"
                  id={`review-panel-${tab}`}
                  aria-labelledby={`review-tab-${tab}`}
                  tabIndex={0}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: EASE } }}
                  exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                  className="focus:outline-none"
                >
                  {tab === 'review' && <ItemsPanel items={analysis.items} active={s.active} onSelect={(id) => s.setActive(id, 'list')} choices={s.choices} onChoose={s.choose} />}
                  {tab === 'brief' && <BriefEditor draft={draft} setDraft={s.setDraft} onReset={s.resetEdits} onUndo={s.undo} canUndo={s.canUndo} getShare={s.sharePayload} />}
                  {tab === 'questions' && <QuestionsPanel questions={questions} />}
                  {tab === 'reply' && <ReplyPanel s={s} onShowBrief={() => setTab('brief')} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
