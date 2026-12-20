import type { BriefDraft } from '../core/brief.ts';
import type { ProjectType } from '../core/types.ts';

/**
 * Shareable links without a server: the state is compressed into the URL fragment (#s=…).
 * Browsers never send the fragment to any server, so nothing is uploaded or stored.
 */
export interface SharePayload {
  v: 1;
  source: string;
  proposals?: unknown[];
  type?: ProjectType;
  replies: { text: string; proposals?: unknown[] }[];
  draft: BriefDraft;
}

const toB64Url = (bytes: Uint8Array) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function encodeShare(p: SharePayload, base = `${location.origin}${location.pathname}`): Promise<string> {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('deflate-raw'));
  return `${base}#s=${toB64Url(bytes)}`;
}

export async function decodeShare(hash: string): Promise<SharePayload | null> {
  const m = hash.match(/^#s=([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  try {
    const bytes = await pipe(fromB64Url(m[1]!), new DecompressionStream('deflate-raw'));
    const p = JSON.parse(new TextDecoder().decode(bytes)) as SharePayload;
    return p && p.v === 1 && typeof p.source === 'string' && p.draft ? p : null;
  } catch {
    return null;
  }
}
