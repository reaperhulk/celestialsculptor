// A moon on a stretched path around a giant is squeezed once a lap and warms up inside, like
// Io and Enceladus: 0 while it is quiet, 1 when it erupts all over. The giant's pull is
// uneven across a moon by its mass over the distance cubed, and only a path that is not
// round lets that change.
const EARTH = 3.003e-6;
export function squeeze(state, body, orbit) {
  if (body.parent == null || (body.kind !== 'rocky' && body.kind !== 'ice')) return 0;
  const host = state.bodies.find((b) => b.id === body.parent);
  orbit ??= state.moon_orbits?.find(([id]) => id === body.id)?.[1];
  if (host?.kind !== 'giant' || !orbit?.bound) return 0;
  const size = (orbit.periapsis + orbit.apoapsis) / 2,
    pull = (host.mass / EARTH / size ** 3) * orbit.eccentricity;
  return Math.max(0, Math.min(1, Math.log10(pull / 3e4)));
}
// Most of its ground is broken open from here on.
export const ERUPTING = 0.4;
