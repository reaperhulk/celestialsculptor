import test from 'node:test';
import assert from 'node:assert/strict';
import { Headline } from '../web/headline.js';

const life = { kind: 'life', body: 1, text: 'Forests spread across World 1' },
  hit = {
    kind: 'collision',
    body: 1,
    text: '',
    impact: { consumed: 2, mass: 6e-6, masses: [3e-6, 3e-6] },
  };
test('the weightiest recent event is told for a few seconds, then lets go', () => {
  const line = new Headline();
  assert.equal(line.read(0), null);
  line.hear([hit], [], 0);
  assert.match(line.read(10), /crash into one/);
  line.hear([life], [], 100);
  assert.match(line.read(110), /^Forests/);
  line.hear([hit], [], 200);
  assert.match(line.read(210), /^Forests/, 'a lighter event does not interrupt');
  assert.equal(line.read(9000), null);
  line.hear([hit], [], 9000);
  assert.match(line.read(9001), /crash into one/);
  line.clear();
  assert.equal(line.read(9002), null);
});
test('player edits are not news', () => {
  const line = new Headline();
  line.hear([{ kind: 'placed', body: 1, text: '' }], [], 0);
  assert.equal(line.read(1), null);
});
