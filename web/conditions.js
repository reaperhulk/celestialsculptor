export function parseSeed(value) {
  const seed = Number(value);
  if (String(value).trim() === '' || !Number.isInteger(seed) || seed < 0 || seed > 4294967295)
    throw new Error('Use a whole-number seed from 0 to 4294967295.');
  return seed;
}
export function parseLaunchFields({ kind, radius, speed, angle, pitch = 0 }) {
  const fields = [
    ['Distance', radius, 0.25, 6],
    ['Orbital speed', speed, 0, 220],
    ['Starting angle', angle, 0, 360],
    ['Flight angle', pitch, -90, 90],
  ];
  for (const [label, raw, min, max] of fields) {
    const value = Number(raw);
    if (String(raw).trim() === '' || !Number.isFinite(value) || value < min || value > max)
      throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  if (!['rocky', 'ice', 'giant', 'dust', 'dwarf'].includes(kind))
    throw new Error('Choose a world type.');
  return {
    kind,
    radius: Number(radius),
    speed: Number(speed) / 100,
    angle: (Number(angle) * Math.PI) / 180,
    pitch: (Number(pitch) * Math.PI) / 180,
  };
}
export function placementIssue(status, kind, mass) {
  if (!status) return 'The simulation is loading.';
  const tool = status.tools.find((tool) => tool.kind === kind);
  if (!tool?.unlocked) return 'This world type unlocks in a later challenge.';
  if (status.actions_remaining === 0)
    return 'This experiment has reached its edit limit. Undo an edit or begin again.';
  if (status.available_slots === 0)
    return 'This system is full. Let worlds merge, or undo an edit.';
  if (mass !== undefined) {
    if (!Number.isFinite(mass) || mass < tool.min_mass || mass > tool.max_mass)
      return 'Choose a mass within the range for this world type.';
    // A companion star has a flat price; everything else costs its weight.
    const cost = kind === 'dwarf' ? tool.cost : mass;
    if (cost > status.remaining)
      return `This world needs ${cost} matter. Undo an edit or begin again.`;
  } else if (!tool.affordable)
    return `This world needs ${tool.cost} matter. Undo an edit or begin again.`;
  return '';
}
