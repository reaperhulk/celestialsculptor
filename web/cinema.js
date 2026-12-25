// Cinema view: the system fills the screen while the camera drifts between worlds.
import { installRecorder } from './recorder.js';
import { G, coast } from './geometry.js';
import { lifeYears } from './life.js';

export const SHOT_SECONDS = 12;
const TRAVEL_SECONDS = 3.5;
const smooth = (t) => t * t * (3 - 2 * t);
// The order of subjects for a tour: the whole system between visits to its most
// interesting worlds, moon families and heavyweights first. Deterministic.
export function subjects(state) {
  const moons = new Map();
  for (const body of state.bodies)
    if (body.parent !== null) moons.set(body.parent, (moons.get(body.parent) || 0) + 1);
  const worlds = state.bodies
    .filter((b) => b.id !== 0 && b.parent === null && b.kind !== 'dust')
    .sort(
      (a, b) => (moons.get(b.id) || 0) - (moons.get(a.id) || 0) || b.mass - a.mass || a.id - b.id,
    )
    .slice(0, 6);
  return worlds.length ? worlds.flatMap((b) => [null, b.id]) : [null];
}
// Camera height and closeness for one moment of a shot. Tilt breathes slowly enough
// that nothing ever appears to jump.
export function shotAt(shot, seconds) {
  const t = Math.min(1, seconds / SHOT_SECONDS),
    low = shot % 2 === 0;
  return {
    tilt: 0.52 + (low ? -1 : 1) * 0.2 * smooth(t),
    push: 1.12 - 0.24 * t,
  };
}

// Two worlds about to pass close by each other, soonest first. Each coasts around the
// star alone, which is plenty to know where a camera should be a few seconds from now.
const STEPS = 24,
  CLOSE = 0.06;
export function upcoming(state, years) {
  const star = state.bodies[0],
    worlds = state.bodies
      .filter((b) => b.id !== 0 && b.parent === null && b.kind !== 'dust')
      .slice(0, 40),
    tracks = worlds.map((b) => {
      const track = [];
      let at = [
        b.pos.x - star.pos.x,
        b.pos.y - star.pos.y,
        b.vel.x - star.vel.x,
        b.vel.y - star.vel.y,
      ];
      for (let i = 0; i < STEPS && at; i++) {
        track.push(at);
        at = coast(at, years / STEPS, G * star.mass);
      }
      return track;
    });
  let first = null;
  for (let a = 0; a < worlds.length; a++)
    for (let b = a + 1; b < worlds.length; b++)
      for (let i = 0; i < (first?.step ?? STEPS) - 1; i++) {
        const [p, q, nextP, nextQ] = [
          tracks[a][i],
          tracks[b][i],
          tracks[a][i + 1],
          tracks[b][i + 1],
        ];
        if (!nextP || !nextQ) break;
        // Fast worlds cross between samples, so measure to the whole step, not its ends.
        const x = p[0] - q[0],
          y = p[1] - q[1],
          dx = nextP[0] - nextQ[0] - x,
          dy = nextP[1] - nextQ[1] - y,
          t = Math.min(1, Math.max(0, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(x + dx * t, y + dy * t) < CLOSE)
          first = {
            pair: [worlds[a], worlds[b]].sort((m, n) => n.mass - m.mass).map((w) => w.id),
            step: i,
          };
      }
  return first && first.pair;
}
const YEARS_PER_SECOND = 0.19,
  LOOK_AHEAD_SECONDS = 6,
  MEETING_SECONDS = 7;

// Moves the camera along a tour. Travel eases in the subject's own moving frame, so
// arriving at a planet never overshoots or lags behind it.
export class Director {
  constructor(renderer, now) {
    this.renderer = renderer;
    this.shot = -1;
    this.meeting = null;
    this.seen = new Map();
    this.looked = now;
    this.cut(now);
  }
  cut(now) {
    const r = this.renderer,
      cast = subjects(r.state);
    this.shot++;
    this.subject = cast[this.shot % cast.length];
    this.started = now;
    // Following a world also draws its moons' paths around it, not around the star.
    r.follow = this.subject;
    this.from = { center: { ...r.center }, zoom: r.zoom, tilt: r.tilt };
  }
  // Leave the tour for a close pass or an impact, then pick it up again.
  attend(now) {
    const { state } = this.renderer;
    if (this.meeting || !state.playing || now - this.looked < 500) return;
    this.looked = now;
    const pair = upcoming(state, YEARS_PER_SECOND * LOOK_AHEAD_SECONDS * Math.min(4, state.speed)),
      key = pair?.join();
    // Neighbors that meet every orbit are worth one visit a minute.
    if (!pair || now - (this.seen.get(key) ?? -Infinity) < 60_000) return;
    this.seen.set(key, now);
    this.cut(now);
    this.meeting = { pair, last: null, nearest: Infinity, ended: 0 };
    this.subject = null;
    this.renderer.follow = null;
  }
  meetingView(now) {
    const r = this.renderer,
      [a, b] = this.meeting.pair.map((id) => r.displayPositions.get(id)),
      seconds = (now - this.started) / 1000,
      apart = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
      one = a || b;
    const { meeting } = this;
    meeting.nearest = Math.min(meeting.nearest, a && b ? apart : 0);
    let target = one || r.displayPositions.get(0) || r.state.bodies[0].pos;
    const parting =
      meeting.nearest < CLOSE * 1.5 && (!a || !b || apart > meeting.nearest * 2 + 0.02);
    if (!meeting.ended && !parting)
      target = meeting.last = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    else if (meeting.last) {
      // Hold on the flash for a moment, then catch up with the larger survivor. If that
      // is lost too, stay where it was last seen.
      meeting.ended ||= now;
      if (one) meeting.survivor = { x: one.x, y: one.y };
      target = meeting.survivor || meeting.last;
      const { last, ended } = meeting,
        chase = smooth(Math.min(1, Math.max(0, (now - ended) / 1000 - 0.7) / 1.5));
      target = {
        x: last.x + (target.x - last.x) * chase,
        y: last.y + (target.y - last.y) * chase,
      };
    }
    return {
      target,
      zoom: Math.min(2.5, Math.max(0.2, meeting.ended ? 0 : apart * 0.9)),
      tilt: this.from.tilt,
      ease: smooth(Math.min(1, seconds / 2)),
    };
  }
  view(now) {
    if (now - this.started > (this.meeting ? MEETING_SECONDS : SHOT_SECONDS) * 1000) {
      this.meeting = null;
      this.cut(now);
    }
    this.attend(now);
    if (this.meeting) {
      const { target, zoom, tilt, ease } = this.meetingView(now),
        mix = (a, b) => a + (b - a) * ease;
      return {
        center: { x: mix(this.from.center.x, target.x), y: mix(this.from.center.y, target.y) },
        zoom: Math.exp(mix(Math.log(this.from.zoom), Math.log(zoom))),
        tilt,
      };
    }
    const r = this.renderer,
      body = r.state.bodies.find((b) => b.id === this.subject) || null,
      target = r.displayPositions.get(body?.id ?? 0) || r.state.bodies[0].pos,
      seconds = (now - this.started) / 1000,
      { tilt, push } = shotAt(this.shot, seconds),
      ease = smooth(Math.min(1, seconds / TRAVEL_SECONDS)),
      zoom = (body ? r.focusZoom(body) * 1.5 : r.wholeZoom()) * push,
      mix = (a, b) => a + (b - a) * ease;
    return {
      center: { x: mix(this.from.center.x, target.x), y: mix(this.from.center.y, target.y) },
      zoom: Math.exp(mix(Math.log(this.from.zoom), Math.log(zoom))),
      tilt: mix(this.from.tilt, tilt),
    };
  }
}

export function installCinema(app) {
  const { $, toast, viewSettings } = app,
    recorder = installRecorder({ $, toast, app, sound: app.sound }),
    outside = ['.topbar', '.mission-panel', '.sculpt-panel', '.timeline', '.mobile-tabs'];
  let saved = null,
    fade = null;
  const wake = () => {
    $('cinema-bar').classList.remove('resting');
    clearTimeout(fade);
    fade = setTimeout(() => $('cinema-bar').classList.add('resting'), 3500);
  };
  // Back to orbit from the ground, if that is where we are.
  const rise = () => {
    const { ground } = app.renderer;
    app.renderer.ground = null;
    ground?.close();
    $('cinema-stand').textContent = 'Stand on a world';
    $('cinema-throw').hidden = true;
  };
  const tour = (on) => {
    const renderer = app.renderer;
    if (on) rise();
    renderer.director = on ? new Director(renderer, performance.now()) : null;
    $('cinema-tour').setAttribute('aria-pressed', String(on));
  };
  function enter() {
    const renderer = app.renderer;
    if (saved || !renderer?.state) return;
    app.setPlacement(false);
    saved = {
      center: { ...renderer.center },
      zoom: renderer.zoom,
      tilt: renderer.tilt,
      follow: renderer.follow,
    };
    document.body.classList.add('cinema');
    for (const selector of outside) document.querySelector(selector).inert = true;
    $('cinema-bar').hidden = false;
    renderer.clean = true;
    tour(!viewSettings.reduceMotion);
    wake();
    $('universe').focus({ preventScroll: true });
  }
  function leave() {
    if (!saved) return;
    const renderer = app.renderer;
    recorder.stop();
    rise();
    tour(false);
    clearTimeout(fade);
    document.body.classList.remove('cinema');
    for (const selector of outside) document.querySelector(selector).inert = false;
    $('cinema-bar').hidden = true;
    renderer.clean = false;
    renderer.follow = null;
    Object.assign(renderer, saved);
    renderer.cameraActiveUntil = performance.now() + 400;
    saved = null;
    $('cinema').focus({ preventScroll: true });
  }
  // The next world worth standing on: the selected one first, then any other.
  function footing() {
    const worlds = app.renderer.state.bodies.filter((b) => !['star', 'dwarf'].includes(b.kind));
    return (worlds.find((b) => b.id === app.selectedBody) || subjectsOf(worlds))?.id;
  }
  const subjectsOf = (worlds) =>
    worlds.find((b) => lifeYears(app.renderer.state, b.id) > 0) ||
    worlds.find((b) => b.kind !== 'dust') ||
    worlds[0];
  async function stand(id = footing()) {
    if (id === undefined) return toast('Place a world first, then stand on it.');
    try {
      const { Ground } = await import('./surface.js');
      if (!saved) enter();
      tour(false);
      rise();
      app.renderer.ground = new Ground(app, id, {
        lost: () => {
          rise();
          app.renderer.fit();
          toast('The ground is gone. Back to orbit.');
        },
      });
      $('cinema-stand').textContent = 'Back to orbit';
      $('cinema-throw').hidden = !app.canThrowAt(id);
      wake();
    } catch (error) {
      toast(error.message);
    }
  }
  async function picture() {
    try {
      const { state, renderer } = app,
        source = $('universe'),
        page = document.createElement('canvas'),
        paint = page.getContext('2d');
      // The drawing buffer is only guaranteed until the browser composites, so the
      // frame is drawn and copied within one task.
      renderer.draw(performance.now() / 1000);
      page.width = source.width;
      page.height = source.height;
      paint.drawImage(source, 0, 0);
      const size = Math.max(13, Math.round(Math.min(page.width, page.height) / 48)),
        years = state.status.years.toFixed(1);
      paint.font = `500 ${size}px Inter, system-ui, sans-serif`;
      paint.fillStyle = '#e8d5ae';
      paint.textBaseline = 'bottom';
      paint.fillText('CELESTIAL SCULPTOR', size * 1.6, page.height - size * 2.9);
      paint.fillStyle = '#b9c7d6';
      paint.fillText(
        `Experiment ${state.config.seed} · year ${years}`,
        size * 1.6,
        page.height - size * 1.4,
      );
      const blob = await new Promise((resolve) => page.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('This browser could not save the picture.');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `celestial-${state.config.seed}-year-${years}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      toast('Picture saved.');
    } catch (error) {
      toast(error.message);
    }
  }
  $('cinema').onclick = enter;
  $('cinema-exit').onclick = leave;
  $('cinema-photo').onclick = picture;
  $('cinema-stand').onclick = () => (app.renderer.ground ? rise() : stand());
  $('cinema-throw').onclick = () => app.throwAt(app.renderer.ground.id, 'comet');
  for (const id of ['stand-here', 'scene-stand']) $(id).onclick = () => stand(app.selectedBody);
  $('cinema-tour').onclick = () => tour(!app.renderer.director);
  // Taking hold of the scene hands the camera over until the tour is resumed.
  $('universe').addEventListener('pointerdown', () => saved && tour(false));
  $('universe').addEventListener('wheel', () => saved && tour(false), { passive: true });
  document.querySelector('.observatory').addEventListener('pointermove', () => saved && wake());
  document.addEventListener('focusin', () => saved && wake());
  return {
    get open() {
      return saved !== null;
    },
    toggle: () => (saved ? leave() : enter()),
    leave,
  };
}
