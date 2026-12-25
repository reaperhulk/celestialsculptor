// Personal bests, measured from the same snapshots as the field guide and only while
// the player is watching time pass.
import { isWatch } from './contracts.js';
import { lifeStage, lifeYears } from './life.js';

const TICKS = 512,
  EARTH = 3.003e-6,
  // One AU per year, in kilometers per second.
  KMS = 4.74047;
const worlds = (s) => s.bodies.filter((b) => b.id !== 0 && b.kind !== 'dust');
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const alive = (s, stage) =>
  (s.life || []).filter(({ id }) => lifeStage(lifeYears(s, id)) >= stage).length;
const quiet = (s) =>
  s.status.calm >= 5 &&
  !s.fresh.some((e) =>
    ['collision', 'graze', 'disruption', 'escape', 'absorb', 'placed', 'nudge'].includes(e.kind),
  );
// `measure` gives this moment's value. A `streak` instead gives years without a break.
export const RECORDS = [
  {
    id: 'calm',
    name: 'Longest peace',
    how: 'Years that five calm worlds or more go by without a push or an accident.',
    streak: quiet,
    show: (n) => plural(n, 'year'),
  },
  {
    id: 'watch',
    name: 'Longest watch',
    how: 'Years one living world has been defended in the long watch.',
    measure: (s) => (isWatch(s.config?.contract) ? Math.floor(s.status.held_years) : 0),
    show: (n) => plural(n, 'year'),
  },
  {
    id: 'order',
    name: 'Fullest calm system',
    how: 'Worlds on calm orbits at the same time.',
    measure: (s) => s.status.calm,
    show: (n) => plural(n, 'world'),
  },
  {
    id: 'living',
    name: 'Most living worlds',
    how: 'Worlds with seas, or more, at the same time.',
    measure: (s) => alive(s, 1),
    show: (n) => plural(n, 'world'),
  },
  {
    id: 'cities',
    name: 'Most worlds with cities',
    how: 'Gardens kept calm for 40 years, side by side.',
    measure: (s) => alive(s, 3),
    show: (n) => plural(n, 'world'),
  },
  {
    id: 'moons',
    name: 'Largest family of moons',
    how: 'Moons bound to one world.',
    measure: (s) => {
      const counts = new Map();
      for (const b of s.bodies)
        if (b.parent != null && b.kind !== 'dust')
          counts.set(b.parent, (counts.get(b.parent) || 0) + 1);
      for (const b of s.bodies) if (b.kind === 'dwarf') counts.delete(b.id);
      return Math.max(0, ...counts.values());
    },
    show: (n) => plural(n, 'moon'),
  },
  {
    id: 'grown',
    name: 'Heaviest world built by impacts',
    how: 'Earth masses gathered by one planet that began smaller.',
    measure: (s) =>
      Math.max(
        0,
        ...worlds(s)
          .filter((b) => b.mergers > 0 && b.kind !== 'dwarf')
          .map((b) => Math.floor(b.mass / EARTH)),
      ),
    show: (n) => plural(n, 'Earth'),
  },
  {
    id: 'impact',
    name: 'Fastest impact',
    how: 'Speed at which two worlds met.',
    measure: (s) =>
      Math.max(0, ...s.fresh.map((e) => Math.floor((e.impact?.relative_speed || 0) * KMS))),
    show: (n) => `${n.toLocaleString()} km/s`,
  },
  {
    id: 'dive',
    name: 'Fastest world',
    how: 'Speed past the star. Comets that dive close go fastest.',
    measure: (s) => {
      const star = s.bodies[0];
      return Math.max(
        0,
        ...worlds(s)
          .filter((b) => b.parent == null)
          .map((b) => Math.floor(Math.hypot(b.vel.x - star.vel.x, b.vel.y - star.vel.y) * KMS)),
      );
    },
    show: (n) => `${n.toLocaleString()} km/s`,
  },
];
const LIMIT = 1e7;
// Imported profiles are untrusted: whole positive numbers for records that exist.
export function normalizeRecords(value) {
  const records = {};
  if (value && typeof value === 'object')
    for (const { id } of RECORDS)
      if (Number.isInteger(value[id]) && value[id] > 0 && value[id] <= LIMIT)
        records[id] = value[id];
  return records;
}
export class RecordBook {
  constructor() {
    this.generation = null;
    this.tick = 0;
    this.lastEvent = 0;
    this.since = new Map();
    this.told = new Set();
  }
  // New bests as { id: value }, and which of them beat an older one for the first
  // time in this run. A loaded, rewound or edited run starts its watch afresh.
  observe(state, records) {
    const last = state.events.at(-1)?.id ?? 0,
      fresh = state.generation !== this.generation;
    if (fresh || state.tick < this.tick || state.busy) {
      if (fresh) this.told.clear();
      this.generation = state.generation;
      this.tick = state.tick;
      this.lastEvent = last;
      this.since.clear();
      return { best: {}, beaten: [] };
    }
    const best = {},
      beaten = [];
    if (state.tick === this.tick) return { best, beaten };
    const view = { ...state, fresh: state.events.filter((e) => e.id > this.lastEvent) };
    for (const { id, streak, measure } of RECORDS) {
      let value;
      if (measure) value = measure(view);
      else if (streak(view)) {
        if (!this.since.has(id)) this.since.set(id, this.tick);
        value = Math.floor((state.tick - this.since.get(id)) / TICKS);
      } else {
        this.since.delete(id);
        value = 0;
      }
      value = Math.min(LIMIT, value);
      if (!(value > (records[id] || 0))) continue;
      best[id] = value;
      if (records[id] && !this.told.has(id)) beaten.push(id);
      this.told.add(id);
    }
    this.tick = state.tick;
    this.lastEvent = last;
    return { best, beaten };
  }
}
