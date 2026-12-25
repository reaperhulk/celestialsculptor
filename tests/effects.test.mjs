import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMET_LIMIT,
  SPARK_SECONDS,
  cometActivity,
  cometTail,
  impactSparks,
  isComet,
  TAIL_STEPS,
} from '../web/effects.js';
import { VertexStream } from '../web/vertices.js';
import { resultText } from '../web/victory.js';

class Lines {
  segments = [];
  line(...segment) {
    this.segments.push(segment);
  }
  band(ax, ay, wideA, bx, by, wideB) {
    this.segments.push([ax, ay, bx, by, wideA, wideB]);
  }
}
const comet = { kind: 'ice', parent: null },
  stretched = { eccentricity: 0.8 };
test('only icy bodies on stretched paths boil, and more so near a bright star', () => {
  assert.equal(cometActivity(comet, stretched, 4), 0);
  assert.equal(cometActivity(comet, { eccentricity: 0.05 }, 0.5), 0);
  assert.equal(cometActivity({ ...comet, kind: 'rocky' }, stretched, 0.5), 0);
  assert.equal(cometActivity({ ...comet, parent: 2 }, stretched, 0.5), 0);
  assert.equal(cometActivity(comet, undefined, 0.5), 0);
  assert.ok(cometActivity(comet, stretched, 0.5) > cometActivity(comet, stretched, 1.5));
  assert.ok(cometActivity(comet, stretched, 1.5, 3) > cometActivity(comet, stretched, 1.5, 1));
});
test('a tail streams away from the star wherever the comet is heading', () => {
  const star = { x: 0.3, y: -0.2 };
  for (const angle of [0, 1, 2.5, 4]) {
    const lines = new Lines(),
      at = { x: star.x + Math.cos(angle), y: star.y + Math.sin(angle) };
    cometTail(lines, at, { x: -5 * Math.cos(angle), y: 3 }, star, 0.9, 4, 12);
    assert.ok(lines.segments.length * COMET_LIMIT * 12 < 24 * 25 * 12);
    const last = lines.segments.filter((_, i) => i % TAIL_STEPS === TAIL_STEPS - 1);
    assert.equal(last.length, 2, 'dust and gas');
    for (const [, , x, y] of last)
      assert.ok(Math.hypot(x - star.x, y - star.y) > 1.2, 'every strand ends farther out');
  }
});
test('a ribbon that starts from a point is still a ribbon', () => {
  const stream = new VertexStream(12);
  stream.band(0, 0, 0, 1, 0, 0.5, [1, 1, 1], 0.5, [1, 0]);
  assert.ok(stream.view()[5] < 0 && stream.view()[11] < 0);
});
test('sparks spread, fade and are gone in time', () => {
  const extent = (outcome, age) => {
    const lines = new Lines();
    impactSparks(lines, { position: { x: 1, y: 2 }, mass: 6e-6, outcome }, age, 0.62);
    assert.ok(lines.segments.flat(2).every(Number.isFinite));
    return Math.max(0, ...lines.segments.map(([, , x, y]) => Math.hypot(x - 1, y - 2)));
  };
  assert.ok(extent('merge', 1) > extent('merge', 0.2));
  assert.ok(extent('disruption', 1) > extent('graze', 1));
  assert.equal(extent('merge', SPARK_SECONDS), 0);
});
test('a shared result says what was won and in how long', () => {
  const assessment = {
    mastery: [
      { code: 'economy', earned: true },
      { code: 'restraint', earned: false },
      { code: 'swift', earned: true },
    ],
  };
  assert.equal(
    resultText('CONTRACT 8 · The Hidden Garden', assessment, { years: 14.21 }),
    'Celestial Sculptor · CONTRACT 8 · The Hidden Garden · ◆➤ · 14.2 years. Can you do better?',
  );
});

test('a small icy body on a stretched path is a comet, wherever it is', () => {
  const mass = 0.1 * 3.003e-6,
    path = { eccentricity: 0.8 };
  assert.ok(isComet({ kind: 'ice', parent: null, mass }, path));
  assert.ok(!isComet({ kind: 'ice', parent: null, mass }, { eccentricity: 0.1 }), 'an ice world');
  assert.ok(!isComet({ kind: 'ice', parent: null, mass: mass * 20 }, path), 'too large');
  assert.ok(!isComet({ kind: 'ice', parent: 3, mass }, path), 'a moon');
  assert.ok(!isComet({ kind: 'rocky', parent: null, mass }, path));
  assert.ok(!isComet({ kind: 'ice', parent: null, mass }, undefined));
});
