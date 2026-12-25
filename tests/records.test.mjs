import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordBook, RECORDS, normalizeRecords } from '../web/records.js';
import { normalizeProfile } from '../web/progression.js';

const star = { id: 0, parent: null, kind: 'star', mass: 1, vel: { x: 0, y: 0 } },
  world = (id, extra = {}) => ({
    id,
    parent: null,
    kind: 'rocky',
    mass: 3.003e-6,
    mergers: 0,
    vel: { x: 0, y: 6.283 },
    ...extra,
  }),
  at = (years, { calm = 5, events = [], bodies = [world(1)], generation = 1, life = [] } = {}) => ({
    generation,
    tick: years * 512,
    events,
    life,
    bodies: [star, ...bodies],
    status: { calm },
  });
test('peace is counted in whole years and ends with an accident', () => {
  const book = new RecordBook();
  book.observe(at(0), {});
  assert.equal(book.observe(at(0.5), {}).best.calm, undefined);
  assert.equal(book.observe(at(3.2), {}).best.calm, 3);
  const crash = [{ id: 1, kind: 'collision', impact: { relative_speed: 10 } }],
    after = book.observe(at(4, { events: crash }), { calm: 3 }).best;
  assert.equal(after.calm, undefined);
  assert.equal(after.impact, 47, 'ten AU a year in km/s');
  assert.equal(book.observe(at(6, { events: crash }), { calm: 3 }).best.calm, undefined);
  assert.equal(book.observe(at(9, { events: crash }), { calm: 3 }).best.calm, 5);
});
test('loaded and rewound runs earn nothing for time nobody watched', () => {
  const book = new RecordBook();
  assert.deepEqual(book.observe(at(90), {}).best, {});
  assert.equal(book.observe(at(91), {}).best.calm, 1);
  assert.deepEqual(book.observe(at(20), {}).best, {}, 'rewound');
  assert.deepEqual(book.observe(at(200, { generation: 2 }), {}).best, {}, 'another run');
});
test('a beaten record is announced once a run, a first one never', () => {
  const book = new RecordBook();
  book.observe(at(0), {});
  assert.deepEqual(book.observe(at(1), {}).beaten, []);
  const held = { calm: 1, order: 2, dive: 99 };
  book.observe(at(0, { generation: 2 }), held);
  assert.deepEqual(book.observe(at(2, { generation: 2 }), held).beaten, ['calm', 'order']);
  assert.deepEqual(book.observe(at(4, { generation: 2 }), { ...held, order: 5 }).beaten, []);
});
test('living worlds, moons and grown planets are measured from ordinary states', () => {
  const book = new RecordBook(),
    bodies = [
      world(1, { mergers: 2, mass: 3.003e-5 * 1.01 }),
      world(2, { parent: 1 }),
      world(3, { parent: 1 }),
    ],
    life = [
      { id: 1, ticks: 512 * 41 },
      { id: 2, ticks: 512 * 6 },
    ];
  book.observe(at(0), {});
  const { best } = book.observe(at(1, { bodies, life }), {});
  assert.deepEqual(
    [best.living, best.cities, best.moons, best.grown, best.dive],
    [2, 1, 2, 10, 29],
  );
});
test('imported records are bounded and survive a profile round trip', () => {
  assert.deepEqual(normalizeRecords({ calm: 4, order: -1, dive: 1.5, moons: 1e9, x: 3 }), {
    calm: 4,
  });
  assert.deepEqual(normalizeRecords([]), {});
  assert.deepEqual(normalizeProfile({ version: 1, completed: [], records: { calm: 4 } }).records, {
    calm: 4,
  });
  assert.equal(new Set(RECORDS.map((r) => r.id)).size, RECORDS.length);
});
