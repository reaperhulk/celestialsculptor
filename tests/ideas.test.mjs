import test from 'node:test';
import assert from 'node:assert/strict';
import { ideas } from '../web/ideas.js';
import { PHENOMENA } from '../web/phenomena.js';
import { RECORDS } from '../web/records.js';

test('there is always something left to try', () => {
  const fresh = ideas({});
  assert.equal(fresh.length, PHENOMENA.length + RECORDS.length);
  assert.equal(fresh[0].text, PHENOMENA[0].hint);
  const veteran = ideas({ seen: PHENOMENA.map((p) => p.id), records: { calm: 34 } });
  assert.equal(veteran.length, RECORDS.length);
  assert.match(veteran[0].text, /^Set a first record/);
  assert.equal(veteran.at(-1).name, 'Beat 34 years');
  assert.equal(new Set(veteran.map(({ id }) => id)).size, RECORDS.length);
});
