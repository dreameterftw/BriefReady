import { ArrowRight, EyeOff, Lock, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useId, useMemo } from 'react';
import { MAX_INPUT_CHARS, countWords } from '../core/limits.ts';
import { countRedactable, redact } from '../core/redact.ts';
import { cx } from '../lib/cx.ts';
import { fadeUp, stagger } from '../lib/motion.ts';
import { SAMPLES } from '../samples.ts';
import { StatusChip } from './StatusChip.tsx';
import { Button, Card, Kbd } from './ui.tsx';

interface Props {
  text: string;
  setText: (t: string) => void;
  onReview: (t: string) => void;
  aiEnabled: boolean;
  setAiEnabled: (on: boolean) => void;
}

const LEGEND = [
  { status: 'confirmed' as const, body: 'Stated outright, with one reasonable reading. Shown with the exact quote.' },
  { status: 'unclear' as const, body: 'Quotable but vague, like "modern" or "ASAP". Comes with concrete options.' },
  { status: 'missing' as const, body: 'An important decision the request never settles. Marked "Not mentioned".' },
];

export function InputView({ text, setText, onReview, aiEnabled, setAiEnabled }: Props) {
  const id = useId();
  const chars = text.length;
  const words = countWords(text);
  const tooLong = chars > MAX_INPUT_CHARS;
  const redactable = useMemo(() => countRedactable(text), [text]);
  const canReview = text.trim().length > 0 && !tooLong;
  const submit = () => canReview && onReview(text);

  return (
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show" className="mx-auto max-w-3xl">
      <motion.div variants={fadeUp} className="flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/20 bg-indigo-500/[0.06] px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
          <Sparkles className="size-3.5" aria-hidden />
          Evidence-locked project briefs
        </span>
      </motion.div>
      <motion.h1 variants={fadeUp} className="mt-5 text-center text-4xl font-semibold tracking-[-0.03em] text-balance sm:text-[3.25rem] sm:leading-[1.05]">
        Turn a vague client request into a brief{' '}
        <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 bg-clip-text text-transparent">you can trust.</span>
      </motion.h1>
      <motion.p variants={fadeUp} className="mx-auto mt-4 max-w-xl text-center text-[17px] leading-relaxed text-zinc-600 dark:text-zinc-400">
        Paste the client's message. Every point is checked against their exact words, so no assumption is ever shown as a fact.
      </motion.p>

      <motion.div variants={fadeUp} className="mt-10">
        <Card className="group relative overflow-hidden p-1.5 transition-shadow focus-within:ring-2 focus-within:ring-indigo-500/40">
          <label htmlFor={`${id}-input`} className="sr-only">
            Client request
          </label>
          <textarea
            id={`${id}-input`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={'Paste the client\'s chat or email here…\n\ne.g. "Build a modern website quickly."'}
            rows={9}
            aria-describedby={`${id}-count ${id}-privacy`}
            aria-invalid={tooLong}
            className="block w-full resize-y rounded-xl bg-transparent px-4 py-3.5 text-[15px] leading-relaxed placeholder:text-zinc-400 focus:outline-none dark:placeholder:text-zinc-500"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-900/5 px-3 py-2.5 dark:border-white/5">
            <div id={`${id}-count`} className="flex items-center gap-3 text-xs text-zinc-500 tabular-nums" aria-live="polite">
              <span className={cx(tooLong && 'font-semibold text-rose-600 dark:text-rose-400')}>
                {chars.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()} characters
              </span>
              <span aria-hidden>·</span>
              <span>{words} words</span>
              {tooLong && <span className="text-rose-600 dark:text-rose-400">Too long. Please trim it.</span>}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={redactable === 0}
                onClick={() => setText(redact(text).text)}
                title="Replace emails and phone numbers with [email] / [phone]"
              >
                <EyeOff className="size-3.5" aria-hidden />
                Redact contacts{redactable > 0 && ` (${redactable})`}
              </Button>
              <Button variant="primary" size="md" disabled={!canReview} onClick={submit} className="group/btn">
                Review request
                <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" aria-hidden />
              </Button>
            </div>
          </div>
        </Card>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-sm text-zinc-500">Try a sample request:</span>
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              onClick={() => onReview(s.text)}
              className="rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-sm text-zinc-700 shadow-sm transition-all hover:-translate-y-px hover:border-zinc-300 hover:shadow dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:border-white/20"
            >
              {s.label}
            </button>
          ))}
          <span className="hidden text-xs text-zinc-400 sm:inline">
            · <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to review
          </span>
        </div>

        <div id={`${id}-privacy`} className="mx-auto mt-6 max-w-xl rounded-xl border border-zinc-900/5 bg-white/50 p-3 text-xs leading-relaxed text-zinc-600 dark:border-white/5 dark:bg-white/[0.02] dark:text-zinc-400">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
              <Lock className="size-3.5" aria-hidden /> What leaves your device
            </span>
            <Switch checked={aiEnabled} onChange={setAiEnabled} label="AI assist" />
          </div>
          <p className="mt-1.5">
            {aiEnabled
              ? 'AI assist is on. When you click Review, the text goes to BriefReady\'s server function and on to an AI provider (Google Gemini by default) to propose items. Free AI tiers may use inputs to improve their products. BriefReady itself stores and logs nothing. Redact contacts first, or switch AI off to keep everything on this device.'
              : 'AI assist is off. The review runs entirely in your browser. Nothing leaves this device and nothing is stored.'}
          </p>
        </div>
      </motion.div>

      <motion.ul variants={stagger(0.08, 0.2)} className="mt-14 grid gap-3 sm:grid-cols-3">
        {LEGEND.map((l) => (
          <motion.li key={l.status} variants={fadeUp}>
            <Card className="h-full p-4">
              <StatusChip status={l.status} />
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{l.body}</p>
            </Card>
          </motion.li>
        ))}
      </motion.ul>
    </motion.div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 rounded-full text-xs font-medium text-zinc-700 dark:text-zinc-300"
    >
      {label}
      <span className={cx('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700')}>
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
          className={cx('absolute top-0.5 size-4 rounded-full bg-white shadow', checked ? 'right-0.5' : 'left-0.5')}
        />
      </span>
      <span className="sr-only">{checked ? 'on' : 'off'}</span>
    </button>
  );
}
