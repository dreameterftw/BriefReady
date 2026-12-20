import { motion } from 'motion/react';
import { useTheme } from './useTheme.ts';

export default function App() {
  const { theme, toggle } = useTheme();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 border-b border-zinc-200/70 bg-zinc-50/80 backdrop-blur dark:border-zinc-800/70 dark:bg-zinc-950/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <img src="/favicon.svg" alt="" className="size-6" />
            BriefReady
          </div>
          <button
            type="button"
            onClick={toggle}
            className="rounded-lg px-3 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800/60"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? 'Light' : 'Dark'} mode
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl text-center"
        >
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Turn a vague client request into a brief you can trust.
          </h1>
          <p className="mt-4 text-lg text-zinc-600 dark:text-zinc-400">
            Every point is Confirmed, Unclear or Missing, with the exact quote as evidence.
            No assumption is ever presented as a fact.
          </p>
          <p className="mt-8 text-sm text-zinc-500">Scaffold only. The review flow lands in Phase 2.</p>
        </motion.div>
      </main>

      <footer className="border-t border-zinc-200/70 py-6 text-center text-sm text-zinc-500 dark:border-zinc-800/70">
        Draft aid, not a contract or legal advice.
      </footer>
    </div>
  );
}
