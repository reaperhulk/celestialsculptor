// Breakaway: getting a probe out of a black hole's grip. The goal line says where on its
// orbit the probe is, and one button waits for the lowest point, where a burn does the most.
import { isBreakaway } from './contracts.js';
import { G } from './geometry.js';

const FULL = Math.PI * 2;

// Years until the probe is next at the lowest point of its orbit, or null on an open path.
export function yearsToLowest(state, id = 1) {
  const star = state.bodies[0],
    body = state.bodies.find((b) => b.id === id);
  if (!body) return null;
  const x = body.pos.x - star.pos.x,
    y = body.pos.y - star.pos.y,
    u = body.vel.x - star.vel.x,
    v = body.vel.y - star.vel.y,
    r = Math.hypot(x, y),
    mu = G * (star.mass + body.mass),
    a = 1 / (2 / r - (u * u + v * v) / mu);
  if (!(a > 0)) return null;
  const sine = (x * u + y * v) / Math.sqrt(mu * a),
    cosine = 1 - r / a,
    mean = (((Math.atan2(sine, cosine) - sine) % FULL) + FULL) % FULL;
  return (FULL - mean) / Math.sqrt(mu / a ** 3);
}
const span = (years) => {
  const months = Math.round(years * 12);
  return years < 0.06
    ? 'days'
    : months < 2
      ? 'a month'
      : months < 24
        ? `${months} months`
        : `${years.toFixed(1)} years`;
};
export function breakawayText(state) {
  const probe = state.bodies.find((b) => b.id === 1),
    burns = Math.floor(state.status.remaining + 1e-6);
  if (!probe) return 'The probe is lost. Drag time back and try another way.';
  const left = yearsToLowest(state);
  if (left === null) return 'Nothing can hold the probe now. Let it run.';
  if (!burns) return 'No burns are left, and the hole still holds it. Drag time back.';
  const orbit = state.orbits.find(([id]) => id === 1)?.[1],
    lap = orbit?.period_years || Infinity;
  if (Math.min(left, lap - left) < 0.02)
    return 'At the lowest point, and at its fastest. Boost now.';
  return left < lap / 2 + 0.02
    ? `Falling inward. The lowest point is ${span(left)} away.`
    : `Climbing and slowing down. It is back at the lowest point in ${span(left)}.`;
}
export function installBreakaway(app) {
  const { $, send, toast } = app,
    button = $('to-lowest');
  let greeted = null,
    // The tick at which the engine will stop for the lowest point.
    until = null,
    running = false;
  const active = (state) => isBreakaway(state?.config.contract),
    lowest = (state) => state.tick + Math.round(yearsToLowest(state) * 512),
    aim = (tick) => {
      until = tick;
      return send('until', { tick });
    };
  button.onclick = async () => {
    const { state } = app,
      { period_years: lap } = state.orbits.find(([id]) => id === 1)[1],
      next = lowest(state);
    running = false;
    // From the low point itself, the next one is a whole lap away.
    try {
      await send('play', { value: true });
      await aim(next - state.tick < 8 ? next + Math.round(lap * 512) : next);
    } catch (error) {
      until = null;
      toast(error.message);
    }
  };
  return {
    update(state) {
      const on = active(state);
      button.hidden = !on || state.status.completed;
      if (!on) return void (until = null);
      if (greeted !== state.generation && !state.tick) {
        greeted = state.generation;
        app.selectBody(1);
        app.renderer?.fit();
      }
      const held = yearsToLowest(state) !== null;
      button.disabled = !held || Boolean(state.busy);
      if (until === null) return;
      // There, or paused by hand on the way.
      if (running && !state.playing) return void (until = null);
      running = state.playing;
      if (!running || !held) return;
      // Giants bend the orbit on the way, so aim again as the moment comes closer.
      const next = lowest(state);
      if (until - state.tick > 12 && Math.abs(next - until) < 60 && next !== until)
        aim(next).catch(() => {});
    },
    message: (state) => (active(state) && !state.status.completed ? breakawayText(state) : null),
  };
}
