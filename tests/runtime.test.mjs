import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import init, { Simulation } from '../dist/pkg/celestial_wasm.js';
import { Runtime } from '../web/runtime.js';
await init({
  module_or_path: await readFile(new URL('../dist/pkg/celestial_wasm_bg.wasm', import.meta.url)),
});
const config = { seed: 42, mission: 0, star_mass: 1 };
function setup() {
  const messages = [],
    r = new Runtime(Simulation, (m) => messages.push(m));
  r.handle({ type: 'reset', config });
  r.handle({
    type: 'command',
    command: { type: 'launch', kind: 'rocky', radius: 1, angle: 0, speed: 1 },
  });
  return { r, messages };
}
test('worker controller pauses, advances fixed ticks, and bounds catch-up', () => {
  const { r } = setup();
  r.advanceElapsed(1000);
  assert.equal(JSON.parse(r.sim.snapshot()).tick, 0);
  r.handle({ type: 'play', value: true });
  r.handle({ type: 'speed', value: 16 });
  r.advanceElapsed(1000);
  assert.equal(JSON.parse(r.sim.snapshot()).tick, 128);
  r.handle({ type: 'play', value: false });
  r.advanceElapsed(1);
  assert.equal(JSON.parse(r.sim.snapshot()).tick, 128);
  r.sim.free();
});
test('playback can stop at an exact tick', () => {
  const { r, messages } = setup();
  r.handle({ type: 'speed', value: 16 });
  r.handle({ type: 'play', value: true });
  r.handle({ type: 'until', tick: 100 });
  for (let i = 0; i < 20; i++) r.advanceElapsed(0.03);
  assert.equal(r.sim.tick(), 100);
  assert.equal(r.playing, false);
  r.handle({ type: 'play', value: true });
  r.advanceElapsed(0.05);
  assert.ok(r.sim.tick() > 100);
  r.handle({ type: 'until', id: 9, tick: 1.5 });
  assert.equal(messages.at(-1).type, 'error');
  r.sim.free();
});
test('failed reset leaves existing simulation intact and replies to request', () => {
  const { r, messages } = setup(),
    before = r.sim.snapshot();
  r.handle({ type: 'reset', id: 37, config: { ...config, star_mass: 100 } });
  assert.equal(r.sim.snapshot(), before);
  assert.equal(messages.at(-1).type, 'error');
  assert.equal(messages.at(-1).id, 37);
  r.sim.free();
});
test('completion pauses playback and export preserves authoritative commands', () => {
  const { r, messages } = setup();
  r.handle({ type: 'play', value: true });
  r.handle({ type: 'speed', value: 16 });
  for (let i = 0; i < 20; i++) r.advanceElapsed(0.1);
  assert.equal(JSON.parse(r.sim.snapshot()).status.completed, true);
  assert.equal(r.playing, false);
  r.handle({ type: 'export', id: 5 });
  assert.equal(JSON.parse(messages.at(-1).replay).commands.length, 1);
  r.sim.free();
});
test('worker stepping does not serialize full snapshots for completion polling', () => {
  const { r } = setup();
  const snapshot = r.sim.snapshot.bind(r.sim);
  let reads = 0;
  r.sim.snapshot = () => {
    reads++;
    return snapshot();
  };
  r.handle({ type: 'play', value: true });
  reads = 0;
  for (let i = 0; i < 20; i++) r.advanceElapsed(0.016);
  assert.equal(reads, 0);
  assert.equal(r.sim.flags(), 0);
  r.sim.free();
});
test('timeline generations change only after successful history replacement', async () => {
  const { r, messages } = setup();
  const generation = r.generation;
  await r.receive({ type: 'import', replay: 'broken' });
  assert.equal(r.generation, generation);
  r.handle({ type: 'step' });
  assert.equal(r.generation, generation);
  await r.receive({ type: 'rewind' });
  assert.equal(r.generation, generation + 1);
  assert.equal(messages.at(-1).generation, generation + 1);
  r.sim.free();
});
test('rebuilding requests are never handled synchronously', () => {
  const { r, messages } = setup();
  for (const type of ['import', 'rewind', 'undo', 'seek', 'original', 'compare', 'sweep']) {
    r.handle({ type, id: 900 });
    assert.equal(messages.at(-1).type, 'error');
    assert.match(messages.at(-1).message, /Unknown/);
  }
  r.sim.free();
});
test('invalid elapsed samples and malformed playback requests cannot poison the worker clock', () => {
  const { r, messages } = setup();
  r.handle({ type: 'play', value: 'false' });
  assert.equal(r.playing, false);
  assert.equal(messages.at(-1).type, 'error');
  r.handle(null);
  assert.equal(messages.at(-1).type, 'error');
  r.handle({ type: 'play', value: true });
  const before = r.sim.snapshot();
  for (const elapsed of [NaN, Infinity, -Infinity, -1, 0]) r.advanceElapsed(elapsed);
  assert.equal(r.sim.snapshot(), before);
  assert.equal(r.debt, 0);
  r.advanceElapsed(0.1);
  assert.equal(JSON.parse(r.sim.snapshot()).tick, 10);
  r.sim.free();
});
test('history review can move backward and forward, then edits create a branch', async () => {
  const { r, messages } = setup();
  try {
    r.sim.advance(512);
    r.handle({
      type: 'command',
      command: { type: 'launch', kind: 'ice', radius: 2, angle: 1, speed: 1 },
    }); // Ice is locked: failure must not damage the history.
    r.sim.advance(512);
    const original = r.sim.export_replay();
    await r.receive({ type: 'seek', tick: 100 });
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 100);
    assert.equal(messages.at(-1).timeline_end, 1024);
    await r.receive({ type: 'seek', tick: 1024 });
    assert.equal(r.sim.export_replay(), original);
    await r.receive({ type: 'seek', tick: 100 });
    r.handle({
      type: 'command',
      command: { type: 'launch', kind: 'rocky', radius: 2, angle: 1, speed: 1 },
    });
    assert.equal(r.timelineSource, null);
    assert.equal(JSON.parse(r.sim.export_replay()).end_tick, 100);
    assert.equal(JSON.parse(r.sim.export_replay()).commands.length, 2);
    const before = r.sim.snapshot(),
      sent = messages.length;
    await r.receive({ type: 'seek', tick: 200 });
    assert.ok(messages.slice(sent).some((m) => m.type === 'error'));
    assert.equal(r.sim.snapshot(), before);
  } finally {
    r.sim.free();
  }
});
test('timeline review removes later placements and restores them exactly on return', async () => {
  const { r, messages } = setup();
  try {
    r.handle({ type: 'reset', config: { ...config, mission: null } });
    r.handle({
      type: 'command',
      command: { type: 'launch', kind: 'rocky', radius: 1, angle: 0, speed: 1 },
    });
    r.sim.advance(512);
    r.handle({
      type: 'command',
      command: { type: 'launch', kind: 'ice', radius: 2, angle: 1, speed: 1 },
    });
    r.sim.advance(512);
    const original = r.sim.snapshot();
    await r.receive({ type: 'seek', tick: 100 });
    assert.equal(messages.at(-1).bodies.length, 2);
    await r.receive({ type: 'seek', tick: 1024 });
    assert.equal(r.sim.snapshot(), original);
    await r.receive({ type: 'seek', tick: 100 });
    r.handle({ type: 'play', value: true });
    r.advanceElapsed(0.1);
    assert.equal(r.timelineSource, null);
    assert.equal(JSON.parse(r.sim.export_replay()).commands.length, 1);
  } finally {
    r.sim.free();
  }
});
test('pausing a reviewed timeline retains its full observation cache and original endpoint', async () => {
  const { r, messages } = setup();
  try {
    r.sim.advance(256);
    await r.receive({ type: 'seek', tick: 32 });
    const history = r.timelineHistory,
      source = r.timelineSource;
    r.handle({ type: 'play', value: false });
    assert.deepEqual(r.timelineHistory, history);
    assert.equal(r.timelineSource, source);
    r.handle({ type: 'observations', filter: { body: 1 } });
    assert.equal(messages.at(-1).type, 'observations');
    assert.ok(messages.at(-1).history.frames.at(-1).tick >= 256);
    await r.receive({ type: 'seek', tick: 256 });
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 256);
  } finally {
    r.sim.free();
  }
});
test('a 48-fragment sandbox runs at 16x for sixty years and reconstructs while yielding', async () => {
  const messages = [],
    r = new Runtime(Simulation, (m) => messages.push(m));
  r.receive({ type: 'reset', config: { ...config, mission: null } });
  try {
    for (const radius of [1.5, 2.5, 3.5, 4.5])
      r.receive({ type: 'command', command: { type: 'seed_belt', radius } });
    r.receive({ type: 'speed', value: 16 });
    r.receive({ type: 'play', value: true });
    for (let i = 0; i < 240; i++) r.advanceElapsed(0.1);
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 512 * 60);
    assert.equal(r.playing, true);
    assert.equal(r.sim.flags() & 2, 0);
    const replay = r.sim.export_replay(),
      snapshot = r.sim.snapshot();
    let heartbeats = 0;
    const timer = setInterval(() => heartbeats++, 0);
    try {
      await r.receive({ type: 'import', id: 700, replay });
    } finally {
      clearInterval(timer);
    }
    assert.equal(r.sim.snapshot(), snapshot);
    assert.equal(messages.find((m) => m.id === 700 && m.type === 'state')?.tick, 512 * 60);
    assert.ok(heartbeats > 1);
    assert.ok(messages.some((m) => m.type === 'progress' && m.id === 700));
    assert.equal(r.playing, false);
  } finally {
    r.sim.free();
  }
});
test('pause cancels long reconstruction atomically and replacement cannot install stale state', async () => {
  const { r, messages } = setup();
  try {
    const before = r.sim.snapshot(),
      replay = JSON.parse(r.sim.export_replay());
    replay.end_tick = 512 * 500;
    const pending = r.receive({ type: 'import', id: 701, replay: JSON.stringify(replay) });
    r.receive({ type: 'play', value: false });
    await pending;
    assert.equal(r.sim.snapshot(), before);
    assert.equal(r.playing, false);
    assert.match(messages.find((m) => m.id === 701 && m.type === 'error').message, /cancelled/);
    const replacement = r.receive({ type: 'import', id: 702, replay: JSON.stringify(replay) });
    r.receive({ type: 'reset', config: { ...config, seed: 7 } });
    await replacement;
    assert.equal(JSON.parse(r.sim.snapshot()).config.seed, 7);
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 0);
  } finally {
    r.sim.free();
  }
});
test('incremental timeline seek undo and comparison preserve their authoritative endpoints', async () => {
  const { r, messages } = setup();
  try {
    r.sim.advance(200);
    r.handle({
      type: 'command',
      command: { type: 'launch', kind: 'rocky', radius: 2, angle: 0, speed: 1 },
    });
    r.sim.advance(200);
    const original = r.sim.export_replay();
    await r.receive({ type: 'seek', tick: 100 });
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 100);
    await r.receive({ type: 'original', id: 703 });
    assert.equal(messages.find((m) => m.id === 703 && m.type === 'original').replay, original);
    await r.receive({ type: 'seek', tick: 400 });
    assert.equal(r.sim.export_replay(), original);
    await r.receive({ type: 'undo' });
    assert.equal(JSON.parse(r.sim.snapshot()).bodies.length, 2);
    assert.equal(JSON.parse(r.sim.snapshot()).tick, 400);
    const branch = r.sim.export_replay();
    await r.receive({
      type: 'compare',
      id: 704,
      replays: [original, branch],
      tick: 300,
      include_history: true,
    });
    const compared = messages.find((m) => m.type === 'comparison' && m.id === 704);
    assert.deepEqual(
      compared.states.map((s) => s.tick),
      [300, 300],
    );
    assert.equal(r.sim.export_replay(), branch);
  } finally {
    r.sim.free();
  }
});
