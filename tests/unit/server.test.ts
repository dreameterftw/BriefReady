import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { handleAnalyze, parseModelJson } from '../../server/analyzeHandler.ts';
import { buildUserPrompt } from '../../server/prompt.ts';
import { providerFromEnv, type FetchLike } from '../../server/providers.ts';
import { RateLimiter } from '../../server/rateLimit.ts';
import { getChecklist } from '../../src/rules/checklists.ts';

const gemini = { name: 'gemini' as const, apiKey: 'k', model: 'm' };
const groq = { name: 'groq' as const, apiKey: 'k', model: 'm' };
const ok = (obj: unknown) => new Response(JSON.stringify(obj), { status: 200 });
const geminiReply = (text: string) => ok({ candidates: [{ content: { parts: [{ text }] } }] });
const groqReply = (text: string) => ok({ choices: [{ message: { content: text } }] });
const ITEMS = JSON.stringify({ items: [{ category: 'feature', text: 'Contact form', status: 'confirmed', quote: 'contact form', decision: 'features' }] });
const deps = (fetch: FetchLike, provider: typeof gemini | typeof groq | null = gemini) => ({
  provider,
  fetch,
  limiter: new RateLimiter(100),
  timeoutMs: 200,
});
const REQ = { text: 'Need a website with a contact form.' };

describe('handleAnalyze', () => {
  it('returns validated items from Gemini', async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(geminiReply(ITEMS));
    const r = await handleAnalyze(REQ, 'ip', deps(fetch));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ provider: 'gemini', items: [expect.objectContaining({ text: 'Contact form' })] });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toContain('generativelanguage.googleapis.com');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
  });

  it('works with Groq and strips code fences', async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(groqReply('```json\n' + ITEMS + '\n```'));
    const r = await handleAnalyze(REQ, 'ip', deps(fetch, groq));
    expect(r.status).toBe(200);
    expect(fetch.mock.calls[0]![0]).toContain('api.groq.com');
  });

  it('retries exactly once on invalid JSON, then succeeds', async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValueOnce(geminiReply('not json')).mockResolvedValueOnce(geminiReply(ITEMS));
    const r = await handleAnalyze(REQ, 'ip', deps(fetch));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(r.status).toBe(200);
  });

  it('gives up after one retry with invalid_output', async () => {
    const fetch = vi.fn<FetchLike>().mockImplementation(async () => geminiReply('{"nope": true}'));
    const r = await handleAnalyze(REQ, 'ip', deps(fetch));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(r).toEqual({ status: 502, body: { error: 'invalid_output' } });
  });

  it('falls back to plain JSON mode if the schema option is rejected', async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValueOnce(new Response('', { status: 400 })).mockResolvedValueOnce(geminiReply(ITEMS));
    const r = await handleAnalyze(REQ, 'ip', deps(fetch));
    expect(r.status).toBe(200);
    expect(JSON.parse(fetch.mock.calls[1]![1].body as string).generationConfig.responseJsonSchema).toBeUndefined();
  });

  it('maps provider 429 to rate_limited and network errors to unavailable', async () => {
    expect((await handleAnalyze(REQ, 'ip', deps(vi.fn<FetchLike>().mockResolvedValue(new Response('', { status: 429 }))))).body).toEqual({ error: 'rate_limited' });
    expect((await handleAnalyze(REQ, 'ip', deps(vi.fn<FetchLike>().mockRejectedValue(new TypeError("net"))))).body).toEqual({ error: 'unavailable' });
  });

  it('times out', async () => {
    const hang: FetchLike = (_u, init) =>
      new Promise((_r, reject) => init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    expect((await handleAnalyze(REQ, 'ip', deps(hang))).body).toEqual({ error: 'timeout' });
  });

  it('validates input, length and configuration before calling the model', async () => {
    const fetch = vi.fn<FetchLike>();
    expect((await handleAnalyze({}, 'ip', deps(fetch))).status).toBe(400);
    expect((await handleAnalyze({ text: 'x'.repeat(4001) }, 'ip', deps(fetch))).status).toBe(413);
    expect((await handleAnalyze(REQ, 'ip', deps(fetch, null))).body).toEqual({ error: 'not_configured' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rate limits per client', async () => {
    const d = { ...deps(vi.fn<FetchLike>().mockImplementation(async () => geminiReply(ITEMS))), limiter: new RateLimiter(2) };
    await handleAnalyze(REQ, 'a', d);
    await handleAnalyze(REQ, 'a', d);
    expect((await handleAnalyze(REQ, 'a', d)).status).toBe(429);
    expect((await handleAnalyze(REQ, 'b', d)).status).toBe(200);
  });
});

describe('helpers', () => {
  it('providerFromEnv picks the provider and needs a key', () => {
    expect(providerFromEnv({})).toBeNull();
    expect(providerFromEnv({ GEMINI_API_KEY: 'g' })).toMatchObject({ name: 'gemini', model: 'gemini-3.5-flash-lite' });
    expect(providerFromEnv({ AI_PROVIDER: 'groq', GROQ_API_KEY: 'q', GROQ_MODEL: 'x' })).toMatchObject({ name: 'groq', model: 'x' });
    expect(providerFromEnv({ AI_PROVIDER: 'groq', GEMINI_API_KEY: 'g' })).toBeNull();
  });

  it('rate limiter window slides', () => {
    let t = 0;
    const rl = new RateLimiter(1, 1000, () => t);
    expect(rl.allow('x')).toBe(true);
    expect(rl.allow('x')).toBe(false);
    t = 1001;
    expect(rl.allow('x')).toBe(true);
  });

  it('prompt fences the request and lists checklist ids', () => {
    const p = buildUserPrompt('hello', 'website', getChecklist('website'));
    expect(p).toContain('<<<REQUEST\nhello\nREQUEST>>>');
    expect(p).toContain('- deadline: Deadline');
  });

  it('parseModelJson tolerates fences and rejects garbage', () => {
    expect(parseModelJson('```json\n{"items":[]}\n```')).toEqual({ items: [] });
    expect(parseModelJson('oops')).toBeUndefined();
  });
});

describe('api/analyze.js bundle', () => {
  it('is up to date with its sources (run `npm run build:api` if this fails)', async () => {
    const r = await build({ entryPoints: ['server/vercelEntry.ts'], bundle: true, platform: 'node', format: 'esm', write: false, metafile: true, external: ['@vercel/node'] });
    const inputs = Object.keys(r.metafile.inputs).filter((p) => !p.includes('node_modules')).sort();
    const h = createHash('sha256');
    for (const p of inputs) h.update(p + '\n' + readFileSync(p, 'utf8').replace(/\r\n/g, '\n'));
    expect(readFileSync('api/analyze.js', 'utf8')).toContain(`// source-hash: ${h.digest('hex')}`);
  });
});
