// Where a selected world is heading, and where a burn would send it instead.
import { Forecaster } from './forecast.js';
import { isProbe, label } from './names.js';
import { isBreakaway, isDefense, isExodus, isWatch } from './contracts.js';
import { STAGES, lifeStage, lifeYears } from './life.js';
import { warmYears } from './old-star.js';

const time = (years) =>
  years < 0.08
    ? 'days'
    : years < 1
      ? `${Math.max(1, Math.round(years * 12))} month${Math.round(years * 12) > 1 ? 's' : ''}`
      : `${years.toFixed(1)} years`;
export function courseText({ fate, other, years, lost }, id, elapsed, burn, captive = false) {
  const left = Math.max(0, years - elapsed),
    others = (lost || []).filter((lostId) => lostId !== other && lostId !== id),
    end =
      fate === 'contact'
        ? `meets ${other == null ? 'another body' : label(other)} in ${time(left)}`
        : fate === 'star'
          ? `falls into the ${captive ? 'black hole' : 'star'} in ${time(left)}`
          : fate === 'escape'
            ? captive
              ? 'free of the black hole'
              : 'leaves the system'
            : captive
              ? 'still held by the black hole'
              : `clear for ${time(left)}`;
  return `${burn ? 'After this burn' : 'Course'} · ${end}.${others.length ? ` ${others.map(label).join(', ')} would be lost.` : ''}`;
}
export function alarmText(forecast, elapsed) {
  if (forecast.fate !== 'contact') return null;
  return `${forecast.other == null ? 'An intruder' : label(forecast.other)} strikes ${label(1)} in ${time(Math.max(0, forecast.years - elapsed))}.`;
}
// The goal line while a world is carried away from its star: how long it stays warm, or
// how long life lasts without that.
export function exodusText(state) {
  const name = label(1),
    years = lifeYears(state, 1),
    left = state.mission_definition.hold_years - state.status.held_years,
    orbit = state.orbits.find(([id]) => id === 1)?.[1],
    until = `Ships leave in ${time(Math.max(0, left))}.`;
  if (!orbit || !lifeStage(years))
    return `Life on ${name} is over. Drag time back and burn earlier.`;
  if (orbit.habitable) {
    const warm = warmYears(orbit.periapsis, state.status.zone_inner, state.star_age);
    return `${name} is warm ${warm >= left ? 'to the end' : `for ${time(warm)}`}. ${until}`;
  }
  // Four years of history are lost for each one outside the band.
  const lasts = time((years - STAGES[0]) / 4);
  return orbit.periapsis < state.status.zone_inner
    ? `Too hot at the near side. Raise it, or life ends in ${lasts}. ${until}`
    : `Too cold at the far side. Life lasts ${lasts} unless the band catches up. ${until}`;
}
export function installCourse(app) {
  const { $, send, sound } = app,
    ask = async (question) => {
      const tick = app.state.tick,
        { forecast } = await send(
          'forecast',
          question.body ? { body: question.body } : { command: question },
        );
      return { ...forecast, tick };
    };
  let burn = null,
    seen = null,
    alarm = null,
    greeted = null,
    // The intruder last warned about, so each one is announced once.
    warned = null;
  const elapsed = (forecast) => (app.state.tick - forecast.tick) / 512,
    show = () => {
      const danger = seen && ['contact', 'star'].includes(seen.fate);
      $('course').hidden = !seen;
      const captive = isBreakaway(app.state.config.contract);
      if (!seen) {
        if (app.renderer) app.renderer.course = null;
        return;
      }
      const flight = isProbe(app.selectedBody) && app.tour.read(seen, true);
      $('course').textContent = flight
        ? flight.text
        : courseText(seen, app.selectedBody, elapsed(seen), burn, captive);
      $('course').dataset.tone = flight
        ? flight.tone
        : captive && !danger
          ? seen.fate === 'escape'
            ? 'good'
            : 'warn'
          : danger || seen.fate === 'escape'
            ? 'danger'
            : 'good';
      // A path out of the system is a loss, except for a probe that has to get away.
      if (app.renderer)
        app.renderer.course =
          danger || burn || captive || app.tour.active()
            ? { ...seen, welcome: captive && seen.fate === 'escape' }
            : null;
    },
    course = new Forecaster(ask, (forecast) => {
      seen = forecast;
      if (!app.renderer?.previewVisible) app.tour.show(forecast);
      show();
    }),
    watch = new Forecaster(ask, (forecast) => {
      alarm = forecast;
      const { state } = app,
        text = message(state);
      if (text) for (const id of ['goal-state', 'scene-coach']) $(id).textContent = text;
      const threat = alarm?.fate === 'contact' ? alarm.other : null,
        garden = state.bodies.find((b) => b.id === 1);
      if (alarm && threat !== warned) {
        if (threat !== null) sound.event('alarm');
        // Bring up the danger, unless the player is already dealing with another.
        const engaged = burn || (app.selectedBody > 1 && seen?.fate === 'contact');
        if (threat !== null && !engaged) app.selectBody(threat);
        else if (warned !== null && garden?.mergers === 0) sound.event('clear');
        if (threat !== null && garden)
          app.renderer?.pulse(garden.pos, { color: [1, 0.36, 0.24], reach: 0.22, scaled: true });
        warned = threat;
      }
      // A rescue opens on the first intruder, so its controls are already in hand.
      if (isExodus(state.config.contract) && greeted !== state.generation && !state.tick) {
        greeted = state.generation;
        app.selectBody(1);
        app.renderer?.fit();
      }
      if (alarm?.other && greeted !== state.generation && !state.tick) {
        greeted = state.generation;
        app.selectBody(alarm.other);
        app.renderer?.fit();
      }
    });
  let able = false;
  const gardenWarm = (state) => state.orbits.find(([id]) => id === 1)?.[1].habitable;
  const update = () => {
    const { state } = app;
    if (burn && burn.id !== app.selectedBody) disarm();
    const body = state?.bodies.find((b) => b.id === app.selectedBody),
      // Big swarms cost too much to run ahead, and fast playback outruns any answer.
      small = state?.burns_available && !state.busy && state.bodies.length <= 64,
      epoch = `${state?.generation}:${state?.observation_stamp?.[1]}:${state?.playing ? Math.floor(state.tick / 128) : state?.tick}`;
    able = Boolean(small && !(state.playing && state.speed > 4));
    if (app.renderer)
      app.renderer.ward = isDefense(state?.config.contract)
        ? warned !== null || (isExodus(state.config.contract) && !gardenWarm(state))
          ? 'danger'
          : 'calm'
        : null;
    sound.tense = Boolean(warned !== null && state?.playing);
    course.update(able && body && body.id !== 0 ? burn || { body: body.id } : null, epoch);
    if (state?.generation !== greeted && !state?.tick) warned = null;
    watch.update(
      small && isDefense(state.config.contract) && state.bodies.some((b) => b.id === 1)
        ? { body: 1 }
        : null,
      epoch,
    );
    if (seen) show();
  };
  // Small corrections: the same four burns at a fifth of the strength.
  $('gentle-burns').onchange = ({ target }) => {
    disarm();
    for (const button of document.querySelectorAll('[data-nudge]')) {
      const size = target.checked ? 0.02 : 0.1;
      button.dataset.amount = String(Math.sign(button.dataset.amount) * size);
      button.textContent = button.textContent.replace(/\d+%/, `${size * 100}%`);
    }
    update();
  };
  // A finger cannot point without pressing, so the first tap previews a burn and the
  // second one lights it.
  let armed = null;
  function disarm() {
    armed?.classList.remove('armed');
    armed = burn = null;
  }
  for (const button of document.querySelectorAll('[data-nudge]')) {
    const preview = () => {
        burn = { type: 'nudge', id: app.selectedBody, tangential: 0, radial: 0 };
        burn[button.dataset.nudge] = Number(button.dataset.amount);
        update();
      },
      rest = () => {
        disarm();
        update();
      };
    let finger = false;
    button.addEventListener('pointerdown', (event) => (finger = event.pointerType === 'touch'));
    button.addEventListener(
      'click',
      (event) => {
        if (!finger || !able || armed === button) return finger && rest();
        event.stopImmediatePropagation();
        disarm();
        armed = button;
        button.classList.add('armed');
        preview();
      },
      true,
    );
    button.addEventListener('pointerenter', (event) => event.pointerType !== 'touch' && preview());
    button.addEventListener('focus', () => button.matches(':focus-visible') && preview());
    button.addEventListener('pointerleave', (event) => event.pointerType !== 'touch' && rest());
    button.addEventListener('blur', rest);
  }
  // What the goal line says during a rescue, or null to leave it alone.
  function message(state) {
    if (!isDefense(state.config.contract) || state.status.completed) return null;
    const garden = state.bodies.find((b) => b.id === 1);
    if (isExodus(state.config.contract))
      return (garden && alarm && alarmText(alarm, elapsed(alarm))) || exodusText(state);
    if ((!garden || garden.mergers > 0) && isWatch(state.config.contract))
      return `The watch is over. ${label(1)} stood for ${state.status.held_years.toFixed(1)} years.`;
    if (!garden || garden.mergers > 0)
      return `${label(1)} was struck. Drag time back and burn earlier or harder.`;
    if (!state.status.condition) return `${label(1)} was pushed out of the green band.`;
    const warning = alarm && alarmText(alarm, elapsed(alarm));
    if (!warning && isWatch(state.config.contract))
      return `No impact in sight. Year ${Math.floor(state.status.held_years) + 1} of the watch.`;
    return (
      warning ||
      `No impact in sight. ${label(1)} is safe for ${Math.max(0, state.mission_definition.hold_years - state.status.held_years).toFixed(1)} more years to win.`
    );
  }
  return { update, message };
}
