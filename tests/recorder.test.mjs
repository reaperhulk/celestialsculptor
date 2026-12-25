import test from 'node:test';
import assert from 'node:assert/strict';
import { clipFormat } from '../web/recorder.js';

test('clips use the first format a browser can write, or none', () => {
  const supports = (...types) => ({ isTypeSupported: (type) => types.includes(type) });
  assert.equal(clipFormat(supports('video/webm', 'video/mp4'))[1], 'webm');
  assert.equal(clipFormat(supports('video/mp4'))[1], 'mp4');
  assert.equal(clipFormat(supports()), null);
  assert.equal(clipFormat(undefined), null);
});
