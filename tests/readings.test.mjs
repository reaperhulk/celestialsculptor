import test from 'node:test';
import assert from 'node:assert/strict';
import { laneReading, orbitReading, distance, period, quantity } from '../web/readings.js';
import { launchPath } from '../web/geometry.js';
test('small satellites retain useful mass, period, frame and distance precision', () => {
  const body = {
      id: 2,
      kind: 'rocky',
      mass: 0.003 * 3.003e-6,
      pos: { x: 3, y: 0.05 },
      vel: { x: -1, y: 1 },
    },
    host = { id: 1, pos: { x: 3, y: 0 }, vel: { x: 0, y: 1 } };
  const text = orbitReading(
    body,
    {
      distance: 0.05,
      calm: true,
      bound: true,
      habitable: false,
      eccentricity: 0.000006,
      periapsis: 0.05,
      apoapsis: 0.05,
      period_years: 0.2,
    },
    host,
  );
  assert.match(text, /0.003 Earth masses/);
  assert.match(text, /Calm orbit/);
  assert.match(text, /Counterclockwise around World 1/);
  assert.match(text, /days/);
  assert.match(distance(0.001), /km/);
  assert.equal(period(null), 'no return');
  assert.equal(quantity(NaN), '—');
});
test('retrograde previews travel along the same orbit in reverse', () => {
  const a = launchPath(1, 0, 1),
    b = launchPath(1, 0, -1);
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    assert.equal(a[i][0], b[i][0]);
    assert.ok(Math.abs(a[i][1] + b[i][1]) < 1e-12);
  }
});
test('axial spin readings distinguish its direction from reversed orbital motion', async () => {
  const { spinReading, spinRate } = await import('../web/readings.js');
  const host = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } },
    body = {
      mass: 1,
      radius: 1,
      pos: { x: 1, y: 0 },
      vel: { x: 0, y: -1 },
      spin: 0.4 * 2 * Math.PI,
    };
  assert.match(spinReading(body, host), /opposite sense/);
  body.spin *= -1;
  assert.match(spinReading(body, host), /same sense/);
  body.spin = 0;
  assert.equal(spinReading(body, host), 'No axial rotation.');
  assert.equal(spinRate('2', -1), -4 * Math.PI);
  for (const x of ['', -1, 1001, Infinity]) assert.throws(() => spinRate(x, 1));
});
test('a shared orbit is read from the heavier world, the way it is moving', () => {
  const at = (degrees, r = 5) => ({
      x: r * Math.cos((degrees * Math.PI) / 180),
      y: r * Math.sin((degrees * Math.PI) / 180),
    }),
    system = (way) => [
      { id: 0, mass: 1, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 } },
      { id: 1, kind: 'giant', mass: 1e-3, parent: null, pos: at(0), vel: { x: 0, y: way } },
    ];
  assert.match(laneReading(at(60), 1e-6, system(1)), /^60° ahead of /);
  assert.match(laneReading(at(60), 1e-6, system(-1)), /^60° behind /);
  assert.match(laneReading(at(178), 1e-6, system(1)), /^opposite /);
  assert.equal(laneReading(at(60, 6), 1e-6, system(1)), null, 'another orbit');
  assert.equal(laneReading(at(60), 1e-2, system(1)), null, 'the heavier world leads');
});
