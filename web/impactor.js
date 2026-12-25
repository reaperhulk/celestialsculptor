// Throwing something at a world: aim with two-body arithmetic, then let the engine confirm.
import { launchCommandFor } from './forecast.js';
import { label } from './names.js';

const G = 39.47841760435743,
  EARTH = 3.003e-6;
export const PROJECTILES = {
  comet: { kind: 'ice', mass: 0.1 },
  world: { kind: 'rocky', mass: 1 },
  giant: { kind: 'giant', mass: 318 },
};
// How it arrives, as fractions of circular speed there: along the orbit, then outward.
const ARRIVALS = [
  [-0.55, -1.05],
  [0.5, -1.1],
  [-0.9, -0.6],
  [-0.5, 0.9],
  [-1, 0],
  [0.45, 0.8],
];
const FLIGHTS = [0.45, 0.7, 0.28];

// Coast around the star for `years`. Flipping the velocity first runs it backwards.
export function coast([x, y, vx, vy], years, mu) {
  let left = years;
  for (let i = 0; i < 20000 && left > 1e-9; i++) {
    const r = Math.hypot(x, y);
    if (r < 0.08) return null;
    const h = Math.min(left, 0.004 * Math.sqrt((r * r * r) / mu) * 6.283, 0.02),
      pull = (px, py) => {
        const d = Math.hypot(px, py);
        return -mu / (d * d * d);
      };
    let k = pull(x, y);
    vx += (k * x * h) / 2;
    vy += (k * y * h) / 2;
    x += vx * h;
    y += vy * h;
    k = pull(x, y);
    vx += (k * x * h) / 2;
    vy += (k * y * h) / 2;
    left -= h;
  }
  return left > 1e-9 ? null : [x, y, vx, vy];
}
// Launches that would reach the target if only the star pulled, best-looking first.
export function aims(state, target, { kind, mass }) {
  const star = state.bodies[0],
    mu = G * (star.mass + mass * EARTH),
    start = [
      target.pos.x - star.pos.x,
      target.pos.y - star.pos.y,
      target.vel.x - star.vel.x,
      target.vel.y - star.vel.y,
    ],
    period = state.orbits.find(([id]) => id === target.id)?.[1]?.period_years || 4,
    found = [];
  for (const flight of FLIGHTS) {
    const years = Math.min(2.5, Math.max(0.12, period * flight)),
      meet = coast(start, years, G * (star.mass + target.mass));
    if (!meet) continue;
    const r = Math.hypot(meet[0], meet[1]),
      circular = Math.sqrt(mu / r),
      [ux, uy] = [meet[0] / r, meet[1] / r];
    for (const [along, out] of ARRIVALS) {
      const vx = circular * (out * ux - along * uy),
        vy = circular * (out * uy + along * ux),
        back = coast([meet[0], meet[1], -vx, -vy], years, mu);
      if (!back) continue;
      const radius = Math.hypot(back[0], back[1]),
        [wx, wy] = [back[0] / radius, back[1] / radius],
        pace = Math.sqrt(mu / radius),
        radial = -(back[2] * wx + back[3] * wy) / pace,
        speed = -(back[3] * wx - back[2] * wy) / pace;
      if (radius < 0.25 || radius > 6 || Math.hypot(speed, radial) > 2.15) continue;
      const near = state.bodies.some(
        (b) =>
          b.id !== 0 &&
          Math.hypot(b.pos.x - star.pos.x - back[0], b.pos.y - star.pos.y - back[1]) <
            0.12 * radius,
      );
      if (near) continue;
      const angle = (Math.atan2(back[1], back[0]) + Math.PI * 2) % (Math.PI * 2);
      found.push({ kind, mass, radius, angle, speed, radial });
    }
  }
  return found;
}
// Neighbors bend the flight, so ask the engine until one aim truly connects.
export async function findImpact(state, target, projectile, forecast) {
  for (const aim of aims(state, target, projectile)) {
    const command = launchCommandFor(aim);
    let result;
    try {
      result = await forecast(command);
    } catch {
      continue;
    }
    if (result.fate === 'contact' && result.other === target.id)
      return { command, years: result.years };
  }
  return null;
}

// Eight comets let go from the outer dark, each falling past the star on its own long orbit.
export function comets(random = Math.random, count = 8) {
  const spin = random() < 0.5 ? -1 : 1;
  return Array.from({ length: count }, (_, i) => {
    const radius = 3.6 + 2.3 * random(),
      closest = 0.3 + 0.7 * random();
    return {
      type: 'launch_mass',
      ...PROJECTILES.comet,
      radius,
      angle: ((i + 0.7 * random()) / count) * Math.PI * 2,
      speed: spin * Math.sqrt((2 * closest) / (closest + radius)),
    };
  });
}
export function installImpactor(app) {
  const { $, send, toast } = app,
    buttons = [...document.querySelectorAll('[data-throw]')];
  let busy = false,
    incoming = null;
  for (const button of buttons)
    button.onclick = async () => {
      if (busy) return;
      busy = true;
      for (const b of buttons) b.disabled = true;
      const wasPlaying = app.state.playing;
      try {
        if (wasPlaying) await send('play', { value: false });
        const target = app.state.bodies.find((b) => b.id === app.selectedBody),
          shot =
            target &&
            (await findImpact(
              app.state,
              target,
              PROJECTILES[button.dataset.throw],
              async (command) => (await send('forecast', { command })).forecast,
            ));
        if (!shot) {
          if (wasPlaying) await send('play', { value: true });
          toast('No clear shot from here. Let the worlds move on and try again.');
          return;
        }
        await send('command', { command: shot.command });
        incoming = {
          id: target.id,
          generation: app.state.generation,
          closeUp: app.state.tick + (shot.years - 0.25) * 512,
        };
        // The whole flight first; the close-up comes just before it lands.
        app.renderer?.fit();
        await send('play', { value: true });
        const months = Math.max(1, Math.round(shot.years * 12));
        toast(
          `Incoming. It meets ${label(target.id)} in ${months === 1 ? 'a month' : months < 18 ? `${months} months` : `${shot.years.toFixed(1)} years`}.`,
        );
        await app.autosave();
      } catch (error) {
        toast(error.message);
      } finally {
        busy = false;
        for (const b of buttons) b.disabled = false;
      }
    };
  $('comet-shower').onclick = async () => {
    if (busy) return;
    busy = true;
    $('comet-shower').disabled = true;
    let launched = 0;
    try {
      for (const command of comets()) {
        await send('command', { command });
        launched++;
      }
      app.renderer?.fit();
      await send('play', { value: true });
      toast('A comet shower is on its way in. Watch the tails near the star.');
    } catch (error) {
      toast(launched ? `Only ${launched} comets fit. ${error.message}` : error.message);
    } finally {
      busy = false;
      $('comet-shower').disabled = false;
      if (launched) await app.autosave();
    }
  };
  const watchImpact = () => {
    const { state, renderer } = app;
    if (!incoming || state.tick < incoming.closeUp) return;
    const target = state.bodies.find((b) => b.id === incoming.id);
    // A player who has moved the camera since keeps the view they chose.
    if (target && renderer && !renderer.steered && incoming.generation === state.generation) {
      renderer.focus(target.id);
      renderer.cameraTo(target.pos, Math.max(0.3, renderer.focusZoom(target)), 900);
    }
    incoming = null;
  };
  return (body, sandbox) => {
    $('comet-shower').hidden = !sandbox;
    watchImpact();
    $('throw-tools').hidden = !sandbox || !body || body.id === 0 || body.parent !== null;
  };
}
