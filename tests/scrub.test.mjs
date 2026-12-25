import test from 'node:test';
import assert from 'node:assert/strict';
import { Seeker, followsThumb } from '../web/scrub.js';

test('only the newest wish is answered while an earlier one is on its way', async () => {
  const asked = [],
    release = [],
    seeker = new Seeker((tick) => {
      asked.push(tick);
      return new Promise((resolve) => release.push(resolve));
    });
  const done = seeker.to(100);
  for (const tick of [90, 80, 70]) void seeker.to(tick);
  assert.deepEqual(asked, [100]);
  release.shift()();
  await new Promise(setImmediate);
  assert.deepEqual(asked, [100, 70]);
  release.shift()();
  await done;
  assert.equal(seeker.busy, false);
});
test('a refused moment does not block the next one', async () => {
  const asked = [],
    seeker = new Seeker(async (tick) => {
      asked.push(tick);
      if (tick < 0) throw new Error('no');
    });
  await seeker.to(-1);
  await seeker.to(5);
  assert.deepEqual(asked, [-1, 5]);
});
test('only small and young systems follow the thumb', () => {
  const at = (bodies, years) =>
    followsThumb({ bodies: { length: bodies }, timeline_end: years * 512 });
  assert.equal(at(8, 20), true);
  assert.equal(at(500, 20), false);
  assert.equal(at(8, 500), false);
});
