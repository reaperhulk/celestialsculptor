// Sizes are sprite widths in CSS pixels, including space for the halo.
// Suns of either rank are drawn at their own size, glow included.
const shines = (kind) => kind === 'star' || kind === 'dwarf';
// Below this a companion only smoulders; above it hydrogen burns.
export const RED_DWARF = 0.08;
export const worldType = (kind, mass) =>
  kind === 'dwarf'
    ? mass < RED_DWARF
      ? 'brown dwarf'
      : 'red dwarf'
    : { rocky: 'rocky world', ice: 'ice world', giant: 'gas giant', dust: 'debris' }[kind] ||
      'the star';
export function bodyDiameter(body, height, zoom) {
  if (shines(body.kind)) {
    const radius = body.radius ?? contactRadius(body.kind, body.mass);
    return (radius * height) / (2 * zoom * solidFraction(body.kind));
  }
  const contact = 0.002 * Math.cbrt(body.mass / 3.003e-6);
  return Math.max(
    1,
    ((contact * height) / (zoom * 0.62)) *
      (1 + (98 * (zoom / (zoom + 0.5)) ** 2 * zoom ** 4) / (zoom ** 4 + 0.5 ** 4)),
  );
}
// Fraction of the drawn quad occupied by the solid globe; the rest holds rings and haze.
export const solidFraction = (kind) => (shines(kind) ? 0.17 : kind === 'dust' ? 0.335 : 0.31);
// How brightly the ring of a fallen moon shows, 0 to 1: it spreads within a year, and
// rains down over the last third of its 120.
export const ringGlow = ({ since }, tick) => {
  const years = (tick - since) / 512;
  return Math.max(0, Math.min(1, years / 0.8, (120 - years) / 40));
};
// Physical contact radius in AU, matching the engine's radius law.
export const contactRadius = (kind, mass) =>
  shines(kind) ? 0.055 * Math.cbrt(mass) : 0.002 * Math.cbrt(mass / 3.003e-6);
// Hill radius of a body about its primary at its current separation.
export const hillRadius = (mass, primaryMass, distance) =>
  distance * Math.cbrt(mass / (3 * (primaryMass + mass)));
// Exaggeration never exceeds this fraction of a body's Hill radius. Two drawn globes can
// only touch once each sits deep inside the other's Hill sphere, so a visible contact is
// always a real close interaction, while sizes depend on nothing but the body itself.
export const HILL_FRACTION = 0.5;
// Unresolved bodies keep a fixed solid glyph in CSS pixels, as icons in system views do.
export const glyphDiameter = (kind) =>
  kind === 'dust' ? 2 : kind === 'giant' ? 8 : kind === 'dwarf' ? 5 : 6;
// Drawn quad diameter in CSS pixels: the exaggerated size, capped by the Hill fraction,
// never below the contact radius, and never below the glyph. A function of the body,
// its primary and the view only, so it is smooth in time and ignores neighbours.
export function displayDiameter(body, height, zoom, hill = Infinity) {
  const base = bodyDiameter(body, height, zoom);
  if (body.kind === 'star') return base;
  const fraction = solidFraction(body.kind),
    pixels = height / (2 * zoom),
    contact = body.radius ?? contactRadius(body.kind, body.mass),
    cap = (Math.max(contact, HILL_FRACTION * hill) * pixels) / fraction;
  return Math.max(glyphDiameter(body.kind) / fraction, Math.min(base, cap));
}
// The osculating path, optionally only the arc within `window.half` radians of true
// anomaly around `window.center`, so a magnified view gets its segments where it looks.
export function orbitPath(orbit, segments = 192, window = null) {
  const { eccentricity: e, periapsis: q, periapsis_angle: angle = 0 } = orbit || {};
  if (!Number.isFinite(e) || !Number.isFinite(q) || q <= 0) return [];
  const end = e >= 1 ? Math.acos(-1 / e) - 0.025 : Math.PI;
  let from = -end,
    to = end;
  if (window && window.half < end) {
    const center = Math.atan2(Math.sin(window.center), Math.cos(window.center));
    from = Math.min(end, Math.max(-end, center - window.half));
    to = Math.max(from, Math.min(end, center + window.half));
  }
  const points = [];
  for (let i = 0; i <= segments; i++) {
    const f = from + ((to - from) * i) / segments,
      r = (q * (1 + e)) / (1 + e * Math.cos(f));
    if (r > 0 && r < 20) points.push([r * Math.cos(f + angle), r * Math.sin(f + angle)]);
  }
  return points;
}
export function strongestPerturber(body, bodies, softening = 0.0001) {
  if (!body || body.id === 0) return null;
  const force = (source) => {
    const dx = source.pos.x - body.pos.x,
      dy = source.pos.y - body.pos.y,
      r2 = dx * dx + dy * dy + softening ** 2;
    return (source.mass * Math.sqrt(dx * dx + dy * dy)) / r2 ** 1.5;
  };
  const stellar = force(bodies[0]);
  let best = null;
  for (const other of bodies) {
    if (other.id === 0 || other.id === body.id) continue;
    const pull = force(other);
    if (!best || pull > best.pull)
      best = { body: other, pull, ratio: pull / Math.max(stellar, 1e-20) };
  }
  return best;
}
// A world on a fairly round orbit keeps its whole path in view, so it cannot drift away.
export function fitZoom(bodies, width, height, tilt, center = { x: 0, y: 0 }, orbits = null) {
  let extent = 1.8;
  for (const b of bodies) {
    const pad = shines(b.kind) ? 0.4 : 0.25 + Math.cbrt(b.mass / 3.003e-6) * 0.16;
    const orbit = orbits?.get(b.id),
      path =
        orbit?.eccentricity < 0.4
          ? (orbit.periapsis * (1 + orbit.eccentricity)) / (1 - orbit.eccentricity)
          : 0;
    extent = Math.max(
      extent,
      (Math.max(Math.abs(b.pos.x - center.x), path) * height) / width + pad,
      Math.max(Math.abs(b.pos.y - center.y), path) * tilt + pad,
    );
  }
  return Math.max(1, Math.min(14, extent * 1.28));
}

// Which of `others` keeps the star's light from `body`, all as drawn: how far aside of the
// line to the star it stands and how wide it is, both in radii of the body. Sizes are in
// pixels and `scale` turns them into the units of the positions.
export function shadowBetween(body, star, others, scale) {
  const dx = star.x - body.x,
    dy = star.y - body.y,
    far = Math.hypot(dx, dy) || 1,
    radius = body.size * scale;
  let best;
  for (const other of others) {
    const x = other.x - body.x,
      y = other.y - body.y,
      toward = (x * dx + y * dy) / far;
    if (toward <= 0 || toward >= far) continue;
    const aside = (y * dx - x * dy) / far / radius,
      wide = (other.size * scale) / radius;
    if (Math.abs(aside) > 1.1 + wide) continue;
    if (!best || Math.abs(aside) - wide < Math.abs(best[0]) - best[1]) best = [aside, wide];
  }
  return best;
}

// How brightly a dry world glows from its star's heat: 0 when temperate, 1 when molten.
// Sunlight falls with the square of distance and grows with a star's mass to the 3.5.
export function scorch(distance, starMass) {
  const near = distance / Math.pow(starMass, 1.75);
  return Math.max(0, Math.min(1, (0.46 - near) / 0.2));
}

// How strongly a companion star lights a world, by distance in AU: a warm second
// light, and nothing by the time the pair is far apart.
export const companionLight = (distance, mass) =>
  Math.min(0.8, (0.5 * Math.cbrt(mass / 0.1)) / (0.3 + distance * distance));
