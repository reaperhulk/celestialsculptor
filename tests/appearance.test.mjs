import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bodyDiameter,
  displayDiameter,
  contactRadius,
  hillRadius,
  HILL_FRACTION,
  orbitPath,
  strongestPerturber,
  fitZoom,
  shadowBetween,
  ringGlow,
  scorch,
} from '../web/appearance.js';
import { PlanetStream, POINT_FLOATS } from '../web/vertices.js';
test('visible collision growth preserves the radius/volume law across viewports', () => {
  for (const height of [240, 400, 620, 1000])
    for (const zoom of [1, 3.5, 9]) {
      const a = bodyDiameter({ kind: 'rocky', mass: 3.003e-6 }, height, zoom),
        b = bodyDiameter({ kind: 'rocky', mass: 8 * 3.003e-6 }, height, zoom);
      assert.ok(Math.abs(b / a - 2) < 1e-12);
    }
});
test('selected orbit overlay reaches the physical periapsis and apoapsis', () => {
  const path = orbitPath({ eccentricity: 0.5, periapsis: 1, periapsis_angle: 0.8 });
  const radii = path.map(([x, y]) => Math.hypot(x, y));
  assert.ok(Math.abs(Math.min(...radii) - 1) < 1e-10);
  assert.ok(Math.abs(Math.max(...radii) - 3) < 1e-10);
  for (const e of [0, 0.99, 1, 1.5])
    for (const point of orbitPath({ eccentricity: e, periapsis: 0.4, periapsis_angle: 1 }))
      assert.ok(point.every(Number.isFinite));
});
test('nearby massive neighbors dominate the nonstellar attraction reading', () => {
  const bodies = [
    { id: 0, mass: 1, pos: { x: 0, y: 0 } },
    { id: 1, mass: 3e-6, pos: { x: 2, y: 0 } },
    { id: 2, mass: 0.003, pos: { x: 2.1, y: 0 } },
    { id: 3, mass: 3e-6, pos: { x: 3, y: 0 } },
  ];
  const source = strongestPerturber(bodies[1], bodies);
  assert.equal(source.body.id, 2);
  assert.ok(source.ratio > 1);
  assert.equal(strongestPerturber(bodies[0], bodies), null);
  assert.ok(fitZoom(bodies, 390, 400, 0.62) > 2);
  // At the top of its path a world still leaves room for the sides, unless it is a comet.
  const high = [
      { ...bodies[0], kind: 'star' },
      { id: 1, mass: 3e-6, pos: { x: 0, y: 5 } },
    ],
    fit = (eccentricity) =>
      fitZoom(high, 400, 400, 0.62, undefined, new Map([[1, { eccentricity, periapsis: 5 }]]));
  assert.ok(fit(0) > 5 * 1.2);
  assert.ok(fit(0.9) < 5);
});
test('planet vertices carry complete style and light data without buffer overrun', () => {
  const stream = new PlanetStream(2 * POINT_FLOATS);
  stream.point(
    1,
    2,
    30,
    [1, 0.5, 0.2],
    2,
    1,
    [0.3, 0.7, 1, 0],
    [1, 0, 0.4],
    0.2,
    [0, 1, 0.5],
    3,
    0.8,
    [-0.5, 0.25],
  );
  assert.equal(stream.length, POINT_FLOATS);
  assert.deepEqual(Array.from(stream.view().slice(-7, -3)), [0, 1, 0.5, 3]);
  assert.deepEqual(Array.from(stream.view().slice(-2)), [-0.5, 0.25]);
  stream.point(0, 0, 2, [1, 1, 1], 4, 0);
  assert.equal(stream.length, 2 * POINT_FLOATS);
  assert.throws(() => stream.point(0, 0, 2, [1, 1, 1], 4, 0), RangeError);
});
test('the ring of a fallen moon spreads within a year and is gone after 120', () => {
  const at = (years) => ringGlow({ since: 512 }, 512 + years * 512);
  assert.equal(at(0), 0);
  assert.ok(at(0.4) > 0.3 && at(0.4) < 0.7);
  assert.equal(at(40), 1);
  assert.equal(at(100), 0.5);
  assert.equal(at(130), 0);
});
test('selecting the star has no osculating planetary path', () => {
  assert.deepEqual(orbitPath(undefined), []);
  assert.deepEqual(orbitPath(null), []);
});
test('satellite-scale exaggeration leaves the inner moon outside the giant globe', () => {
  const giant = { kind: 'giant', mass: 318 * 3.003e-6 };
  for (const height of [240, 400, 620]) {
    const globeRadius = bodyDiameter(giant, height, 0.12) * 0.31,
      innerMoonSeparation = ((0.024 * height) / (2 * 0.12)) * 0.62;
    assert.ok(
      globeRadius < innerMoonSeparation,
      'giant must not swallow the inner moon path on screen',
    );
  }
});
test('display sizes cap at the Hill fraction, floor at the glyph, and pass stars and unbound bodies through', () => {
  const mass = 318 * 3.003e-6,
    jupiter = { kind: 'giant', mass, radius: contactRadius('giant', mass) };
  const hill = hillRadius(mass, 1, 5.2);
  assert.ok(Math.abs(hill - 5.2 * Math.cbrt(mass / (3 * (1 + mass)))) < 1e-15);
  assert.ok(
    Math.abs(displayDiameter(jupiter, 540, 3.5, hill) * 0.31 - (HILL_FRACTION * hill * 540) / 7) <
      1e-9,
  );
  assert.equal(displayDiameter(jupiter, 540, 3.5), bodyDiameter(jupiter, 540, 3.5));
  const earth = { kind: 'rocky', mass: 3.003e-6, radius: contactRadius('rocky', 3.003e-6) };
  assert.ok(
    Math.abs(displayDiameter(earth, 540, 3.5, hillRadius(earth.mass, 1, 1)) * 0.31 - 6) < 1e-12,
  );
  const sun = { kind: 'star', mass: 1 };
  assert.equal(displayDiameter(sun, 540, 3.5, 0), bodyDiameter(sun, 540, 3.5));
  assert.ok(Math.abs(contactRadius('star', 1) - 0.055) < 1e-15);
});
test('a windowed orbit guide samples only the arc around the body and stays smooth there', () => {
  const orbit = { eccentricity: 0.3, periapsis: 1, periapsis_angle: 0.8 },
    whole = orbitPath(orbit),
    arc = orbitPath(orbit, 192, { center: 2 + 2 * Math.PI, half: 0.05 });
  assert.equal(arc.length, 193);
  for (const [x, y] of arc) {
    const f = Math.atan2(y, x) - 0.8;
    assert.ok(Math.abs(Math.atan2(Math.sin(f - 2), Math.cos(f - 2))) <= 0.05 + 1e-9);
  }
  const chord = (path) =>
    Math.max(...path.slice(1).map(([x, y], i) => Math.hypot(x - path[i][0], y - path[i][1])));
  assert.ok(chord(arc) < chord(whole) / 50);
  assert.deepEqual(orbitPath(orbit, 192, { center: 0, half: 4 }), whole);
  const open = orbitPath({ eccentricity: 1.5, periapsis: 0.4, periapsis_angle: 0 }, 32, {
    center: 1.5,
    half: 0.5,
  });
  assert.ok(open.length > 0 && open.every((p) => p.every(Number.isFinite)));
});

test('worlds glow with heat only near their star, farther out around brighter ones', () => {
  assert.equal(scorch(1, 1), 0);
  assert.equal(scorch(0.2, 1), 1);
  assert.ok(scorch(0.35, 1) > 0 && scorch(0.35, 1) < 1);
  assert.ok(scorch(0.5, 1.4) > scorch(0.5, 1));
  assert.ok(scorch(0.3, 0.7) < scorch(0.3, 1));
});
test('a shadow falls only on what stands behind, and only when the line is close', () => {
  const star = { x: 0, y: 0 },
    planet = { x: 1, y: 0, size: 100 },
    moon = (x, y) => ({ x, y, size: 25 }),
    scale = 1e-4;
  const [aside, wide] = shadowBetween(planet, star, [moon(0.98, 0.005)], scale);
  assert.ok(Math.abs(aside + 0.5) < 0.02 && Math.abs(wide - 0.25) < 1e-9, `${aside} ${wide}`);
  assert.equal(shadowBetween(planet, star, [moon(1.02, 0)], scale), undefined);
  assert.equal(shadowBetween(planet, star, [moon(0.98, 0.02)], scale), undefined);
  assert.ok(shadowBetween({ ...moon(1.02, 0) }, star, [planet], scale)[1] > 3);
});
