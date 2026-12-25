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
