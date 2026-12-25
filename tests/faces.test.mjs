import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUDED, GROUNDS, faceOf, faceSystem, groundOf, lookOf } from '../web/faces.js';
import { planetFragment } from '../web/planet-shaders.js';

test('neighbors never share a kind of ground, and a seed always gives the same faces', () => {
  const faces = (seed) => {
    faceSystem({ config: { seed } });
    return Array.from({ length: 40 }, (_, i) => faceOf(i + 1));
  };
  for (const seed of [0, 1, 42, 719, 4294967295]) {
    const once = faces(seed);
    assert.ok(once.every((x) => x >= 0 && x < 1));
    const grounds = once.map(groundOf);
    grounds.forEach((ground, i) => i && assert.notEqual(ground, grounds[i - 1]));
    assert.equal(new Set(grounds).size, GROUNDS.length + 1);
    faces(seed + 1);
    assert.deepEqual(faces(seed), once);
  }
  assert.notDeepEqual(faces(1), faces(2));
});
test('every challenge has a look of its own, and the sandbox keeps the one of its seed', () => {
  const looks = Array.from({ length: 16 }, (_, mission) => lookOf({ seed: 42, mission }));
  assert.equal(new Set(looks).size, 16);
  assert.equal(lookOf({ seed: 7, mission: null, contract: null }), 7);
  assert.notEqual(lookOf({ seed: 42, contract: 1 }), lookOf({ seed: 42, contract: 2 }));
});
test('our own neighbors look like themselves', () => {
  faceSystem({ config: { seed: 1957 } });
  // Basalt, cloud, rust and basalt.
  assert.deepEqual(
    [1, 2, 4, 6].map((id) => groundOf(faceOf(id))),
    [2, CLOUDED, 0, 2],
  );
});
test('the shader draws the same kinds of ground', () => {
  for (const edge of GROUNDS)
    assert.ok(planetFragment.includes(`kind<${String(edge).slice(1)}?`), `edge ${edge}`);
});
