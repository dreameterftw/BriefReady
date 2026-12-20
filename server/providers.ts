import { RESPONSE_JSON_SCHEMA } from './prompt.ts';

export type ProviderName = 'gemini' | 'groq';

export interface ProviderConfig {
  name: ProviderName;
  apiKey: string;
  model: string;
}

export class ProviderError extends Error {
  constructor(
    public kind: 'rate_limited' | 'unavailable' | 'bad_request' | 'timeout',
    public status?: number,
  ) {
    super(kind);
  }
}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

const DEFAULT_MODELS: Record<ProviderName, string> = {
  gemini: 'gemini-3.5-flash-lite',
  groq: 'llama-3.3-70b-versatile',
};

/** Reads server-side env only. Returns null when no key is configured (→ rules-only). */
export function providerFromEnv(env: Record<string, string | undefined>): ProviderConfig | null {
  const name: ProviderName = env.AI_PROVIDER?.toLowerCase() === 'groq' ? 'groq' : 'gemini';
  const apiKey = name === 'groq' ? env.GROQ_API_KEY : env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = (name === 'groq' ? env.GROQ_MODEL : env.GEMINI_MODEL) || DEFAULT_MODELS[name];
  return { name, apiKey, model };
}

function classify(status: number): ProviderError {
  if (status === 429) return new ProviderError('rate_limited', status);
  if (status === 400 || status === 404 || status === 422) return new ProviderError('bad_request', status);
  return new ProviderError('unavailable', status);
}

/** One call to the model. Returns the raw text the model produced. */
export async function callProvider(
  cfg: ProviderConfig,
  system: string,
  user: string,
  opts: { fetch: FetchLike; signal: AbortSignal; structured: boolean },
): Promise<string> {
  let res: Response;
  try {
    res =
      cfg.name === 'gemini'
        ? await opts.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`, {
            method: 'POST',
            signal: opts.signal,
            headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: [{ role: 'user', parts: [{ text: user }] }],
              generationConfig: {
                temperature: 0,
                maxOutputTokens: 4096,
                responseMimeType: 'application/json',
                ...(opts.structured ? { responseJsonSchema: RESPONSE_JSON_SCHEMA } : {}),
              },
            }),
          })
        : await opts.fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            signal: opts.signal,
            headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
            body: JSON.stringify({
              model: cfg.model,
              temperature: 0,
              max_tokens: 4096,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: system },
                { role: 'user', content: user },
              ],
            }),
          });
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new ProviderError('timeout');
    throw new ProviderError('unavailable');
  }
  if (!res.ok) throw classify(res.status);

  const body: unknown = await res.json().catch(() => null);
  const text =
    cfg.name === 'gemini'
      ? (body as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
      : (body as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content;
  return typeof text === 'string' ? text : '';
}
