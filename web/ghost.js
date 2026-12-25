// The road not taken: after going back in time, faint rings show where every world was at
// this moment the last time around, wherever that differs from now.
import { orbitCoordinate } from './motion.js';

const GAP = 4,
  MOST_BODIES = 64,
  // Bodies times moments kept; a system of ten worlds is remembered for some 45 years.
  MOST_ENTRIES = 60_000,
  TAIL = 72,
  SEGMENTS = 20,
  COLOR = [0.78, 0.72, 1];

const place = (bodies) => {
  const star = bodies.get(0),
    at = new Map();
  if (!star) return at;
  for (const [id, { pos, vel }] of bodies)
    if (id && vel)
      at.set(id, [pos.x - star.pos.x, pos.y - star.pos.y, vel.x - star.vel.x, vel.y - star.vel.y]);
  return at;
};
// Where a body was at a tick between two remembered moments, relative to its star.
export function placeAt(road, id, tick) {
  let low = 0,
    high = road.length - 1;
  if (high < 1 || tick < road[0].tick || tick > road[high].tick) return null;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (road[middle].tick <= tick) low = middle;
    else high = middle;
  }
  const from = road[low].at.get(id),
    to = road[high].at.get(id);
  if (!from || !to) return null;
  const span = road[high].tick - road[low].tick,
    years = span / 512,
    t = (tick - road[low].tick) / span;
  return [0, 1].map((k) => orbitCoordinate(from[k], to[k], from[k + 2], to[k + 2], years, t));
}
export class Ghost {
  constructor() {
    this.forget();
  }
  forget() {
    this.road = [];
    this.entries = 0;
    // What the last road held after the moment it was left, or null.
    this.past = null;
    this.end = 0;
  }
  hear(state, samples = []) {
    const end = state.timeline_end ?? state.tick;
    if (state.bodies.length > MOST_BODIES) return this.forget();
    if (end < this.end) {
      // The moment just before the turn stays, so the rings start where the worlds are.
      const turn = this.road.findLastIndex(({ tick }) => tick <= end),
        past = this.road.slice(Math.max(0, turn));
      if (past.length > 1) this.past = past;
      this.road = this.road.slice(0, turn + 1);
      this.entries = this.road.reduce((sum, { at }) => sum + at.size, 0);
    }
    this.end = end;
    for (const { tick, bodies } of samples) this.remember(tick, () => bodies);
    this.remember(state.tick, () => new Map(state.bodies.map((body) => [body.id, body])));
  }
  remember(tick, bodies) {
    const last = this.road.at(-1);
    if (this.entries > MOST_ENTRIES || (last && tick < last.tick + GAP)) return;
    const at = place(bodies());
    this.road.push({ tick, at });
    this.entries += at.size;
  }
  // The rings to draw now: those far enough from where their world really is.
  rings(tick, live, near) {
    const { past } = this;
    if (!past || tick > past.at(-1).tick || tick < past[0].tick) return [];
    const now = past.findLast((moment) => moment.tick <= tick),
      rings = [];
    for (const id of now.at.keys()) {
      const at = placeAt(past, id, tick);
      if (!at) continue;
      const real = live(id),
        apart = real ? Math.hypot(real[0] - at[0], real[1] - at[1]) / near : Infinity,
        strength = Math.max(0, Math.min(1, apart - 1));
      if (strength) rings.push({ id, at, strength });
    }
    return rings;
  }
  draw(lines, tick, star, live, zoom) {
    const rings = this.rings(tick, live, zoom * 0.02);
    for (const { id, at, strength } of rings) {
      const x = at[0] + star.x,
        y = at[1] + star.y,
        size = zoom * 0.022;
      for (let i = 0; i < SEGMENTS; i++) {
        const [a, b] = [i, i + 1].map((k) => (k / SEGMENTS) * 2 * Math.PI);
        lines.line(
          x + size * Math.cos(a),
          y + size * Math.sin(a),
          x + size * Math.cos(b),
          y + size * Math.sin(b),
          COLOR,
          0.75 * strength,
        );
      }
      let before = at;
      for (let back = 6; back <= TAIL; back += 6) {
        const next = placeAt(this.past, id, tick - back);
        if (!next) break;
        if (Math.hypot(next[0] - at[0], next[1] - at[1]) > size && (back / 6) % 2)
          lines.line(
            before[0] + star.x,
            before[1] + star.y,
            next[0] + star.x,
            next[1] + star.y,
            COLOR,
            0.6 * strength * (1 - back / (TAIL + 6)),
          );
        before = next;
      }
    }
    return rings.length;
  }
}
