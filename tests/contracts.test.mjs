import test from 'node:test';
import assert from 'node:assert/strict';
import {
  awardContract,
  canContract,
  contractMedals,
  contractTitle,
  dailyNumber,
  dailyStreak,
  isSandbox,
  mergeContracts,
  nextContract,
  normalizeContracts,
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
