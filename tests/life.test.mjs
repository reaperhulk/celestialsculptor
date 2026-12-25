import test from 'node:test';
import assert from 'node:assert/strict';
import { cueOf, lifeLevel, lifeReading, lifeStage, livingWorld, lost } from '../web/life.js';

const state = (years) => ({ life: [{ id: 1, ticks: years * 512 }] });
test('the drawn level meets each stage exactly and never steps back', () => {
  assert.deepEqual([0, 5, 15, 40, 80].map(lifeLevel), [0, 1, 2, 3, 4]);
  assert.deepEqual([0, 4.9, 5, 39, 40, 80].map(lifeStage), [0, 0, 1, 2, 3, 4]);
  let last = -1;
  for (let years = 0; years <= 80; years += 0.125) {
    assert.ok(lifeLevel(years) >= last);
    last = lifeLevel(years);
  }
});
test('a world is described by what lives on it and what comes next', () => {
  assert.equal(livingWorld(state(0), 2), 'garden world');
  assert.equal(livingWorld(state(17), 1), 'forest world');
  assert.equal(
    lifeReading(state(17), 1, true),
    'Life: forests after 17 calm years. Cities in 23 more',
  );
  assert.equal(lifeReading(state(80), 1, true), 'Life: starships after 80 calm years');
  assert.match(lifeReading(state(6), 1, false), /fading/);
  assert.equal(lifeReading(state(6), 2, false), null);
  assert.equal(livingWorld({}, 1), 'garden world', 'an older engine reports no life');
});
test('losing life sounds different from gaining it', () => {
  const event = (text) => ({ kind: 'life', text });
  assert.equal(cueOf(event('Forests spread across World 1'), []), 'life');
  assert.equal(cueOf(event('The impact ended life on World 1'), []), 'extinct');
  assert.equal(lost({ kind: 'collision', text: 'ended' }), false);
});
test('a world too light for air is not called a garden', () => {
  const small = { life: [], bodies: [{ id: 1, mass: 0.012 * 3.003e-6 }] };
  assert.match(lifeReading(small, 1, true), /^Too light to hold air/);
  small.bodies[0].mass *= 10;
  assert.match(lifeReading(small, 1, true), /^Life: bare shores/);
});
