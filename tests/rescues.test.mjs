import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESCUE_COUNT,
  RESCUE_FIRST,
  canContract,
  contractTitle,
  isDaily,
  isRescue,
  nextContract,
  nextRescue,
  normalizeContracts,
} from '../web/contracts.js';
import { alarmText, courseText } from '../web/course.js';

const LAST = RESCUE_FIRST + RESCUE_COUNT - 1;

test('rescues open one at a time beside the ladder and the daily contract', () => {
  const profile = { completed: [0, 1, 2], contracts: {} };
  assert.equal(nextRescue({}), RESCUE_FIRST);
  assert.ok(canContract(profile, RESCUE_FIRST));
  assert.ok(!canContract(profile, RESCUE_FIRST + 1));
  profile.contracts = normalizeContracts({ [RESCUE_FIRST]: 'er' });
  assert.ok(canContract(profile, RESCUE_FIRST + 1));
  assert.equal(nextContract(profile.contracts), 1);
  assert.ok(!canContract({ ...profile, completed: [0] }, RESCUE_FIRST));
  const all = Object.fromEntries(
    Array.from({ length: RESCUE_COUNT }, (_, i) => [RESCUE_FIRST + i, '']),
  );
  assert.equal(nextRescue(all), LAST);
  assert.ok(!isRescue(LAST + 1) && !isDaily(LAST) && isDaily(20_261_225));
  assert.equal(contractTitle(LAST), `RESCUE ${RESCUE_COUNT} / ${RESCUE_COUNT}`);
});
test('courses read as a countdown that runs with the clock', () => {
  const hit = { fate: 'contact', other: 1, years: 1.6, lost: [1, 3] };
  assert.equal(
    courseText(hit, 2, 0),
    'Course · meets World 1 in 1.6 years. World 3 would be lost.',
  );
  assert.equal(
    courseText({ fate: 'calm', years: 4, lost: [] }, 2, 0.5, {}),
    'After this burn · clear for 3.5 years.',
  );
  assert.equal(alarmText({ ...hit, other: 2 }, 1.1), 'World 2 strikes World 1 in 6 months.');
  assert.equal(alarmText({ fate: 'calm', years: 4 }, 0), null);
});
