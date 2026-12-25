import { test, expect } from './fixtures.js';
test('browser WebAssembly executes every sandbox recipe and round-trips its commands', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const outcomes = await page.evaluate(async () => {
    const { default: init, Simulation } = await import('./pkg/celestial_wasm.js');
    await init();
    const recipes = await (await fetch('./recipes.json')).json(),
      results = [];
    for (const recipe of recipes) {
      const sim = new Simulation(JSON.stringify(recipe.config));
      try {
        for (const command of recipe.commands) sim.command(JSON.stringify(command));
        for (let i = 0; i < 4; i++) sim.advance(512);
        const before = sim.snapshot();
        sim.begin_import(sim.export_replay());
        while (!sim.advance_import(512));
        const state = JSON.parse(before);
        results.push({
          id: recipe.id,
          exact: before === sim.snapshot(),
          tick: state.tick,
          moons: state.status.moons,
          resonant: state.resonances.some((r) => r.inner === 2 && r.outer === 3 && r.librating),
          calm: state.status.calm,
          habitable: state.status.habitable,
          events: state.events.map((event) => event.kind),
          finite: state.bodies.every(
            (body) => Number.isFinite(body.pos.x) && Number.isFinite(body.vel.y),
          ),
        });
      } finally {
        sim.free();
      }
    }
    return results;
  });
  for (const result of outcomes) {
    expect(result.exact).toBe(true);
    expect(result.finite).toBe(true);
    expect(result.tick).toBe(2048);
  }
  const outcome = (id) => outcomes.find((result) => result.id === id);
  expect(outcome('home').calm).toBe(5);
  expect(outcome('quiet-garden').calm).toBe(3);
  expect(outcome('quiet-garden').habitable).toBe(1);
  expect(outcome('crowded-nursery').events).toContain('collision');
  expect(outcome('giant-shepherd').calm).toBe(5);
  expect(outcome('wanderer').events).toContain('escape');
  expect(outcome('resonant-moons').resonant).toBe(true);
  expect(outcome('resonant-moons').moons).toBe(2);
});
