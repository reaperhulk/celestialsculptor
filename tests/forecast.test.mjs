import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { Runtime } from '../web/runtime.js';
import { launchPath } from '../web/geometry.js';
import { aimFromPoint, aimPoint } from '../web/preview.js';
import { Forecaster, forecastText, forecastTone, launchCommandFor } from '../web/forecast.js';

await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const draft = { kind: 'rocky', mass: 1, radius: 1.3, angle: 0.7, speed: 0.9, radial: 0.3 };

test('the engine forecast follows the two-body preview for a lone launch', () => {
  const messages = [],
    runtime = new Runtime(Simulation, (message) => messages.push(message));
  runtime.receive({ type: 'reset', config: { seed: 42, mission: null, star_mass: 1 } });
  for (const change of [{}, { speed: -0.9 }, { radial: -0.4 }, { speed: 1.05, radial: 0 }]) {
    const wanted = { ...draft, ...change };
    runtime.receive({ type: 'forecast', id: 7, command: launchCommandFor(wanted) });
    const { forecast } = messages.at(-1);
    const preview = launchPath(wanted.radius, wanted.angle, wanted.speed, wanted.radial);
    // Every forecast point lies on the previewed ellipse.
    for (const point of forecast.path.filter((_, i) => i % 20 === 0)) {
      const gap = Math.min(...preview.map(([x, y]) => Math.hypot(x - point.x, y - point.y)));
      assert.ok(gap < 0.03, `${JSON.stringify(change)} strays ${gap}`);
    }
  }
  assert.equal(JSON.parse(runtime.sim.export_replay()).commands.length, 0);
  runtime.receive({ type: 'forecast', id: 8, command: { type: 'spin', id: 1, rate: 1 } });
  assert.equal(messages.at(-1).type, 'error');
});

test('dragging the arrow tip inverts the drawn arrow and settles on circular speed', () => {
  for (const speed of [0.8, -1.3])
    for (const pitch of [-60, 0, 25]) {
      const radians = (pitch * Math.PI) / 180,
        aimed = {
          ...draft,
          speed: speed * Math.cos(radians),
          radial: Math.abs(speed) * Math.sin(radians),
        },
        read = aimFromPoint(aimed, ...aimPoint(aimed, 3.5, 600), 3.5, 600);
      assert.ok(Math.abs(read.speed - Math.abs(speed)) < 1e-9);
      assert.ok(Math.abs(read.pitch - pitch) < 1e-9);
      assert.equal(read.direction, Math.sign(speed));
    }
  const near = { ...draft, speed: 1.02, radial: 0.03 };
  assert.deepEqual(aimFromPoint(near, ...aimPoint(near, 3.5, 600), 3.5, 600), {
    speed: 1,
    pitch: 0,
    direction: 1,
  });
});

test('forecast wording names danger before comfort', () => {
  const base = { other: null, years: 0.5, habitable: false, lost: [] };
  assert.match(forecastText({ ...base, fate: 'star' }), /falls into the star in 6 months/);
  assert.match(forecastText({ ...base, fate: 'contact', other: 3 }), /meets World 3/);
  assert.match(forecastText({ ...base, fate: 'calm', habitable: true, years: 2 }), /green band/);
  const costly = { ...base, fate: 'calm', lost: [2] };
  assert.match(forecastText(costly), /World 2 would be lost/);
  assert.equal(forecastTone(costly), 'danger');
  assert.equal(forecastTone({ ...base, fate: 'calm' }), 'good');
  assert.equal(forecastTone({ ...base, fate: 'escape' }), 'warn');
});

test('only the newest draft is shown and failures clear the forecast', async () => {
  const shown = [],
    waiting = [];
  const forecaster = new Forecaster(
    (command) => new Promise((resolve, reject) => waiting.push({ command, resolve, reject })),
    (forecast) => shown.push(forecast),
  );
  for (const radius of [1, 2, 3]) forecaster.update({ radius }, 'a');
  assert.equal(waiting.length, 1);
  waiting[0].resolve('stale');
  await new Promise(setImmediate);
  assert.equal(waiting[1].command.radius, 3);
  waiting[1].resolve('fresh');
  await new Promise(setImmediate);
  assert.deepEqual(shown, ['fresh']);
  forecaster.update({ radius: 3 }, 'a');
  assert.equal(waiting.length, 2);
  forecaster.update({ radius: 3 }, 'b');
  waiting[2].reject(new Error('crowded'));
  await new Promise(setImmediate);
  forecaster.update(null, 'b');
  assert.deepEqual(shown, ['fresh', null, null]);
});
