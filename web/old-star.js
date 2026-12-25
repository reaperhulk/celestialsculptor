// How a star looks and reads in its last days; the engine decides what it does.
const RED_GIANT = [1, 0.34, 0.12],
  WHITE_DWARF = [0.72, 0.84, 1];
// Years of swelling, as the engine has it.
const SWELL = 20;
// Years of shedding, and years the lost layers take to thin out of sight.
const SHED = 6,
  FADE = 34,
  // Years until the wreck of an explosion is too thin to see.
  WRECK = 30;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// What still falls in glows on the way.
const EMBER = [1, 0.55, 0.24],
  PULSAR = [0.6, 0.76, 1];
export function agedColor(color, age) {
  if (!age) return color;
  if (age.stage === 'hole') return EMBER;
  if (age.stage === 'pulsar') return PULSAR;
  if (age.stage === 'giant') return mix(color, RED_GIANT, Math.sqrt(age.progress));
  return mix(RED_GIANT, WHITE_DWARF, age.stage === 'dwarf' ? 1 : age.progress);
}
// How far it has cooled at the surface: 0 for an ordinary star, 1 for a full red giant.
export const redness = (age) =>
  age?.stage === 'giant'
    ? Math.sqrt(age.progress)
    : age?.stage === 'shedding'
      ? 1 - age.progress
      : 0;
// How much of it is only an ember: 0 while it burns, 1 once a white dwarf or pulsar is left.
export const burntOut = (age) =>
  age?.stage === 'shedding' ? age.progress : ['dwarf', 'pulsar'].includes(age?.stage) ? 1 : 0;
export const isHole = (state) => state?.star_age?.stage === 'hole';
export const isPulsar = (state) => state?.star_age?.stage === 'pulsar';
// Neither gives any warmth.
export const isDark = (state) => isHole(state) || isPulsar(state);
export const starName = (state) =>
  isHole(state) ? 'The black hole' : isPulsar(state) ? 'The pulsar' : 'The star';
// How much a black hole has just swallowed: 1 when something falls in, gone in a few years.
export function fed(state) {
  const last = state.events.findLast((event) => event.kind === 'absorb');
  return last ? Math.exp((last.tick - state.tick) / (512 * 3)) : 0;
}
// Everything freezes over when the light goes out.
export const chill = (state) => (isDark(state) ? Math.min(0.8, state.star_age.years / 12) : 0);
// The shed layers as a glowing shell: its radius in AU and its strength, or nothing yet.
export function shell(age, starMass) {
  if (age?.stage === 'pulsar') {
    // An explosion throws its wreck out much faster than a tired star sheds a layer.
    if (age.years >= WRECK) return null;
    return {
      radius: 0.35 + 9 * (1 - Math.exp(-age.years / 6)),
      strength: Math.min(1, 0.35 + age.years * 2) * (1 - age.years / WRECK) ** 1.8,
    };
  }
  if (!age || age.stage === 'giant' || age.stage === 'hole') return null;
  const years = age.years - SWELL;
  if (years <= 0 || years >= FADE) return null;
  const rise = Math.min(1, years / SHED);
  return {
    radius: 0.95 * starMass + 0.42 * years,
    strength: rise * rise * (3 - 2 * rise) * (1 - Math.max(0, years - SHED) / (FADE - SHED)) ** 1.4,
  };
}
// The mass of an ordinary star with the same green band: how strongly this one heats things.
export const heatMass = (zoneInner) => Math.pow(zoneInner / 0.85, 1 / 1.75);

// Years until the green band's inner edge, moving out as the star swells, passes the
// near side of an orbit.
export function warmYears(periapsis, zoneInner, age) {
  const now = age?.stage === 'giant' ? age.years / SWELL : 0,
    inner = zoneInner / (1 + 3 * now * now),
    then = Math.sqrt(Math.max(0, periapsis / inner - 1) / 3);
  return Math.max(0, (then - now) * SWELL);
}
// What the button beside the star says, and whether it can be pressed.
export function agingLabel(age) {
  if (!age) return 'Let this star grow old';
  if (age.stage === 'giant') return `Swelling · ${Math.ceil(20 - age.years)} years to go`;
  if (age.stage === 'shedding') return `Shedding its layers · ${Math.ceil(26 - age.years)} years`;
  return { hole: 'A black hole now', pulsar: 'A pulsar now' }[age.stage] || 'A white dwarf now';
}
