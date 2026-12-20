import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes } from 'react';
import { cx } from '../lib/cx.ts';

export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        'rounded-none border border-ink/15 bg-white/60',
        'dark:border-white/[0.12] dark:bg-white/[0.025]',
        className,
      )}
      {...p}
    />
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'subtle';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-ink text-white hover:bg-accent hover:text-ink dark:bg-accent dark:text-ink dark:hover:bg-white disabled:bg-zinc-300 disabled:text-zinc-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500',
  secondary:
    'border border-ink/80 bg-transparent text-ink hover:bg-ink hover:text-white dark:border-white/30 dark:text-zinc-100 dark:hover:border-white dark:hover:bg-white dark:hover:text-ink',
  ghost: 'text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-zinc-100',
  subtle: 'bg-zinc-900/5 text-zinc-700 hover:bg-zinc-900/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10',
};
const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 rounded-full px-3 text-[12px] tracking-wide uppercase',
  md: 'h-9 gap-2 rounded-full px-4 text-[13px] tracking-wide uppercase',
  lg: 'h-12 gap-2 rounded-full px-6 text-sm tracking-wide uppercase',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', ...p },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...p}
    />
  );
});

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-sm border border-zinc-400/50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400">
      {children}
    </kbd>
  );
}

export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="label-mono text-zinc-500 dark:text-zinc-400">{children}</h3>
      {aside}
    </div>
  );
}
