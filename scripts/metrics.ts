// Usage: npm run metrics                                (rules-only, fully offline)
//        npm run metrics -- --ai                        (uses GEMINI_API_KEY / GROQ_API_KEY from env or .env)
//        npm run metrics -- --endpoint=https://…/api/analyze   (AI via a deployed BriefReady)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { analyze } from '../src/core/analyze.ts';
import { scoreCase, summarize, type GoldenCase } from '../src/core/metrics.ts';
import { handleAnalyze } from '../server/analyzeHandler.ts';
import { providerFromEnv } from '../server/providers.ts';
import { RateLimiter } from '../server/rateLimit.ts';

const useAi = process.argv.includes('--ai');
const endpoint = process.argv.find((a) => a.startsWith('--endpoint='))?.slice('--endpoint='.length);
const env: Record<string, string | undefined> = { ...process.env };
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !env[m[1]!]) env[m[1]!] = m[2];
  }
}
const cases = JSON.parse(readFileSync('tests/golden/cases.json', 'utf8')) as GoldenCase[];
const provider = useAi ? providerFromEnv(env) : null;
if (useAi && !provider) {
  console.error('--ai needs GEMINI_API_KEY (or AI_PROVIDER=groq + GROQ_API_KEY). Nothing was measured.');
  process.exit(1);
}

const scores = [];
let aiFailures = 0;
let aiModel = '';
let rejected = 0;
for (const c of cases) {
  let ai: unknown;
  if (endpoint) {
    const res = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: c.text }) });
    const body = (await res.json().catch(() => null)) as { items?: unknown[]; provider?: string; model?: string } | null;
    if (res.ok && body?.items) {
      ai = body;
      aiModel = `${body.provider}:${body.model}`;
    } else aiFailures++;
    await new Promise((r) => setTimeout(r, 8000)); // server limit is 8 requests/minute per IP
  } else if (provider) {
    const r = await handleAnalyze({ text: c.text }, 'metrics', { provider, fetch, limiter: new RateLimiter(1000), timeoutMs: 30_000 });
    if (r.status === 200) ai = r.body;
    else aiFailures++;
    await new Promise((res) => setTimeout(res, 4500)); // stay inside free-tier rate limits
  }
  const a = analyze(c.text, ai ? { ai } : {});
  rejected += a.rejected.length;
  const s = scoreCase(c, a);
  scores.push(s);
  const flag = s.falseConfirmed.length ? `  FALSE-CONFIRMED: ${s.falseConfirmed.join(' | ')}` : '';
  console.log(
    `${c.id.padEnd(4)} type:${s.typeCorrect ? 'ok ' : 'NO '} missing ${s.missingFound}/${s.missingExpected}  unclear ${s.unclearFound}/${s.unclearExpected}  confirmed ${s.confirmedFound}/${s.confirmedExpected}${flag}`,
  );
}

const sum = summarize(scores);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const aiLabel = endpoint ? `${aiModel || 'unknown'} via ${endpoint}` : provider ? `${provider.name}:${provider.model}` : '';
console.log(`\nMode: ${aiLabel ? `AI (${aiLabel}) + rules, verified` : 'rules-only'}`);
console.log(`Cases:                  ${sum.cases}`);
console.log(`Quote validity:         ${pct(sum.quoteValidity)}`);
console.log(`False-Confirmed rate:   ${pct(sum.falseConfirmedRate)} (${sum.falseConfirmedCount} of ${sum.confirmedItems} Confirmed items)`);
console.log(`Missing-decision recall:${pct(sum.missingRecall).padStart(7)}`);
console.log(`Unclear-phrase recall:  ${pct(sum.unclearRecall)}`);
console.log(`Confirmed-fact recall:  ${pct(sum.confirmedRecall)}`);
console.log(`Project-type accuracy:  ${pct(sum.typeAccuracy)}`);
if (aiLabel) console.log(`AI calls failed:        ${aiFailures}   AI claims rejected by verifier: ${rejected}`);

const out = aiLabel ? 'tests/golden/results-ai.json' : 'tests/golden/results-rules.json';
writeFileSync(out, JSON.stringify({ mode: aiLabel || 'rules', date: new Date().toISOString().slice(0, 10), summary: sum, cases: scores }, null, 2) + '\n');
console.log(`\nWrote ${out}`);
