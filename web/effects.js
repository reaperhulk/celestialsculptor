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
// A small icy body on such a path is a comet, near the star or far out.
export const isComet = (body, orbit) =>
  body.kind === 'ice' &&
  body.parent == null &&
  body.mass <= 0.3 * 3.003e-6 &&
  orbit?.eccentricity > 0.5;
export const TAIL_STEPS = 12;
const DUST = [1, 0.9, 0.72],
  ION = [0.45, 0.72, 1];
// A straight blue tail blown directly away from the star, and a broader pale one that
// lags behind the comet's own motion.
export function cometTail(lines, at, velocity, star, activity, id, time, size = 0.01) {
  const dx = at.x - star.x,
    dy = at.y - star.y,
    distance = Math.hypot(dx, dy) || 1,
    ux = dx / distance,
    uy = dy / distance,
    speed = Math.hypot(velocity.x, velocity.y) || 1,
    shimmer = 0.88 + 0.12 * Math.sin(time * 1.3 + id);
  for (const { color, reach, bend, spread, strength } of [
    { color: DUST, reach: 1.25, bend: 0.34, spread: 0.27, strength: 0.7 },
    { color: ION, reach: 1.9 * shimmer, bend: 0.03, spread: 0.055, strength: 0.95 * shimmer },
  ]) {
    // Where the tail is at a share `s` of its length, how wide, and how bright.
    const along = (s) => {
        const far = s * reach * activity,
          curve = (bend * far * far) / speed;
        return [at.x + ux * far - velocity.x * curve, at.y + uy * far - velocity.y * curve];
      },
      wide = (s) => 0.8 * size + spread * activity * s,
      light = (s) => activity * strength * (1 - s) ** 1.7;
    for (let i = 0; i < TAIL_STEPS; i++) {
      const from = i / TAIL_STEPS,
        to = (i + 1) / TAIL_STEPS,
        near = light(from);
      lines.band(
        ...along(from),
        wide(from),
        ...along(to),
        wide(to),
        color.map((c) => c * near),
        light(to) / near,
        [ux, uy],
      );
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
    // A thin streak that glows near its head, and comes to a point at both ends.
    const light = (1 - t) ** 1.4,
      thick = reach * (0.006 + 0.007 * fraction(i * 5.3 + key)),
      neck = tail + 0.82 * (head - tail),
      at = (far) => [impact.position.x + dirX * far, impact.position.y + dirY * far],
      dim = color.map((c) => c * light * 0.04);
    lines.band(...at(tail), 0, ...at(neck), thick, dim, 32, [dirX, dirY]);
    lines.band(
      ...at(neck),
      thick,
      ...at(head),
      0,
      dim.map((c) => c * 32),
      0.5,
      [dirX, dirY],
    );
  }
}

// A small spacecraft, always the same size on screen: two solar wings turned to face the
// star, a boxy hull between them, and a dish that looks back along its path.
export function probeSketch(lines, at, vel, star, pixel, tilt) {
  const toward = [star.x - at.x, (star.y - at.y) * tilt],
    far = Math.hypot(...toward) || 1,
    s = [toward[0] / far, toward[1] / far],
    w = [-s[1], s[0]],
    // `along` the wings and `up` toward the star, in pixels.
    place = (along, up) => [
      at.x + (w[0] * along + s[0] * up) * pixel,
      at.y + ((w[1] * along + s[1] * up) * pixel) / tilt,
    ],
    path = (points, color, alpha) => {
      for (let i = 1; i < points.length; i++)
        lines.line(...place(...points[i - 1]), ...place(...points[i]), color, alpha);
    },
    wing = [0.45, 0.72, 1],
    hull = [1, 0.94, 0.82];
  for (const side of [1, -1]) {
    const x = (v) => v * side;
    path(
      [
        [x(6), 3.5],
        [x(18), 3.5],
        [x(18), -3.5],
        [x(6), -3.5],
        [x(6), 3.5],
      ],
      wing,
      1,
    );
    for (const rib of [10, 14])
      path(
        [
          [x(rib), 3.5],
          [x(rib), -3.5],
        ],
        wing,
        0.7,
      );
    for (const row of [1.2, -1.2])
      path(
        [
          [x(6), row],
          [x(18), row],
        ],
        wing,
        0.45,
      );
    path(
      [
        [x(3), 0],
        [x(6), 0],
      ],
      hull,
      1,
    );
  }
  for (const row of [-3, -1.5, 0, 1.5, 3])
    path(
      [
        [-3, row],
        [3, row],
      ],
      hull,
      1,
    );
  const speed = Math.hypot(vel.x, vel.y * tilt) || 1,
    back = [-vel.x / speed, (-vel.y * tilt) / speed],
    aim = Math.atan2(back[0] * s[0] + back[1] * s[1], back[0] * w[0] + back[1] * w[1]),
    dish = Array.from({ length: 7 }, (_, i) => {
      const angle = aim + (i - 3) * 0.32;
      return [Math.cos(angle) * 8, Math.sin(angle) * 8];
    });
  path(dish, hull, 0.95);
  path([[Math.cos(aim) * 3, Math.sin(aim) * 3], dish[3]], hull, 0.8);
}
