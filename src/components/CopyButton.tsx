import { Check, Copy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '../lib/clipboard.ts';
import { Button, type ButtonProps } from './ui.tsx';

interface Props extends Omit<ButtonProps, 'onClick' | 'children'> {
  getText?: () => string;
  /** Optional async source (takes precedence), e.g. for share links. */
  getTextAsync?: () => Promise<string>;
  label: string;
  copiedLabel?: string;
  icon?: React.ReactNode;
}

/** Copies and shows visible confirmation (text + icon), announced to screen readers. */
export function CopyButton({ getText, getTextAsync, label, copiedLabel = 'Copied', icon, ...p }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = async () => {
    const text = getTextAsync ? await getTextAsync() : (getText?.() ?? '');
    const ok = !!text && (await copyText(text));
    setState(ok ? 'copied' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 1800);
  };

  const text = state === 'copied' ? copiedLabel : state === 'failed' ? 'Copy failed' : label;
  return (
    <Button onClick={onClick} {...p}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={state}
          initial={{ scale: 0.5, opacity: 0, rotate: -30 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.5, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          className="inline-flex"
        >
          {state === 'copied' ? <Check className="size-4 text-emerald-500" aria-hidden /> : (icon ?? <Copy className="size-4" aria-hidden />)}
        </motion.span>
      </AnimatePresence>
      <span>{text}</span>
      <span className="sr-only" role="status" aria-live="polite">
        {state === 'copied' ? `${label}: copied to clipboard` : state === 'failed' ? 'Copy failed' : ''}
      </span>
    </Button>
  );
}
