import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_CHIMING, OrbitChimes, orbitPitch } from '../web/chimes.js';

const world = (id, angle, radius = 1, extra = {}) => ({
  id,
  kind: 'rocky',
  parent: null,
  pos: { x: radius * Math.cos(angle), y: radius * Math.sin(angle) },
  ...extra,
});
const at = (tick, ...worlds) => ({
  generation: 1,
  tick,
  playing: true,
  bodies: [{ id: 0, kind: 'star', pos: { x: 0, y: 0 } }, ...worlds],
});

test('wider orbits ring lower and every pitch stays in A minor pentatonic', () => {
  let last = Infinity;
  for (let r = 0.2; r < 7; r += 0.05) {
    const pitch = orbitPitch(r);
    assert.ok(pitch <= last && pitch >= 45 && pitch <= 82);
    assert.ok([9, 0, 2, 4, 7].includes(pitch % 12), `${pitch} leaves the scale`);
    last = pitch;
  }
  assert.ok(orbitPitch(0.25) - orbitPitch(6) > 24);
  assert.ok(Number.isFinite(orbitPitch(NaN)));
});

test('a world rings once per turn in either direction and never at the far side', () => {
  for (const direction of [1, -1]) {
    const chimes = new OrbitChimes();
    let rung = 0;
    for (let i = 0; i <= 300; i++)
      rung += chimes.update(at(i, world(1, direction * (0.3 + (i * Math.PI * 2) / 100)))).length;
    assert.equal(rung, 3);
  }
});

test('rewinds, pauses, dust, moons and crowds stay silent', () => {
  const chimes = new OrbitChimes();
  chimes.update(at(5, world(1, -0.1)));
  assert.deepEqual(chimes.update({ ...at(1, world(1, 0.1)) }), []);
  chimes.update(at(6, world(1, -0.1)));
  assert.deepEqual(chimes.update({ ...at(7, world(1, 0.1)), playing: false }), []);
  const quiet = [{ kind: 'dust' }, { parent: 9 }];
  for (const extra of quiet) {
    const each = new OrbitChimes();
    each.update(at(1, world(1, -0.1, 1, extra)));
    assert.deepEqual(each.update(at(2, world(1, 0.1, 1, extra))), []);
  }
  const crowd = (angle) => Array.from({ length: MAX_CHIMING + 1 }, (_, i) => world(i + 1, angle));
  chimes.update(at(8, ...crowd(-0.1)));
  assert.deepEqual(chimes.update(at(9, ...crowd(0.1))), []);
  assert.equal(chimes.angles.size, 0);
});
