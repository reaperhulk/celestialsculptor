import test from 'node:test';
import assert from 'node:assert/strict';
import { ERUPTING, squeeze } from '../web/tides.js';

const EARTH = 3.003e-6;
const system = (host, moon, near, far) => ({
  bodies: [
    { id: 0, kind: 'star', mass: 1, parent: null },
    { id: 1, parent: null, ...host, mass: host.mass * EARTH },
    { id: 2, parent: 1, mass: 0.1 * EARTH, ...moon },
  ],
  moon_orbits: [
    [2, { bound: true, periapsis: near, apoapsis: far, eccentricity: (far - near) / (far + near) }],
  ],
});
const of = (...args) => {
  const state = system(...args);
  return squeeze(state, state.bodies[2]);
};
const giant = { kind: 'giant', mass: 120 };

test('only a stretched path close to a giant heats a moon', () => {
  assert.ok(of(giant, { kind: 'rocky' }, 0.024, 0.031) >= ERUPTING);
  assert.ok(of(giant, { kind: 'ice' }, 0.024, 0.031) >= ERUPTING);
  assert.equal(of(giant, { kind: 'rocky' }, 0.0299, 0.0301), 0, 'a round path squeezes nothing');
  assert.equal(of({ kind: 'rocky', mass: 1 }, { kind: 'rocky' }, 0.0033, 0.0042), 0, 'our Moon');
  assert.equal(of(giant, { kind: 'dust' }, 0.024, 0.031), 0);
});
test('closer and more stretched is hotter, up to a limit', () => {
  const heat = [
    of(giant, { kind: 'rocky' }, 0.045, 0.047),
    of(giant, { kind: 'rocky' }, 0.034, 0.036),
    of(giant, { kind: 'rocky' }, 0.026, 0.034),
  ];
  assert.ok(heat[0] < heat[1] && heat[1] < heat[2] && heat[2] <= 1, heat.join(' '));
});
test('planets, probes without a host and fallen moons are left alone', () => {
  const state = system(giant, { kind: 'rocky' }, 0.024, 0.031);
  assert.equal(squeeze(state, state.bodies[1]), 0);
  assert.equal(squeeze({ ...state, moon_orbits: [] }, state.bodies[2]), 0);
  assert.equal(squeeze(state, { id: 9, kind: 'rocky', parent: 7, mass: EARTH }), 0);
});
