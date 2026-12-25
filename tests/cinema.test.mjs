import test from 'node:test';
import assert from 'node:assert/strict';
import { Director, SHOT_SECONDS, shotAt, subjects } from '../web/cinema.js';

const body = (id, mass, parent = null, kind = 'rocky') => ({ id, mass, parent, kind });
const state = {
  bodies: [
    { ...body(0, 1, null, 'star'), pos: { x: 0, y: 0 } },
    body(1, 5),
    body(2, 900, null, 'giant'),
    body(3, 2),
    body(4, 0.1, 3),
    body(5, 9999, null, 'dust'),
  ],
};
test('a tour returns to the whole system between its most interesting worlds', () => {
  assert.deepEqual(subjects(state), [null, 3, null, 2, null, 1]);
  assert.deepEqual(subjects({ bodies: state.bodies.slice(0, 1) }), [null]);
});
test('the camera never jumps, even while its subject moves and shots change', () => {
  const positions = new Map([[0, { x: 0, y: 0 }]]),
    renderer = {
      state,
      displayPositions: positions,
      center: { x: 1, y: -1 },
      zoom: 3,
      tilt: 0.62,
      focusZoom: () => 0.2,
      wholeZoom: () => 3.5,
    },
    place = (now) => {
      for (const id of [1, 2, 3])
        positions.set(id, { x: id * Math.cos(now / 2000), y: id * Math.sin(now / 2000) });
    };
  place(0);
  const director = new Director(renderer, 0),
    visited = new Set();
  for (let now = 16; now < SHOT_SECONDS * 6500; now += 16) {
    place(now);
    const next = director.view(now);
    // 3 world units per 2 s is the fastest subject; travel adds at most a few more.
    assert.ok(
      Math.hypot(next.center.x - renderer.center.x, next.center.y - renderer.center.y) < 0.1,
    );
    assert.ok(Math.abs(Math.log(next.zoom / renderer.zoom)) < 0.05);
    assert.ok(Math.abs(next.tilt - renderer.tilt) < 0.01);
    assert.ok(next.tilt > 0.25 && next.tilt < 0.85);
    Object.assign(renderer, next);
    visited.add(director.subject);
  }
  assert.deepEqual(visited, new Set([null, 1, 2, 3]));
});
test('each shot moves gently for its whole length', () => {
  for (const shot of [0, 1])
    assert.notEqual(shotAt(shot, SHOT_SECONDS / 2).tilt, shotAt(shot, SHOT_SECONDS).tilt);
});
