// The view from the ground: what the sky of a world looks like to someone standing on it.
// Everything overhead is where the engine has it. Only the length of the day is invented.
import { fullscreenVertex } from './sky-shaders.js';
import { SKY_BODIES, surfaceFragment } from './surface-shader.js';
import { ringGlow, scorch } from './appearance.js';
import { cometActivity, isComet } from './effects.js';
import { CLOUDED, faceOf, groundOf } from './faces.js';
import { canLive, lifeLevel, lifeYears } from './life.js';
import { label } from './names.js';
import { squeeze } from './tides.js';
import { chill, heatMass, isHole, isPulsar, redness, shell } from './old-star.js';
import { describe } from './world-label.js';

const DAY_SECONDS = 75,
  // How high the planets climb: the path of the sun at noon, in radians.
  NOON = 0.74,
  MORNING = -0.8;
const TINTS = {
    dust: [0.62, 0.62, 0.64],
    dwarf: [1, 0.42, 0.2],
  },
  KIND = { rocky: 1, ice: 2, giant: 3, dust: 4, dwarf: 5, living: 6 },
  // The kinds of ground in faces.js, and four kinds of cloud, as seen from space.
  ROCKS = [
    [0.62, 0.34, 0.24],
    [0.62, 0.47, 0.29],
    [0.36, 0.35, 0.36],
    [0.56, 0.41, 0.35],
    [0.27, 0.3, 0.36],
    [0.62, 0.58, 0.5],
    [0.6, 0.47, 0.28],
  ],
  CLOUDS = [
    [0.86, 0.66, 0.46],
    [0.9, 0.78, 0.55],
    [0.4, 0.62, 0.86],
    [0.78, 0.56, 0.6],
  ];
// Ice in the colors the globes wear, and the same edges.
const ICES = [
  [0.55, 0.88, 1],
  [0.88, 0.94, 1],
  [0.92, 0.76, 0.5],
  [0.78, 0.76, 1],
];
const pick = (x, edges) => edges.filter((edge) => x >= edge).length;
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));

// A direction in the orbital plane, seen from the ground. `ahead` is how far it lies past
// the sun, counterclockwise; the sky carries everything from east to west.
export function direction(hour, ahead, lift = 0) {
  const h = hour - ahead,
    up = Math.cos(h),
    y = up * Math.sin(NOON) + lift * Math.cos(NOON),
    z = up * Math.cos(NOON) - lift * Math.sin(NOON),
    x = -Math.sin(h),
    size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
}
// How much of the sun a nearer disk hides, 0 to 1.
export function shade(sun, body) {
  const gap = Math.acos(clamp(sun[0] * body[0] + sun[1] * body[1] + sun[2] * body[2], -1)),
    small = Math.min(sun[3], body[3]);
  return clamp((sun[3] + body[3] - gap) / (2 * small)) * Math.min(1, (body[3] / sun[3]) ** 2);
}
// Everything overhead at one moment, farthest first.
export function skyFrom(state, id, hour, place = (body) => body.pos) {
  const here = state.bodies.find((b) => b.id === id);
  if (!here) return null;
  const from = place(here),
    star = state.bodies[0],
    at = place(star),
    toStar = Math.atan2(at.y - from.y, at.x - from.x),
    distance = Math.hypot(at.x - from.x, at.y - from.y),
    size = (body, far) => Math.asin(Math.min(0.985, body.radius / Math.max(far, 1e-9))),
    orbits = new Map(state.orbits),
    sun = [...direction(hour, 0), size(star, distance)],
    moons = new Map(state.moon_orbits),
    bodies = state.bodies
      .filter((b) => b.id !== id && b.id !== 0)
      .map((body) => {
        const p = place(body),
          dx = p.x - from.x,
          dy = p.y - from.y,
          far = Math.hypot(dx, dy),
          family = body.parent !== null || here.parent !== null,
          // Orbits are flat here; a hint of tilt keeps far worlds from stacking up.
          lift = family ? 0 : (faceOf(body.id) - 0.5) * 0.09,
          light = Math.atan2(at.y - p.y, at.x - p.x);
        return {
          id: body.id,
          kind: body.kind,
          far,
          ahead: Math.atan2(dy, dx) - toStar,
          tail: cometActivity(body, orbits.get(body.id), Math.hypot(at.x - p.x, at.y - p.y)),
          view: [...direction(hour, Math.atan2(dy, dx) - toStar, lift), size(body, far)],
          tint: skyTint(state, body, (orbits.get(body.id) ?? moons.get(body.id))?.habitable),
          toSun: direction(hour, light - toStar),
        };
      })
      .sort((a, b) => b.view[3] - a.view[3])
      .slice(0, SKY_BODIES)
      .sort((a, b) => b.far - a.far);
  return {
    sun,
    distance,
    bodies,
    shade: bodies.reduce(
      (most, b) => (b.far < distance ? Math.max(most, shade(sun, b.view)) : most),
      0,
    ),
  };
}
// What volcanoes leave on the ground around them.
const SULFUR = [0.6, 0.46, 0.2];
// What the ground and the air are like, from the same readings the globe is drawn with.
export function terrain(state, body, distance) {
  const salt = faceOf(body.id),
    years = lifeYears(state, body.id),
    orbits = new Map([...state.orbits, ...(state.moon_orbits || [])]),
    mild = years > 0 || Boolean(orbits.get(body.id)?.habitable && canLive(state, body.id)),
    level = mild ? lifeLevel(years) : 0;
  if (body.kind === 'giant') {
    const hue = pick((salt * 3.7) % 1, [0.34, 0.56, 0.8]);
    return {
      deck: 1,
      rock: CLOUDS[hue],
      air: 0.9,
      tint: CLOUDS[hue].map((c) => c * 0.62),
      heat: 0,
      frost: 0,
      life: 0,
    };
  }
  const heat = scorch(distance, heatMass(state.status.zone_inner)),
    cold = distance > state.status.zone_outer,
    ice = (body.material?.ice || 0) / body.mass,
    // Lava runs on a moon its giant squeezes, or water breaks through the ice.
    pressed = squeeze(state, body),
    // A comet boils as it nears its star, and gas roars out of the ground.
    comet = isComet(body, orbits.get(body.id)),
    boiling = comet
      ? cometActivity(body, orbits.get(body.id), distance, heatMass(state.status.zone_inner) ** 3.5)
      : 0,
    icy = body.kind === 'ice';
  const ground = groundOf(salt),
    // Thick yellow air that never clears.
    clouded = ground === CLOUDED && !mild && !chill(state) && ice < 0.3 && body.kind !== 'dust';
  if (comet && !mild)
    return {
      deck: 0,
      rock: [0.24, 0.24, 0.27],
      // The gas is an air of sorts, for as long as it lasts.
      air: 0.04 + 0.3 * boiling,
      tint: [0.42, 0.72, 0.9],
      heat: 0,
      jets: boiling,
      icy,
      frost: 0.42,
      life: 0,
    };
  return {
    deck: 0,
    rock:
      pressed > 0 && !icy
        ? ROCKS[ground].map((c, i) => c + (SULFUR[i] - c) * 0.6 * pressed)
        : ROCKS[ground],
    air: mild
      ? 1
      : clouded
        ? 0.95
        : body.kind === 'dust'
          ? 0
          : heat > 0
            ? 0.45
            : ice > 0.3
              ? 0.22
              : 0.1,
    tint: mild
      ? [0.2, 0.43, 0.9]
      : clouded
        ? [0.85, 0.62, 0.3]
        : heat > 0
          ? [0.85, 0.42, 0.2]
          : [0.5, 0.62, 0.85],
    heat: icy ? heat : Math.max(heat, pressed * 0.6),
    jets: pressed,
    veil: Number(clouded),
    icy,
    frost: mild ? 0 : clamp(Math.max(chill(state), ice * 1.4 + (cold ? 0.25 : 0))),
    // Bare shores already hold water; the seas themselves come with the first stage.
    life: mild ? Math.max(0.4, level) : 0,
  };
}
// How another world looks in the sky: its color and kind. One with seas gives its stage of
// life in place of a color, and the shader paints it.
export function skyTint(state, body, habitable) {
  const face = faceOf(body.id),
    kind = (name) => KIND[name] + face * 0.99,
    years = lifeYears(state, body.id);
  if (years > 0 || (habitable && ['rocky', 'ice'].includes(body.kind) && canLive(state, body.id)))
    return [Math.max(0.4, lifeLevel(years)), 0, 0, kind('living')];
  const color =
    body.kind === 'rocky'
      ? ROCKS[groundOf(face)].map((c) => Math.min(1, c * 1.45))
      : body.kind === 'ice'
        ? ICES[pick((face * 6) % 1, [0.36, 0.62, 0.8])]
        : body.kind === 'giant'
          ? CLOUDS[pick((face * 3.7) % 1, [0.34, 0.56, 0.8])]
          : TINTS[body.kind];
  return [...color, kind(body.kind)];
}
// Whether something nearer hides a world altogether.
export const behind = (world, bodies) =>
  bodies.some(
    (b) =>
      b.far < world.far &&
      b.view[0] * world.view[0] + b.view[1] * world.view[1] + b.view[2] * world.view[2] >
        Math.cos(Math.max(0, b.view[3] - world.view[3])),
  );
// Nobody sees a world beside the sun, unless it is as large.
export const outshone = ([x, y, z, size], sun) =>
  size < sun[3] && x * sun[0] + y * sun[1] + z * sun[2] > Math.cos(sun[3] + 0.04);
// Where a direction lands on the screen, 0 to 1 from the top left; null when behind.
export function project([x, y, z], [yaw, pitch], lens, aspect) {
  const u = Math.cos(yaw) * x - Math.sin(yaw) * z,
    w = Math.sin(yaw) * x + Math.cos(yaw) * z,
    v = Math.cos(pitch) * y - Math.sin(pitch) * w,
    depth = Math.sin(pitch) * y + Math.cos(pitch) * w;
  if (depth < -0.5) return null;
  const reach = lens * (1 + depth);
  return [0.5 + u / reach / aspect, 0.5 - v / reach];
}
const hourName = (hour) => {
  const h = Math.atan2(Math.sin(hour), Math.cos(hour)),
    up = Math.cos(h);
  if (up < -0.25) return 'Night';
  if (up < 0.18) return h < 0 ? 'Dawn' : 'Dusk';
  return Math.abs(h) < 0.45 ? 'Noon' : h < 0 ? 'Morning' : 'Afternoon';
};

// Nights near the star are the brightest, and no two worlds hold the same field.
export const auroraOver = (id, distance) =>
  (0.35 + 0.65 * ((id * 0.7548777) % 1)) * clamp(1.6 - 0.6 * distance, 0.4, 1.2);
// Its own ring, as brightness and share of ice. Giants wear a faint one from the start.
export function ringOver(state, id) {
  const ring = state.rings?.find((r) => r.id === id),
    giant = state.bodies.find((b) => b.id === id)?.kind === 'giant';
  return [Math.max(giant ? 0.45 : 0, ring ? ringGlow(ring, state.tick) : 0), ring?.ice ?? 0.5];
}
// How a strike on world `id` looks to someone on it, from nothing to the end of everything:
// the share of the world's own mass that arrives, and how fast.
export function violence(event, id) {
  const { impact } = event;
  if (event.body !== id || !impact || event.kind === 'absorb') return 0;
  const share = Math.min(...impact.masses) / Math.max(...impact.masses);
  return clamp(0.3 + 0.35 * Math.sqrt(share) + impact.relative_speed / 60, 0, 1);
}

// A small picture of the morning on world `id`, as a canvas to keep.
export function postcard(renderer, id, width = 640, height = 400) {
  const { gl, state } = renderer,
    body = state.bodies.find((b) => b.id === id),
    hour = -1.05,
    last = body && skyFrom(state, id, hour);
  if (!last || last.distance <= 0) return null;
  const view = Object.assign(Object.create(Ground.prototype), {
      id,
      hour,
      last,
      land: terrain(state, body, last.distance),
      // The sun low on one side, and the land running away from it.
      look: [Math.atan2(last.sun[0], last.sun[2]) - 0.3, 0.2],
      shake: [0, 0],
      time: 40,
      canvas: { clientWidth: width, clientHeight: height },
    }),
    texture = gl.createTexture(),
    frame = gl.createFramebuffer(),
    pixels = new Uint8ClampedArray(width * height * 4);
  gl.activeTexture(gl.TEXTURE0);
  const held = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
  gl.bindTexture(gl.TEXTURE_2D, held);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  view.paint(renderer, 0, width, height);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(texture);
  // Rows arrive from the bottom up, and the sky is as opaque as the ground.
  const card = document.createElement('canvas'),
    image = new ImageData(width, height);
  for (let y = 0; y < height; y++)
    image.data.set(
      pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4),
      y * width * 4,
    );
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
  card.width = width;
  card.height = height;
  card.getContext('2d').putImageData(image, 0, 0);
  return card;
}

// Someone who has just arrived turns toward the biggest thing in the sky, unless it is
// below the horizon or no more than a dot. The sun stays on the other side of the view.
export function firstLook([yaw, pitch], bodies) {
  const big = bodies
    .filter(({ view: [, y, , size] }) => size > 0.05 && y + size > 0.1)
    .sort((a, b) => b.view[3] - a.view[3])[0];
  if (!big) return [yaw, pitch];
  const [x, y, z] = big.view,
    turn = Math.atan2(x, z);
  return [
    turn - Math.sign(turn) * Math.min(Math.abs(turn), 0.32),
    clamp(Math.asin(clamp(y, -1)) - 0.12, pitch, 0.75),
  ];
}

export class Ground {
  constructor(app, id, { lost }) {
    this.app = app;
    this.id = id;
    this.lost = lost;
    this.look = [0, app.$('universe').clientWidth > app.$('universe').clientHeight ? 0.34 : 0.5];
    this.hour = MORNING;
    this.canvas = app.$('universe');
    this.names = [];
    this.caption = document.createElement('p');
    this.caption.className = 'ground-caption';
    this.canvas.after(this.caption);
    this.stop = new AbortController();
    const listen = (type, handler) =>
      this.canvas.addEventListener(type, handler, { capture: true, signal: this.stop.signal });
    let held = null;
    // On the ground a drag turns the head; nothing reaches the controls of the orbital view.
    listen('pointerdown', (event) => {
      event.stopImmediatePropagation();
      held = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
    });
    listen('pointermove', (event) => {
      event.stopImmediatePropagation();
      if (held?.id !== event.pointerId) return;
      const turn = (2 * this.lens()) / this.canvas.clientHeight;
      this.turn((held.x - event.clientX) * turn, (event.clientY - held.y) * turn);
      held = { ...held, x: event.clientX, y: event.clientY };
    });
    for (const type of ['pointerup', 'pointercancel'])
      listen(type, (event) => {
        event.stopImmediatePropagation();
        held = null;
      });
    for (const type of ['wheel', 'dblclick', 'click'])
      listen(type, (event) => {
        event.stopImmediatePropagation();
        if (type === 'wheel') event.preventDefault();
      });
    listen('keydown', (event) => {
      const step = {
        ArrowLeft: [-0.08, 0],
        ArrowRight: [0.08, 0],
        ArrowUp: [0, 0.06],
        ArrowDown: [0, -0.06],
      }[event.key];
      if (!step) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.turn(...step);
    });
  }
  // Wait for body `id`: the day turns to bring it up, and the eyes follow it.
  expect(id) {
    this.awaited = id;
  }
  follow(step) {
    const guest = this.last?.bodies.find((b) => b.id === this.awaited);
    if (!guest) return;
    const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)),
      ease = 1 - Math.exp(-step * 2.2),
      [x, y, z] = guest.view,
      // Late in its day, so the ground stays in view below it.
      late = wrap(guest.ahead + 0.6 - this.hour);
    this.hour += Math.max(-1.4 * step, Math.min(1.4 * step, late * ease));
    if (y < 0.05) return;
    this.look = [
      this.look[0] + wrap(Math.atan2(x, z) - this.look[0]) * ease,
      this.look[1] + (clamp(Math.asin(y) - 0.26, 0.14, 0.7) - this.look[1]) * ease,
    ];
  }
  turn(yaw, pitch) {
    this.awaited = null;
    this.look = [this.look[0] + yaw, clamp(this.look[1] + pitch, -0.25, 1.35)];
  }
  // Half the height of the view, as a slope. Tall screens see a little more sky.
  lens() {
    return this.canvas.clientWidth > this.canvas.clientHeight ? 0.62 : 0.84;
  }
  close() {
    this.stop.abort();
    this.app.sound.ambience(null);
    this.caption.remove();
    for (const { tag } of this.names) tag.remove();
  }
  draw(renderer, time) {
    const { state } = renderer,
      body = state.bodies.find((b) => b.id === this.id),
      step = Math.min(0.1, time - (this.time ?? time));
    this.time = time;
    renderer.cameraActiveUntil = performance.now() + 500;
    this.follow(step);
    if (!renderer.reduceMotion) this.hour += (step * 2 * Math.PI) / DAY_SECONDS;
    if (body) {
      const first = !this.last;
      this.last = skyFrom(
        state,
        this.id,
        this.hour,
        (b) => renderer.displayPositions.get(b.id) || b.pos,
      );
      this.land = terrain(state, body, this.last.distance);
      if (first) this.look = firstLook(this.look, this.last.bodies);
    } else if (!this.gone) this.gone = time;
    const flash = this.gone ? clamp((time - this.gone) / 0.35) : 0;
    if (this.gone && time - this.gone > 1.4) {
      this.lost(this.id);
      return false;
    }
    this.feel(state, time);
    this.paint(renderer, Math.max(flash, this.dazzle(renderer, time)));
    this.write(state, body);
    // Twice a second is often enough to notice something.
    if (!(time < this.noticed)) {
      this.noticed = time + 0.5;
      this.app.fieldGuide.look(state, this.id, this.last);
    }
    return true;
  }
  // Notice what has struck this world since the last frame.
  feel(state, time) {
    const newest = state.events.at(-1)?.id ?? 0;
    for (const event of state.events) {
      const force = event.id > (this.heard ?? newest) && violence(event, this.id);
      // It lands where the player can see it, a little to one side.
      if (!force) continue;
      this.awaited = null;
      this.blast = { time, force, at: this.look[0] + (event.id % 2 ? 0.22 : -0.22) };
    }
    this.heard = newest;
    if (this.blast && time - this.blast.time > 45) this.blast = null;
  }
  // The flash, and for a moment the ground itself shakes.
  dazzle({ reduceMotion }, time) {
    this.shake = [0, 0];
    if (!this.blast) return 0;
    const t = time - this.blast.time,
      strength = this.blast.force * Math.exp(-t * 1.1);
    if (reduceMotion) return 0;
    if (t < 5)
      this.shake = [Math.sin(t * 47) * 0.016 * strength, Math.sin(t * 61 + 1) * 0.022 * strength];
    return 0.85 * this.blast.force * Math.exp(-t * 2.6);
  }
  paint(renderer, flash, width = renderer.gl.canvas.width, height = renderer.gl.canvas.height) {
    const { gl } = renderer,
      { sun, bodies, distance, shade: hidden } = this.last,
      { deck, rock, air, tint, heat, frost, life, jets = 0, icy, veil = 0 } = this.land,
      { state } = renderer;
    renderer.surface ||= renderer.program(fullscreenVertex, surfaceFragment);
    const program = renderer.surface,
      at = (name) => renderer.location(program, name),
      one = (name, value) => gl.uniform1f(at(name), value),
      nebula = shell(state.star_age, state.config.star_mass),
      zone = (state.status.zone_inner + state.status.zone_outer) / 2,
      // Eyes adapt, so a far sun is only a little dimmer.
      bright = clamp(Math.sqrt(zone / distance), 0.42, 1.25);
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform2f(at('u_resolution'), width, height);
    gl.uniform2f(at('u_look'), this.look[0] + this.shake[0], this.look[1] + this.shake[1]);
    const { blast } = this;
    gl.uniform3f(
      at('u_blast'),
      blast?.at || 0,
      blast ? this.time - blast.time : 0,
      blast?.force || 0,
    );
    one('u_time', renderer.reduceMotion ? 0 : this.time % 3600);
    one('u_lens', this.lens());
    one('u_seed', faceOf(this.id));
    one('u_life', life);
    one('u_air', air);
    one('u_heat', heat);
    one('u_frost', frost);
    one('u_deck', deck);
    one('u_shade', hidden);
    one('u_turn', this.hour);
    gl.uniform2f(at('u_ring'), ...ringOver(state, this.id));
    gl.uniform2f(at('u_jets'), jets, Number(icy));
    one('u_veil', veil);
    one('u_red', redness(state.star_age));
    one('u_flash', flash);
    // Half dark: no daylight, but a point of light that sweeps by.
    one('u_hole', isHole(state) ? 1 : isPulsar(state) ? 0.5 : 0);
    gl.uniform4f(at('u_sun'), ...sun);
    gl.uniform3f(at('u_sunColor'), ...renderer.sunColor().map((c) => c * bright));
    gl.uniform3f(at('u_airTint'), ...tint);
    gl.uniform3f(at('u_rock'), ...rock);
    gl.uniform2f(at('u_shell'), 1, nebula?.strength || 0);
    // Nothing but the sun gets through cloud that never clears.
    gl.uniform1i(at('u_count'), veil ? 0 : bodies.length);
    // How hard the star blows: some worlds glow every night, others hardly ever.
    one('u_wind', auroraOver(this.id, distance / zone));
    if (bodies.length) {
      gl.uniform2fv(
        at('u_hoop'),
        bodies.flatMap((b) => ringOver(state, b.id)),
      );
      gl.uniform4fv(
        at('u_body'),
        bodies.flatMap((b) => b.view),
      );
      gl.uniform1fv(
        at('u_tail'),
        // One that is on its way here shines however far it still has to come.
        bodies.map((b) => (b.id === this.awaited ? Math.max(0.35, b.tail) : b.tail)),
      );
      gl.uniform3fv(
        at('u_toSun'),
        bodies.flatMap((b) => b.toSun),
      );
      gl.uniform4fv(
        at('u_tint'),
        bodies.flatMap((b) => b.tint),
      );
    }
    gl.bindVertexArray(renderer.emptyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Names beside the largest worlds in view, and a caption for where this is.
  write(state, body) {
    const { air, life, jets = 0, icy, veil } = this.land,
      // In steps, so the levels are only touched when something changes.
      loud = Math.round(jets * 5) / 5;
    this.app.sound.ambience({
      wind: air,
      sea: life > 0.35 ? 1 : 0,
      rumble: icy ? 0 : loud,
      hiss: icy ? loud : 0,
    });
    if (body) {
      const text = `${label(this.id)} · ${describe(body, state)} · ${hourName(this.hour)}`;
      if (text !== this.caption.textContent) this.caption.textContent = text;
    }
    const aspect = this.canvas.clientWidth / this.canvas.clientHeight,
      lens = this.lens(),
      seen = (veil ? [] : this.last.bodies)
        .filter(
          (b) =>
            b.view[1] > 0.03 &&
            b.kind !== 'dust' &&
            !behind(b, this.last.bodies) &&
            !outshone(b.view, this.last.sun),
        )
        .map((b) => ({ b, at: project(b.view, this.look, lens, aspect) }))
        .filter(({ at }) => at && at[0] > 0.03 && at[0] < 0.97 && at[1] > 0.04 && at[1] < 0.96)
        .sort((p, q) => q.b.view[3] - p.b.view[3])
        .slice(0, 5);
    while (this.names.length < seen.length) {
      const tag = document.createElement('span');
      tag.className = 'sky-name';
      this.caption.after(tag);
      this.names.push({ tag, text: '' });
    }
    // Larger worlds come first, and a name that would land on another is left out.
    const taken = [];
    this.names.forEach((entry, i) => {
      const { tag } = entry,
        item = seen[i];
      if (!item) {
        if (!tag.hidden) tag.hidden = true;
        return;
      }
      const text = label(item.b.id);
      if (text !== entry.text) tag.textContent = entry.text = text;
      const drop =
          Math.min(0.3, Math.tan(item.b.view[3] / 2) / lens) * this.canvas.clientHeight + 9,
        // A name stays in the sky, even below a world that reaches behind the hills.
        [x, , z] = item.b.view,
        ground = project([x, 0, z], this.look, lens, aspect)?.[1] ?? 1,
        y = Math.min(
          item.at[1] * this.canvas.clientHeight + drop,
          ground * this.canvas.clientHeight - 62,
        );
      const left = item.at[0] * this.canvas.clientWidth,
        crowded = taken.some(([x, at]) => Math.abs(x - left) < 64 && Math.abs(at - y) < 18);
      if (tag.hidden !== crowded) tag.hidden = crowded;
      if (crowded) return;
      taken.push([left, y]);
      tag.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
    });
  }
}
