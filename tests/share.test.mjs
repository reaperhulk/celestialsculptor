import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { LINK_LIMIT, sharedReplay, shareLink } from '../web/share.js';
import { SAVE_VERSION } from '../web/version.js';

const replay = (count) =>
  JSON.stringify({
    version: SAVE_VERSION,
    config: { seed: 42, mission: null, star_mass: 1 },
    commands: Array.from({ length: count }, (_, i) => ({
      tick: i * 7,
      command: { type: 'launch', kind: 'rocky', radius: Math.sin(i) + 2, angle: i / 3, speed: 1 },
    })),
    end_tick: 512,
  });
const base = 'https://example.test/game/?fps=1#old';

test('a link carries the exact experiment and nothing else from the address', async () => {
  const link = new URL(await shareLink(replay(12), base));
  assert.equal(link.origin + link.pathname, 'https://example.test/game/');
  assert.equal(link.search, '');
  assert.ok(link.href.length < 900, `${link.href.length} characters`);
  assert.equal(await sharedReplay(link.hash), replay(12));
});
test('ordinary addresses hold no system, and huge experiments ask for a file', async () => {
  assert.equal(await sharedReplay(''), null);
  assert.equal(await sharedReplay('#about'), null);
  await assert.rejects(shareLink(replay(2000), base), /Export a file/);
});
test('damaged, foreign and oversized links are refused', async () => {
  const link = new URL(await shareLink(replay(3), base)).hash,
    pack = (value) => `#system=${deflateRawSync(value).toString('base64url')}`;
  for (const hash of [
    link.slice(0, -9),
    '#system=',
    '#system=<script>',
    pack('not json'),
    pack(JSON.stringify({ version: 1 })),
    pack(Buffer.alloc(4_000_000)),
    `#system=${'A'.repeat(LINK_LIMIT + 1)}`,
  ])
    await assert.rejects(sharedReplay(hash), /damaged or incomplete/, hash.slice(0, 40));
});
