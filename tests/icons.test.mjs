import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MISSION_ICONS, contractIcon, setupIcon } from '../web/icons.js';
import { PHENOMENA } from '../web/phenomena.js';

const recipes = JSON.parse(await readFile(new URL('../web/recipes.json', import.meta.url)));
// Nothing may leave the round frame by more than its own rim.
const inside = ({ rings, worlds }) =>
  worlds.every(
    ([x, y, r]) =>
      [x, y, r].every(Number.isFinite) && x >= 0 && x <= 48 && y >= 0 && y <= 48 && r > 0,
  ) && rings.every((ring) => ring.every(Number.isFinite));
test('every challenge, sighting and starting point has a picture that fits its frame', () => {
  assert.equal(MISSION_ICONS.length, 16);
  for (const icon of [...MISSION_ICONS, ...PHENOMENA]) assert.ok(inside(icon));
  for (const recipe of recipes) assert.ok(inside(setupIcon(recipe)), recipe.id);
});
test('a starting point is drawn from what it places', () => {
  const icon = setupIcon(recipes.find((r) => r.id === 'two-sunsets')),
    colors = icon.worlds.map((world) => world[3]);
  assert.deepEqual(colors, ['star', 'red', 'rock', 'ice', 'giant']);
  assert.equal(icon.rings.length, 4);
  const reach = icon.rings.map((ring) => ring[2]);
  assert.deepEqual(
    reach,
    reach.toSorted((a, b) => a - b),
  );
});
test('a contract shows what it asks for', () => {
  const colors = (brief, rescue) => contractIcon({ brief }, rescue).worlds.map((w) => w[3]);
  assert.deepEqual(colors('Keep a potential garden for 7 years.'), ['star', 'green']);
  assert.deepEqual(colors('Keep a calm giant with a moon and 2 calm ice worlds beyond 3 AU.'), [
    'star',
    'giant',
    'ice',
  ]);
  assert.deepEqual(colors('Around two suns, keep a potential garden for 9 years.'), [
    'star',
    'green',
    'red',
  ]);
  assert.deepEqual(colors("Keep a calm world on the giant's own orbit."), [
    'star',
    'giant',
    'amber',
  ]);
  assert.ok(colors('', true).includes('red'));
});
