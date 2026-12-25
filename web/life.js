// What lives on a world, as the engine reports it: calm years, and the stages they reach.
import { ignited } from './geometry.js';

const TICKS = 512;
export const STAGES = [5, 15, 40, 80];
const NAMES = ['bare shores', 'seas', 'forests', 'cities', 'starships'],
  WORLDS = ['garden world', 'ocean world', 'forest world', 'world of cities', 'starfaring world'];
export const lifeYears = (state, id) =>
  (state.life?.find((life) => life.id === id)?.ticks || 0) / TICKS;
export const lifeStage = (years) => STAGES.filter((at) => years >= at).length;
// A smooth 0–4 for drawing: whole numbers fall exactly on the stages.
export function lifeLevel(years) {
  const stage = lifeStage(years),
    from = STAGES[stage - 1] || 0;
  return stage === STAGES.length ? stage : stage + (years - from) / (STAGES[stage] - from);
}
// The lightest world that holds on to air and water, in solar masses, as the engine has it.
const LIGHTEST = 0.05 * 3.003e-6;
export const canLive = (state, id) =>
  !(state.bodies?.find((body) => body.id === id)?.mass < LIGHTEST);
export const livingWorld = (state, id) => WORLDS[lifeStage(lifeYears(state, id))];
// The inspector's line for a world with a climate; null when there is nothing to say.
export function lifeReading(state, id, habitable) {
  const years = lifeYears(state, id),
    stage = lifeStage(years);
  if (!habitable && !years) return null;
  if (!canLive(state, id)) return 'Too light to hold air or water, so nothing will grow here';
  const now = `Life: ${NAMES[stage]} after ${years.toFixed(0)} calm years`;
  if (!habitable) return `${now}, and fading outside the green band`;
  return stage === STAGES.length
    ? now
    : `${now}. ${NAMES[stage + 1][0].toUpperCase()}${NAMES[stage + 1].slice(1)} in ${Math.ceil(STAGES[stage] - years)} more`;
}
// The name an event's sound and ring go by: its kind, unless it was something more.
export const cueOf = (event, bodies) =>
  ignited(event, bodies)
    ? 'ignite'
    : lost(event)
      ? 'extinct'
      : event.kind === 'star' && /goes dark/.test(event.text)
        ? 'dark'
        : event.kind === 'star' && /blows itself apart/.test(event.text)
          ? 'nova'
          : event.kind;
// Whether a life event is a loss rather than a new beginning.
export const lost = (event) => event.kind === 'life' && /ended|failed/.test(event.text);
