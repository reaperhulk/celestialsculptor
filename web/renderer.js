import { faceOf } from './faces.js';
import {
  agedColor,
  chill,
  fed,
  heatMass,
  isDark,
  isHole,
  isPulsar,
  redness,
  burntOut,
  shell,
} from './old-star.js';
import { primary, project, unproject } from './geometry.js';
import {
  COMET_LIMIT,
  cometActivity,
  cometTail,
  isComet,
  impactSparks,
  probeSketch,
} from './effects.js';
import { canLive, cueOf, lifeLevel, lifeYears } from './life.js';
import { VertexStream, PlanetStream, LINE_CAPACITY, POINT_FLOATS } from './vertices.js';
import { dustFragment, dustVertex, planetVertex, planetFragment } from './planet-shaders.js';
import {
  fullscreenVertex,
  nebulaFragment,
  skyFragment,
  backdropFragment,
  lineVertex,
  lineFragment,
} from './sky-shaders.js';
import { squeeze } from './tides.js';
import { clampZoom, closest, sceneContext } from './camera.js';
import { FrameQueue } from './cadence.js';
import { interpolationAlpha, sampleBody, MotionSamples, orbitCoordinate } from './motion.js';
import {
  displayDiameter,
  contactRadius,
  hillRadius,
  orbitPath,
  strongestPerturber,
  fitZoom,
  ringGlow,
  scorch,
  shadowBetween,
  RED_DWARF,
  companionLight,
} from './appearance.js';
import { BodyScale } from './body-scale.js';
import { decodeTrailSamples } from './trail-samples.js';
import { forecastTone } from './forecast.js';
import { REACH } from './tour.js';
import { isProbe, lookOf } from './names.js';
import { updateTrails } from './trails.js';
import { Ghost } from './ghost.js';
import { PreviewCache, aimPoint } from './preview.js';

const COOL_STAR = [1, 0.48, 0.19],
  HOT_STAR = [0.65, 0.8, 1];
const starColor = (mass) => (mass < 0.85 ? COOL_STAR : mass > 1.2 ? HOT_STAR : COLORS.star);
const COLORS = {
  star: [1, 0.65, 0.22],
  rocky: [0.9, 0.49, 0.3],
  ice: [0.35, 0.77, 0.88],
  giant: [0.93, 0.73, 0.48],
  dust: [0.65, 0.69, 0.74],
  dwarf: [1, 0.36, 0.16],
};
// Brown dwarfs smoulder magenta; past the hydrogen limit they burn red.
const BROWN_DWARF = [0.86, 0.24, 0.3],
  bodyColor = (b) =>
    b.kind === 'star'
      ? starColor(b.mass)
      : b.kind === 'dwarf' && b.mass < RED_DWARF
        ? BROWN_DWARF
        : COLORS[b.kind];
// Expanding rings that acknowledge an event: colour, final radius in AU, seconds.
// `scaled` rings grow with the view so a small placement reads at any magnification.
const PULSES = {
  placed: { color: [1, 0.86, 0.58], reach: 0.09, seconds: 0.9, scaled: true },
  nudge: { color: [0.55, 0.85, 1], reach: 0.07, seconds: 0.7, scaled: true },
  satellite: { color: [0.64, 0.85, 1], reach: 0.08, seconds: 1.4, scaled: true },
  escape: { color: [0.7, 0.62, 1], reach: 1.1, seconds: 2.2 },
  absorb: { color: [1, 0.72, 0.34], reach: 0.8, seconds: 1.8 },
  intruder: { color: [1, 0.42, 0.3], reach: 0.16, seconds: 2.4, scaled: true, rings: 2 },
  life: { color: [0.5, 1, 0.66], reach: 0.1, seconds: 2.2, scaled: true, rings: 2 },
  extinct: { color: [1, 0.36, 0.3], reach: 0.14, seconds: 2.6, scaled: true, rings: 2 },
  complete: { color: [1, 0.83, 0.5], reach: 6.5, seconds: 3.6, rings: 3 },
  ring: { color: [0.95, 0.85, 0.66], reach: 0.14, seconds: 2.6, scaled: true, rings: 3 },
  dark: { color: [0.62, 0.7, 1], reach: 3.5, seconds: 3.2, rings: 3 },
  nova: { color: [0.86, 0.92, 1], reach: 9, seconds: 4.2, rings: 3 },
  star: { color: [1, 0.62, 0.34], reach: 5, seconds: 3.6, rings: 2 },
  ignite: { color: [1, 0.4, 0.22], reach: 2.4, seconds: 3, rings: 3 },
};
const FORECAST_COLORS = {
  good: [0.46, 0.95, 0.68],
  warn: [1, 0.81, 0.45],
  danger: [1, 0.42, 0.34],
};
const MOON_TRAIL = [0.64, 0.85, 1];
// Dust on its own path, rather than a fragment circling a world.
// From this many pixels across a fragment is drawn as the rock it is.
const SHAPED = 14;
const isLoose = (body) => body.kind === 'dust' && body.parent === null;
const KINDS = { star: 0, rocky: 1, ice: 2, giant: 3, dust: 4, dwarf: -1 };

// Four stable values in [0, 1) that give every experiment its own sky.
export function skySeed(seed) {
  return [1, 2, 3, 4].map((salt) => {
    let h = Math.imul((seed >>> 0) ^ Math.imul(salt, 0x9e3779b1), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
  });
}

export class Renderer {
  constructor(canvas, onError = () => {}) {
    this.previewCache = new PreviewCache();
    this.bodyScale = new BodyScale();
    this.canvas = canvas;
    this.onError = onError;
    this.zoom = 3.5;
    this.tilt = 0.62;
    this.maxDpr = 2;
    // Set by the frame loop, below one while the graphics cannot keep up.
    this.resolution = 1;
    // Held while a clip is being recorded.
    this.steady = false;
    this.lineStream = new VertexStream(LINE_CAPACITY);
    this.pointStream = new PlanetStream(65 * POINT_FLOATS);
    this.styleScratch = new Float64Array(4);
    this.lightScratch = new Float64Array(3);
    this.glowScratch = new Float64Array(3);
    this.lifeById = new Map();
    this.ringById = new Map();
    this.lifeShown = new Map();
    this.ward = null;
    this.fleet = null;
    this.center = { x: 0, y: 0 };
    this.follow = null;
    // Cinema view: a director moves the camera and guides stay out of the picture.
    this.director = null;
    // The view from the ground of one world, while it is open.
    this.ground = null;
    // Once the player moves the camera, it stops widening to keep worlds in view.
    this.steered = false;
    this.clean = false;
    this.inputMode = 'navigate';
    this.launchAvailable = true;
    this.forecast = null;
    this.course = null;
    // On a grand tour: the worlds still to see, and how near the flight comes to each.
    this.tour = null;
    this.approaches = [];
    this.cameraActiveUntil = 0;
    this.cameraTween = null;
    this.panVelocity = null;
    this.impacts = [];
    this.pulses = [];
    this.flareTime = -Infinity;
    this.lastEvent = 0;
    this.displayPositions = new Map();
    this.moonTrails = new Map();
    this.trails = new Map();
    this.selected = null;
    this.showGrid = true;
    this.motion = new MotionSamples();
    this.showTrails = true;
    this.showPreview = true;
    this.untouched = false;
    // The next moon as it is set up in the panel.
    this.moonDraft = null;
    this.showGhost = true;
    this.ghost = new Ghost();
    this.reduceMotion = false;
    this.state = null;
    this.draft = null;
    this.lost = false;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!gl)
      throw new Error(
        'WebGL 2 is unavailable. Enable hardware acceleration or try another browser.',
      );
    this.gl = gl;
    this.init();
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.lost = true;
      this.onError('Graphics paused. Waiting for the graphics device to recover.');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      try {
        this.init();
        this.lost = false;
        this.onError('Graphics restored.');
      } catch (error) {
        this.lost = true;
        this.onError(
          'Graphics could not recover. Your experiment is intact; export it before reloading. ' +
            error.message,
        );
      }
    });
  }
  program(vertex, fragment) {
    const gl = this.gl,
      p = gl.createProgram();
    for (const [source, type] of [
      [vertex, gl.VERTEX_SHADER],
      [fragment, gl.FRAGMENT_SHADER],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  init() {
    const gl = this.gl;
    this.locations = new Map();
    this.queue = new FrameQueue(gl);
    this.surface = null;
    this.points = this.program(planetVertex, planetFragment);
    this.dust = this.program(dustVertex, dustFragment);
    this.lines = this.program(lineVertex, lineFragment);
    this.background = this.program(fullscreenVertex, backdropFragment);
    this.skyPainter = this.program(fullscreenVertex, skyFragment);
    this.nebulaPainter = this.program(fullscreenVertex, nebulaFragment);
    this.skyTexture = gl.createTexture();
    this.nebulaTexture = gl.createTexture();
    this.skyFrame = gl.createFramebuffer();
    this.skyKey = null;
    this.pointBuffer = gl.createBuffer();
    this.lineBuffer = gl.createBuffer();
    this.emptyVAO = gl.createVertexArray();
    this.pointVAO = gl.createVertexArray();
    this.dustVAO = gl.createVertexArray();
    this.lineVAO = gl.createVertexArray();
    gl.bindVertexArray(this.pointVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.pointStream.data.byteLength, gl.DYNAMIC_DRAW);
    this.pointBufferBytes = this.pointStream.data.byteLength;
    this.pointsFrom(0);
    for (let loc = 0; loc < 11; loc++) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribDivisor(loc, 1);
    }
    // The same records read as plain vertices: thousands of instances of a single point
    // cost far more than one run of points.
    gl.bindVertexArray(this.dustVAO);
    this.pointsFrom(0);
    for (const loc of [0, 1, 2]) gl.enableVertexAttribArray(loc);
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineStream.data.byteLength, gl.DYNAMIC_DRAW);
    // One instance per segment: both ends of a line() record.
    for (const [loc, size, offset] of [
      [0, 2, 0],
      [1, 4, 8],
      [2, 2, 24],
      [3, 4, 32],
    ]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 48, offset);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  // The shadow that a moon casts on its planet, or a planet on its moon, as drawn.
  shadowOn(body, families, star) {
    const others = [...(families.get(body.id) || [])],
      parent = body.parent != null && this.state.bodies.find((b) => b.id === body.parent);
    if (parent) others.push(parent);
    if (!others.length) return undefined;
    const place = (b) => {
        const p = this.displayPositions.get(b.id) || b.pos;
        return { x: p.x, y: p.y * this.tilt, size: this.bodyScale.radius(b) };
      },
      scale = (2 * this.zoom) / this.canvas.clientHeight;
    return shadowBetween(
      place(body),
      place(star),
      others.map(place).filter((o) => o.size > 0),
      scale,
    );
  }
  // Read point() records starting at one of them; WebGL cannot skip instances by itself.
  pointsFrom(first) {
    const { gl } = this,
      stride = POINT_FLOATS * 4;
    for (const [loc, size, offset] of [
      [0, 2, 0],
      [1, 1, 8],
      [2, 3, 12],
      [3, 2, 24],
      [4, 4, 32],
      [5, 3, 48],
      [6, 1, 60],
      [7, 3, 64],
      [8, 1, 76],
      [9, 1, 80],
      [10, 2, 84],
    ])
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, first * stride + offset);
  }
  location(program, name) {
    let locations = this.locations.get(program);
    if (!locations) {
      locations = new Map();
      this.locations.set(program, locations);
    }
    if (!locations.has(name)) locations.set(name, this.gl.getUniformLocation(program, name));
    return locations.get(name);
  }
  set draft(value) {
    this._draft = value;
    this.previewPath = this.previewCache.update(value);
  }
  get draft() {
    return this._draft;
  }
  get selected() {
    return this._selected;
  }
  set selected(id) {
    if (id !== this._selected) {
      this._selected = id;
      this.selectedPath = null;
      this.perturber = null;
      this.familyPaths = null;
    }
  }
  get previewVisible() {
    return Boolean(
      this.showPreview &&
      this._draft &&
      this.launchAvailable &&
      // An untouched system invites the first launch before any mode is chosen.
      (this.inputMode === 'place' || this.state?.bodies.length === 1 || this.untouched),
    );
  }
  // Screen positions, in CSS pixels from the canvas corner, of the draggable draft.
  draftHandles() {
    if (!this.previewVisible || !this.state) return null;
    const star = this.state.bodies[0].pos,
      d = this._draft,
      [x, y] = aimPoint(d, this.zoom, this.canvas.clientHeight);
    return {
      world: this.toScreen(
        star.x + d.radius * Math.cos(d.angle),
        star.y + d.radius * Math.sin(d.angle),
      ),
      aim: this.toScreen(star.x + x, star.y + y),
    };
  }
  set encounterOverlay(impact) {
    this._encounterOverlay = impact?.anchor
      ? {
          anchor: impact.anchor,
          paths: [orbitPath(impact.orbit_before), orbitPath(impact.orbit_after)],
        }
      : null;
  }
  setState(state) {
    if (!this.motion.push(state, performance.now() / 1000)) {
      this.state = state;
      return;
    }
    this.trailSamples = decodeTrailSamples(state.trail_samples);
    this.ghost.hear(state, this.trailSamples);
    updateTrails(this.trails, this.state, state, false, this.selected, this.trailSamples);
    updateTrails(this.moonTrails, this.state, state, true, this.selected, this.trailSamples);
    const replaced =
      !this.state || state.generation !== this.state.generation || state.tick < this.state.tick;
    if (replaced || state.playing) this._encounterOverlay = null;
    if (replaced) {
      this.cameraTween = null;
      this.panVelocity = null;
      this.impacts = [];
      this.pulses = [];
      this.flareTime = -Infinity;
      this.lifeShown.clear();
      this.lastEvent = state.events.at(-1)?.id || 0;
      this.follow = null;
      this.steered = false;
      this.center = { x: state.bodies[0].pos.x, y: state.bodies[0].pos.y };
    } else
      for (const event of state.events) {
        if (event.id <= this.lastEvent) continue;
        const now = performance.now() / 1000;
        if (event.impact) this.impacts.push({ ...event.impact, body: event.body, time: now });
        if (event.kind === 'absorb') this.flareTime = now;
        const pulse = PULSES[cueOf(event, state.bodies)],
          position =
            event.kind === 'complete'
              ? state.bodies[0].pos
              : event.impact?.position || event.position;
        if (pulse && position) this.pulses.push({ ...pulse, position, time: now });
      }
    this.lastEvent = state.events.at(-1)?.id || this.lastEvent;
    this.impacts = this.impacts.slice(-12);
    this.pulses = this.pulses.slice(-8);
    const liveIds = new Set(state.bodies.map((b) => b.id));
    if (this.follow !== null && !liveIds.has(this.follow)) this.follow = null;
    for (const id of this.displayPositions.keys())
      if (!liveIds.has(id)) this.displayPositions.delete(id);
    if (!state.bodies.some((body) => body.id === this.selected)) this.selected = null;
    this.previousState = this.motion.previous;
    this.previousReceived = this.motion.previousTime;
    this.receivedAt = this.motion.time;
    this.state = state;
    this.orbitById = new Map(state.orbits);
    this.lifeById = new Map(
      (state.life || []).map(({ id }) => [id, lifeLevel(lifeYears(state, id))]),
    );
    this.ringById = new Map((state.rings || []).map((r) => [r.id, ringGlow(r, state.tick)]));
    this.moonOrbitById = new Map(state.moon_orbits || []);
    // Loose fragments first: they are drawn together, behind the worlds.
    this.sortedBodies = [...state.bodies].sort(
      (a, b) => isLoose(b) - isLoose(a) || a.pos.y - b.pos.y,
    );
    this.previousBodies = new Map((this.previousState?.bodies || []).map((b) => [b.id, b]));
    const selected = state.bodies.find((b) => b.id === this.selected);
    this.selectedPath = selected
      ? orbitPath(this.moonOrbitById.get(selected.id) || this.orbitById.get(selected.id))
      : [];
    this.perturber = strongestPerturber(selected, state.bodies, 0.0001);
    this.familyPaths = null;
    this.keepInView();
  }
  // Widen the untouched view when a bound world is about to leave it.
  keepInView() {
    if (this.steered || this.director || this.cameraTween || this.follow !== null) return;
    if (this.inputMode === 'place') return;
    const bound = this.state.bodies.filter(
        (b) => b.id === 0 || (b.kind !== 'dust' && this.orbitById.get(b.id)?.bound),
      ),
      needed = this.wholeZoom(bound);
    if (needed > this.zoom * 1.02) this.cameraTo(this.state.bodies[0].pos, needed * 1.12, 1400);
  }
  toWorld(x, y) {
    const r = this.canvas.getBoundingClientRect();
    const p = unproject(x - r.left, y - r.top, r.width, r.height, this.zoom, this.tilt);
    return [p[0] + this.center.x, p[1] + this.center.y];
  }
  toScreen(x, y) {
    const r = this.canvas.getBoundingClientRect();
    return project(x - this.center.x, y - this.center.y, r.width, r.height, this.zoom, this.tilt);
  }
  fit() {
    if (!this.state) return;
    this.follow = null;
    this.steered = false;
    this.cameraTo(this.state.bodies[0].pos, this.wholeZoom());
  }
  wholeZoom(bodies = this.state.bodies) {
    const center = this.state.bodies[0].pos,
      r = this.canvas.getBoundingClientRect();
    return fitZoom(bodies, r.width, r.height, this.tilt, center, this.orbitById);
  }
  cameraTo(center, zoom, duration = 350) {
    this.panVelocity = null;
    this.cameraActiveUntil = performance.now() + duration + 50;
    this.cameraTween = {
      duration,
      start: performance.now(),
      from: { ...this.center },
      center: { ...center },
      zoom: clampZoom(zoom),
      fromZoom: this.zoom,
    };
  }
  updateCamera(now) {
    if (this.director) {
      const { center, zoom, tilt } = this.director.view(now);
      this.center = center;
      this.zoom = clampZoom(zoom);
      this.tilt = tilt;
      this.cameraTween = this.panVelocity = null;
      this.cameraActiveUntil = now + 500;
    } else if (this.cameraTween) {
      const t = Math.min(1, (now - this.cameraTween.start) / this.cameraTween.duration),
        ease = 1 - (1 - t) ** 3,
        a = this.cameraTween;
      const target = this.displayPositions.get(this.follow) || a.center;
      this.zoom = a.fromZoom + (a.zoom - a.fromZoom) * ease;
      this.center = {
        x: a.from.x + (target.x - a.from.x) * ease,
        y: a.from.y + (target.y - a.from.y) * ease,
      };
      if (t === 1) this.cameraTween = null;
    } else if (this.panVelocity) {
      const dt = Math.min(32, Math.max(0, now - (this.lastCameraTime || now))),
        v = this.panVelocity;
      this.center = { x: this.center.x + v.x * dt, y: this.center.y + v.y * dt };
      v.x *= Math.exp(-dt / 110);
      v.y *= Math.exp(-dt / 110);
      if (Math.hypot(v.x, v.y) < this.zoom * 0.00001) this.panVelocity = null;
      this.lastCameraTime = now;
    } else if (this.follow !== null) {
      const p = this.displayPositions.get(this.follow);
      if (p) {
        this.center.x = p.x;
        this.center.y = p.y;
      }
    }
    if (this.zoom < 0.2 && !this.director && this.state)
      this.zoom = Math.max(
        this.zoom,
        closest(this.state.bodies, this.center, (b) => this.displayPositions.get(b.id) || b.pos),
      );
  }
  // Four arcs around the world being defended: green in peace, red and restless in danger.
  drawWard(lines, r, time) {
    const garden = this.state.bodies.find((b) => b.id === 1 && b.mergers === 0),
      at = garden && this.displayPositions.get(1);
    if (!at) return;
    const danger = this.ward === 'danger',
      beat = danger && !this.reduceMotion ? 0.5 + 0.5 * Math.sin(time * 5) : 0,
      reach = ((this.bodyScale.radius(garden) + 9 + 4 * beat) * 2 * this.zoom) / r.height,
      turn = this.reduceMotion ? 0 : time * 0.25,
      color = danger ? [1, 0.42, 0.32] : [0.5, 0.95, 0.68],
      point = (angle) => [
        at.x + reach * Math.cos(angle),
        at.y + (reach * Math.sin(angle)) / this.tilt,
      ];
    for (let arc = 0; arc < 4; arc++)
      for (let i = 0; i < 6; i++) {
        const from = turn + (arc * Math.PI) / 2 + i * 0.13;
        lines.line(...point(from), ...point(from + 0.13), color, 0.6 + 0.3 * beat);
      }
  }
  // A ring around each world a probe has yet to pass, as wide as counts as a visit, and a
  // fainter one where that world will be when the flight on screen comes nearest.
  drawTour(lines, star, time) {
    const ring = (x, y, color, alpha, dashes) => {
      const turn = this.reduceMotion ? 0 : time * 0.15,
        sides = 48;
      for (let i = 0; i < sides; i++) {
        if (dashes && i % 4 > 1) continue;
        const a = turn + (i * Math.PI * 2) / sides,
          b = turn + ((i + 1) * Math.PI * 2) / sides;
        lines.line(
          x + REACH * Math.cos(a),
          y + REACH * Math.sin(a),
          x + REACH * Math.cos(b),
          y + REACH * Math.sin(b),
          color,
          alpha,
        );
      }
    };
    for (const id of this.tour) {
      const at = this.displayPositions.get(id);
      if (at) ring(at.x, at.y, [0.55, 0.8, 1], 0.7, true);
    }
    for (const { id, at, distance } of this.approaches)
      if (this.tour.includes(id)) {
        const met = distance < REACH;
        ring(
          star.x + at.x,
          star.y + at.y,
          met ? [0.5, 0.95, 0.68] : [1, 0.72, 0.4],
          met ? 1 : Math.max(0.25, 0.8 - distance),
          false,
        );
      }
  }
  // How far life has come on a world, 0–4. The picture eases to a new reading, so a
  // season or a catastrophe spreads across the globe instead of blinking.
  living(id, time) {
    const target = this.lifeById.get(id) || 0,
      shown = this.lifeShown.get(id);
    if (!target && !shown) return 0;
    const step = shown ? 1 - Math.exp(-Math.min(0.1, time - shown.time) * 2.2) : 1,
      value = shown ? shown.value + (target - shown.value) * step : target;
    if (value < 0.005 && !target) this.lifeShown.delete(id);
    else this.lifeShown.set(id, { value: Math.abs(target - value) < 0.004 ? target : value, time });
    return value;
  }
  sunColor() {
    // An old star has lost mass, so its first colour comes from the mass it began with.
    return agedColor(starColor(this.state.config.star_mass), this.state.star_age);
  }
  // The strongest companion star's light on a world, or nothing while there are none.
  secondLight(body, position, companions) {
    if (!companions.length || body.kind === 'dwarf' || body.kind === 'star') return undefined;
    const glow = this.glowScratch;
    glow[2] = 0;
    for (const sun of companions) {
      const at = this.displayPositions.get(sun.id) || sun.pos,
        dx = at.x - position.x,
        dy = (at.y - position.y) * this.tilt,
        strength = companionLight(Math.hypot(dx, at.y - position.y), sun.mass);
      if (strength <= glow[2]) continue;
      const length = Math.hypot(dx, dy) || 1;
      glow[0] = dx / length;
      glow[1] = dy / length;
      glow[2] = strength;
    }
    return glow;
  }
  focus(bodyId) {
    const b = this.state?.bodies.find((body) => body.id === bodyId);
    if (!b) return;
    this.follow = bodyId;
    this.selected = bodyId;
    this.cameraTo(b.pos, this.focusZoom(b));
  }
  // A close view that keeps a world's moons, or a moon's planet, in frame.
  focusZoom(b) {
    const moons = this.state.bodies.filter((m) => m.parent === b.id),
      host = this.state.bodies.find((p) => p.id === b.parent),
      star = this.state.bodies[0];
    return moons.length
      ? Math.max(
          b.radius * 7,
          ...moons.map((m) => Math.hypot(m.pos.x - b.pos.x, m.pos.y - b.pos.y) * 1.6),
        )
      : host
        ? Math.hypot(host.pos.x - b.pos.x, host.pos.y - b.pos.y) * 1.8
        : b.id === 0
          ? 3.5
          : b.kind === 'dwarf'
            ? b.radius * 9
            : Math.max(
                b.radius * 4,
                2.5 *
                  hillRadius(
                    b.mass,
                    star.mass,
                    Math.hypot(b.pos.x - star.pos.x, b.pos.y - star.pos.y),
                  ),
              );
  }
  focusEvent(event) {
    const position = event.impact?.position || event.position;
    if (position) {
      this.follow = null;
      this.cameraTo(position, Math.min(this.zoom, 2));
      this.selected = event.body;
    } else this.focus(event.body);
  }

  // The launch arrow, its grab ring, and a cross where a doomed forecast ends.
  // The path a new moon would take around its host, where it starts and which way it goes.
  drawMoonDraft(lines, height) {
    const { host, distance, angle, direction, crowded } = this.moonDraft,
      center = this.displayPositions.get(host);
    if (!center) return;
    const color = FORECAST_COLORS[crowded ? 'danger' : 'good'],
      pixel = (2 * this.zoom) / height,
      at = (turn, reach = distance) => [
        center.x + reach * Math.cos(turn),
        center.y + reach * Math.sin(turn),
      ],
      stroke = (from, to, alpha) => lines.line(...from, ...to, color, alpha),
      sides = 96;
    for (let i = 0; i < sides; i += 2)
      stroke(at((i / sides) * 2 * Math.PI), at(((i + 1) / sides) * 2 * Math.PI), 0.7);
    const start = at(angle);
    for (let i = 0; i < 12; i++) {
      const [a, b] = [i, i + 1].map((k) => (k * Math.PI) / 6);
      stroke(
        [start[0] + 5 * pixel * Math.cos(a), start[1] + 5 * pixel * Math.sin(a)],
        [start[0] + 5 * pixel * Math.cos(b), start[1] + 5 * pixel * Math.sin(b)],
        1,
      );
    }
    const size = Math.min(12 * pixel, distance * 0.3),
      way = angle + direction * 0.42,
      tip = at(way);
    for (const side of [-1, 1])
      stroke(at(way - (direction * size) / distance, distance + side * size * 0.7), tip, 1);
  }
  drawAim(lines, origin, height, forecast, end) {
    const d = this._draft,
      pixel = (2 * this.zoom) / height,
      from = [d.radius * Math.cos(d.angle), d.radius * Math.sin(d.angle)],
      tip = aimPoint(d, this.zoom, height),
      gold = [1, 0.86, 0.58];
    const dx = tip[0] - from[0],
      dy = tip[1] - from[1],
      length = Math.hypot(dx, dy),
      stroke = (a, b, alpha, color = gold) =>
        lines.line(
          origin.x + a[0],
          origin.y + a[1],
          origin.x + b[0],
          origin.y + b[1],
          color,
          alpha,
        );
    if (length > 14 * pixel) {
      const ux = dx / length,
        uy = dy / length,
        neck = [tip[0] - ux * 8 * pixel, tip[1] - uy * 8 * pixel];
      stroke([from[0] + ux * 9 * pixel, from[1] + uy * 9 * pixel], neck, 1);
      for (const side of [1, -1])
        stroke(
          [
            neck[0] - ux * 8 * pixel - side * uy * 6 * pixel,
            neck[1] - uy * 8 * pixel + side * ux * 6 * pixel,
          ],
          neck,
          1,
        );
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        b = ((i + 1) * Math.PI) / 8;
      stroke(
        [tip[0] + Math.cos(a) * 6 * pixel, tip[1] + Math.sin(a) * 6 * pixel],
        [tip[0] + Math.cos(b) * 6 * pixel, tip[1] + Math.sin(b) * 6 * pixel],
        0.8,
      );
    }
    if (end && ['star', 'contact'].includes(forecast?.fate))
      for (const side of [1, -1])
        stroke(
          [end[0] - 7 * pixel, end[1] - side * 7 * pixel],
          [end[0] + 7 * pixel, end[1] + side * 7 * pixel],
          1,
          FORECAST_COLORS.danger,
        );
  }
  // Rings spreading from one place, as when an impact is on its way.
  pulse(position, { color, reach, scaled = false, seconds = 2.4, rings = 3 }) {
    const time = performance.now() / 1000;
    this.pulses.push({ position: { ...position }, color, reach, scaled, seconds, rings, time });
  }
  // Ships leave a world for good, a few at a time.
  depart(id) {
    if (!this.reduceMotion) this.fleet = { id, time: performance.now() / 1000 };
  }
  drawFleet(lines, time) {
    const from = this.displayPositions.get(this.fleet.id),
      age = time - this.fleet.time;
    if (!from || age > 9) {
      this.fleet = null;
      return;
    }
    for (let i = 0; i < 26; i++) {
      const t = age - i * 0.2;
      if (t <= 0 || t > 4) continue;
      const angle = i * 2.39996,
        path = (s) => {
          const reach = this.zoom * (0.03 * s + 0.055 * s ** 2.4),
            // They spiral up before they straighten out.
            turn = angle + 1.4 * Math.exp(-s * 1.3);
          return [from.x + reach * Math.cos(turn), from.y + reach * Math.sin(turn)];
        };
      for (let k = 0; k < 5; k++)
        lines.line(
          ...path(Math.max(0, t - 0.09 * (k + 1))),
          ...path(Math.max(0, t - 0.09 * k)),
          i % 3 ? [0.72, 0.92, 1] : [1, 0.86, 0.6],
          Math.min(1, (4 - t) / 1.2) * (1 - k / 5),
        );
    }
  }
  // Repaint the sky only when its size or the experiment changes.
  paintSky(width, height) {
    const gl = this.gl,
      seed = lookOf(this.state.config),
      key = `${width}x${height}:${seed}`;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.skyTexture);
    if (key === this.skyKey) return;
    this.skyKey = key;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.skyFrame);
    gl.bindVertexArray(this.emptyVAO);
    const paint = (program, texture, w, h) => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT],
        [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT],
      ])
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.uniform2f(this.location(program, 'u_resolution'), w, h);
      gl.uniform4fv(this.location(program, 'u_seed'), skySeed(seed));
    };
    // The clouds cost by far the most, and a phone changes the canvas size every time a
    // panel opens, so they are painted at a third of the resolution.
    gl.activeTexture(gl.TEXTURE1);
    paint(this.nebulaPainter, this.nebulaTexture, Math.ceil(width / 3), Math.ceil(height / 3));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
    paint(this.skyPainter, this.skyTexture, width, height);
    gl.uniform1i(this.location(this.skyPainter, 'u_nebula'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  uniforms(program, time) {
    const gl = this.gl;
    gl.useProgram(program);
    gl.uniform2f(this.location(program, 'u_resolution'), this.canvas.width, this.canvas.height);
    gl.uniform2f(this.location(program, 'u_center'), this.center.x, this.center.y);
    gl.uniform1f(this.location(program, 'u_zoom'), this.zoom);
    gl.uniform1f(this.location(program, 'u_tilt'), this.tilt);
    gl.uniform1f(this.location(program, 'u_dpr'), this.dpr);
    gl.uniform1f(this.location(program, 'u_time'), time);
  }
  draw(time) {
    if (this.lost || !this.state) return;
    const alpha = interpolationAlpha(
      time,
      this.receivedAt,
      this.previousReceived,
      this.state.playing,
      this.previousState?.generation === this.state.generation,
    );
    const startTick = this.previousState?.tick ?? this.state.tick;
    const drawnTick = startTick + alpha * (this.state.tick - startTick);
    const nextIndex = this.trailSamples.findIndex((sample) => sample.tick > drawnTick);
    const before = nextIndex < 0 ? this.trailSamples.at(-1) : this.trailSamples[nextIndex - 1];
    const after = this.trailSamples[nextIndex];
    for (const body of this.state.bodies) {
      let position = this.displayPositions.get(body.id);
      if (!position) {
        position = {};
        this.displayPositions.set(body.id, position);
      }
      sampleBody(body, this.previousBodies.get(body.id), alpha, position);
      if (alpha < 1 && this.state.tick > startTick) {
        const left = before?.bodies.get(body.id);
        const right = after?.bodies.get(body.id);
        const from = left || this.previousBodies.get(body.id);
        if (from?.vel && (right || body).vel) {
          const to = right || body;
          const t0 = left ? before.tick : startTick;
          const t1 = right ? after.tick : this.state.tick;
          const t = (drawnTick - t0) / (t1 - t0);
          const years = (t1 - t0) / 512;
          position.x = orbitCoordinate(from.pos.x, to.pos.x, from.vel.x, to.vel.x, years, t);
          position.y = orbitCoordinate(from.pos.y, to.pos.y, from.vel.y, to.vel.y, years, t);
        }
      }
    }
    this.updateCamera(time * 1000);
    const animationTime = this.reduceMotion ? 0 : time;
    const gl = this.gl,
      canvas = this.canvas,
      r = canvas.getBoundingClientRect();
    // Whole steps of a twentieth, so a small change never reallocates the canvas.
    this.dpr =
      (Math.min(devicePixelRatio || 1, this.maxDpr) * Math.round(this.resolution * 20)) / 20;
    this.bodyScale.update(this.state.bodies, this.displayPositions, r.height, this.zoom, this.tilt);
    this.sceneLabel = sceneContext(
      this.state,
      this.center,
      this.zoom,
      r.width,
      r.height,
      this.tilt,
      this.follow,
    );
    const width = Math.max(1, Math.round(r.width * this.dpr)),
      height = Math.max(1, Math.round(r.height * this.dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Someone is standing on a world: their sky takes the place of the whole system.
    if (this.ground?.draw(this, time)) return true;
    this.paintSky(width, height);
    gl.viewport(0, 0, width, height);
    this.uniforms(this.background, animationTime);
    gl.bindVertexArray(this.emptyVAO);
    const star = this.state.bodies[0],
      starPosition = this.displayPositions.get(star.id);
    gl.uniform1i(this.location(this.background, 'u_sky'), 0);
    const nebula = shell(this.state.star_age, this.state.config.star_mass);
    gl.uniform3fv(this.location(this.background, 'u_starColor'), this.sunColor());
    gl.uniform2f(
      this.location(this.background, 'u_shell'),
      nebula?.radius || 1,
      nebula?.strength || 0,
    );
    const hole = isHole(this.state);
    gl.uniform1f(this.location(this.background, 'u_hole'), Number(hole));
    gl.uniform1f(this.location(this.background, 'u_pulsar'), Number(isPulsar(this.state)));
    gl.uniform1f(this.location(this.background, 'u_fed'), hole ? fed(this.state) : 0);
    gl.uniform1f(
      this.location(this.background, 'u_starRadius'),
      // Up close the disk of falling matter stays in view around the dark.
      hole
        ? Math.max(11, Math.min(this.bodyScale.radius(star) || 0, 0.15 * r.height, 0.15 * r.width))
        : this.bodyScale.radius(star) || 0,
    );
    gl.uniform1f(
      this.location(this.background, 'u_flare'),
      this.reduceMotion ? 0 : Math.max(0, 1 - (time - this.flareTime) / 1.6) ** 2,
    );
    gl.uniform2f(this.location(this.background, 'u_star'), starPosition.x, starPosition.y);
    gl.uniform2f(
      this.location(this.background, 'u_zone'),
      // Nothing is warm around a star that has gone out, so no band is drawn.
      isDark(this.state) ? -2 : this.state.status.zone_inner,
      isDark(this.state) ? -1 : this.state.status.zone_outer,
    );
    gl.uniform1f(this.location(this.background, 'u_grid'), Number(this.showGrid && !this.clean));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const lines = this.lineStream.reset(),
      tracked = this.state.bodies.find((b) => b.id === this.follow),
      reference = this.zoom < 0.5 ? (tracked?.parent ?? tracked?.id) : null,
      localAnchor = this.displayPositions.get(reference);
    if (this._encounterOverlay) {
      const { anchor, paths } = this._encounterOverlay;
      for (const [index, path] of paths.entries())
        for (let i = 1; i < path.length; i++)
          if (index || i % 5 < 3)
            lines.line(
              path[i - 1][0] + anchor.x,
              path[i - 1][1] + anchor.y,
              path[i][0] + anchor.x,
              path[i][1] + anchor.y,
              index ? [0.35, 0.8, 1] : [1, 0.76, 0.35],
              0.65,
            );
    }

    if (this.showTrails)
      for (const b of this.state.bodies) {
        if (reference && b.parent !== reference) continue;
        const local = reference && b.parent === reference,
          trail = (local ? this.moonTrails : this.trails).get(b.id) || [],
          c = b.parent ? MOON_TRAIL : b.kind === 'dwarf' ? bodyColor(b) : COLORS[b.kind],
          ox = local ? localAnchor.x : 0,
          oy = local ? localAnchor.y : 0,
          // The newest sample is the latest physics state, which the drawn body has not
          // reached yet while frames interpolate, so the trail ends at the drawn body.
          drawn = this.displayPositions.get(b.id);
        for (let i = 1; i < trail.length; i++) {
          if (trail[i - 1][2] > drawnTick) break;
          const last = trail[i][2] >= drawnTick && drawn;
          lines.line(
            trail[i - 1][0] + ox,
            trail[i - 1][1] + oy,
            last ? drawn.x : trail[i][0] + ox,
            last ? drawn.y : trail[i][1] + oy,
            c,
            (i / trail.length) ** 1.6 *
              (b.id === this.selected && !this.clean ? 0.9 : b.kind === 'dust' ? 0.24 : 0.62),
          );
          if (last) break;
        }
      }
    if (this.showGhost && !this.clean && !reference)
      this.ghostsSeen = this.ghost.draw(
        lines,
        drawnTick,
        starPosition,
        (id) => {
          const at = this.displayPositions.get(id);
          return at && [at.x - starPosition.x, at.y - starPosition.y];
        },
        this.zoom,
      );
    if (this.draft && this.previewVisible && !this.clean) {
      const forecast = this.forecast,
        path = forecast?.path.map((p) => [p.x, p.y]) || this.previewPath,
        color = FORECAST_COLORS[forecast ? forecastTone(forecast) : 'warn'],
        origin = starPosition;
      this.drawAim(lines, origin, r.height, forecast, path.at(-1));
      for (let i = 1; i < path.length; i++)
        if (i % 4 < 2) {
          lines.line(
            path[i - 1][0] + origin.x,
            path[i - 1][1] + origin.y,
            path[i][0] + origin.x,
            path[i][1] + origin.y,
            color,
            0.85 - (0.49 * i) / path.length,
          );
        }
    }
    if (this.course && !this.clean && !(this.draft && this.previewVisible)) {
      const { path } = this.course,
        color = FORECAST_COLORS[this.course.welcome ? 'good' : forecastTone(this.course)],
        { x, y } = starPosition;
      for (let i = 1; i < path.length; i++)
        if (i % 4 < 2)
          lines.line(
            path[i - 1].x + x,
            path[i - 1].y + y,
            path[i].x + x,
            path[i].y + y,
            color,
            0.8,
          );
      if (['star', 'contact'].includes(this.course.fate)) {
        const end = path.at(-1),
          size = this.zoom * 0.03;
        for (const side of [-1, 1])
          lines.line(
            end.x + x - size,
            end.y + y - size * side,
            end.x + x + size,
            end.y + y + size * side,
            color,
            1,
          );
      }
    }
    const selected = this.clean ? null : this.state.bodies.find((b) => b.id === this.selected),
      orbit = this.moonOrbitById.get(this.selected) || this.orbitById.get(this.selected);
    if (
      selected &&
      orbit &&
      !(reference === selected.id && this.state.bodies.some((b) => b.parent === selected.id))
    ) {
      const anchor = this.moonOrbitById.has(selected.id)
          ? this.state.bodies.find((b) => b.id === selected.parent) || star
          : primary(selected, this.state.bodies, (b) => this.displayPositions.get(b.id) || b.pos),
        anchorPosition = anchor.pair ? anchor.pos : this.displayPositions.get(anchor.id),
        drawn = this.displayPositions.get(selected.id),
        // Half the view's extent in AU; a magnified view samples only the arc around
        // the body, so the guide stays smooth instead of showing one chord at a time.
        extent = this.zoom * Math.max(r.width / r.height, 1 / this.tilt),
        distance = Math.hypot(drawn.x - anchorPosition.x, drawn.y - anchorPosition.y),
        half = (2.5 * extent) / Math.max(distance, 1e-9);
      const path =
        half >= Math.PI
          ? this.selectedPath || (this.selectedPath = orbitPath(orbit))
          : orbitPath(orbit, 192, {
              center:
                Math.atan2(drawn.y - anchorPosition.y, drawn.x - anchorPosition.x) -
                (orbit.periapsis_angle || 0),
              half,
            });
      for (let i = 1; i < path.length; i++)
        lines.line(
          path[i - 1][0] + anchorPosition.x,
          path[i - 1][1] + anchorPosition.y,
          path[i][0] + anchorPosition.x,
          path[i][1] + anchorPosition.y,
          [0.35, 0.8, 1],
          0.7,
        );
      const source = this.perturber || strongestPerturber(selected, this.state.bodies);
      if (source && source.ratio > 0.002)
        lines.line(
          drawn.x,
          drawn.y,
          this.displayPositions.get(source.body.id).x,
          this.displayPositions.get(source.body.id).y,
          [1, 0.63, 0.28],
          Math.min(0.7, 0.2 + source.ratio),
        );
    }
    if (selected && reference) {
      const host = selected.parent ?? selected.id,
        anchor = this.displayPositions.get(host);
      if (!this.familyPaths)
        this.familyPaths = this.state.bodies
          .filter((b) => b.parent === host && b.id !== selected.id)
          .slice(0, 8)
          .map((b) => orbitPath(this.moonOrbitById.get(b.id), 96));
      if (anchor)
        for (const path of this.familyPaths)
          for (let i = 1; i < path.length; i++)
            lines.line(
              path[i - 1][0] + anchor.x,
              path[i - 1][1] + anchor.y,
              path[i][0] + anchor.x,
              path[i][1] + anchor.y,
              [0.35, 0.8, 1],
              0.25,
            );
    }
    if (this.moonDraft && !this.clean) this.drawMoonDraft(lines, r.height);
    if (this.ward && !this.clean) this.drawWard(lines, r, time);
    if (this.tour && !this.clean) this.drawTour(lines, starPosition, time);
    if (this.fleet) this.drawFleet(lines, time);
    this.impacts = this.impacts.filter((impact) => time - impact.time < 3);
    if (!this.reduceMotion)
      for (const impact of this.impacts) {
        const age = time - impact.time,
          alpha = Math.max(0, 1 - age / 1.6),
          // One thin shock ring under the sparks.
          radius =
            0.02 +
            Math.log1p(Math.max(0, age) * 3) *
              (impact.outcome === 'graze' ? 0.07 : impact.outcome === 'disruption' ? 0.24 : 0.15),
          color = impact.outcome === 'graze' ? [0.5, 0.85, 1] : [1, 0.55, 0.25];
        impactSparks(lines, impact, age, this.tilt);
        const sides = alpha > 0 ? 40 : 0;
        for (let i = 0; i < sides; i++) {
          const a = (i * Math.PI) / 20,
            b = ((i + 1) * Math.PI) / 20;
          lines.line(
            impact.position.x + Math.cos(a) * radius,
            impact.position.y + Math.sin(a) * radius,
            impact.position.x + Math.cos(b) * radius,
            impact.position.y + Math.sin(b) * radius,
            color,
            alpha * alpha * 0.5,
          );
        }
      }
    const heat = heatMass(this.state.status.zone_inner),
      cold = chill(this.state);
    let comets = 0;
    for (const body of this.state.bodies) {
      if (body.kind !== 'ice' || isProbe(body.id)) continue;
      const position = this.displayPositions.get(body.id),
        activity = cometActivity(
          body,
          this.orbitById.get(body.id),
          Math.hypot(position.x - starPosition.x, position.y - starPosition.y),
          heat ** 3.5,
        );
      if (activity < 0.01) continue;
      cometTail(
        lines,
        position,
        body.vel,
        starPosition,
        activity,
        body.id,
        animationTime,
        (this.bodyScale.radius(body) * 2 * this.zoom) / r.height,
      );
      if (++comets === COMET_LIMIT) break;
    }
    for (const { id, vel } of this.state.bodies)
      if (isProbe(id))
        probeSketch(
          lines,
          this.displayPositions.get(id),
          vel,
          starPosition,
          (2 * this.zoom) / r.height,
          this.tilt,
        );
    this.pulses = this.pulses.filter((pulse) => time - pulse.time < pulse.seconds);
    if (!this.reduceMotion)
      for (const { color, reach, seconds, scaled, rings = 1, position, time: began } of this.pulses)
        for (let ring = 0; ring < rings; ring++) {
          const t = (time - began - ring * 0.35) / (seconds - (rings - 1) * 0.35);
          if (t <= 0 || t >= 1) continue;
          const radius = reach * (scaled ? this.zoom : 1) * (1 - (1 - t) ** 3);
          for (let i = 0; i < 48; i++) {
            const a = (i * Math.PI) / 24,
              b = ((i + 1) * Math.PI) / 24;
            lines.line(
              position.x + Math.cos(a) * radius,
              position.y + Math.sin(a) * radius,
              position.x + Math.cos(b) * radius,
              position.y + Math.sin(b) * radius,
              color,
              (1 - t) ** 1.5 * 0.9,
            );
          }
        }
    this.uniforms(this.lines, time);
    gl.bindVertexArray(this.lineVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, lines.view());
    // Light adds up where paths cross; worlds then draw over them normally.
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, lines.length / 12);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const points = this.pointStream.reset();
    points.ensure((this.state.bodies.length + 1 + this.impacts.length) * POINT_FLOATS);
    // At most a dozen impacts glow at once; look each body's heat up once.
    const heats = new Map();
    for (const impact of this.impacts)
      heats.set(
        impact.body,
        Math.max(heats.get(impact.body) || 0, Math.max(0, 1 - (time - impact.time) / 3)),
      );
    // point() copies these immediately, so one pair serves every body.
    const style = this.styleScratch,
      light = this.lightScratch;
    light[2] = 0.45;
    const companions = this.state.bodies.filter((b) => b.kind === 'dwarf');
    // Planets with their moons: only these pass close enough to shade one another.
    const families = new Map();
    for (const b of this.state.bodies)
      if (b.parent != null) families.set(b.parent, [...(families.get(b.parent) || []), b]);
    let loose = 0;
    const draw = (b) => {
      // The backdrop draws a black hole, along with the light it bends.
      if (isProbe(b.id) || (hole && b.id === 0)) return;
      const c = b.id === 0 ? this.sunColor() : bodyColor(b);
      const size = this.bodyScale.diameter(b.id),
        position = this.displayPositions.get(b.id);
      if (
        (Math.abs(position.x - this.center.x) * r.height) / (2 * this.zoom) > r.width / 2 + size ||
        (Math.abs(position.y - this.center.y) * this.tilt * r.height) / (2 * this.zoom) >
          r.height / 2 + size
      )
        return;
      const dx = starPosition.x - position.x,
        dy = (starPosition.y - position.y) * this.tilt,
        dist = Math.hypot(dx, dy) || 1;
      style[0] = faceOf(b.id);
      style[1] =
        b.kind === 'giant'
          ? this.bodyScale.rings(b.id)
          : Math.max(cold, (b.material?.ice || 0) / b.mass) ||
            -scorch(Math.hypot(starPosition.x - position.x, starPosition.y - position.y), heat);
      style[2] =
        b.id === 0
          ? redness(this.state.star_age)
          : Number((this.orbitById.get(b.id)?.habitable && canLive(this.state, b.id)) || false);
      // A comet is an icy rock, and its glow grows as it nears the star.
      const path = this.orbitById.get(b.id),
        comet = isComet(b, path),
        boiling = comet
          ? cometActivity(
              b,
              path,
              Math.hypot(starPosition.x - position.x, starPosition.y - position.y),
              heat ** 3.5,
            )
          : 0;
      if (comet) style[2] = 1;
      style[3] = position.rotation;
      light[0] = dx / dist;
      light[1] = dy / dist;
      points.point(
        position.x,
        position.y,
        size,
        c,
        comet ? KINDS.dust : KINDS[b.kind],
        Number(this.selected === b.id && !this.clean),
        style,
        light,
        heats.get(b.id) || -squeeze(this.state, b, this.moonOrbitById.get(b.id)),
        this.secondLight(b, position, companions),
        b.id === 0 ? burntOut(this.state.star_age) : comet ? boiling : this.living(b.id, time),
        (this.ringById.get(b.id) || 0) * this.bodyScale.rings(b.id),
        size > 40 && b.id !== 0 ? this.shadowOn(b, families, star) : undefined,
      );
      return true;
    };
    // Fragments come first, as plain points. Those near enough to show a shape follow.
    const shaped = [];
    for (const b of this.sortedBodies)
      if (!isLoose(b)) {
        while (shaped.length) draw(shaped.pop());
        draw(b);
      } else if (this.bodyScale.diameter(b.id) > SHAPED) shaped.push(b);
      else if (draw(b)) loose++;
    while (shaped.length) draw(shaped.pop());
    if (!this.reduceMotion)
      for (const impact of this.impacts) {
        const age = time - impact.time;
        if (age > 0.7) continue;
        const strength =
          impact.outcome === 'graze' ? 46 : impact.outcome === 'disruption' ? 130 : 90;
        points.point(
          impact.position.x,
          impact.position.y,
          strength * (1 - age / 0.7) ** 2 * (0.6 + 0.4 * Math.min(1, age / 0.05)),
          [1, 0.72, 0.42],
          KINDS.star,
          0,
        );
      }
    if (this.draft && this.previewVisible && !this.clean) {
      const mass = (this.draft.mass || 1) * 3.003e-6,
        draft = { kind: this.draft.kind, mass, radius: contactRadius(this.draft.kind, mass) };
      points.point(
        star.pos.x + this.draft.radius * Math.cos(this.draft.angle),
        star.pos.y + this.draft.radius * Math.sin(this.draft.angle),
        displayDiameter(draft, r.height, this.zoom, hillRadius(mass, star.mass, this.draft.radius)),
        [0.96, 0.76, 0.4],
        1,
        1,
      );
    }
    gl.bindVertexArray(this.pointVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuffer);
    if (this.pointBufferBytes !== points.data.byteLength) {
      gl.bufferData(gl.ARRAY_BUFFER, points.data.byteLength, gl.DYNAMIC_DRAW);
      this.pointBufferBytes = points.data.byteLength;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, points.view());
    if (loose) {
      this.uniforms(this.dust, animationTime);
      gl.bindVertexArray(this.dustVAO);
      gl.drawArrays(gl.POINTS, 0, loose);
      gl.bindVertexArray(this.pointVAO);
    }
    this.uniforms(this.points, animationTime);
    gl.uniform1f(this.location(this.points, 'u_dark'), Number(hole));
    this.pointsFrom(loose);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, points.length / POINT_FLOATS - loose);
    return true;
  }
}
