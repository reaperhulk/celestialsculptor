export function moonRegion(body, orbit, starMass, mass) {
  const min = 1.3 * (body.radius + 0.002 * Math.cbrt(mass)),
    max = (orbit?.bound ? orbit.periapsis : 0) * Math.cbrt(body.mass / (3 * starMass)) * 0.45;
  return {
    min,
    max,
    available:
      Number.isFinite(min) &&
      Number.isFinite(max) &&
      mass >= 0.001 &&
      mass <= Math.min(10, (body.mass / 3.003e-6) * 0.1) &&
      max > min,
  };
}

// Where the moons of a host already travel: the near and far end of each path.
export const moonLanes = (state, host) =>
  state.bodies
    .filter((body) => body.parent === host)
    .map((body) => state.moon_orbits?.find(([id]) => id === body.id)?.[1])
    .filter((orbit) => orbit?.bound)
    .map((orbit) => [orbit.periapsis, orbit.apoapsis]);
// How far a distance keeps from the nearest lane, as a ratio; 0 when it is inside one.
export const laneGap = (distance, lanes) =>
  Math.min(
    Infinity,
    ...lanes.map(([near, far]) =>
      distance < near ? near / distance - 1 : distance > far ? distance / far - 1 : 0,
    ),
  );
// A good distance for the next moon: the middle of the region, or the widest gap left in it.
export function openLane({ min, max }, lanes) {
  if (!lanes.length) return Math.sqrt(min * max);
  let best = min,
    widest = -1;
  for (let i = 1; i < 24; i++) {
    const distance = min * (max / min) ** (i / 24),
      gap = laneGap(distance, lanes);
    if (gap > widest) [best, widest] = [distance, gap];
  }
  return best;
}
