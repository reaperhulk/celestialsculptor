// Cinema view: the system fills the screen while the camera drifts between worlds.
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

// Moves the camera along a tour. Travel eases in the subject's own moving frame, so
// arriving at a planet never overshoots or lags behind it.
export class Director {
  constructor(renderer, now) {
    this.renderer = renderer;
    this.shot = -1;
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
  view(now) {
    if (now - this.started > SHOT_SECONDS * 1000) this.cut(now);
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
    outside = ['.topbar', '.mission-panel', '.sculpt-panel', '.timeline', '.mobile-tabs'];
  let saved = null,
    fade = null;
  const wake = () => {
    $('cinema-bar').classList.remove('resting');
    clearTimeout(fade);
    fade = setTimeout(() => $('cinema-bar').classList.add('resting'), 3500);
  };
  const tour = (on) => {
    const renderer = app.renderer;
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
