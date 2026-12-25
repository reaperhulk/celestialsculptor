export function project(x, y, width, height, zoom, tilt) {
  return [width / 2 + (x * height) / (2 * zoom), height / 2 - (y * tilt * height) / (2 * zoom)];
}
export function unproject(x, y, width, height, zoom, tilt) {
  return [((x - width / 2) * 2 * zoom) / height, (-(y - height / 2) * 2 * zoom) / (height * tilt)];
}
// Analytic two-body preview. Subsequent N-body interactions can change this orbit.
// `speed` runs along the orbit and `radial` outward, as fractions of circular speed.
export function launchPath(radius, angle, speed, radial = 0) {
  if (Math.abs(speed) < 0.02) {
    const start = [radius * Math.cos(angle), radius * Math.sin(angle)],
      apex = radial > 0 && radial < Math.SQRT2 ? 2 / (2 - radial * radial) : radial > 0 ? 12 : 0;
    return apex
      ? [start, [start[0] * apex, start[1] * apex], ...(radial < Math.SQRT2 ? [[0, 0]] : [])]
      : [start, [0, 0]];
  }
  const turn = Math.sign(speed),
    cosine = speed * speed - 1,
    sine = radial * Math.abs(speed),
    e = Math.hypot(cosine, sine),
    p = radius * speed * speed,
    // True anomaly at launch; the path runs forward from here.
    start = Math.atan2(sine, cosine);
  const span = e >= 1 ? Math.acos(-1 / e) - 0.02 - start : Math.PI * 2;
  const points = [];
  for (let i = 0; i <= 240; i++) {
    const step = (span * i) / 240,
      d = p / (1 + e * Math.cos(start + step));
    if (d > 12 || d < 0) break;
    points.push([d * Math.cos(angle + turn * step), d * Math.sin(angle + turn * step)]);
  }
  return points;
}

export const G = 39.47841760435743; // AU, solar masses, years
// Coast around the star for `years`. Flipping the velocity first runs it backwards.
export function coast([x, y, vx, vy], years, mu) {
  let left = years;
  for (let i = 0; i < 20000 && left > 1e-9; i++) {
    const r = Math.hypot(x, y);
    if (r < 0.08) return null;
    const h = Math.min(left, 0.004 * Math.sqrt((r * r * r) / mu) * 6.283, 0.02),
      pull = (px, py) => {
        const d = Math.hypot(px, py);
        return -mu / (d * d * d);
      };
    let k = pull(x, y);
    vx += (k * x * h) / 2;
    vy += (k * y * h) / 2;
    x += vx * h;
    y += vy * h;
    k = pull(x, y);
    vx += (k * x * h) / 2;
    vy += (k * y * h) / 2;
    left -= h;
  }
  return left > 1e-9 ? null : [x, y, vx, vy];
}

// The engine lights a brown dwarf once this much mass has gathered as gas.
export const IGNITION = 4000 * 3.003e-6;
// Whether a merger was the one that lit it.
export const ignited = (event, bodies) =>
  event.kind === 'collision' &&
  event.impact?.mass >= IGNITION &&
  Math.max(...event.impact.masses) < IGNITION &&
  bodies.some((b) => b.id === event.body && b.kind === 'dwarf');
// What a world's orbit is measured about: the star, or the star together with any
// companion stars well inside the orbit. Mirrors the engine's own choice.
// `place` may give drawn positions instead of physical ones.
export function primary(body, bodies, place = (b) => b.pos) {
  const star = bodies[0],
    from = place(star);
  if (!bodies.some((b) => b.kind === 'dwarf')) return star;
  const at = place(body),
    reach = Math.hypot(at.x - from.x, at.y - from.y) / 2;
  let { mass } = star,
    pos = { x: from.x, y: from.y },
    vel = { x: star.vel.x, y: star.vel.y },
    pair = false;
  for (const b of bodies) {
    if (b.kind !== 'dwarf' || b.id === body.id) continue;
    const p = place(b);
    if (Math.hypot(p.x - from.x, p.y - from.y) > reach) continue;
    const total = mass + b.mass,
      mix = (a, c) => ({
        x: (a.x * mass + c.x * b.mass) / total,
        y: (a.y * mass + c.y * b.mass) / total,
      });
    pos = mix(pos, p);
    vel = mix(vel, b.vel);
    mass = total;
    pair = true;
  }
  return pair ? { id: 0, kind: 'star', mass, pos, vel, pair } : star;
}
