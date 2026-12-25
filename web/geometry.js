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
