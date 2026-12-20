import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/core/analyze.ts';
import { generateBrief, toDraft } from '../../src/core/brief.ts';
import { decodeShare, encodeShare } from '../../src/lib/share.ts';
import { SAMPLES } from '../../src/samples.ts';

describe('share links', () => {
  it('round-trips the full state through the URL fragment only', async () => {
    const src = SAMPLES[0]!.text;
    const payload = { v: 1 as const, source: src, replies: [{ text: SAMPLES[0]!.reply }], draft: toDraft(generateBrief(analyze(src))) };
    const url = await encodeShare(payload, 'https://example.test/');
    expect(url.startsWith('https://example.test/#s=')).toBe(true);
    expect(url.length).toBeLessThan(8000);
    expect(await decodeShare(url.slice(url.indexOf('#')))).toEqual(payload);
  });

  it('rejects malformed fragments', async () => {
    expect(await decodeShare('#s=not-valid')).toBeNull();
    expect(await decodeShare('#other')).toBeNull();
  });
});
