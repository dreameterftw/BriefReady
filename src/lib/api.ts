import type { ProjectType } from '../core/types.ts';

export type AiOutcome =
  | { ok: true; items: unknown[]; provider: string; model: string }
  | { ok: false; reason: string };

const REASONS: Record<string, string> = {
  not_configured: 'AI is not configured on this server',
  rate_limited: 'AI is busy (rate limit reached)',
  timeout: 'AI took too long',
  invalid_output: 'AI returned unusable output',
  too_long: 'Request is too long for AI',
};

/** Ask the server for AI proposals. Never throws: any failure becomes a reason string. */
export async function requestAi(text: string, projectType?: ProjectType, timeoutMs = 15_000): Promise<AiOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, projectType }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => null)) as { items?: unknown[]; provider?: string; model?: string; error?: string } | null;
    if (res.ok && body && Array.isArray(body.items)) {
      return { ok: true, items: body.items, provider: body.provider ?? 'ai', model: body.model ?? '' };
    }
    return { ok: false, reason: REASONS[body?.error ?? ''] ?? 'AI is unavailable right now' };
  } catch (e) {
    return { ok: false, reason: (e as Error)?.name === 'AbortError' ? REASONS.timeout! : 'AI is unavailable right now' };
  } finally {
    clearTimeout(timer);
  }
}
