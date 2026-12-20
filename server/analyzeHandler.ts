import { MAX_INPUT_CHARS } from '../src/core/limits.ts';
import { AiResponseSchema } from '../src/core/schema.ts';
import { PROJECT_TYPES, type ProjectType } from '../src/core/types.ts';
import { detectProjectType, getChecklist } from '../src/rules/index.ts';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.ts';
import { ProviderError, callProvider, type FetchLike, type ProviderConfig } from './providers.ts';
import { RateLimiter } from './rateLimit.ts';

/**
 * Framework-free core of POST /api/analyze. Returns a status + JSON body.
 * Privacy: the request text is held in memory for this call only and never logged.
 */
export type AnalyzeError = 'bad_input' | 'too_long' | 'rate_limited' | 'not_configured' | 'unavailable' | 'timeout' | 'invalid_output';

export interface HandlerResult {
  status: number;
  body: { items: unknown[]; provider: string; model: string } | { error: AnalyzeError };
}

export interface HandlerDeps {
  provider: ProviderConfig | null;
  fetch: FetchLike;
  limiter: RateLimiter;
  timeoutMs?: number;
}

/** Strip code fences some models add, then parse. */
export function parseModelJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    return undefined;
  }
}

export async function handleAnalyze(input: unknown, clientKey: string, deps: HandlerDeps): Promise<HandlerResult> {
  const body = input as { text?: unknown; projectType?: unknown } | null;
  if (!body || typeof body.text !== 'string' || !body.text.trim()) return { status: 400, body: { error: 'bad_input' } };
  if (body.text.length > MAX_INPUT_CHARS) return { status: 413, body: { error: 'too_long' } };
  if (!deps.limiter.allow(clientKey)) return { status: 429, body: { error: 'rate_limited' } };
  if (!deps.provider) return { status: 503, body: { error: 'not_configured' } };

  const projectType: ProjectType =
    typeof body.projectType === 'string' && (PROJECT_TYPES as readonly string[]).includes(body.projectType)
      ? (body.projectType as ProjectType)
      : detectProjectType(body.text).type;
  const user = buildUserPrompt(body.text, projectType, getChecklist(projectType));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? 12_000);
  try {
    let structured = true;
    // First try + exactly one automatic retry on invalid JSON (or an unsupported schema option).
    for (let attempt = 0; attempt < 2; attempt++) {
      let raw: string;
      try {
        raw = await callProvider(deps.provider, SYSTEM_PROMPT, user, { fetch: deps.fetch, signal: controller.signal, structured });
      } catch (e) {
        if (e instanceof ProviderError && e.kind === 'bad_request' && structured && attempt === 0) {
          structured = false; // model may not support JSON-schema mode; retry with plain JSON mode
          continue;
        }
        throw e;
      }
      const parsed = AiResponseSchema.safeParse(parseModelJson(raw));
      if (parsed.success) {
        return { status: 200, body: { items: parsed.data.items, provider: deps.provider.name, model: deps.provider.model } };
      }
    }
    return { status: 502, body: { error: 'invalid_output' } };
  } catch (e) {
    const kind = e instanceof ProviderError ? e.kind : 'unavailable';
    if (kind === 'rate_limited') return { status: 429, body: { error: 'rate_limited' } };
    if (kind === 'timeout') return { status: 504, body: { error: 'timeout' } };
    return { status: 502, body: { error: 'unavailable' } };
  } finally {
    clearTimeout(timer);
  }
}
