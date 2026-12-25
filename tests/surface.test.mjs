import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auroraOver,
  behind,
  direction,
  firstLook,
  outshone,
  project,
  ringOver,
  shade,
  skyFrom,
  skyTint,
  terrain,
  violence,
} from '../web/surface.js';

const near = (a, b, within = 1e-6) => Math.abs(a - b) < within;
const world = (id, kind, x, y, extra = {}) => ({
  id,
  kind,
  mass: 3e-6,
  radius: 0.002,
  parent: null,
  pos: { x, y },
  material: { rock: 3e-6, ice: 0, gas: 0 },
  ...extra,
});
const system = (...bodies) => ({
  bodies: [world(0, 'star', 0, 0, { radius: 0.055, mass: 1 }), ...bodies],
  orbits: [],
  moon_orbits: [],
  life: [],
  status: { zone_inner: 0.85, zone_outer: 1.55 },
});
test('the sky turns from east to west and is highest in the south', () => {
  const [x, y, z] = direction(0, 0);
  assert.ok(near(x, 0) && y > 0.5 && z > 0.5);
  assert.ok(direction(-1, 0)[0] > 0, 'the morning sun is in the east');
  assert.ok(direction(1, 0)[0] < 0, 'and sets in the west');
  assert.ok(direction(Math.PI, 0)[1] < 0, 'at midnight it is below the ground');
});
test('worlds hang where the engine has them, at their true angular size', () => {
  const { sun, bodies } = skyFrom(
    system(world(1, 'rocky', 1, 0), world(2, 'giant', 2, 0, { radius: 0.02 })),
    1,
    0,
  );
  assert.ok(near(sun[3], Math.asin(0.055)));
  assert.ok(near(bodies[0].view[3], Math.asin(0.02)));
  // Straight away from the star is the far side of the sky at noon.
  assert.ok(bodies[0].view[1] < -0.5);
  assert.equal(skyFrom(system(), 9, 0), null);
});
test('a giant between its moon and the star makes an eclipse, and one behind does not', () => {
  const giant = (x) => world(2, 'giant', x, 0, { radius: 0.013 }),
    moon = world(1, 'rocky', 1.03, 0, { parent: 2 });
  assert.equal(skyFrom(system(moon, giant(1)), 1, 0).shade, 1);
  assert.equal(skyFrom(system(moon, giant(1.06)), 1, 0).shade, 0);
  assert.ok(shade([0, 0, 1, 0.1], [0, 0, 1, 0.05]) < 0.3, 'a small world only takes a bite');
});
test('the ground follows climate, kind and history', () => {
  const at = (x, extra, state = {}) => {
      const body = world(1, 'rocky', x, 0, extra),
        full = { ...system(body), ...state };
      return terrain(full, body, x);
    },
    warm = [[1, { habitable: true }]];
  assert.ok(at(0.25).heat > 0.5);
  assert.equal(at(1.1, {}, { orbits: warm }).air, 1);
  assert.ok(at(1.1, {}, { orbits: warm, life: [{ id: 1, ticks: 512 * 45 }] }).life >= 3);
  assert.ok(at(4, { kind: 'ice', material: { rock: 0, ice: 3e-6, gas: 0 } }).frost === 1);
  assert.equal(at(3, { kind: 'giant' }).deck, 1);
});
test('names land on the worlds they belong to', () => {
  const ahead = [0, Math.sin(0.3), Math.cos(0.3)];
  assert.ok(project(ahead, [0, 0.3], 0.6, 1.6).every((v) => near(v, 0.5)));
  const [x] = project([0.3, 0.3, 0.9], [0, 0.3], 0.6, 1.6);
  assert.ok(x > 0.5, 'east is on the right when facing south');
  assert.equal(project([0, 0, -1], [0, 0], 0.6, 1.6), null);
});
test('a strike is felt on the world it hits, and harder from a heavier or faster body', () => {
  const strike = (mass, relative_speed, body = 1) => ({
    kind: 'collision',
    body,
    impact: { masses: [1, mass], relative_speed },
  });
  assert.equal(violence(strike(0.1, 2, 7), 1), 0, 'news from another world shakes nothing');
  assert.equal(violence({ kind: 'escape', body: 1 }, 1), 0);
  assert.ok(violence(strike(0.8, 2), 1) > violence(strike(0.1, 2), 1));
  assert.ok(violence(strike(0.1, 20), 1) > violence(strike(0.1, 2), 1));
  assert.equal(violence(strike(1, 500), 1), 1);
});
test('a comet near the star shows its tail in the sky, a settled ice world does not', () => {
  const tail = (eccentricity) =>
    skyFrom(
      {
        ...system(world(1, 'rocky', 1, 0), world(2, 'ice', 0.6, 0)),
        orbits: [[2, { eccentricity }]],
      },
      1,
      0,
    ).bodies[0].tail;
  assert.ok(tail(0.9) > 0.5);
  assert.equal(tail(0.05), 0);
});
test('a ring arches over the world that wears it, and giants always have a faint one', () => {
  const state = {
    ...system(world(1, 'rocky', 1, 0), world(2, 'giant', 3, 0)),
    tick: 5120,
    rings: [{ id: 1, since: 512, mass: 1e-7, ice: 0.8 }],
  };
  assert.deepEqual(ringOver(state, 1), [1, 0.8]);
  assert.equal(ringOver({ ...state, rings: undefined }, 1)[0], 0);
  assert.ok(ringOver(state, 2)[0] > 0 && ringOver(state, 2)[0] < 1);
});

test('the lights at night differ between worlds and fade away from the star', () => {
  assert.ok(new Set([1, 2, 3, 4].map((id) => auroraOver(id, 1))).size === 4);
  assert.ok(auroraOver(1, 0.8) > auroraOver(1, 1.6));
  assert.ok(auroraOver(1, 40) > 0, 'never quite dark');
});

test('an arrival faces the biggest world in the sky, and only one that is up and wide', () => {
  const at = (x, y, z, size) => ({ view: [x, y, z, size] });
  const before = [0, 0.34];
  assert.deepEqual(firstLook(before, []), before);
  assert.deepEqual(firstLook(before, [at(1, 0, 0, 0.01), at(0, -0.8, -0.6, 0.3)]), before);
  const [yaw, pitch] = firstLook(before, [at(-0.8, 0.3, 0.52, 0.1), at(-0.6, 0.64, 0.48, 0.4)]);
  assert.ok(yaw < -0.4 && yaw > -0.9, `${yaw}`);
  assert.ok(pitch > 0.34 && pitch <= 0.75);
});
test('a world with seas is painted by its stage of life, the rest by their ground', () => {
  const earth = { id: 3, kind: 'rocky', mass: 3e-6 },
    moon = { id: 6, kind: 'rocky', mass: 3.6e-8 },
    state = { bodies: [earth, moon], life: [{ id: 3, ticks: 50 * 512 }] };
  const [level, , , kind] = skyTint(state, earth, true);
  assert.ok(level > 3 && Math.floor(kind) === 6);
  assert.equal(Math.floor(skyTint(state, moon, true)[3]), 1);
  assert.equal(Math.floor(skyTint(state, { id: 9, kind: 'giant', mass: 1e-3 }, true)[3]), 3);
});

test('a world behind a nearer one loses its name', () => {
  const at = (angle, size, far) => ({ far, view: [Math.sin(angle), 0, Math.cos(angle), size] }),
    giant = at(0, 0.3, 1);
  assert.ok(behind(at(0.1, 0.02, 2), [giant]));
  assert.ok(!behind(at(0.1, 0.02, 0.5), [giant]), 'in front of it');
  assert.ok(!behind(at(0.31, 0.02, 2), [giant]), 'still peeking out');
  assert.ok(!behind(giant, [giant]));
});
test('a small world beside the sun loses its name to the glare', () => {
  const at = (angle, size) => [Math.sin(angle), 0, Math.cos(angle), size],
    sun = at(0, 0.05);
  assert.ok(outshone(at(0.06, 0.002), sun));
  assert.ok(!outshone(at(0.2, 0.002), sun), 'clear of it');
  assert.ok(!outshone(at(0.02, 0.3), sun), 'a giant that hides the sun');
});
