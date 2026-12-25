import test from 'node:test';
import assert from 'node:assert/strict';
import { StateStream, workDelay } from '../web/work-schedule.js';
test('expensive worker turns do not add an idle delay when another tick is ready', () => {
  assert.equal(workDelay(true, 0.5, 1, 10), 0);
  assert.equal(workDelay(true, 2, 1, 0), 0);
  assert.equal(workDelay(true, 0, 16, 1), 0);
});
test('paused and ahead-of-schedule workers sleep instead of spinning', () => {
  assert.equal(workDelay(false, 128, 16, 100), 16);
  assert.equal(workDelay(true, 0, 1, 0), 10);
  assert.equal(workDelay(true, 0, 0.25, 0), 16);
});
test('states wait for the page, and a lost reply cannot stop them', () => {
  const stream = new StateStream();
  assert.ok(stream.due(0, 100));
  stream.sent(0);
  assert.ok(!stream.due(1500, 100));
  stream.seen();
  assert.ok(!stream.due(99, 100));
  assert.ok(stream.due(100, 100));
  stream.sent(100);
  assert.ok(!stream.due(2099, 100));
  assert.ok(stream.due(2100, 100));
});
