// Grand tours: a probe leaves home and flies close past every world on its list. This
// keeps the launch at home as home moves, says what the next flight would pass, and
// marks the worlds still to see.
import { isTour } from './contracts.js';
import { label } from './names.js';
import { postcard } from './surface.js';

// The engine's own numbers: how near counts as a visit, and how far out a probe starts.
export const REACH = 0.12;
const PORCH = 0.02;
export const PROBE_MASS = 0.1;

export const lastStop = (state) => (state.status.objectives[0]?.target || 0) + 1;
export const toSee = (state) =>
  state.bodies.filter(
    (b) => b.id > 1 && b.id <= lastStop(state) && !(state.visited || []).includes(b.id),
  );
export const probes = (state) =>
  state.bodies.filter((b) => b.id > lastStop(state) && b.kind !== 'dust');
// Where a launch would start: just outside World 1, on the side away from the star.
export function launchSite(state) {
  const home = state?.bodies.find((b) => b.id === 1),
    star = state?.bodies[0];
  if (!home || !star) return null;
  const x = home.pos.x - star.pos.x,
    y = home.pos.y - star.pos.y;
  return { radius: Math.hypot(x, y) + PORCH, angle: Math.atan2(y, x) };
}
const time = (years) =>
  years < 0.08
    ? 'days'
    : years < 1
      ? `${Math.max(1, Math.round(years * 12))} month${Math.round(years * 12) > 1 ? 's' : ''}`
      : `${years.toFixed(1)} years`;
const list = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
// What a flight passes, soonest first, and the nearest thing it misses.
export function flightText({ approaches = [], fate, other }, flying) {
  const met = approaches.filter((a) => a.distance < REACH).sort((a, b) => a.years - b.years),
    [miss] = approaches.filter((a) => a.distance >= REACH).sort((a, b) => a.distance - b.distance),
    near = miss && `${label(miss.id)} by ${miss.distance.toFixed(2)} AU`;
  if (!met.length && fate === 'star') return 'This flight falls into the star.';
  if (!met.length && fate === 'contact' && other != null)
    return other === 1
      ? `Too slow to leave. It falls back onto ${label(1)}.`
      : `This flight hits ${label(other)}.`;
  if (!met.length)
    return near ? `${flying ? 'This course' : 'Leaving now'} misses ${near}.` : 'Nothing ahead.';
  const passes = `${flying ? 'On course past' : 'Leaving now passes'} ${list(met.map((a) => label(a.id)))} in ${time(met[0].years)}${met.length > 1 ? ` to ${time(met.at(-1).years)}` : ''}.`;
  return near ? `${passes} Misses ${near}.` : passes;
}
export function tourText(state, forecast) {
  const flying = probes(state).length > 0,
    spent = state.status.remaining < 1;
  const { current, target } = state.status.objectives[0];
  if (current >= target) return 'Every world on the list has been seen.';
  if (current + toSee(state).length < target)
    return 'A world on the list is gone. Drag time back and fly around it.';
  if (!flying && spent)
    return 'Nothing left to launch. Drag time back and wait for a better moment.';
  if (!forecast?.approaches?.length)
    return flying
      ? 'Select the probe to see its course.'
      : 'Drag the arrow to aim, or let the system run until worlds line up.';
  const text = flightText(forecast, flying);
  if (flying && forecast.approaches.every((a) => a.distance >= REACH))
    return `${text} ${spent ? 'No burns are left. Drag time back and try again.' : 'Correct it with a burn.'}`;
  return text;
}

export function installTour(app) {
  const { $ } = app;
  let shown = null,
    run = null,
    dressed = false,
    flown = 0,
    album = [];
  const time = (tick) => `Year ${(tick / 512).toFixed(1)}`;
  // One picture from each world passed, kept until the tour is flown again.
  function collect(state) {
    const visited = state.visited || [];
    if (visited.length < album.length) album.length = visited.length;
    for (const id of visited.slice(album.length)) {
      const card = document.createElement('figure'),
        words = document.createElement('figcaption'),
        body = state.bodies.find((b) => b.id === id),
        picture = app.renderer && body && postcard(app.renderer, id);
      words.textContent = `${label(id)} · ${time(state.tick)}`;
      if (picture) card.append(picture);
      card.append(words);
      album.push({
        card,
        save: () =>
          picture?.toBlob((blob) => {
            if (blob) app.saveFile(blob, `postcard-${label(id).toLowerCase()}.png`);
          }),
      });
      if (state.reviewing) continue;
      if (body)
        app.renderer?.pulse(body.pos, { color: [0.5, 0.95, 0.68], reach: 0.3, scaled: true });
      const note = $('postcard');
      note.replaceChildren(card);
      note.hidden = false;
      clearTimeout(note.timer);
      note.timer = setTimeout(() => (note.hidden = true), 6000);
    }
  }
  const active = () => isTour(app.state?.config.contract);
  return {
    active,
    // The album for the winning card, with the last picture in it.
    finish(state) {
      collect(state);
      $('postcard').hidden = true;
      return album;
    },
    site: () => (active() ? launchSite(app.state) : null),
    // Called with whatever future is on screen: a launch being aimed, or a probe's course.
    show(forecast) {
      shown = forecast;
      if (app.renderer) app.renderer.approaches = (active() && forecast?.approaches) || [];
      if (!active() || !forecast) return;
      const text = tourText(app.state, forecast);
      for (const id of ['goal-state', 'scene-coach']) $(id).textContent = text;
    },
    // The words beside the controls for a flight, or null when this is no tour.
    read(forecast, flying) {
      if (!active()) return null;
      const near = (forecast.approaches || []).some((a) => a.distance < REACH);
      return { text: flightText(forecast, flying), tone: near ? 'good' : 'warn' };
    },
    message: (state) => (isTour(state.config.contract) ? tourText(state, shown) : null),
    update(state) {
      const on = active();
      if (on !== dressed) {
        dressed = on;
        document.querySelector('.sculpt-panel').classList.toggle('tour', on);
        $('launch').textContent = on ? 'Launch the probe' : '+ Place world';
      }
      if (app.renderer) app.renderer.tour = on ? toSee(state).map((b) => b.id) : null;
      if (!on) {
        if (run !== null) this.show(null);
        run = null;
        return;
      }
      const flying = probes(state);
      document.querySelector('.sculpt-panel').classList.toggle('rescue', flying.length > 0);
      // Looking back, or undoing one burn, is still the same flight.
      if (run !== null && (run === state.generation || state.tick || state.reviewing)) {
        run = state.generation;
        collect(state);
      } else {
        run = state.generation;
        flown = flying.length;
        album = [];
        $('postcard').hidden = true;
        this.show(null);
        $('kind').value = 'ice';
        $('pitch').value = '0';
        $('speed').value = '120';
        $('orbit-direction').value = '1';
        if (!flying.length) app.setPlacement(true);
        else app.selectBody(flying.at(-1).id);
        app.renderer?.fit();
        return;
      }
      // A new probe takes the controls, so its first burn is one tap away.
      if (flying.length > flown) app.selectBody(flying.at(-1).id);
      else if (flown && !flying.length) app.setPlacement(true);
      flown = flying.length;
      // Home has moved, and the launch goes with it.
      if (app.renderer?.previewVisible) app.redraft();
    },
  };
}
