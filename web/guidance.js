import { label } from './names.js';
// Why the least settled world does not count as calm yet, and what to change.
export function calmAdvice(state) {
  const planets = new Set(
    state.bodies.filter((b) => b.id && b.kind !== 'dust' && b.parent == null).map((b) => b.id),
  );
  const [id, orbit] =
    state.orbits
      .filter(([id, orbit]) => planets.has(id) && !orbit.calm)
      .sort((a, b) => b[1].eccentricity - a[1].eccentricity)[0] || [];
  if (!orbit) return null;
  const name = label(id);
  if (!orbit.bound) return `${name} is leaving. Undo, then launch it slower.`;
  if (orbit.eccentricity >= 0.25)
    return `${name}'s path is too stretched. Undo, then try 100% speed.`;
  if (orbit.periapsis <= 0.18) return `${name} skims the star. Undo, then start farther out.`;
  return `${name} strays past 7 AU. Undo, then start closer in.`;
}
export function goalMessage(status, mission, bodyCount, state = null) {
  if (status.exhausted)
    return 'Experiment limit reached. Export it to keep it, or start a fresh system.';
  const contract = state?.config?.contract != null;
  if (mission === null && !contract)
    return bodyCount === 1
      ? 'Place worlds or explore a starting point. Every tool is available.'
      : 'No goal is required. Watch what survives, then try another idea.';
  if (status.completed)
    return contract ? 'Contract fulfilled.' : 'Discovery made. Beautifully done.';
  if (contract)
    return status.condition
      ? 'Every term is met. Keep them together.'
      : bodyCount > 1 && status.years > 0 && status.objectives.some((g) => g?.current >= g?.target)
        ? 'Part of the contract is met. Check the open terms above.'
        : 'Read the terms above, then shape a system that keeps them all.';
  if (state && mission !== null) {
    if (mission === 12) {
      const [star, giant, ...worlds] = state.bodies;
      if (giant?.id !== 1 || giant.kind !== 'giant')
        return 'The giant was lost. Rewind and try a wider angular gap.';
      const world = worlds.find((b) => b.parent == null);
      if (!world)
        return 'Launch a companion beside the giant. Set its starting angle under Mass & launch angle.';
      const angle = (b) => Math.atan2(b.pos.y - star.pos.y, b.pos.x - star.pos.x);
      const distance = (b) => Math.hypot(b.pos.x - star.pos.x, b.pos.y - star.pos.y);
      const gap = (Math.acos(Math.cos(angle(giant) - angle(world))) * 180) / Math.PI;
      return `${label(world.id)} · ${gap.toFixed(1)}° apart · ${(100 * Math.abs(distance(world) / distance(giant) - 1)).toFixed(1)}% distance difference`;
    }
    if (mission === 13 && !status.condition)
      return status.moons
        ? 'Check the missing direction above. Choose it for your next moon.'
        : 'Add a moon, then change the orbit direction for the second one and give it its own distance.';
    if (mission === 14 && !status.condition && status.giants >= 2)
      return 'Select each giant in turn and create a moon around it.';
    if (mission === 4) {
      const garden = state.bodies.find((b) => b.id === 1);
      if (!garden || garden.mergers > 0)
        return 'The original garden was lost or merged. Rewind and give its orbit more room.';
    }
    if (mission >= 3 && mission <= 5 && bodyCount <= 2 && status.formed === 0)
      return 'Seed a disk to begin formation. Width and disorder determine which fragments meet.';
    if (mission === 6 && !status.completed)
      return 'A bound launch needs a close encounter to escape. Try a trailing approach to the giant and compare nearby angles.';
    if (mission === 7 && status.moons < 2)
      return status.moons
        ? 'One moon is up. Give the second its own distance, well apart from the first.'
        : 'Add a moon beside the giant. The dotted circle shows its path.';
    if (mission >= 3 && mission <= 5 && !status.condition && status.years > 8)
      return status.collisions === 0
        ? 'Fragments have not met yet. Try a narrower disk or more orbital disorder; save this outcome to compare.'
        : 'Accretion has begun. Inspect the new worlds: crossing or eccentric paths may need a gentler, more compact initial disk.';
    if (mission === 8 && !status.condition)
      return 'Watch Orbital resonances. A near period ratio needs many revolutions of bounded, reversing resonant angle to count.';
  }
  if (status.condition) return 'Conditions met. Let the system settle.';
  if (state && mission === 1 && status.habitable === 0) {
    const entry = state.orbits.find(
      ([id]) => state.bodies.find((b) => b.id === id)?.kind !== 'giant',
    );
    if (entry) {
      const [id, orbit] = entry;
      if (orbit.apoapsis > status.zone_outer)
        return `${label(id)} leaves the band at its farthest point (${orbit.apoapsis.toFixed(2)} AU). Reduce orbital eccentricity or move the orbit inward.`;
      if (orbit.periapsis < status.zone_inner)
        return `${label(id)} comes too close (${orbit.periapsis.toFixed(2)} AU). Raise its closest approach while keeping the far side in the band.`;
    }
  }
  if (state && status.years > 0 && status.calm === 0) {
    const advice = calmAdvice(state);
    if (advice) return advice;
  }
  return bodyCount === 1 || status.actions_remaining === 2048
    ? 'Place your first world to begin.'
    : 'Adjust your conditions to meet the goal.';
}
