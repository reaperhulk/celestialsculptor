// "Watch it again": a moment that went by too fast, once more, slowly and from close up.
import { isFragment } from './chronicle.js';

const BEFORE = 28,
  AFTER = 22,
  SLOW = 0.0625,
  // Going back is instant only while there is little to work out again.
  CROWD = 250,
  LATEST = 512 * 4,
  CLOSE = 0.24,
  OFFER = 9000,
  KINDS = ['collision', 'disruption', 'absorb'];

// The event worth another look, if the run can go back to it without losing anything.
export function replayable(event, state) {
  if (!KINDS.includes(event.kind) || state.reviewing || state.busy) return false;
  if (state.bodies.length > CROWD || event.tick < BEFORE) return false;
  if ([event.body, event.impact?.consumed].some((id) => id != null && isFragment(id))) return false;
  return Boolean(event.impact?.position || event.position);
}
export function installAgain(app) {
  const { $, send, toast } = app,
    button = $('watch-again');
  let offer = null,
    showing = null;
  const withdraw = () => {
    offer = null;
    button.hidden = true;
  };
  button.onclick = async () => {
    const { event } = offer,
      { state, renderer } = app;
    withdraw();
    const view = renderer && {
      center: { ...renderer.center },
      zoom: renderer.zoom,
      follow: renderer.follow,
      steered: renderer.steered,
    };
    showing = {
      event,
      until: event.tick + AFTER,
      speed: state.speed,
      playing: state.playing,
      view,
    };
    try {
      if (state.playing) await send('play', { value: false });
      await app.seek(event.tick - BEFORE);
      await send('speed', { value: SLOW });
      showing.armed = true;
      await send('play', { value: true, again: true });
      showing.generation = app.state.generation;
    } catch (error) {
      showing = null;
      await send('speed', { value: state.speed }).catch(() => {});
      toast(error.message);
    }
  };
  const frame = ({ event, view }) => {
    const { renderer } = app;
    if (!renderer) return;
    renderer.follow = null;
    // Otherwise the view would drift back to the whole system.
    renderer.steered = true;
    view.close = Math.min(view.zoom, CLOSE);
    renderer.cameraTo(event.impact?.position || event.position, view.close, 700);
  };
  // Back to the pace and the view from before, unless the player has taken over.
  async function finish(state) {
    const { speed, playing, view } = showing,
      { renderer } = app;
    showing = null;
    if (state.speed === SLOW) await send('speed', { value: speed });
    if (!playing && state.playing) await send('play', { value: false });
    if (!renderer || Math.abs(renderer.zoom / view.close - 1) > 0.01 || renderer.follow !== null)
      return;
    renderer.follow = view.follow;
    renderer.steered = view.steered;
    renderer.cameraTo(view.center, view.zoom, 900);
  }
  return {
    // An edit makes another past, so the offer ends with it.
    withdraw,
    hear(events, state) {
      // A new run centers the camera on its star, so move in once that has happened.
      if (showing?.armed && !showing.framed && state.playing && !state.reviewing) {
        showing.framed = true;
        queueMicrotask(() => showing && frame(showing));
      }
      if (showing?.generation !== undefined) {
        if (state.generation !== showing.generation && !state.playing) showing = null;
        else if (state.tick >= showing.until) void finish(state).catch(() => {});
      }
      if (offer && (performance.now() > offer.until || state.reviewing || state.busy)) withdraw();
      if (showing) return;
      const event = events.findLast((candidate) => replayable(candidate, state));
      if (!event || state.tick - event.tick > LATEST) return;
      // Pieces falling into the star a moment later are not the main event.
      if (offer && event.kind === 'absorb') return;
      offer = { event, until: performance.now() + OFFER };
      button.hidden = false;
    },
  };
}
