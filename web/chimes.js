// The music of the spheres: a world rings its own note each time it completes a turn.
// Notes share the score's A minor pentatonic, so any system plays in tune.
const SCALE = [0, 3, 5, 7, 10];
const STEPS = 15,
  INNER = 0.25,
  OUTER = 6;
export const MAX_CHIMING = 24;
// Wide orbits ring low and slowly; tight ones ring high and often.
export function orbitPitch(distance) {
  const reach = Math.log(OUTER / Math.max(INNER, Math.min(OUTER, distance || OUTER)));
  const step = Math.round((reach / Math.log(OUTER / INNER)) * (STEPS - 1));
  return 45 + 12 * Math.floor(step / SCALE.length) + SCALE[step % SCALE.length];
}
export class OrbitChimes {
  constructor() {
    this.angles = new Map();
    this.generation = null;
    this.tick = -1;
  }
  // Worlds that crossed the +x axis, in their own orbital direction, since the last state.
  update(state) {
    const rebuilt = state.generation !== this.generation || state.tick < this.tick;
    this.generation = state.generation;
    this.tick = state.tick;
    if (rebuilt) this.angles.clear();
    const star = state.bodies[0],
      worlds = state.bodies.filter((b) => b.id !== 0 && b.kind !== 'dust' && b.parent == null);
    const rung = [],
      seen = new Set();
    if (worlds.length <= MAX_CHIMING)
      for (const world of worlds) {
        const x = world.pos.x - star.pos.x,
          y = world.pos.y - star.pos.y,
          angle = Math.atan2(y, x),
          before = this.angles.get(world.id);
        seen.add(world.id);
        this.angles.set(world.id, angle);
        if (before === undefined || !state.playing) continue;
        const crossed = before < 0 !== angle < 0 && Math.abs(angle - before) < Math.PI;
        if (crossed) rung.push({ id: world.id, kind: world.kind, distance: Math.hypot(x, y) });
      }
    for (const id of this.angles.keys()) if (!seen.has(id)) this.angles.delete(id);
    return rung;
  }
}
