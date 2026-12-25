import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { coast } from '../web/geometry.js';
import { PROJECTILES, comets, findImpact, passingStar } from '../web/impactor.js';

await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const recipes = JSON.parse(await readFile(new URL('../web/recipes.json', import.meta.url)));

test('coasting a full circular year returns to the start', () => {
  const mu = 39.47841760435743,
    end = coast([1, 0, 0, Math.sqrt(mu)], 1, mu);
  assert.ok(Math.hypot(end[0] - 1, end[1]) < 0.01);
  assert.equal(coast([1, 0, 0, 0], 1, mu), null);
});
test('every projectile finds and hits worlds in a real system', async () => {
  const home = recipes.find((recipe) => recipe.id === 'home');
  for (const target of [2, 3, 4, 5])
    for (const [name, projectile] of Object.entries(PROJECTILES)) {
      const sim = new Simulation(JSON.stringify(home.config));
      try {
        for (const command of home.commands) sim.command(JSON.stringify(command));
        const state = JSON.parse(sim.snapshot()),
          shot = await findImpact(
            state,
            state.bodies.find((b) => b.id === target),
            projectile,
            async (command) => JSON.parse(sim.forecast(JSON.stringify(command))),
          );
        assert.ok(shot, `${name} at ${target} found no shot`);
        sim.command(JSON.stringify(shot.command));
        for (let left = Math.ceil(shot.years * 512) + 2; left > 0; left -= 512)
          sim.advance(Math.min(512, left));
        const events = JSON.parse(sim.observations()).events.filter((e) => e.impact);
        assert.ok(
          events.some((e) => [e.body, e.impact.consumed, ...e.impact.remnants].includes(target)),
          `${name} at ${target} missed`,
        );
      } finally {
        sim.free();
      }
    }
});
test('a comet shower swings by the star without falling in', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    sim = new Simulation(JSON.stringify({ seed: 1, mission: null, star_mass: 1 }));
  try {
    const commands = comets(random);
    assert.equal(commands.length, 8);
    for (const command of commands) sim.command(JSON.stringify(command));
    const closest = new Map();
    for (let i = 0; i < 4 * 32; i++) {
      sim.advance(16);
      const { bodies } = JSON.parse(sim.snapshot());
      for (const b of bodies.slice(1))
        closest.set(
          b.id,
          Math.min(
            closest.get(b.id) ?? 99,
            Math.hypot(b.pos.x - bodies[0].pos.x, b.pos.y - bodies[0].pos.y),
          ),
        );
    }
    assert.ok([...closest.values()].every((d) => d < 1.3));
    assert.equal(JSON.parse(sim.snapshot()).status.absorbed, 0);
  } finally {
    sim.free();
  }
});
test('a passing star swings by at the distance chosen and leaves for good', () => {
  const home = recipes.find((recipe) => recipe.id === 'home');
  for (const luck of [0.1, 0.45, 0.8]) {
    const sim = new Simulation(JSON.stringify(home.config));
    try {
      for (const command of home.commands) sim.command(JSON.stringify(command));
      sim.command(JSON.stringify(passingStar(JSON.parse(sim.snapshot()), () => luck)));
      let closest = Infinity,
        gone = false;
      for (let i = 0; i < 4 * 32 && !gone; i++) {
        const { bodies } = JSON.parse(sim.snapshot()),
          visitor = bodies.find((b) => b.kind === 'dwarf');
        gone = !visitor;
        if (visitor)
          closest = Math.min(
            closest,
            Math.hypot(visitor.pos.x - bodies[0].pos.x, visitor.pos.y - bodies[0].pos.y),
          );
        sim.advance(16);
      }
      assert.ok(gone, 'it left');
      assert.ok(Math.abs(closest - (1.5 + 1.3 * luck)) < 0.25, `passed at ${closest}`);
    } finally {
      sim.free();
    }
  }
});
