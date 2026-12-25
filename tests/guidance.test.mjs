import test from 'node:test';
import assert from 'node:assert/strict';
import { calmAdvice, goalMessage } from '../web/guidance.js';
test('sandbox guidance never asks the player to meet a nonexistent goal', () => {
  assert.match(goalMessage({}, null, 1), /starting point/);
  assert.match(goalMessage({}, null, 4), /No goal/);
  assert.match(goalMessage({}, 0, 1), /first world/);
  assert.match(goalMessage({ condition: true }, 0, 2), /settle/);
  assert.match(goalMessage({ completed: true }, 0, 2), /Discovery made/);
  assert.match(goalMessage({ completed: true, exhausted: true }, 0, 2), /limit/);
});

test('a world that is not calm yet comes with its reason and a remedy', () => {
  const state = (orbit, extra = {}) => ({
      bodies: [
        { id: 0, kind: 'star', parent: null },
        { id: 1, kind: 'rocky', parent: null, ...extra },
      ],
      orbits: [[1, { bound: true, calm: false, eccentricity: 0.1, periapsis: 1, ...orbit }]],
    }),
    advice = (orbit, extra) => calmAdvice(state(orbit, extra));
  assert.match(advice({ bound: false }), /leaving.*slower/);
  assert.match(advice({ eccentricity: 0.6 }), /stretched.*100% speed/);
  assert.match(advice({ periapsis: 0.1 }), /skims the star/);
  assert.match(advice({ apoapsis: 7.4 }), /past 7 AU/);
  assert.equal(advice({ calm: true }), null);
  assert.equal(advice({}, { kind: 'dust' }), null, 'loose debris is not a planet');
});
