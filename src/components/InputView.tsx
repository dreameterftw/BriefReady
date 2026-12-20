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
import type React from 'react';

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
    <motion.div variants={stagger(0.07)} initial="hidden" animate="show" className="mx-auto max-w-6xl">
      <motion.div variants={fadeUp} className="label-mono flex items-center justify-between border-b border-ink/15 pb-3 text-zinc-500 dark:border-white/10">
        <span className="flex items-center gap-2">
          <Equalizer /> (01) Evidence-locked project briefs
        </span>
        <span className="hidden sm:inline">Paste / Review / Ask</span>
      </motion.div>
      <h1 className="font-display mt-8 text-[clamp(3.6rem,12.5vw,10.5rem)] tracking-tight">
        <MaskLine delay={0.05}>No guesses.</MaskLine>
        <MaskLine delay={0.15}>
          <span className="text-transparent [-webkit-text-stroke:1.5px_var(--color-ink)] dark:[-webkit-text-stroke:1.5px_var(--color-accent)]">Just the brief.</span>
        </MaskLine>
      </h1>
      <motion.div variants={fadeUp} className="mt-8 grid gap-6 sm:grid-cols-[1fr_1.2fr] sm:items-end">
        <Sparkles className="hidden size-8 text-ink/30 sm:block dark:text-accent/60" aria-hidden />
        <p className="max-w-xl text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">
          Paste the client's message. Every point is checked against their exact words, so a vague request becomes a brief with no assumption shown as a fact.
        </p>
      </motion.div>

      <motion.div variants={fadeUp} className="mx-auto mt-14 max-w-3xl">
        <Card className="group relative overflow-hidden p-1.5 transition-colors focus-within:border-ink dark:focus-within:border-accent">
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
            className="block w-full resize-y bg-transparent px-4 py-3.5 text-[15px] leading-relaxed placeholder:text-zinc-400 focus:outline-none dark:placeholder:text-zinc-500"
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
          <span className="label-mono text-zinc-500">Try a sample:</span>
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              onClick={() => onReview(s.text)}
              className="rounded-full border border-ink/25 px-3.5 py-1 text-sm transition-colors hover:border-ink hover:bg-ink hover:text-white dark:border-white/20 dark:text-zinc-300 dark:hover:border-accent dark:hover:bg-accent dark:hover:text-ink"
            >
              {s.label}
            </button>
          ))}
          <span className="hidden text-xs text-zinc-400 sm:inline">
            · <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to review
          </span>
        </div>

        <div id={`${id}-privacy`} className="mx-auto mt-6 max-w-xl border-l-2 border-ink p-3 pl-4 dark:border-accent text-xs leading-relaxed text-zinc-600 dark:border-white/5 dark:bg-white/[0.02] dark:text-zinc-400">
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

      <motion.section variants={fadeUp} className="mx-auto mt-24 max-w-6xl" aria-labelledby={`${id}-legend`}>
        <div className="label-mono flex items-center justify-between border-b border-ink pb-3 dark:border-white/30">
          <h2 id={`${id}-legend`}>(02) Every point gets one of three labels</h2>
          <span className="hidden text-zinc-500 sm:inline">Side A</span>
        </div>
        <ol>
          {LEGEND.map((l, i) => (
            <li
              key={l.status}
              className="group grid grid-cols-[3rem_1fr] items-baseline gap-x-4 gap-y-2 border-b border-ink/15 py-6 transition-colors hover:bg-ink/[0.03] sm:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.4fr)] dark:border-white/10 dark:hover:bg-white/[0.03]"
            >
              <span className="label-mono text-zinc-500">0{i + 1}</span>
              <span className="font-display text-5xl tracking-tight transition-transform duration-300 group-hover:translate-x-2 sm:text-6xl">{l.status}</span>
              <span className="col-start-2 flex flex-col items-start gap-2 sm:col-start-3">
                <StatusChip status={l.status} />
                <span className="text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{l.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </motion.section>
    </motion.div>
  );
}

function MaskLine({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span
        className="block"
        initial={{ y: '105%' }}
        animate={{ y: 0 }}
        transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function Equalizer() {
  return (
    <span aria-hidden className="flex h-3 items-end gap-[2px]">
      {[0, 0.2, 0.4, 0.1].map((d, i) => (
        <span key={i} className="animate-eq h-full w-[2px] bg-current" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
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
      <span className={cx('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-ink dark:bg-accent' : 'bg-zinc-300 dark:bg-zinc-700')}>
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
          className={cx('absolute top-0.5 size-4 rounded-full bg-white shadow dark:bg-ink', checked ? 'right-0.5' : 'left-0.5')}
        />
      </span>
      <span className="sr-only">{checked ? 'on' : 'off'}</span>
    </button>
  );
}
