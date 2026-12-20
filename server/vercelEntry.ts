import { createHash } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleAnalyze } from './analyzeHandler.ts';
import { providerFromEnv } from './providers.ts';
import { RateLimiter } from './rateLimit.ts';

const limiter = new RateLimiter();

/** POST /api/analyze  { text, projectType? } → { items, provider, model } | { error } */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0]!.trim();
  const key = createHash('sha256').update(ip).digest('hex').slice(0, 16);
  const result = await handleAnalyze(req.body, key, {
    provider: providerFromEnv(process.env),
    fetch: (url, init) => fetch(url, init),
    limiter,
  });
  // Deliberately no logging of the request body or model output.
  return res.status(result.status).json(result.body);
}
