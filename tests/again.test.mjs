import test from 'node:test';
import assert from 'node:assert/strict';
import { replayable } from '../web/again.js';

const state = { reviewing: false, busy: null, bodies: { length: 5 } },
  hit = {
    kind: 'collision',
    tick: 400,
    body: 1,
    impact: { consumed: 2, position: { x: 1, y: 0 } },
  };

test('a strike can be watched again, but not everything can', () => {
  assert.equal(replayable(hit, state), true);
  assert.equal(replayable({ ...hit, kind: 'placed' }, state), false);
  assert.equal(replayable({ ...hit, tick: 3 }, state), false, 'nothing came before it');
  assert.equal(replayable({ ...hit, impact: {} }, state), false, 'nowhere to look');
  assert.equal(replayable(hit, { ...state, reviewing: true }), false);
  assert.equal(replayable(hit, { ...state, bodies: { length: 900 } }), false, 'too slow to redo');
});
