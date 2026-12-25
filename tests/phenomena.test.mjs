import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { skyFrom } from '../web/surface.js';
import { FieldGuide, PHENOMENA, normalizeSeen } from '../web/phenomena.js';

await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const recipes = JSON.parse(await readFile(new URL('../web/recipes.json', import.meta.url)));
const launch = (kind, radius, angle, speed = 1, mass) =>
  mass === undefined
    ? { type: 'launch', kind, radius, angle, speed }
    : { type: 'launch_mass', kind, mass, radius, angle, speed };
const moon = (parent, distance, angle, speed = 1, mass = 0.05) => ({
  type: 'launch_moon',
  parent,
  kind: 'rocky',
  mass,
  distance,
  angle,
  speed,
});
const recipe = (id) => recipes.find((r) => r.id === id).commands;
// One reachable system for every entry, played through the public engine.
const setups = {
  garden: [[launch('rocky', 1, 0)], 3],
  gardens: [[0.86, 1.03, 1.2].map((r, i) => launch('rocky', r, i * 2, 1, 0.1)), 12],
  'amber-garden': [[launch('rocky', 0.55, 0)], 12, 0.7],
  'blue-garden': [[launch('rocky', 1.7, 0)], 12, 1.4],
  merger: [recipe('crowded-nursery'), 10],
  'giant-impact': [[launch('rocky', 1, 0, 1, 5), launch('rocky', 1, 0.1, 0.97, 5)], 15],
  graze: [recipe('glancing-worlds'), 2],
  disruption: [recipe('opposing-worlds'), 2],
  absorb: [[launch('rocky', 1, 0, 0)], 2],
  escape: [[launch('rocky', 1, 0, 1.8)], 12],
  slingshot: [recipe('gravity-assist'), 30],
  'dust-world': [[{ type: 'seed_disk', radius: 1, spread: 0.08, disorder: 0.25, count: 40 }], 40],
  'comet-ride': [[launch('ice', 0.8, 0, 0.6, 0.1)], 1, 1, {}, 1],
  squeezed: [[launch('giant', 3, 0, 1, 120), moon(1, 0.03, 1, 0.88)], 3],
  'ice-rain': [[launch('rocky', 1, 0, 1, 5), launch('ice', 1, 0.2, 0.95, 2)], 15],
  comet: [[launch('ice', 5, 0, 0.4)], 7],
  counterflow: [[launch('rocky', 1, 0), launch('ice', 2.5, 1, -1)], 12],
  'hot-giant': [[launch('giant', 0.4, 0)], 7],
  moon: [[launch('giant', 3, 0, 1, 318), moon(1, 0.05, 0)], 7],
  'moon-family': [
    [
      launch('giant', 3, 0, 1, 318),
      ...[0.035, 0.05, 0.07, 0.09].map((d, i) => moon(1, d, i * 1.6)),
    ],
    7,
  ],
  'lost-moon': [[launch('giant', 3, 0, 1, 318), moon(1, 0.05, 0, 1.3)], 4],
  ring: [[launch('giant', 3, 0, 1, 318), moon(1, 0.05, 0, 0.3)], 1],
  arch: [[launch('rocky', 2, 0, 1, 1), moon(1, 0.007, 0, 0.3)], 2, 1, {}, 1],
  resonance: [recipe('resonant-pair'), 30],
  chain: [
    [
      launch('giant', 1, 0, 1, 100),
      launch('giant', 1.59, 2, 1, 100),
      launch('giant', 2.52, 4, 1, 100),
    ],
    60,
  ],
  trojan: [[launch('giant', 1, 0), launch('rocky', 1, Math.PI / 3, 1, 0.1)], 22],
  orchestra: [
    [0.3, 0.45, 0.65, 0.95, 1.4, 2.1, 3.1, 4.6].map((r, i) => launch('rocky', r, i * 2.4)),
    22,
  ],
  'second-sun': [[launch('dwarf', 4, 0, 1, 60000)], 12],
  'two-sunsets': [recipe('two-sunsets'), 12],
  'companion-court': [recipe('second-sun'), 7],
  flyby: [[{ ...launch('dwarf', 5.6, 0, 0.9, 50000), type: 'launch_vector', radial: -1.6 }], 1],
  ignition: [[0, 1, 2, 3, 4].map((k) => launch('giant', 3 + 0.02 * k, 0, 1, 1000)), 2],
  'ocean-moon': [[launch('giant', 1.15, 0, 1, 300), moon(1, 0.02, 0, 1, 0.5)], 6],
  forests: [[launch('rocky', 1.1, 0)], 16],
  cities: [[launch('rocky', 1.1, 0)], 41],
  // Two worlds on nearly one path, which meet only once both have seas.
  extinction: [[launch('rocky', 1, 0, 1, 5), launch('rocky', 1.05, 3, 1, 5)], 10],
  'red-giant': [[launch('rocky', 0.6, 0), { type: 'age_star' }], 20],
  thaw: [[launch('ice', 4.5, 0), { type: 'age_star' }], 20],
  nebula: [[{ type: 'age_star' }], 27],
  'second-dawn': [[{ type: 'age_star' }], 34, 1, { 27: launch('rocky', 0.4, 0) }],
  'black-hole': [[launch('rocky', 1, 0), { type: 'collapse' }], 1],
  lighthouse: [[{ type: 'explode' }], 1],
  clinger: [[launch('ice', 5, 0, 0.6), { type: 'explode' }], 4],
  swallowed: [[launch('rocky', 1, 0, 0), { type: 'collapse' }], 2],
  overhead: [[launch('giant', 3, 0, 1, 318), moon(1, 0.05, 0)], 1, 1, {}, 2],
  earthrise: [[launch('rocky', 1.1, 0), moon(1, 0.0045, 0)], 7, 1, {}, 2],
  totality: [[launch('giant', 3, 0, 1, 318), moon(1, 0.05, 0)], 2, 1, {}, 2],
  'two-shadows': [recipe('two-sunsets'), 2, 1, {}, 2],
  aurora: [[launch('rocky', 1.1, 0)], 9, 1, {}, 1],
  'red-sky': [[launch('rocky', 3, 0), { type: 'age_star' }], 15, 1, {}, 1],
  'last-look': [[launch('rocky', 1, 0, 0)], 2, 1, {}, 1],
  survivor: [
    [launch('giant', 1, 0), ...[1, 2, 3, 4, 5].map((r) => launch('rocky', r, 1 + r, 0))],
    12,
  ],
};
// Commands placed at the start, then any others by the year they come in, and the world
// to stand on for sights that need a ground.
const watch = ([commands, years, star_mass = 1, later = {}, ground]) => {
  const sim = new Simulation(JSON.stringify({ seed: 42, mission: null, star_mass })),
    guide = new FieldGuide(),
    seen = [];
  let hour = 0,
    sky = null;
  try {
    const look = () => {
      const state = { generation: 1, ...JSON.parse(sim.snapshot()) };
      seen.push(...guide.observe(state, seen).map((item) => item.id));
      if (!ground) return;
      hour += 0.4;
      sky = skyFrom(state, ground, hour) || sky;
      seen.push(...guide.look(state, ground, sky, seen).map((item) => item.id));
    };
    for (const command of commands) sim.command(JSON.stringify(command));
    look();
    for (let i = 0; i < years * 8; i++) {
      if (later[i / 8]) sim.command(JSON.stringify(later[i / 8]));
      sim.advance(64);
      look();
    }
  } finally {
    sim.free();
  }
  return seen;
};
for (const { id, name } of PHENOMENA)
  test(`the field guide can be filled: ${name}`, () => {
    const seen = watch(setups[id]);
    assert.ok(seen.includes(id), `saw ${seen}`);
  });

test('a loaded, rewound or replaced run earns nothing for time nobody watched', () => {
  const garden = (generation, tick) => ({
      generation,
      tick,
      events: [{ id: 1, kind: 'escape', tick: 5 }],
      resonances: [],
      orbits: [],
      bodies: [{ id: 0, parent: null, kind: 'star' }],
      config: { star_mass: 1 },
      status: { habitable: 1, moons: 0, calm: 1, planets: 1, assisted_ejections: 0, formed: 0 },
    }),
    guide = new FieldGuide(),
    names = (state, seen = []) => guide.observe(state, seen).map((item) => item.id);
  assert.deepEqual(names(garden(1, 5000)), [], 'an opened run is only a starting point');
  assert.deepEqual(names(garden(1, 5500)), []);
  assert.deepEqual(names(garden(1, 100)), [], 'rewinding starts the observation again');
  assert.deepEqual(names(garden(1, 1100)), []);
  assert.deepEqual(names(garden(2, 1200)), [], 'so does another experiment');
  assert.deepEqual(names(garden(2, 2300)), ['garden']);
  assert.deepEqual(names(garden(2, 2400), ['garden']), [], 'each entry is found once');
});
test('field guide records accept only known entries', () => {
  assert.deepEqual(normalizeSeen(['moon', 'moon', 'x', 4, null, 'comet']), ['moon', 'comet']);
  assert.deepEqual(normalizeSeen('moon'), []);
  assert.equal(new Set(PHENOMENA.map((p) => p.id)).size, PHENOMENA.length);
});
