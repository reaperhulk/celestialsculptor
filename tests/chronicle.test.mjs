import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { chronicle, chronicleText, list, tell } from '../web/chronicle.js';
import { label, nameOf, nameSystem } from '../web/names.js';

await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const play = (commands, years) => {
  const sim = new Simulation(JSON.stringify({ seed: 42, mission: null, star_mass: 1 }));
  try {
    for (const command of commands) {
      sim.command(JSON.stringify(command));
      nameSystem({ generation: 1, ...JSON.parse(sim.snapshot()) });
    }
    for (let i = 0; i < years * 8; i++) {
      sim.advance(64);
      nameSystem({ generation: 1, ...JSON.parse(sim.snapshot()) });
    }
    const state = JSON.parse(sim.snapshot());
    return { state, story: chronicle(state, JSON.parse(sim.observations()).events) };
  } finally {
    sim.free();
  }
};
const launch = (kind, radius, angle, speed = 1) => ({ type: 'launch', kind, radius, angle, speed });
const [first, second, third] = [1, 2, 3].map((id) => nameOf(42, id));

test('a story opens with who set out and closes with who is left', () => {
  const { state, story } = play(
      [launch('rocky', 1, 0), launch('ice', 3, 2, 1.6), launch('rocky', 2, 1, 0)],
      12,
    ),
    text = chronicleText('A title', state, story);
  assert.equal(story.lines[0].text, `${first}, ${second} and ${third} set out together`);
  assert.match(text, new RegExp(`${second} slips away into interstellar space\\.`));
  assert.match(text, new RegExp(`${third} falls into the star\\.`));
  assert.match(
    story.now,
    new RegExp(`^One world remains: ${first}\\. ${first} has seas under its clouds`),
  );
  assert.doesNotMatch(text, /World \d|undefined|NaN/);
});
test('hundreds of fragment strikes become a few readable lines', () => {
  const { story } = play(
    [{ type: 'seed_disk', radius: 1, spread: 0.08, disorder: 0.25, count: 40 }],
    30,
  );
  assert.ok(story.lines.length < 18, `${story.lines.length} lines`);
  assert.ok(story.lines.some((line) => /fragments cling|rain down/.test(line.text)));
});
test('journal sentences use names for both bodies and keep plain engine wording', () => {
  nameSystem({ generation: 1, config: { seed: 42 }, bodies: [] });
  assert.equal(
    tell({ kind: 'collision', body: 1, impact: { consumed: 2, mass: 9.009e-6 } }),
    `${first} swallows ${second} and grows to 3.00 Earths`,
  );
  const merged = (masses) =>
    tell({ kind: 'collision', body: 1, impact: { consumed: 2, mass: 9.009e-6, masses } });
  assert.equal(merged([5e-6, 4e-6]), `${first} and ${second} crash into one world of 3.00 Earths`);
  assert.equal(merged([8.9e-6, 1e-7]), `${first} swallows ${second} and hardly notices`);
  assert.equal(merged([1e-7, 8.9e-6]), `${second} swallows ${first} and takes its name`);
  assert.equal(
    tell({
      kind: 'collision',
      body: 1,
      impact: { consumed: 2, mass: 0.0122, masses: [0.0118, 0.0004] },
    }).endsWith('and begins to shine, a brown dwarf'),
    true,
  );
  assert.equal(
    tell({ kind: 'graze', body: 1, text: 'Worlds 1 & 2 grazed and survived; both' }),
    `${first} and ${second} scrape past each other`,
  );
  assert.equal(
    tell({ kind: 'disruption', body: 1, text: 'Worlds 1 & 2 broke into 3 remnants; all' }),
    `${first} and ${second} shatter into 3 pieces`,
  );
  assert.equal(list(['a']), 'a');
  assert.equal(label(1), first);
  nameSystem(null);
});

test('a moon that becomes a ring is not also swallowed, and is written like a word', () => {
  const state = { tick: 9, bodies: [{ id: 0 }], orbits: [], config: { seed: 1957 }, generation: 2 };
  nameSystem(state);
  const events = [
    ...[3, 6].map((body) => ({ kind: 'placed', tick: 0, body, text: '' })),
    {
      kind: 'collision',
      tick: 9,
      body: 3,
      impact: { consumed: 6, mass: 3e-6, masses: [3e-6, 4e-8] },
    },
    { kind: 'ring', tick: 9, body: 3, text: 'A moon falls to pieces, and World 3 wears a ring' },
  ];
  assert.deepEqual(
    chronicle(state, events).lines.map((line) => line.text),
    ['Earth and the Moon set out together', 'A moon falls to pieces, and Earth wears a ring'],
  );
});

test('a second sun is not the largest of the worlds', () => {
  const body = (id, kind, mass) => ({ id, kind, mass, parent: null }),
    state = {
      tick: 9,
      bodies: [{ id: 0 }, body(1, 'dwarf', 0.3), body(2, 'rocky', 3e-6), body(3, 'giant', 9e-4)],
      orbits: [],
      status: {},
      config: { seed: 42 },
      generation: 3,
    };
  nameSystem(state);
  assert.match(chronicle(state, []).now, /at 300 Earths\. \S+ is a sun of its own\.$/);
});
