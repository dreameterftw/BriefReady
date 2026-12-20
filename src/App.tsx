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
    <div className="relative flex min-h-dvh flex-col print:hidden">
      <Backdrop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow dark:focus:bg-zinc-900">
        Skip to content
      </a>
      <Header onHome={s.backToInput} />
      <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <AnimatePresence mode="wait">
          <motion.div
            key={s.stage}
            initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.4, ease: EASE } }}
            exit={{ opacity: 0, y: -8, filter: 'blur(4px)', transition: { duration: 0.18 } }}
          >
            {s.stage === 'input' ? <InputView text={s.text} setText={s.setText} aiEnabled={s.aiEnabled} setAiEnabled={s.setAiEnabled} onReview={(t) => { s.setText(t); s.review(t); }} /> : <ReviewView s={s} />}
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="border-t border-zinc-900/5 py-6 text-center text-sm text-zinc-500 dark:border-white/5">
        <p>Draft aid, not a contract or legal advice.</p>
        <p className="mt-2 text-xs text-zinc-400">
          No accounts. Nothing stored on a server. This browser only keeps your theme and AI preference.{' '}
          <button
            className="underline underline-offset-2 hover:text-zinc-600 dark:hover:text-zinc-300"
            onClick={() => {
              clearLocalData();
              setCleared(true);
            }}
          >
            {cleared ? 'Cleared' : 'Clear local data'}
          </button>
          {' · '}
          <a className="underline underline-offset-2 hover:text-zinc-600 dark:hover:text-zinc-300" href="https://github.com/dreameterftw/BriefReady">
            Open source (MIT)
          </a>
        </p>
      </footer>
    </div>
    {s.draft && <PrintBrief draft={s.draft} questions={s.questions} />}
    </>
  );
}

function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(0_0_0/0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgb(0_0_0/0.035)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)] dark:bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)]" />
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-400/25 via-violet-400/15 to-fuchsia-300/20 blur-3xl dark:from-indigo-500/20 dark:via-violet-500/10 dark:to-fuchsia-500/10" />
    </div>
  );
}
