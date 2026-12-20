import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTheme } from '../useTheme.ts';

/** A small spinning record: the brand mark. */
export function Logo() {
  return (
    <span className="relative grid size-7 place-items-center rounded-full bg-ink ring-1 ring-ink/20 dark:bg-zinc-100">
      <span className="absolute inset-[3px] animate-spin-slow rounded-full bg-[repeating-radial-gradient(circle,transparent_0_1.5px,rgb(255_255_255/0.18)_1.5px_2px)] dark:bg-[repeating-radial-gradient(circle,transparent_0_1.5px,rgb(0_0_0/0.2)_1.5px_2px)]" />
      <span className="relative size-2.5 rounded-full bg-accent" />
    </span>
  );
}

export function Header({ onHome }: { onHome: () => void }) {
  const { theme, toggle } = useTheme();
  return (
    <header className="sticky top-0 z-30 border-b border-ink/15 bg-paper/80 backdrop-blur-md dark:border-white/10 dark:bg-[#0b0b0b]/80">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <button onClick={onHome} className="group flex items-center gap-3" aria-label="BriefReady home">
          <Logo />
          <span className="font-display text-[26px] leading-none tracking-tight">BriefReady</span>
          <span className="label-mono hidden text-zinc-500 sm:inline">(Beta)</span>
        </button>
        <nav className="flex items-center gap-1 sm:gap-4">
          <span className="label-mono hidden text-zinc-500 md:inline">Confirmed / Unclear / Missing</span>
          <a
            href="https://github.com/dreameterftw/BriefReady"
            target="_blank"
            rel="noreferrer"
            className="label-mono rounded-full px-3 py-2 transition-colors hover:bg-ink hover:text-white dark:hover:bg-white dark:hover:text-ink"
          >
            Source<span aria-hidden> ↗</span>
          </a>
          <button
            onClick={toggle}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="grid size-9 place-items-center rounded-full border border-ink/20 transition-colors hover:bg-ink hover:text-white dark:border-white/20 dark:hover:bg-accent dark:hover:text-ink"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="inline-flex"
              >
                {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </nav>
      </div>
    </header>
  );
}
