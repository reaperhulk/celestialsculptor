import test from 'node:test';
import assert from 'node:assert/strict';
import { Ghost, placeAt } from '../web/ghost.js';

// A world circling once every 512 ticks, turned ahead by `lead` from tick 100 on.
const world = (tick, lead = 0) => {
    const angle = ((tick + (tick > 100 ? lead : 0)) / 512) * 2 * Math.PI,
      speed = 2 * Math.PI;
    return {
      id: 1,
      pos: { x: 5 + Math.cos(angle), y: Math.sin(angle) },
      vel: { x: -speed * Math.sin(angle), y: speed * Math.cos(angle) },
    };
  },
  star = { id: 0, pos: { x: 5, y: 0 }, vel: { x: 0, y: 0 } },
  state = (tick, end = tick, lead = 0) => ({
    tick,
    timeline_end: end,
    bodies: [star, world(tick, lead)],
  });
const live = (tick, lead) => () => {
  const { pos } = world(tick, lead);
  return [pos.x - 5, pos.y];
};
test('rings show the last attempt only where it differs from this one', () => {
  const ghost = new Ghost();
  for (let tick = 0; tick <= 300; tick += 6) ghost.hear(state(tick));
  assert.deepEqual(ghost.rings(200, live(200, 0), 0.02), [], 'nothing was left yet');
  // Looking back keeps the road; running on from there leaves it.
  ghost.hear(state(100, 300));
  assert.equal(ghost.past, null);
  for (let tick = 102; tick <= 240; tick += 6) ghost.hear(state(tick, tick, 60));
  assert.deepEqual(ghost.rings(200, live(200, 0), 0.02), [], 'the same path draws nothing');
  const [ring] = ghost.rings(200, live(200, 60), 0.02);
  assert.equal(ring.id, 1);
  const [x, y] = live(200, 0)();
  assert.ok(Math.hypot(ring.at[0] - x, ring.at[1] - y) < 1e-3);
  assert.equal(ghost.rings(200, () => null, 0.02)[0].strength, 1, 'a lost world leaves a ring');
  assert.deepEqual(ghost.rings(301, live(301, 60), 0.02), [], 'nothing is known after the end');
  ghost.forget();
  assert.deepEqual(ghost.rings(200, live(200, 60), 0.02), []);
});
test('a remembered place needs both moments around it', () => {
  const road = [
    { tick: 0, at: new Map([[1, [0, 0, 512, 0]]]) },
    { tick: 4, at: new Map([[1, [4, 0, 512, 0]]]) },
    { tick: 8, at: new Map() },
  ];
  assert.deepEqual(placeAt(road, 1, 2), [2, 0]);
  assert.equal(placeAt(road, 1, 6), null);
  assert.equal(placeAt(road, 1, 9), null);
});
test('long or crowded histories stay bounded', () => {
  const ghost = new Ghost();
  ghost.entries = 70_000;
  ghost.hear(state(6));
  assert.equal(ghost.road.length, 0);
  ghost.hear({ ...state(12), bodies: Array.from({ length: 65 }, () => star) });
  assert.equal(ghost.entries, 0);
});
