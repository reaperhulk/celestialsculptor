import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOUR_COUNT,
  TOUR_FIRST,
  awardContract,
  canContract,
  contractTitle,
  isDefense,
  isTour,
  nextTour,
} from '../web/contracts.js';
import { flightText, lastStop, launchSite, probes, toSee, tourText } from '../web/tour.js';
import { isProbe, label, nameSystem } from '../web/names.js';
import { normalizeProfile } from '../web/progression.js';

const body = (id, x, y, kind = 'rocky') => ({ id, kind, pos: { x, y } });
const state = (extra = [], visited) => ({
  generation: 1,
  config: { seed: 42, contract: TOUR_FIRST + 3 },
  bodies: [body(0, 1, 0, 'star'), body(1, 1, 2), body(2, 3, 0), body(3, 1, -3), ...extra],
  visited,
  status: { remaining: 4, objectives: [{ current: visited?.length || 0, target: 2 }, null, null] },
});
test('tours open one after another once contracts are open', () => {
  const profile = normalizeProfile({ version: 1, completed: [0, 1, 2] });
  assert.equal(nextTour(profile.contracts), TOUR_FIRST);
  assert.equal(canContract(profile, TOUR_FIRST), true);
  assert.equal(canContract(profile, TOUR_FIRST + 1), false);
  const next = awardContract(profile, TOUR_FIRST, ['swift']);
  assert.equal(canContract(next, TOUR_FIRST + 1), true);
  assert.equal(contractTitle(TOUR_FIRST), `TOUR 1 / ${TOUR_COUNT}`);
  assert.equal(isTour(TOUR_FIRST + TOUR_COUNT), false);
  assert.equal(isDefense(TOUR_FIRST), false);
});
test('a launch leaves from home, on the side away from the star', () => {
  const { radius, angle } = launchSite(state());
  assert.ok(Math.abs(radius - 2.02) < 1e-9);
  assert.ok(Math.abs(angle - Math.PI / 2) < 1e-9);
  assert.equal(launchSite({ bodies: [body(0, 0, 0, 'star')] }), null);
});
test('the list shrinks as worlds are seen, and probes are told apart from worlds', () => {
  const now = state([body(4, 0, 0, 'ice'), body(5, 2, 2, 'dust')], [3]);
  assert.equal(lastStop(now), 3);
  assert.deepEqual(
    toSee(now).map((b) => b.id),
    [2],
  );
  assert.deepEqual(
    probes(now).map((b) => b.id),
    [4],
  );
  nameSystem(now);
  assert.equal(isProbe(3), false);
  assert.equal(label(4), 'Probe');
  assert.equal(label(5), 'Probe 2');
  assert.notEqual(label(3), 'Probe');
});
test('a forecast says what a flight passes and what it nearly does', () => {
  nameSystem(state());
  const near = { id: 2, distance: 0.05, years: 0.5 },
    later = { id: 3, distance: 0.1, years: 2 },
    miss = { id: 3, distance: 0.4, years: 2 },
    both = flightText({ approaches: [later, near] }, false);
  assert.equal(both, `Leaving now passes ${label(2)} and ${label(3)} in 6 months to 2.0 years.`);
  assert.equal(
    flightText({ approaches: [near, miss] }, true),
    `On course past ${label(2)} in 6 months. Misses ${label(3)} by 0.40 AU.`,
  );
  assert.match(flightText({ approaches: [miss], fate: 'star' }, true), /falls into the star/);
  assert.match(flightText({ approaches: [miss], fate: 'contact', other: 1 }), /back onto/);
  assert.match(flightText({ approaches: [miss] }, false), /^Leaving now misses/);
});
test('the goal line knows when a tour can still be flown', () => {
  assert.match(tourText(state(), null), /Drag the arrow/);
  const flying = state([body(4, 0, 0, 'ice')]),
    miss = { approaches: [{ id: 2, distance: 0.4, years: 1 }] };
  assert.match(tourText(flying, miss), /Correct it with a burn/);
  flying.status.remaining = 0;
  assert.match(tourText(flying, miss), /No burns are left/);
  const spent = state();
  spent.status.remaining = 0;
  assert.match(tourText(spent, null), /Nothing left to launch/);
  const lost = state();
  lost.bodies = lost.bodies.filter((b) => b.id !== 2);
  assert.match(tourText(lost, null), /is gone/);
  assert.match(tourText(state([], [2, 3]), null), /has been seen/);
});
