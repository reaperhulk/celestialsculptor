import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME_COUNT, label, nameOf, nameSystem, named } from '../web/names.js';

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
