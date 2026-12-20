import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { PrintBrief } from './components/PrintBrief.tsx';
import { clearLocalData } from './lib/download.ts';
import { decodeShare } from './lib/share.ts';
import { SAMPLES } from './samples.ts';
import { Header } from './components/Header.tsx';
import { InputView } from './components/InputView.tsx';
import { ReviewView } from './components/ReviewView.tsx';
import { EASE } from './lib/motion.ts';
import { useSession } from './state/useSession.ts';

/** Deep links for demos: /?sample=bakery opens that sample's review; &reply=1 also applies its sample reply. */
function initialSample() {
  const q = new URLSearchParams(window.location.search);
  const sample = SAMPLES.find((x) => x.id === q.get('sample'));
  return { text: sample?.text, reply: sample && q.get('reply') === '1' ? sample.reply : undefined };
}

export default function App() {
  const [init] = useState(initialSample);
  const s = useSession(init.text, init.reply);
  const { loadShared } = s;
  const [cleared, setCleared] = useState(false);

  // Shared link: state lives in the URL fragment, which never reaches a server.
  useEffect(() => {
    void decodeShare(window.location.hash).then((p) => {
      if (p) loadShared(p);
    });
  }, [loadShared]);
  return (
    <>
    <div className="grain relative flex min-h-dvh flex-col print:hidden">
      <Backdrop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-accent focus:text-ink focus:px-3 focus:py-2 focus:shadow dark:focus:bg-zinc-900">
        Skip to content
      </a>
      <Header onHome={s.backToInput} />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <AnimatePresence mode="wait">
          <motion.div
            key={s.stage}
            initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.4, ease: EASE } }}
            exit={{ opacity: 0, y: -8, filter: 'blur(4px)', transition: { duration: 0.18 } }}
          >
            {s.stage === 'input' ? <InputView text={s.text} setText={s.setText} aiEnabled={s.aiEnabled} setAiEnabled={s.setAiEnabled} onReview={(t) => { s.setText(t); s.review(t); }} /> : <ReviewView s={s} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <Marquee />
      <footer className="mx-auto w-full max-w-7xl px-4 pt-10 pb-8 sm:px-6">
        <div className="flex flex-col justify-between gap-6 border-b border-ink/15 pb-8 text-sm sm:flex-row dark:border-white/10">
          <p className="max-w-sm text-zinc-600 dark:text-zinc-400">Draft aid, not a contract or legal advice. No accounts. Nothing stored on a server. This browser only keeps your theme and AI preference.</p>
          <div className="label-mono flex flex-wrap items-start gap-x-6 gap-y-2 [&>*]:uppercase">
            <button
              className="underline-offset-4 hover:underline"
              onClick={() => {
                clearLocalData();
                setCleared(true);
              }}
            >
              {cleared ? 'Cleared' : 'Clear local data'}
            </button>
            <a className="underline-offset-4 hover:underline" href="https://github.com/dreameterftw/BriefReady">
              Open source (MIT) ↗
            </a>
          </div>
        </div>
        <p aria-hidden className="font-display mt-6 text-[19vw] leading-[0.8] tracking-tight text-ink/90 select-none sm:text-[16vw] lg:text-[13.5rem] dark:text-white/90">
          BriefReady
        </p>
      </footer>
    </div>
    {s.draft && <PrintBrief draft={s.draft} questions={s.questions} />}
    </>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="mx-auto grid h-full max-w-7xl grid-cols-4 px-4 sm:px-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="border-l border-ink/[0.05] last:border-r dark:border-white/[0.04]" />
        ))}
      </div>
    </div>
  );
}

const TICKER = ['Confirmed', 'Unclear', 'Missing', 'Exact quotes only', 'No assumptions as facts', 'Questions before quotes'];

function Marquee() {
  const row = [...TICKER, ...TICKER];
  return (
    <div aria-hidden className="mt-16 overflow-hidden border-y border-ink bg-ink py-3 text-paper dark:border-white/10 dark:bg-accent dark:text-ink">
      <div className="animate-marquee flex w-max">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0">
            {row.map((t, i) => (
              <span key={i} className="font-display flex items-center gap-6 pr-6 text-3xl">
                {t}
                <span className="inline-block size-2.5 rounded-full bg-current" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
