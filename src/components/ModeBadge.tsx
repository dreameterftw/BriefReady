import { Cpu, Loader2, ShieldCheck, TriangleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AiState } from '../state/useSession.ts';

const base = 'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium';

export function ModeBadge({ ai, rejected }: { ai: AiState; rejected: number }) {
  let node: React.ReactNode;
  if (ai.status === 'loading') {
    node = (
      <span className={`${base} bg-indigo-500/10 text-indigo-700 dark:text-indigo-300`}>
        <Loader2 className="size-3.5 animate-spin" aria-hidden /> AI check running…
      </span>
    );
  } else if (ai.status === 'done') {
    node = (
      <span className={`${base} bg-emerald-500/10 text-emerald-700 dark:text-emerald-300`} title={`${ai.provider} ${ai.model}`}>
        <ShieldCheck className="size-3.5" aria-hidden /> AI + rules, verified
        {rejected > 0 && <span className="opacity-75">· {rejected} AI claim{rejected === 1 ? '' : 's'} rejected</span>}
      </span>
    );
  } else if (ai.status === 'failed') {
    node = (
      <span className={`${base} bg-amber-500/10 text-amber-800 dark:text-amber-300`}>
        <TriangleAlert className="size-3.5" aria-hidden /> Rules-only: {ai.reason}
      </span>
    );
  } else {
    node = (
      <span className={`${base} bg-zinc-900/[0.04] text-zinc-600 dark:bg-white/5 dark:text-zinc-400`} title="All checks ran in your browser.">
        <Cpu className="size-3.5" aria-hidden /> Rules-only mode
      </span>
    );
  }
  return (
    <span role="status" aria-live="polite" className="inline-flex">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={ai.status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
          {node}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
