import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { breakawayText, yearsToLowest } from '../web/breakaway.js';
import { BREAKAWAY_COUNT, BREAKAWAY_FIRST, isBreakaway, nextBreakaway } from '../web/contracts.js';

await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const start = (number) =>
  new Simulation(JSON.stringify({ seed: 42, mission: null, star_mass: 1, contract: number }));

test('every breakaway opens after the one before it', () => {
  assert.equal(nextBreakaway({}), BREAKAWAY_FIRST);
  assert.equal(nextBreakaway({ [BREAKAWAY_FIRST]: '' }), BREAKAWAY_FIRST + 1);
  assert.ok(!isBreakaway(BREAKAWAY_FIRST + BREAKAWAY_COUNT));
});
test('the goal line follows the probe down, up and out', () => {
  const sim = start(BREAKAWAY_FIRST),
    look = () => JSON.parse(sim.snapshot()),
    run = (years) => {
      for (let left = Math.round(years * 512); left > 0; left -= 256)
        sim.advance(Math.min(256, left));
    };
  try {
    const falling = yearsToLowest(look());
    assert.match(breakawayText(look()), /^Falling inward\. The lowest point is 12 months away/);
    run(falling);
    assert.match(breakawayText(look()), /At the lowest point/);
    // The engine agrees that this is as near as the probe comes.
    const state = look(),
      orbit = state.orbits.find(([id]) => id === 1)[1];
    assert.ok(orbit.distance < orbit.periapsis * 1.05, `${orbit.distance} ${orbit.periapsis}`);
    sim.advance(60);
    assert.match(breakawayText(look()), /^Climbing/);
    run(yearsToLowest(look()));
    sim.command(JSON.stringify({ type: 'nudge', id: 1, tangential: 0.1, radial: 0 }));
    assert.match(breakawayText(look()), /Nothing can hold/);
    run(3);
    assert.equal(look().status.completed, true);
  } finally {
    sim.free();
  }
});
