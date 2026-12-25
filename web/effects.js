// Light that follows from physics already on screen: comet tails and impact sparks.
// Both only read state and write line segments; neither touches the simulation.
const fraction = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const COMET_LIMIT = 24;
// How strongly an icy body on a stretched path boils: 0 far away, 1 beside the star.
// Planets on round orbits have settled and carry no tail.
export function cometActivity(body, orbit, distance, luminosity = 1) {
  if (body.kind !== 'ice' || body.parent != null || !(orbit?.eccentricity > 0.5)) return 0;
  const near = distance / Math.sqrt(luminosity),
    t = Math.max(0, Math.min(1, (2.4 - near) / 2));
  return t * t * (3 - 2 * t);
}
const DUST = [1, 0.9, 0.72],
  ION = [0.45, 0.72, 1];
// A straight blue tail blown directly away from the star, and a broader pale one that
// lags behind the comet's own motion.
export function cometTail(lines, at, velocity, star, activity, id, time) {
  const dx = at.x - star.x,
    dy = at.y - star.y,
    distance = Math.hypot(dx, dy) || 1,
    ux = dx / distance,
    uy = dy / distance,
    speed = Math.hypot(velocity.x, velocity.y) || 1,
    lag = { x: -velocity.x / speed, y: -velocity.y / speed },
    steps = 7;
  for (let strand = 0; strand < 11; strand++) {
    const ion = strand < 3,
      side = ion ? (strand - 1) * 0.02 : (strand - 6.5) * 0.06,
      shimmer = 0.86 + 0.14 * Math.sin(time * (1.3 + strand * 0.21) + strand * 2.4 + id),
      length =
        activity * (ion ? 1.9 : 1.05 + 0.4 * fraction(strand + id * 3.7)) * (ion ? shimmer : 1),
      bend = ion ? 0.03 : 0.3,
      vx = ux - uy * side,
      vy = uy + ux * side,
      color = ion ? ION : DUST,
      strength = activity * (ion ? 0.8 * shimmer : 0.5);
    let px = at.x,
      py = at.y;
    for (let i = 1; i <= steps; i++) {
      const s = (i / steps) * length,
        curve = bend * s * s,
        x = at.x + vx * s + lag.x * curve,
        y = at.y + vy * s + lag.y * curve;
      lines.line(px, py, x, y, color, strength * (1 - (i - 0.5) / steps) ** 1.5);
      px = x;
      py = y;
    }
  }
}
export const SPARK_SECONDS = 2.2;
// Ejecta thrown out of an impact: fast at first, dragged to a stop, cooling as they go.
export function impactSparks(lines, impact, age, tilt) {
  const t = age / SPARK_SECONDS;
  if (t < 0 || t >= 1) return;
  const kind = impact.outcome,
    size = Math.max(0.6, Math.min(2.2, Math.cbrt((impact.mass || 3e-6) / 6e-6))),
    count = kind === 'disruption' ? 46 : kind === 'graze' ? 16 : 28,
    reach = size * (kind === 'disruption' ? 0.42 : kind === 'graze' ? 0.16 : 0.24),
    travel = (u) => 1 - (1 - Math.max(0, u)) ** 3,
    key = impact.position.x * 91.7 + impact.position.y * 37.3;
  for (let i = 0; i < count; i++) {
    const angle = 2 * Math.PI * fraction(i * 1.31 + key),
      // Some leave the orbital plane, so the burst reads as a sphere under any tilt.
      lift = 1.7 * fraction(i * 2.17 + key + 5) - 0.85,
      flat = Math.sqrt(1 - lift * lift),
      far = reach * (0.35 + 0.95 * fraction(i * 3.73 + key + 9)),
      dirX = Math.cos(angle) * flat,
      dirY = Math.sin(angle) * flat + (lift * Math.sqrt(1 - tilt * tilt)) / tilt,
      head = far * travel(t),
      tail = far * travel(t - 0.07 - 0.05 * (1 - t)),
      heat = Math.max(0, 1 - t * 2.4),
      color =
        kind === 'graze'
          ? [0.6 + 0.4 * heat, 0.86 + 0.1 * heat, 1]
          : [1, 0.4 + 0.52 * heat, 0.16 + 0.62 * heat];
    lines.line(
      impact.position.x + dirX * tail,
      impact.position.y + dirY * tail,
      impact.position.x + dirX * head,
      impact.position.y + dirY * head,
      color,
      (1 - t) ** 1.4,
    );
  }
}
