import test from 'node:test';
import assert from 'node:assert/strict';
import { agedColor, agingLabel, heatMass, shell, warmYears } from '../web/old-star.js';

const giant = (years) => ({ stage: 'giant', progress: years / 20, years }),
  shedding = (years) => ({ stage: 'shedding', progress: (years - 20) / 6, years }),
  dwarf = (years) => ({ stage: 'dwarf', progress: 1, years });
test('a star reddens, then burns down to a white ember, without a jump in color', () => {
  const sun = [1, 0.76, 0.39],
    near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.03);
  assert.equal(agedColor(sun, undefined), sun);
  assert.ok(near(agedColor(sun, giant(0)), sun));
  assert.ok(near(agedColor(sun, giant(20)), agedColor(sun, shedding(20))));
  assert.ok(near(agedColor(sun, shedding(26)), agedColor(sun, dwarf(26))));
  assert.ok(agedColor(sun, dwarf(90))[2] > 0.9);
});
test('the shed layers grow, brighten and thin out of sight', () => {
  assert.equal(shell(undefined, 1), null);
  assert.equal(shell(giant(12), 1), null);
  const early = shell(shedding(21), 1),
    full = shell(dwarf(26), 1),
    late = shell(dwarf(50), 1);
  assert.ok(early.strength < full.strength && late.strength < full.strength);
  assert.ok(early.radius < full.radius && full.radius < late.radius);
  assert.equal(shell(dwarf(60), 1), null);
});
test('heat follows the green band, and the button counts the years', () => {
  assert.ok(Math.abs(heatMass(0.85) - 1) < 1e-9);
  assert.ok(heatMass(3.4) > 2);
  assert.match(agingLabel(undefined), /grow old/);
  assert.match(agingLabel(giant(4.5)), /16 years/);
  assert.match(agingLabel(shedding(21)), /5 years/);
  assert.match(agingLabel(dwarf(60)), /white dwarf/);
});
test('the years left in the band shrink as the star swells', () => {
  const inner = (p) => 0.85 * (1 + 3 * p * p);
  assert.ok(Math.abs(warmYears(inner(0.5), inner(0), giant(0)) - 10) < 1e-9);
  assert.ok(Math.abs(warmYears(inner(0.5), inner(0.25), giant(5)) - 5) < 1e-9);
  assert.equal(warmYears(1, inner(0.9), giant(18)), 0);
});
