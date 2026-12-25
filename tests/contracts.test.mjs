import test from 'node:test';
import assert from 'node:assert/strict';
import {
  awardContract,
  canContract,
  contractMedals,
  contractTitle,
  isDaily,
  isDefense,
  isExodus,
  isRescue,
  nextExodus,
  isWatch,
  dailyNumber,
  dailyStreak,
  isSandbox,
  mergeContracts,
  nextContract,
  normalizeContracts,
  watchNumber,
  wonBefore,
} from '../web/contracts.js';
import { normalizeProfile } from '../web/progression.js';

const seasoned = normalizeProfile({ version: 1, completed: [0, 1, 2] });
test('the ladder opens after three discoveries and climbs one rung at a time', () => {
  assert.equal(canContract(normalizeProfile({ version: 1, completed: [0, 1] }), 1), false);
  assert.equal(canContract(seasoned, 1), true);
  assert.equal(canContract(seasoned, 2), false);
  const next = awardContract(seasoned, 1, ['economy']);
  assert.equal(nextContract(next.contracts), 2);
  assert.equal(canContract(next, 2), true);
  assert.equal(canContract(seasoned, 20261225), true);
});
test('contract medals accumulate across attempts and survive storage', () => {
  let profile = awardContract(seasoned, 1, []);
  assert.deepEqual(contractMedals(profile, 1), []);
  profile = awardContract(profile, 1, ['swift']);
  profile = awardContract(profile, 1, ['economy']);
  profile = normalizeProfile(JSON.parse(JSON.stringify(profile)));
  assert.deepEqual(contractMedals(profile, 1), ['economy', 'swift']);
  assert.deepEqual(mergeContracts({ 1: 'e' }, { 1: 's', 2: '' }), { 1: 'es', 2: '' });
});
test('corrupt records are dropped', () => {
  assert.deepEqual(normalizeContracts({ 0: 'e', x: 'e', 3: 7, 4: 'zzr', 123456789: 'e' }), {
    4: 'r',
  });
  for (const value of [null, [], 'text', 4]) assert.deepEqual(normalizeContracts(value), {});
});
test('daily numbers are local dates and streaks count consecutive days', () => {
  const today = new Date(2026, 2, 1, 23, 30);
  assert.equal(dailyNumber(today), 20260301);
  assert.match(contractTitle(20260301), /DAILY/);
  assert.equal(contractTitle(12), 'CONTRACT 12');
  assert.equal(dailyStreak({}, today), 0);
  const days = { 20260227: '', 20260228: 'e' };
  assert.equal(dailyStreak(days, today), 2);
  assert.equal(dailyStreak({ ...days, 20260301: '' }, today), 3);
  assert.equal(dailyStreak({ 20260227: '' }, today), 0);
});
test('contracts are not sandboxes', () => {
  assert.equal(isSandbox({ mission: null }), true);
  assert.equal(isSandbox({ mission: null, contract: 3 }), false);
  assert.equal(isSandbox({ mission: 0 }), false);
});

test('exoduses open one after another and stay clear of every other number', () => {
  const first = nextExodus({}),
    profile = (contracts) => ({ completed: [0, 1, 2], contracts });
  assert.equal(contractTitle(first), 'EXODUS 1 / 12');
  assert.equal(nextExodus({ [first]: '' }), first + 1);
  assert.equal(
    nextExodus(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [first + i, 'e']))),
    first + 11,
  );
  assert.ok(canContract(profile({}), first) && !canContract(profile({}), first + 1));
  assert.ok(isExodus(first) && !isExodus(first + 12) && isDefense(first));
  assert.ok(!isRescue(first) && !isWatch(first) && !isDaily(first));
});
test('the long watch turns over each Monday and is open to every contractor', () => {
  const sunday = watchNumber(new Date(2026, 11, 27)),
    monday = watchNumber(new Date(2026, 11, 28));
  assert.equal(monday, sunday + 1);
  assert.equal(watchNumber(new Date(2026, 11, 21)), sunday);
  assert.equal(watchNumber(new Date(2027, 0, 3)), monday, 'weeks run across the new year');
  assert.ok(isWatch(monday) && isDefense(monday) && !isRescue(monday) && !isDaily(monday));
  assert.ok(canContract({ completed: [0, 1, 2] }, monday));
  assert.ok(!canContract({ completed: [] }, monday));
  assert.equal(contractTitle(monday), 'THE LONG WATCH');
});

test('contracts won before can be played again, newest first and series by series', () => {
  const records = { 1: '', 2: 'ers', 1000001: 'e', 1000002: '', 4000001: '', 20260301: 'e' };
  assert.deepEqual(wonBefore(records, 3), [2, 1]);
  assert.deepEqual(wonBefore(records, 1000003), [1000002, 1000001]);
  assert.deepEqual(wonBefore(records, 4000002), [4000001]);
  assert.deepEqual(wonBefore(records, 3000001), []);
  assert.deepEqual(wonBefore(records, 20260302), [], 'a day comes once');
  assert.deepEqual(wonBefore(undefined, 1), []);
});
