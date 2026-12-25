import { worldType } from './appearance.js';
import { label } from './names.js';
const AU_KM = 149597870.7;
export function quantity(value) {
  return Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumSignificantDigits: 4 })
    : '—';
}
export function distance(value) {
  return value < 0.1 ? `${quantity(value * AU_KM)} km` : `${quantity(value)} AU`;
}
export function period(years) {
  return years === null
    ? 'no return'
    : years < 1
      ? `${quantity(years * 365.25)} days`
      : `${quantity(years)} years`;
}
export function orbitReading(body, orbit, host = null) {
  const direction = host
    ? (body.pos.x - host.pos.x) * (body.vel.y - host.vel.y) -
        (body.pos.y - host.pos.y) * (body.vel.x - host.vel.x) <
      0
      ? 'Clockwise'
      : 'Counterclockwise'
    : '';
  return `${label(body.id)} · ${worldType(body.kind, body.mass)}${host?.id ? ` · Moon of ${label(host.id)}` : ''}\n${quantity(body.mass / 3.003e-6)} Earth masses · ${distance(orbit.distance)}\n${orbit.habitable ? 'Potentially habitable' : orbit.calm ? 'Calm orbit' : orbit.bound ? 'Eccentric orbit' : 'Escaping'} · e = ${quantity(orbit.eccentricity)}\nClosest: ${distance(orbit.periapsis)}\nFarthest: ${orbit.bound ? distance(orbit.apoapsis) : 'unbounded'}\nPeriod: ${period(orbit.period_years)}${host ? `\n${direction} around ${host.id ? label(host.id) : host.pair ? 'both stars' : 'the star'}` : ''}`;
}
// Where a spot stands against a heavier world on the same orbit, such as
// "60° ahead of Rowan". Null when no world shares the lane.
export function laneReading(pos, mass, bodies, self = null) {
  const star = bodies[0],
    radius = Math.hypot(pos.x - star.pos.x, pos.y - star.pos.y);
  let mate = null;
  for (const b of bodies) {
    if (b.id === 0 || b.id === self || b.parent != null || b.kind === 'dust' || b.mass <= mass)
      continue;
    const lane = Math.hypot(b.pos.x - star.pos.x, b.pos.y - star.pos.y);
    if (Math.abs(radius / lane - 1) < 0.05 && (!mate || b.mass > mate.mass)) mate = b;
  }
  if (!mate) return null;
  const x = mate.pos.x - star.pos.x,
    y = mate.pos.y - star.pos.y,
    turn = Math.sign(x * (mate.vel.y - star.vel.y) - y * (mate.vel.x - star.vel.x)) || 1,
    gap =
      turn *
      Math.atan2(
        x * (pos.y - star.pos.y) - y * (pos.x - star.pos.x),
        x * (pos.x - star.pos.x) + y * (pos.y - star.pos.y),
      ),
    degrees = Math.round(Math.abs(gap) * (180 / Math.PI));
  return degrees > 170
    ? `opposite ${label(mate.id)}`
    : `${degrees}° ${gap < 0 ? 'behind' : 'ahead of'} ${label(mate.id)}`;
}
export function spinReading(body, host) {
  const rate = body.spin / (0.4 * body.mass * body.radius * body.radius);
  if (!Number.isFinite(rate)) return 'Axial rotation unavailable.';
  if (rate === 0) return 'No axial rotation.';
  const angular = host
    ? (body.pos.x - host.pos.x) * (body.vel.y - host.vel.y) -
      (body.pos.y - host.pos.y) * (body.vel.x - host.vel.x)
    : 0;
  return `Axial rotation: ${rate < 0 ? 'clockwise' : 'counterclockwise'} · ${period((2 * Math.PI) / Math.abs(rate))} per turn${angular ? ` · ${Math.sign(angular) === Math.sign(rate) ? 'same sense as orbit' : 'opposite sense to orbit'}` : ''}.`;
}
export function spinRate(turns, direction) {
  const value = Number(turns);
  if (String(turns).trim() === '' || !Number.isFinite(value) || value < 0 || value > 1000)
    throw new Error('Choose 0–1000 axial turns per year.');
  return value * 2 * Math.PI * direction;
}
