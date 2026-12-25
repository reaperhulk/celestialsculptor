import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAME_COUNT,
  cleanName,
  giveNames,
  isNamed,
  label,
  nameOf,
  nameSystem,
  named,
} from '../web/names.js';

test('every world in a system has its own name, and a seed always gives the same ones', () => {
  for (const seed of [0, 1, 42, 719, 4294967295]) {
    const names = Array.from({ length: 1200 }, (_, i) => nameOf(seed, i + 1));
    assert.equal(new Set(names).size, names.length);
    assert.ok(names.every((name) => /^[A-Z][A-Za-z-]+( [IVXLC]+)?$/.test(name)));
    assert.equal(nameOf(seed, 7), names[6]);
  }
  assert.notEqual(nameOf(1, 1), nameOf(2, 1));
  assert.equal(nameOf(42, NAME_COUNT + 1), `${nameOf(42, 1)} II`);
});
test('engine messages gain names, and debris stays unnamed until it becomes a world', () => {
  assert.equal(named('World 3 fell into the star'), 'World 3 fell into the star');
  const state = {
    config: { seed: 42 },
    bodies: [
      { id: 0, kind: 'star' },
      { id: 3, kind: 'dust' },
    ],
  };
  nameSystem(state);
  assert.equal(label(3), 'Fragment 3');
  assert.equal(
    named('World 12 is now bound to World 3'),
    `${nameOf(42, 12)} is now bound to Fragment 3`,
  );
  state.bodies[1].kind = 'rocky';
  nameSystem(state);
  assert.equal(label(3), nameOf(42, 3));
  nameSystem(null);
  assert.equal(label(3), 'World 3');
});
test('a shattered world keeps its name while its system lives', () => {
  const state = (kind, generation = 1) => ({
    generation,
    config: { seed: 42 },
    bodies: [{ id: 5, kind }],
  });
  nameSystem(state('rocky'));
  nameSystem(state('dust'));
  assert.equal(label(5), nameOf(42, 5));
  nameSystem(state('dust', 2));
  assert.equal(label(5), 'Fragment 5');
  nameSystem(null);
});
test('our own moon keeps its article small inside a sentence', () => {
  nameSystem({ config: { seed: 1957 }, generation: 9, bodies: [] });
  assert.equal(
    named('Rain fills the first seas of World 6'),
    'Rain fills the first seas of the Moon',
  );
  assert.equal(named('World 6 breaks apart'), 'The Moon breaks apart');
  nameSystem(null);
});
test('a name the player gives replaces the first one until it is taken back', () => {
  nameSystem({ config: { seed: 42 }, generation: 3, bodies: [{ id: 1, kind: 'rocky' }] });
  const first = label(1);
  assert.equal(giveNames([{ id: 1, name: 'Tante Élise' }]), true);
  assert.equal(giveNames([{ id: 1, name: 'Tante Élise' }]), false);
  assert.equal(named('Forests spread across World 1'), 'Forests spread across Tante Élise');
  assert.ok(isNamed(1) && !isNamed(2));
  assert.equal(giveNames(), true);
  assert.equal(label(1), first);
  nameSystem(null);
});
test('only plain names pass, tidied up', () => {
  assert.equal(cleanName('  New   Oslo '), 'New Oslo');
  assert.equal(cleanName('O’Hara-2'), "O'Hara-2");
  for (const bad of ['', '   ', '<b>x</b>', 'x'.repeat(21), 'a.b'])
    assert.equal(cleanName(bad), null);
});
