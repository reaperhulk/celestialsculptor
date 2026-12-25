import test from 'node:test';
import assert from 'node:assert/strict';
import { Moments, Seeker, followsThumb } from '../web/scrub.js';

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

test('great moments stay on the line until another road is taken', () => {
  const moments = new Moments(),
    at = (end, events, seed = 1) => ({ timeline_end: end, events, config: { seed } }),
    hit = { tick: 40, kind: 'collision', body: 2, impact: { consumed: 3 } },
    gone = { tick: 90, kind: 'escape', body: 2 };
  moments.hear(at(50, [{ tick: 1, kind: 'placed', body: 2 }, hit]));
  moments.hear(at(100, [hit, gone]));
  // Later states no longer carry the first ones.
  moments.hear(at(200, []));
  assert.deepEqual(
    moments.list.map((m) => m.tick),
    [40, 90],
  );
  assert.equal(moments.layers().split('no-repeat').length - 1, 2);
  // From the end back to a little before each moment, to the start, and forward again.
  assert.deepEqual(
    [
      moments.beside(200, -1),
      moments.beside(66, -1),
      moments.beside(16, -1),
      moments.beside(0, -1),
    ],
    [66, 16, 0, 0],
  );
  assert.deepEqual(
    [moments.beside(0, 1), moments.beside(70, 1), moments.beside(200, 1)],
    [16, 200, 200],
  );
  moments.hear(at(60, []));
  assert.deepEqual(
    moments.list.map((m) => m.tick),
    [40],
  );
  moments.hear(at(70, [], 2));
  assert.equal(moments.list.length, 0);
});
