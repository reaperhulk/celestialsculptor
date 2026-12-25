// A whole experiment in a link. The address fragment stays in the browser, so opening
// or sharing one sends nothing to any server.
import { parseReplay } from './storage.js';

export const LINK_LIMIT = 8000;
const MAX_REPLAY = 512_000,
  KEY = 'system';
const base64url = (bytes) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
const fromBase64url = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
async function pump(bytes, transform, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader(),
    parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    // A tiny link may unpack to anything; stop reading once it cannot be a replay.
    if (size > limit) {
      await reader.cancel();
      throw new Error('This link holds more than an experiment can.');
    }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
export async function shareLink(replay, base) {
  const packed = await pump(
      new TextEncoder().encode(replay),
      new CompressionStream('deflate-raw'),
      Infinity,
    ),
    code = base64url(packed);
  if (code.length > LINK_LIMIT)
    throw new Error('This experiment has too many edits for a link. Export a file instead.');
  const url = new URL(base);
  url.search = '';
  url.hash = `${KEY}=${code}`;
  return url.href;
}
// The replay inside an address fragment, or null when there is none.
export async function sharedReplay(hash) {
  const code = new URLSearchParams(hash.replace(/^#/, '')).get(KEY);
  if (code === null) return null;
  try {
    if (!/^[\w-]+$/.test(code) || code.length > LINK_LIMIT) throw new Error();
    const text = new TextDecoder().decode(
      await pump(fromBase64url(code), new DecompressionStream('deflate-raw'), MAX_REPLAY),
    );
    return JSON.stringify(parseReplay(text));
  } catch {
    throw new Error('This shared link is damaged or incomplete.');
  }
}
