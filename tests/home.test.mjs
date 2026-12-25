import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { HOME_SEED, nameOf } from '../web/names.js';

test('our own neighborhood keeps its shape, its names and its Moon for sixty years', async () => {
  await init({
    module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
  });
  const home = JSON.parse(await readFile(new URL('../web/recipes.json', import.meta.url))).find(
      (recipe) => recipe.id === 'home',
    ),
    sim = new Simulation(JSON.stringify(home.config));
  assert.equal(home.seed, HOME_SEED);
  try {
    for (const command of home.commands) sim.command(JSON.stringify(command));
    for (let year = 0; year < 60; year++) sim.advance(512);
    const state = JSON.parse(sim.snapshot()),
      orbits = new Map(state.orbits);
    assert.equal(state.status.calm, 5);
    for (const [id, name, axis, eccentricity] of [
      [1, 'Mercury', 0.387, 0.206],
      [2, 'Venus', 0.723, 0.007],
      [3, 'Earth', 1, 0.017],
      [4, 'Mars', 1.524, 0.093],
      [5, 'Jupiter', 5.203, 0.048],
    ]) {
      assert.equal(nameOf(HOME_SEED, id), name);
      const orbit = orbits.get(id);
      assert.ok(Math.abs((orbit.periapsis + orbit.apoapsis) / 2 / axis - 1) < 0.005, name);
      assert.ok(Math.abs(orbit.eccentricity - eccentricity) < 0.01, name);
    }
    assert.ok(orbits.get(3).habitable && !orbits.get(2).habitable && !orbits.get(4).habitable);
    assert.equal(nameOf(HOME_SEED, 6), 'The Moon');
    assert.equal(state.bodies.find((body) => body.id === 6).parent, 3);
  } finally {
    sim.free();
  }
});
