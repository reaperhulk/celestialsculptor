import test from 'node:test';
import assert from 'node:assert/strict';
import { laneGap, moonLanes, moonRegion, openLane } from '../web/moons.js';
test('moon guidance adapts to mass and rejects an unbound host or impossible Hill region', () => {
  const giant = { mass: 318 * 3.003e-6, radius: 0.002 * Math.cbrt(318) },
    orbit = { bound: true, periapsis: 3 };
  const small = moonRegion(giant, orbit, 1, 0.01),
    large = moonRegion(giant, orbit, 1, 1);
  assert.ok(small.available && large.available);
  assert.ok(large.min > small.min);
  assert.equal(large.max, small.max);
  assert.equal(moonRegion(giant, { ...orbit, bound: false }, 1, 0.01).available, false);
  assert.equal(moonRegion(giant, { ...orbit, periapsis: 0.1 }, 1, 0.01).available, false);
  assert.equal(moonRegion(giant, orbit, 1, NaN).available, false);
});

test('each new moon is offered the widest gap between the others', () => {
  const region = { min: 0.01, max: 0.09 };
  assert.ok(Math.abs(openLane(region, []) - 0.03) < 1e-12);
  const outside = openLane(region, [[0.03, 0.03]]);
  assert.ok(outside < 0.0115 || outside > 0.08, String(outside));
  const between = openLane(region, [
    [0.01, 0.011],
    [0.08, 0.09],
  ]);
  assert.ok(between > 0.025 && between < 0.04, String(between));
  assert.equal(laneGap(0.0105, [[0.01, 0.011]]), 0);
  assert.equal(laneGap(0.0105, []), Infinity);
  const state = {
    bodies: [
      { id: 1, parent: null },
      { id: 2, parent: 1 },
      { id: 3, parent: 9 },
    ],
    moon_orbits: [[2, { bound: true, periapsis: 1, apoapsis: 2 }]],
  };
  assert.deepEqual(moonLanes(state, 1), [[1, 2]]);
});
