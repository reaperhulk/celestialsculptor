import { Headline } from './headline.js';
import { agingLabel, isDark, isPulsar, starName } from './old-star.js';
import { canLive, cueOf, lifeStage, lifeYears } from './life.js';
import { worldType } from './appearance.js';
import { BodyFrames } from './body-frame.js';
const bodyFrames = new BodyFrames();
import { Inspector } from './inspector.js';
import { draftOutsideView, draftZoom } from './preview.js';
import { PlayControl } from './play-control.js';
import { resonanceText } from './resonance-reading.js';
import { orbitalWatchSpeed } from './playback.js';
import { Renderer } from './renderer.js';
import { installNotebookPanel } from './notebook-panel.js';
import { installSweepPanel } from './sweep-panel.js';
import { installDevicePanel } from './device-panel.js';
import { installFrameLoop } from './frame-loop.js';
import { installGpuPanel } from './gpu-panel.js';
import { installCampaignDialog } from './campaign-dialog.js';
import { installRecipesDialog } from './recipes-dialog.js';
import { clampZoom } from './camera.js';
import { fpsFlag } from './performance.js';
import { installInput, occupant, ownsKeys } from './input.js';
import {
  readProfile,
  writeProfile,
  canPlay,
  nextMission,
  award,
  normalizeProfile,
} from './progression.js';
import {
  deviceStorage,
  parseReplay,
  saveExperiment,
  savedExperiments,
  archiveExperiment,
  parseArchive,
} from './storage.js';
import { shareLink, sharedReplay } from './share.js';
import { Soundscape, lookKey, starKey } from './audio.js';
import { shouldPresent } from './presentation.js';
import { parseSeed, parseLaunchFields, placementIssue } from './conditions.js';
import { RequestChannel } from './channel.js';
import { OrbitChimes } from './chimes.js';
import { EventCursor } from './events.js';
import { CoalescedTask } from './coalesce.js';
import { Forecaster, forecastText, forecastTone, launchCommandFor } from './forecast.js';
import { installCinema } from './cinema.js';
import { installIdeas } from './ideas.js';
import { installFieldGuide } from './guide-dialog.js';
import { isComet } from './effects.js';
import { installWorldLabel } from './world-label.js';
import { installChronicle, tell } from './chronicle.js';
import { installImpactor } from './impactor.js';
import { installCourse } from './course.js';
import { installAgain } from './again.js';
import { installBreakaway } from './breakaway.js';
import { installScrub } from './scrub.js';
import { PROBE_MASS, installTour } from './tour.js';
import { installVictory, resultText } from './victory.js';
import {
  CONTRACT_UNLOCK,
  awardContract,
  canContract,
  contractMedals,
  contractTitle,
  isDaily,
  isDefense,
  isBreakaway,
  isExodus,
  isRescue,
  isTour,
  isWatch,
  isSandbox,
  mergeContracts,
} from './contracts.js';
import {
  cleanName,
  giveNames,
  isNamed,
  isProbe,
  label,
  lookOf,
  named,
  nameSystem,
} from './names.js';
import { faceSystem } from './faces.js';
import { goalMessage } from './guidance.js';
import { diagnosticReport } from './report.js';
import { diskCommand, diskIssue } from './disk.js';
import { readViewSettings, writeViewSettings } from './preferences.js';
import { readNotebook, preserveOriginal } from './notebook.js';
import { laneGap, moonLanes, moonRegion, openLane } from './moons.js';
import { laneReading, spinRate } from './readings.js';
import { Observatory } from './observatory.js';
import { ChallengeGuide } from './challenges.js';
import { GeneratorControls } from './generation.js';

const $ = (id) => document.getElementById(id);
let state = null,
  missions = [],
  launchSpeed = null,
  mission = 0,
  contract = null,
  renderer,
  selectedBody = null,
  ready = false,
  restoring = true,
  cancelRestore = false,
  cancelledRestoreState = null,
  substituteKind = null,
  toastTimer;
const storage = deviceStorage();
const viewSettings = readViewSettings(
  storage,
  matchMedia('(prefers-reduced-motion: reduce)').matches,
);
viewSettings.showFps = fpsFlag(location.search, viewSettings.showFps);
const sound = new Soundscape();
sound.setVolume(viewSettings.volume);
sound.setMusicVolume(viewSettings.musicVolume);
sound.chimes = viewSettings.chimes;
const eventCursor = new EventCursor(),
  headline = new Headline(),
  orbitChimes = new OrbitChimes();
let notebookEntries = readNotebook(storage);
let profile = readProfile(storage),
  awardedThisRun = false,
  watchRun = '',
  saveEpoch = 0,
  autosaveTimer;

function positionToast() {
  const canvas = $('universe').getBoundingClientRect(),
    bar = $('cinema-bar').getBoundingClientRect(),
    // The cinema buttons lie over the canvas, so messages stay above them.
    floor = bar.height ? bar.top : canvas.bottom;
  $('toast').style.bottom = Math.max(12, innerHeight - floor + 16) + 'px';
}
addEventListener('resize', positionToast);
let ghostsExplained = false;
let toastAt = 0;
function toast(message) {
  positionToast();
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastAt = performance.now();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').hidden = true), 5000);
}
function fail(message) {
  $('loading').hidden = false;
  $('loading').querySelector('p').textContent = message;
  $('play').disabled = true;
  $('reload').hidden = false;
}
$('reload').onclick = () => location.reload();
// A runtime failure offers recovery without discarding a session that may still
// respond: the last autosave is seconds old, so a reload restores it.
function recover(message) {
  $('loading').hidden = false;
  $('loading').querySelector('p').textContent = message;
  $('reload').hidden = false;
  $('continue').hidden = false;
}
$('continue').onclick = () => {
  $('loading').hidden = true;
  $('reload').hidden = true;
  $('continue').hidden = true;
};
try {
  renderer = new Renderer($('universe'), toast);
} catch (error) {
  fail(error.message + ' You can still sculpt, run, inspect and export using the controls.');
}
let worker, startupError;
// boot.js normally started the worker already; start one here if it did not run.
const boot = self.celestialBoot || {};
try {
  if (boot.error) throw boot.error;
  worker = boot.worker || new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
} catch (error) {
  startupError = 'The simulation worker could not start. Reload to try again. ' + error.message;
}
const channel = new RequestChannel((message) => worker.postMessage(message));
const playback = new PlayControl(
  (type, data, current) => sendRequest(type, data, current),
  (playing, pending = false) => {
    $('play').textContent = state?.busy
      ? 'Cancel replay'
      : pending
        ? playing
          ? 'Starting…'
          : 'Pausing…'
        : playing
          ? 'Ⅱ Pause'
          : '▶ Run';
    $('play').setAttribute('aria-label', $('play').textContent.replace(/^[▶Ⅱ]\s*/, ''));
    $('play').setAttribute('aria-pressed', String(playing));
    $('play').setAttribute('aria-busy', String(pending));
  },
);
async function sendRequest(type, data = {}, current = null) {
  if (
    state?.reviewing &&
    isSandbox(state.config) &&
    (['command', 'step', 'undo', 'rewind'].includes(type) ||
      (type === 'play' && data.value && !data.again))
  ) {
    const original = await channel.send('original');
    if (current && !current()) return { playing: playback.playing };
    try {
      notebookEntries = preserveOriginal(
        storage,
        notebookEntries,
        original.replay,
        original.snapshot,
      );
    } catch (error) {
      toast(`The run you left was not kept. ${error.message}`);
    }
  }
  return channel.send(type, data).then((reply) => {
    if (['reset', 'import'].includes(type)) renderer?.ghost.forget();
    if (['command', 'undo', 'rewind', 'step'].includes(type)) {
      again?.withdraw();
      clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(autosave, 250);
    } else if (type === 'play' && !data.value) {
      void autosave();
    }
    return reply;
  });
}
function send(type, data = {}) {
  return type === 'play' ? playback.set(data.value, data) : sendRequest(type, data);
}
function workerFailed(message) {
  ready = false;
  clearTimeout(startupTimer);
  worker?.terminate();
  channel.close(message);
  document.body.dataset.ready = 'error';
  for (const id of ['launch', 'step', 'undo', 'rewind']) $(id).disabled = true;
  fail(message);
}
const startupTimer = setTimeout(
  () =>
    workerFailed('The simulation is taking too long to load. Check your connection and reload.'),
  30000,
);
if (startupError) workerFailed(startupError);
function action(type, data = {}) {
  return send(type, data).catch((error) => toast(error.message));
}
function draft() {
  return {
    ...parseLaunchFields({
      kind: $('kind').value,
      radius: $('radius').value,
      angle: $('angle').value,
      speed: $('speed').value,
      pitch: $('pitch').value,
    }),
    mass: Number($('body-mass').value),
  };
}
// The launch as the engine takes it: signed speed along the orbit plus an outward part.
function launchVector() {
  const { pitch, ...d } = draft(),
    direction = Number($('orbit-direction').value);
  return {
    ...d,
    ...(tour?.site() && { ...tour.site(), mass: PROBE_MASS }),
    speed: d.speed * (pitch ? Math.cos(pitch) : 1) * direction,
    radial: pitch ? d.speed * Math.sin(pitch) : 0,
  };
}
function updateForecast(vector) {
  const wanted = vector && ready && !restoring && !state?.busy && renderer?.previewVisible;
  // A running system changes under the draft, so refresh about twice a simulated year, and
  // far more often while waiting for the moment to launch a probe.
  const beat = tour?.active() ? 16 : 256;
  forecaster.update(
    wanted ? launchCommandFor(vector) : null,
    `${state?.generation}:${state?.observation_stamp?.[1]}:${state?.playing ? Math.floor(state.tick / beat) : state?.tick}`,
  );
}
const forecaster = new Forecaster(
  async (command) => (await send('forecast', { command })).forecast,
  (forecast) => {
    if (renderer) renderer.forecast = forecast;
    if (forecast) tour.show(forecast);
    $('forecast').hidden = !forecast;
    if (!forecast) return;
    const flight = tour.read(forecast, false);
    $('forecast').textContent = flight?.text ?? forecastText(forecast);
    $('forecast').dataset.tone = flight?.tone ?? forecastTone(forecast);
  },
);
function updateDraft() {
  let d;
  try {
    d = draft();
  } catch (error) {
    if (renderer) renderer.draft = null;
    updateForecast(null);
    $('launch').disabled = true;
    $('orbit-reading').textContent = error.message;
    return;
  }
  const vector = launchVector();
  if (renderer) renderer.draft = vector;
  $('radius-range').value = String(d.radius);
  $('speed-range').value = String(d.speed * 100);
  const tool = state?.status.tools.find((t) => t.kind === d.kind);
  $('body-mass').min = String(tool?.min_mass ?? 0.1);
  $('body-mass').max = String(tool?.max_mass ?? 10);
  $('mass-summary').textContent = tour?.active()
    ? 'Flight angle & direction'
    : `Mass & launch angle · ${d.mass} Earth${d.mass === 1 ? '' : 's'}`;
  $('mass-help').textContent =
    d.kind === 'dwarf'
      ? `Costs ${tool?.cost ?? 0} matter. ${worldType(d.kind, d.mass * 3.003e-6)[0].toUpperCase()}${worldType(d.kind, d.mass * 3.003e-6).slice(1)}, ${(d.mass * 3.003e-6).toFixed(2)} solar masses.`
      : `Costs ${d.mass} matter. More mass means stronger gravity and a larger world.`;
  const issue = placementIssue(state?.status, d.kind, d.mass);
  $('launch').disabled = !ready || Boolean(issue);
  $('launch').title = issue;
  updateForecast(issue ? null : vector);
  const circular = Math.abs(d.speed - 1) < 0.015 && Math.abs(d.pitch) < 0.015;
  const star = state?.bodies?.[0],
    lane =
      star &&
      laneReading(
        {
          x: star.pos.x + d.radius * Math.cos(d.angle),
          y: star.pos.y + d.radius * Math.sin(d.angle),
        },
        d.mass * 3.003e-6,
        state.bodies,
      );
  $('orbit-reading').textContent =
    issue ||
    (d.speed > Math.SQRT2
      ? 'Escape trajectory · a world without a sun'
      : circular
        ? `Circular orbit${lane ? ` · ${lane}` : ''}`
        : d.speed < 0.2
          ? 'Falling inward · likely stellar impact'
          : 'Elliptical orbit');
}
// Earth masses a new world starts with when its type is chosen.
const START_MASS = { rocky: 1, ice: 2, giant: 318, dust: 0.25, dwarf: 60000 };
let speedMission;
function setMissionUI() {
  const m = state?.mission_definition || missions[mission] || null;
  // First light starts fast on purpose: the first orbit must be corrected, so
  // the lesson about circular speed is a decision rather than a default.
  if (mission !== speedMission) {
    speedMission = mission;
    const speed = mission === 0 ? '130' : '100';
    $('speed').value = speed;
    $('speed-range').value = speed;
    $('pitch').value = '0';
  }
  document
    .querySelector('.sculpt-panel')
    .classList.toggle('rescue', isDefense(contract) || isBreakaway(contract));
  // Where only moons can be made, the form for them comes first.
  document.querySelector('.sculpt-panel').classList.toggle('moons', [7, 13].includes(mission));
  $('add-moon').classList.toggle('primary', [7, 13].includes(mission));
  // Nothing can be launched there, so the tools for it stay away.
  $('creation-tools').hidden = isBreakaway(contract);
  $('sculpt-title').textContent = [7, 13].includes(mission)
    ? 'Create a moon'
    : mission !== null && mission >= 3 && mission <= 5
      ? 'Seed a debris disk'
      : isTour(contract)
        ? 'Launch a probe'
        : 'Make a world';
  $('scene-brief').hidden = !m;
  if (m) $('scene-goal').textContent = `${m.name} · ${named(m.brief)}`;
  $('campaign').setAttribute('aria-pressed', String(Boolean(m)));
  $('sandbox').setAttribute('aria-pressed', String(!m));
  $('campaign').classList.toggle('active', Boolean(m));
  $('sandbox').classList.toggle('active', !m);
  $('mission-index').textContent = m
    ? contract !== null
      ? contractTitle(contract)
      : `CHALLENGE ${String(mission + 1).padStart(2, '0')} / ${missions.length}`
    : 'OPEN EXPLORATION';
  $('mission-name').textContent = m?.name || 'Your universe';
  $('mission-brief').textContent =
    (m && named(m.brief)) || 'No goal, no hurry. Follow an idea and see what gravity makes of it.';
  $('mission-hint').textContent =
    (m && named(m.hint)) ||
    'Select a world and throw something at it, send in a comet shower, or try a crowded belt around a smaller star. Save checkpoints in the notebook and compare runs under Observe.';
  $('reward').textContent = m?.unlock || 'Every tool is available';
  document.querySelector('.reward').hidden = document.querySelector('.goal-box').hidden = !m;
  // The engine owns launch limits; the controls only mirror them.
  const cap = m?.launch_speed ?? launchSpeed;
  if (cap) {
    const speedLimit = String(Math.round(cap * 100));
    $('speed').max = speedLimit;
    $('speed-range').max = speedLimit;
    if (Number($('speed').value) > Number(speedLimit)) $('speed').value = speedLimit;
  }
  $('launch-form').hidden = Boolean(
    mission !== null && ((mission >= 3 && mission <= 5) || [7, 13].includes(mission)),
  );
  $('place-mode').hidden = $('launch-form').hidden || isBreakaway(contract);
  if (renderer) renderer.launchAvailable = !$('place-mode').hidden;
  const dust = state?.status.tools.find((t) => t.kind === 'dust');
  $('seed-belt').hidden = !dust?.unlocked;
  $('disk-tools').hidden = !dust?.unlocked;
  if (mission !== null && mission >= 3 && mission <= 5) $('disk-tools').open = true;
  $('recipes').hidden = Boolean(m);
  // A contract brings its own star, and its number is its seed.
  document.querySelector('.star-settings').hidden = contract !== null;
  $('star-mass').disabled = contract !== null || (mission !== null && mission < 2);
  $('next-mission').hidden = true;
  updateDraft();
}
async function reset(next = mission, overrides = {}) {
  if (!ready) return false;
  // Without another destination, a reset starts the same contract again.
  const deal = overrides.contract ?? (next === mission && !overrides.leave ? contract : null);
  if (deal !== null && !canContract(profile, deal)) {
    toast(`Contracts open after ${CONTRACT_UNLOCK} discoveries, one at a time.`);
    return false;
  }
  if (next !== null && !canPlay(profile, next)) {
    toast('Complete the previous challenges first.');
    return false;
  }
  try {
    const config = {
      seed: parseSeed($('seed').value),
      mission: next,
      star_mass: next !== null && next < 2 ? 1 : Number($('star-mass').value),
      ...overrides,
      ...(deal === null ? {} : { contract: deal, mission: null }),
    };
    delete config.leave;
    saveEpoch++;
    await send('reset', { config });
    awardedThisRun = false;
    setMissionUI();
    if ([7, 13].includes(next)) {
      selectedBody = 1;
      if (renderer) {
        renderer.selected = 1;
        renderer.focus(1);
      }
      inspect();
      $('moon-tools').open = true;
    }
    await autosave();
    return true;
  } catch (error) {
    if (state) {
      mission = state.config.mission;
      contract = state.config.contract ?? null;
      $('star-mass').value = String(state.config.star_mass);
      $('seed').value = String(state.config.seed);
      setMissionUI();
    }
    toast(error.message);
    return false;
  }
}
// Daily contracts and the last rescue have nothing after them.
const hasNext = (number) =>
  isExodus(number)
    ? isExodus(number + 1)
    : isTour(number)
      ? isTour(number + 1)
      : isBreakaway(number)
        ? isBreakaway(number + 1)
        : !isDaily(number) && !isWatch(number) && (!isRescue(number) || isRescue(number + 1));
let course = null,
  tour = null,
  scrub = null,
  again = null,
  breakaway = null;
let moonHost = null,
  offerThrow = null;
let inspectorIds = '',
  nameShown = '';
const bodyInspector = new Inspector($('inspector'));
function inspect() {
  const listed = (state?.bodies || []).slice(0, 256),
    chosen = state?.bodies.find((b) => b.id === selectedBody);
  if (chosen && !listed.some((b) => b.id === chosen.id)) listed.push(chosen);
  const ids = `${state?.config.seed}:${starName(state)}${listed.map((b) => b.id + b.kind[0]).join(',')}`;
  if (ids !== inspectorIds) {
    inspectorIds = ids;
    const paths = new Map(state?.orbits);
    $('inspect-body').replaceChildren();
    for (const b of listed) {
      const option = document.createElement('option');
      option.value = String(b.id);
      option.textContent =
        b.id === 0
          ? starName(state)
          : `${label(b.id)}${isProbe(b.id) ? '' : ` · ${isComet(b, paths.get(b.id)) ? 'comet' : worldType(b.kind, b.mass)}`}`;
      $('inspect-body').append(option);
    }
  }
  const body = state?.bodies.find((b) => b.id === selectedBody);
  $('migration-tools').hidden =
    !isSandbox({ mission, contract }) || !body || body.id === 0 || body.parent !== null;
  $('spin-controls').hidden = !body || body.id === 0;
  course?.update();
  offerThrow?.(body, isSandbox({ mission, contract }));
  $('moon-tools').hidden =
    !body || body.id === 0 || body.parent !== null || !state?.moons_available;
  if (renderer) renderer.moonDraft = null;
  if (body && !$('moon-tools').hidden) {
    const lanes = moonLanes(state, body.id),
      hostKey = `${state.generation}:${body.id}:${lanes.length}`;
    if (hostKey !== moonHost) {
      // A moon that has just gone up keeps the mass chosen for it.
      const same = moonHost?.startsWith(`${state.generation}:${body.id}:`);
      moonHost = hostKey;
      const mass = Math.max(0.001, Math.min(0.1, (body.mass / 3.003e-6) * 0.01));
      if (!same) $('moon-mass').value = String(Number(mass.toFixed(3)));
      const region = moonRegion(
        body,
        state.orbits.find(([id]) => id === body.id)?.[1],
        state.bodies[0].mass,
        Number($('moon-mass').value),
      );
      if (region.available)
        $('moon-distance').value = String(Number(openLane(region, lanes).toFixed(4)));
    }
    updateMoonRegion(body);
  }
  $('watch-orbit').disabled = !body || body.id === 0;
  const ground = body && !['star', 'dwarf'].includes(body.kind) && !isProbe(body.id);
  $('stand-here').disabled = !ground;
  $('name-tools').hidden = !body || body.id === 0 || isProbe(body.id);
  const called = `${selectedBody} ${label(selectedBody)}`;
  if (nameShown !== called) {
    nameShown = called;
    $('world-name').value = label(selectedBody);
    $('first-name').hidden = !isNamed(selectedBody);
  }
  // Forests can be brought to a mild world that has none.
  $('settle').hidden =
    !isSandbox({ mission, contract }) ||
    !['rocky', 'ice'].includes(body?.kind) ||
    !canLive(state, body.id) ||
    lifeYears(state, body.id) >= 18 ||
    !(state.moon_orbits?.find(([id]) => id === body.id) ||
      state.orbits.find(([id]) => id === body.id))?.[1].habitable;
  // The way down to a chosen world takes the place of the general hint.
  $('scene-stand').hidden = !ground;
  $('scene-hint').hidden = Boolean(ground) && renderer?.inputMode !== 'place';
  if (ground) $('scene-stand').textContent = `Stand on ${label(body.id).replace(/^The /, 'the ')}`;
  $('follow-body').disabled = !body;
  $('show-orbit').disabled = !body || body.id === 0;
  $('nudge-controls').hidden = !body || body.id === 0 || !state?.burns_available;
  if (body && body.id !== 0)
    $('nudge-controls').querySelector('p').textContent =
      isDefense(contract) || isProbe(body.id)
        ? `${plural(Math.floor(state.status.remaining + 1e-6), 'burn')} left${isWatch(contract) ? ', and one more every 2 years' : ''}. ${matchMedia('(hover: none)').matches ? 'Tap one to see where it leads, and again to burn.' : 'Point at one to see where it leads.'}`
        : `Adjust orbit around ${state.moon_orbits?.some(([id]) => id === body.id) ? label(body.parent) : starName(state).toLowerCase()} · 1 matter per burn. Boost follows the orbital direction; strength is a fraction of circular speed around this host.`;
  bodyInspector.update(state, body);
  if (body) $('inspect-body').value = String(body.id);
}
function updateMoonRegion(body = state?.bodies.find((b) => b.id === selectedBody)) {
  if (!body || body.id === 0) return;
  const mass = Number($('moon-mass').value),
    distance = Number($('moon-distance').value),
    region = moonRegion(
      body,
      state.orbits.find(([id]) => id === body.id)?.[1],
      state.bodies[0].mass,
      mass,
    );
  $('moon-mass').max = String(Math.min(10, (body.mass / 3.003e-6) * 0.1));
  $('add-moon').disabled =
    !region.available ||
    distance < region.min ||
    distance > region.max ||
    mass > state.status.remaining;
  const crowded = laneGap(distance, moonLanes(state, body.id)) < 0.1;
  if (renderer)
    renderer.moonDraft =
      $('add-moon').disabled || !$('moon-tools').open || state.status.completed
        ? null
        : {
            host: body.id,
            distance,
            angle: (Number($('moon-angle').value) * Math.PI) / 180,
            direction: Number($('moon-direction').value),
            crowded,
          };
  $('moon-guidance').textContent = crowded
    ? 'Another moon already travels here, and the two would meet. Choose a distance well apart from it.'
    : region.available
      ? `${label(body.id)}. For this mass, start between ${region.min.toFixed(4)} and ${region.max.toFixed(4)} AU. Space moons apart; all bodies can perturb them.`
      : 'This mass or host orbit has no supported starting region. Try a lighter moon or a calmer, more distant host.';
}
$('moon-mass').oninput = () => updateMoonRegion();
$('moon-distance').oninput = () => updateMoonRegion();
$('moon-tools').ontoggle = () => !$('moon-tools').hidden && updateMoonRegion();
$('moon-angle').oninput = () => updateMoonRegion();
$('moon-direction').onchange = () => updateMoonRegion();
function selectBody(id, reveal = false) {
  selectedBody = id;
  if (state?.bodies.length > 256)
    send('inspect', { body: id }).catch((error) => toast(error.message));
  if (renderer) renderer.selected = id;
  inspect();
  if (reveal) {
    setPlacement(false);
    document.querySelector('.mobile-tabs [data-panel="sculpt"]').click();
    const panel = document.querySelector('.sculpt-panel');
    panel.scrollTop +=
      $('inspector').getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
  }
}
$('inspect-body').onchange = () => selectBody(Number($('inspect-body').value));
for (const button of document.querySelectorAll('[data-nudge]'))
  button.onclick = () => {
    const command = { type: 'nudge', id: selectedBody, tangential: 0, radial: 0 };
    command[button.dataset.nudge] = Number(button.dataset.amount);
    action('command', { command });
  };
const distanceFromStar = (body, { bodies: [star] }) =>
  Math.hypot(body.pos.x - star.pos.x, body.pos.y - star.pos.y);
const plural = (count, one, many = one + 's') => `${count} ${count === 1 ? one : many}`;
let lastUI = 0,
  lastEventSignature = '',
  lastObjectives = '',
  goalsMet = 0,
  objectivesRun = null;
function renderState(next, forcePresent = false) {
  if (
    !state ||
    next.generation !== state.generation ||
    next.speed !== state.speed ||
    next.playing !== state.playing ||
    next.tick < state.tick
  )
    frameLoop.frameMeter.reset(performance.now(), next.tick);
  if (next.generation !== state?.generation || next.bodies.length !== state.bodies.length)
    nameSystem(next);
  faceSystem(next);
  if (giveNames(next.names)) inspectorIds = '';
  const present = forcePresent || shouldPresent(state, next, lastUI, performance.now());
  if (state && next.speed !== state.speed) devicePanel.stop('playback speed changed');
  if (next.generation !== state?.generation) {
    frameLoop.frameMeter.reset(performance.now(), next.tick);
    setPlacement(false);
    victory.hide();
  }
  const changedMission =
    next.config.mission !== mission || (next.config.contract ?? null) !== contract;
  if (changedMission) {
    mission = next.config.mission;
    contract = next.config.contract ?? null;
    awardedThisRun = false;
  }
  showStarAge(next);
  $('star-mass').value = String(next.config.star_mass);
  if (document.activeElement !== $('seed')) $('seed').value = String(next.config.seed);
  $('system-label').textContent = `EXPERIMENT ${String(next.config.seed).padStart(4, '0')}`;
  if (!next.bodies.some((body) => body.id === selectedBody))
    selectedBody = next.bodies[0]?.id ?? null;
  state = next;
  sound.playing = next.playing;
  sound.key = starKey(next.config.star_mass, isDark(next)) + lookKey(lookOf(next.config));
  sound.pulsar = isPulsar(next);
  sound.rich = next.bodies.length >= 5;
  sound.life = Math.max(0, ...(next.life || []).map(({ id }) => lifeStage(lifeYears(next, id))));
  for (const rung of orbitChimes.update(next))
    if (sound.chimes) sound.chime({ ...rung, level: next.speed > 1 ? 0.5 : 0.8 });
  if (changedMission) setMissionUI();
  renderer?.setState(next);
  // Others already circle some stars before the first launch; it is aimed the same way.
  if (renderer)
    renderer.untouched =
      !next.tick &&
      Boolean(next.mission_definition) &&
      next.status.remaining === next.mission_definition.budget &&
      !isDefense(contract);
  $('universe').dataset.tick = String(next.tick);
  $('universe').dataset.playing = String(next.playing);
  if (!present) return;
  lastUI = performance.now();
  notebookPanel.updateHistory();
  scrub?.update(next);
  const s = next.status,
    m = next.mission_definition || missions[mission] || null;
  for (const tool of s.tools) {
    const option = [...$('kind').options].find((option) => option.value === tool.kind);
    if (option) option.disabled = !tool.unlocked;
    // Companion stars belong to the sandbox; challenges never unlock them.
    if (option && tool.kind === 'dwarf') option.hidden = !tool.unlocked;
  }
  // A challenge that only offers debris should not leave debris selected afterwards.
  if ($('kind').selectedOptions[0]?.disabled || $('kind').value === substituteKind) {
    const first = [...$('kind').options].find((o) => !o.disabled);
    if (first && first.value !== $('kind').value) {
      substituteKind = first.value === 'rocky' ? null : first.value;
      $('kind').value = first.value;
      $('body-mass').value = String(START_MASS[first.value]);
    }
  }
  updateDraft();
  updateDisk();
  for (const button of document.querySelectorAll('[data-nudge]'))
    button.disabled = s.remaining < 1 || s.actions_remaining === 0;
  const objectives = JSON.stringify(s.objectives);
  if (objectives !== lastObjectives) {
    lastObjectives = objectives;
    const met = s.objectives.filter((goal) => goal && goal.current >= goal.target).length;
    if (met > goalsMet && objectivesRun === next.generation) sound.event('objective');
    goalsMet = met;
    objectivesRun = next.generation;
    $('objectives').replaceChildren();
    for (const goal of s.objectives.filter(Boolean)) {
      const li = document.createElement('li'),
        label = document.createElement('span'),
        value = document.createElement('strong');
      label.textContent = named(goal.label);
      value.textContent = `${goal.current} / ${goal.target}`;
      li.classList.toggle('met', goal.current >= goal.target);
      li.append(label, value);
      $('objectives').append(li);
    }
  }
  // Going back before the win makes the next one count again.
  if (!s.completed && !next.reviewing) awardedThisRun = false;
  if (s.completed && m && !awardedThisRun && !next.reviewing) {
    awardedThisRun = true;
    const earned =
      next.assessment?.mastery.filter((goal) => goal.earned).map((goal) => goal.code) || [];
    const last = mission === missions.length - 1,
      completedBefore = profile.completed.length;
    const before =
      contract !== null
        ? contractMedals(profile, contract)
        : (profile.mastery || [])
            .filter((code) => code.startsWith(`${mission}:`))
            .map((code) => code.split(':')[1]);
    profile =
      contract !== null
        ? canContract(profile, contract)
          ? awardContract(profile, contract, earned)
          : profile
        : award(profile, mission, earned);
    const opened =
      contract === null &&
      completedBefore < CONTRACT_UNLOCK &&
      profile.completed.length >= CONTRACT_UNLOCK;
    if (!writeProfile(storage, profile))
      toast(
        'Discovery earned. Device storage is unavailable, so progress will last for this session.',
      );
    const result = {
      heading: isExodus(contract)
        ? 'THE SHIPS ARE AWAY'
        : isTour(contract)
          ? 'EVERY POSTCARD SENT'
          : isBreakaway(contract)
            ? 'THE PROBE IS FREE'
            : isDefense(contract)
              ? 'GARDEN SAVED'
              : contract !== null
                ? 'CONTRACT FULFILLED'
                : 'DISCOVERY MADE',
      name: m.name,
      reward:
        contract !== null
          ? isDaily(contract) || !hasNext(contract)
            ? m.unlock
            : `${m.unlock} is ready`
          : last
            ? 'Every discovery is yours. Keeper of the cosmos.'
            : `Discovered: ${m.unlock}${opened ? '. Contracts and rescues are open under Challenges' : ''}`,
      nextLabel:
        contract !== null
          ? !hasNext(contract)
            ? 'More contracts'
            : isExodus(contract)
              ? 'Next exodus'
              : isTour(contract)
                ? 'Next tour'
                : isBreakaway(contract)
                  ? 'Next breakaway'
                  : isRescue(contract)
                    ? 'Next rescue'
                    : 'Next contract'
          : last
            ? 'Explore the sandbox'
            : 'Next challenge',
      assessment: next.assessment,
      before,
      album: isTour(contract) ? tour.finish(next) : [],
    };
    // The last act of an exodus plays out before the card covers it.
    if (isExodus(contract) && renderer && !renderer.reduceMotion) {
      const run = next.generation;
      renderer.depart(1);
      setTimeout(() => state.generation === run && victory.show(result), 3200);
    } else victory.show(result);
  }
  // A watch ends when its world is struck; the years it stood are the score.
  if (isWatch(contract) && !next.busy && !s.completed) {
    const over = !next.bodies.some((b) => b.id === 1 && b.mergers === 0);
    if (over && watchRun === `${next.generation}:standing`) {
      send('play', { value: false }).catch(() => {});
      const best = profile.records?.watch || 0,
        years = Math.floor(s.held_years);
      victory.show({
        heading: 'THE WATCH IS OVER',
        name: `${label(1)} stood for ${plural(years, 'year')}`,
        reward:
          years >= best
            ? 'Nobody here has kept the lights on longer.'
            : `Your longest watch is ${plural(best, 'year')}.`,
        nextLabel: 'Watch again',
        again: true,
        assessment: null,
        before: [],
      });
    }
    watchRun = `${next.generation}:${over ? 'over' : 'standing'}`;
  }
  $('playback-note').textContent = next.busy
    ? 'Rebuilding experiment…'
    : `${plural(next.bodies.length, 'body', 'bodies')} · ${s.moons} bound moon${s.moons === 1 ? '' : 's'}${s.formed ? ` · ${plural(s.formed, 'world')} formed from debris` : ''}`;
  updateResonanceReadings(next);
  fieldGuide.observe(next);
  fieldGuide.label();
  ideaCard.show(!next.mission_definition && mission === null && contract === null);
  $('next-mission').hidden = !s.completed || !m;
  $('next-mission').textContent =
    contract !== null
      ? 'More contracts'
      : mission === missions.length - 1
        ? 'Explore the sandbox'
        : 'Next challenge';
  $('collection').textContent =
    `${profile.completed.length} / ${missions.length} discoveries${profile.mastery?.length ? ` · ${profile.mastery.length} medals` : ''}`;
  $('time-speed').value = String(next.speed);
  $('sim-years').textContent = s.years.toFixed(2);
  $('matter').textContent = s.remaining.toLocaleString(undefined, { maximumFractionDigits: 2 });
  for (const [id, count, one] of [
    ['planet-count', s.planets, 'world'],
    ['calm-count', s.calm, 'calm orbit'],
    ['habitable-count', s.habitable, 'potential garden'],
  ])
    $(id).nextElementSibling.textContent = count === 1 ? one : one + 's';
  $('undo').disabled = !next.observation_stamp?.[1];
  $('planet-count').textContent = String(s.planets);
  $('calm-count').textContent = String(s.calm);
  $('habitable-count').textContent = String(s.habitable);
  $('goal-progress').value = s.progress;
  $('goal-time').textContent = m
    ? m.hold_years
      ? `${s.held_years.toFixed(1)} / ${m.hold_years} yr`
      : s.completed
        ? 'Complete'
        : 'Discovery'
    : 'Free play';
  $('goal-state').textContent = goalMessage(s, mission, next.bodies.length, next);
  tour?.update(next);
  breakaway?.update(next);
  const rescue = course?.message(next) || tour?.message(next) || breakaway?.message(next);
  if (rescue) $('goal-state').textContent = rescue;
  if ([4, 6, 8].includes(mission) && !s.exhausted && next.assessment)
    $('goal-state').textContent = named(next.assessment.message);
  // When the advice is to undo, the button for it stands out.
  $('undo').classList.toggle('advised', $('goal-state').textContent.includes(' Undo, then'));
  if (m)
    $('scene-coach').textContent =
      `${s.held_years > 0 && !s.completed ? `${s.held_years.toFixed(1)} / ${m.hold_years} yr · ` : ''}${$('goal-state').textContent}`;
  challengeGuide.update(next);
  generatorControls.update();
  $('goal-label').textContent = m
    ? m.hold_years
      ? 'Maintain conditions'
      : 'Make a discovery'
    : 'Open exploration';
  $('goal-progress').hidden = !m;
  $('outcome-totals').textContent = [
    [s.collisions, 'merger'],
    [s.grazes || 0, 'graze'],
    [s.disruptions || 0, 'disruption'],
    [s.ejections, 'escape'],
    [s.absorbed, 'stellar impact'],
  ]
    .map(([count, name]) => `${count} ${name}${count === 1 ? '' : 's'}`)
    .join(' · ');
  playback.observe(next);
  $('play').disabled = !ready || (!next.busy && (restoring || s.exhausted));
  for (const id of ['step', 'rewind', 'sandbox', 'campaign', 'clear', 'generate'])
    $(id).disabled = restoring;
  document.querySelector('.sculpt-panel').inert = restoring;
  document.querySelector('.mission-panel').inert = restoring;
  const eventSignature = JSON.stringify(next.events);
  if (eventCursor.generation !== next.generation) headline.clear();
  const freshEvents = eventCursor.consume(next.generation, next.events);
  headline.hear(freshEvents, next.bodies, performance.now());
  again?.hear(freshEvents, next);
  if (renderer?.ghostsSeen && !ghostsExplained) {
    ghostsExplained = true;
    toast('The faint rings show where each world was last time.');
  }
  const line = headline.read(performance.now());
  $('headline').hidden = !line;
  if (line && $('headline').textContent !== line) {
    $('headline').textContent = line;
    // News is told where a note may still hang; one that has had its moment makes room.
    if (performance.now() - toastAt > 1200) $('toast').hidden = true;
  }
  $('system-title').textContent = s.completed
    ? 'A little order, from the unknown.'
    : next.bodies.length > 1
      ? 'Gravity has the pen now.'
      : 'A beginning, in starlight.';
  for (const event of freshEvents) {
    sound.event(cueOf(event, next.bodies), event.impact);
    const body = event.kind === 'placed' && next.bodies.find((b) => b.id === event.body);
    if (body) sound.chime({ kind: body.kind, distance: distanceFromStar(body, next) });
  }
  if (eventSignature !== lastEventSignature) {
    lastEventSignature = eventSignature;
    $('events').replaceChildren();
    if (!next.events.length) {
      const li = document.createElement('li');
      li.textContent = 'Your star is waiting.';
      $('events').append(li);
    }
    for (const event of [...next.events].reverse().slice(0, 5)) {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.className = 'journal-event';
      button.textContent = `${(event.tick / 512).toFixed(2)} yr · ${tell(event)}`;
      button.onclick = () => {
        renderer?.focusEvent(event);
        selectedBody = event.body;
        inspect();
        if (!state.bodies.some((b) => b.id === event.body))
          toast(
            `Event location at year ${(event.tick / 512).toFixed(2)}. Drag the time slider back to see it.`,
          );
      };
      li.append(button);
      $('events').append(li);
    }
  }
  inspect();
}
const onWorkerMessage = async ({ data }) => {
  try {
    if (data.type === 'state' && data.frame) data = bodyFrames.decode(data);
    await handleWorkerMessage(data);
  } catch (error) {
    // A display failure must not hold back the reply a request is awaiting.
    console.error(error);
  } finally {
    if (!channel.receive(data) && data.type === 'error') toast(data.message);
    if (data.type === 'state' && data.id === undefined) worker.postMessage({ type: 'seen' });
  }
};
// Once everything runs, keep a copy of this build for the times without a network.
async function keepOffline() {
  try {
    await navigator.serviceWorker?.register('./offline.js');
    (await navigator.serviceWorker?.ready)?.active?.postMessage('keep');
  } catch (error) {
    console.info('No copy for offline play:', error.message);
  }
}
async function handleWorkerMessage(data) {
  if (data.type === 'ready') {
    clearTimeout(startupTimer);
    missions = data.missions;
    launchSpeed = data.launchSpeed;
    ready = true;
    if (renderer) $('loading').hidden = true;
    document.body.dataset.ready = 'true';
    let restored = false,
      restoreFailed = false;
    for (const replay of savedExperiments(storage)) {
      try {
        const data = parseReplay(replay);
        if (data.config.mission !== null && !canPlay(profile, data.config.mission)) continue;
        if (data.config.contract != null && !canContract(profile, data.config.contract)) continue;
        await send('reset', { config: data.config });
        await send('import', { replay, restore_session: true });
        toast(
          restoreFailed
            ? 'The latest save could not be restored. Your backup is open, paused.'
            : 'Your experiment is restored, paused.',
        );
        restored = true;
        break;
      } catch {
        if (cancelRestore) {
          cancelledRestoreState = state;
          $('save-status').textContent = 'Previous experiment saved · reload to resume';
          toast('Replay cancelled. Reload to restore your save, or start sculpting here.');
          break;
        }
        restoreFailed = true;
      }
    }
    if (!restored && !cancelRestore) {
      await reset(nextMission(profile));
      if (restoreFailed) {
        cancelledRestoreState = state;
        $('save-status').textContent = 'Restore failed · previous save kept';
        toast('The saved experiment could not be restored. This is a fresh session.');
      }
    }
    restoring = false;
    if (state) renderState(state, true);
    await autosave();
    await openShared();
    void keepOffline();
  } else if (data.type === 'state') {
    renderState(data);
  } else if (data.type === 'fatal') {
    workerFailed(data.message);
  } else if (data.type === 'progress')
    $('playback-note').textContent =
      `Rebuilding experiment · ${(data.tick / 512).toFixed(1)} / ${(data.end_tick / 512).toFixed(1)} years`;
}
// Before the worker reports ready, any error is a startup failure. Afterwards
// the worker is still alive and the experiment is intact, so keep the session.
const onWorkerError = (event) => {
  if (!ready) return workerFailed('The simulation could not start. Reload to try again.');
  event?.preventDefault?.();
  recover(
    `The simulation reported an error: ${event?.message || 'unexpected failure'}. Your experiment is autosaved. Reload to recover it, or keep going if the system still responds.`,
  );
};
const onWorkerMessageError = () => toast('A simulation message could not be decoded.');
function listen() {
  worker.onmessage = onWorkerMessage;
  worker.onerror = onWorkerError;
  worker.onmessageerror = onWorkerMessageError;
}
if (worker && !boot.early) listen();
else if (worker)
  // Take over from boot.js once this module has finished evaluating: until
  // then its buffer keeps collecting, so events stay in the order they came.
  setTimeout(() => {
    listen();
    const handlers = {
      message: onWorkerMessage,
      error: onWorkerError,
      messageerror: onWorkerMessageError,
    };
    const deliver = (event) => handlers[event.type](event);
    boot.early.splice(0).forEach(deliver);
    // Anything still addressed to boot.js's buffer goes straight through.
    boot.early.push = deliver;
  });
let confirming = false;
async function confirmReset(callback, onCancel = () => {}) {
  if (confirming) return;
  // An untouched run holds nothing to lose: its seed and mission rebuild it.
  const untouched = !state?.observation_stamp?.[1] && (!state?.tick || !isSandbox(state.config));
  if (untouched || state.bodies.length === 1) {
    try {
      await callback();
    } catch (error) {
      toast(error.message);
    }
    return;
  }
  confirming = true;
  const wasPlaying = state.playing,
    generation = state.generation;
  try {
    if (wasPlaying) await send('play', { value: false });
    const dialog = $('confirm-dialog');
    let accepted = false;
    dialog.onclose = () => {
      confirming = false;
      if (!accepted) {
        onCancel();
        if (wasPlaying && state?.generation === generation && !document.hidden)
          action('play', { value: true });
      }
    };
    $('confirm-ok').onclick = async () => {
      accepted = true;
      dialog.close();
      try {
        await callback();
      } catch (error) {
        toast(error.message);
      }
    };
    dialog.showModal();
  } catch (error) {
    confirming = false;
    toast(error.message);
  }
}
async function saveSnapshot() {
  if (!ready || !state || restoring || state.busy) return;
  if (cancelledRestoreState) {
    // A periodic save of the empty startup world would erase the replay just cancelled.
    const previous = cancelledRestoreState;
    if (
      state.generation === previous.generation &&
      state.tick === previous.tick &&
      state.observation_stamp[1] === previous.observation_stamp[1]
    )
      return;
    cancelledRestoreState = null;
  }
  const epoch = saveEpoch;
  try {
    const { replay, snapshot_saved } = await send('autosave');
    if (epoch === saveEpoch && !restoring && !state?.busy)
      $('save-status').textContent = saveExperiment(storage, replay)
        ? snapshot_saved
          ? 'Saved on this device'
          : 'Replay saved on this device'
        : 'Saving unavailable · export to keep';
  } catch {
    $('save-status').textContent = 'Save pending';
  }
}
const saveTask = new CoalescedTask(saveSnapshot);
function autosave() {
  return saveTask.run();
}
setInterval(autosave, 3000);
function download(content, name) {
  saveFile(new Blob([content], { type: 'application/json' }), name);
}
function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function share(text = null) {
  try {
    const { replay } = await send('export'),
      link = await shareLink(replay, location.href);
    // Phones offer their own share sheet; elsewhere the link goes to the clipboard.
    if (matchMedia('(pointer: coarse)').matches && navigator.share) {
      await navigator.share({ title: 'Celestial Sculptor', ...(text && { text }), url: link });
      return;
    }
    try {
      await navigator.clipboard.writeText(text ? `${text}\n${link}` : link);
      toast(
        `${text ? 'Result and link' : 'Link'} copied. It reopens this system at year ${state.status.years.toFixed(1)}.`,
      );
    } catch {
      history.replaceState(null, '', link);
      toast('The link is in the address bar, ready to copy.');
    }
  } catch (error) {
    if (error.name !== 'AbortError') toast(error.message);
  }
}
$('share').onclick = () => share();
// A shared system opens paused. Whatever was here first goes to the notebook.
async function openShared() {
  if (!location.hash.startsWith('#system=')) return;
  const hash = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const replay = await sharedReplay(hash),
      original = await send('original');
    if (state.observation_stamp?.[1])
      notebookEntries = preserveOriginal(
        storage,
        notebookEntries,
        original.replay,
        original.snapshot,
      );
    saveEpoch++;
    await send('import', { replay });
    renderer?.trails.clear();
    renderer?.fit();
    await autosave();
    toast('A shared system, paused. Press Run to continue it, or Rewind to watch from the start.');
  } catch (error) {
    toast(error.message);
  }
}
addEventListener('hashchange', () => ready && void openShared());
$('export').onclick = async () => {
  try {
    const { replay } = await send('export');
    download(replay, 'celestial-experiment.json');
  } catch (error) {
    toast(error.message);
  }
};
$('backup').onclick = async () => {
  try {
    const { replay } = await send('export');
    download(archiveExperiment(replay, profile), 'celestial-backup.json');
  } catch (error) {
    toast(error.message);
  }
};
$('import').onclick = () => $('import-file').click();
$('import-file').onchange = async () => {
  const file = $('import-file').files[0];
  $('import-file').value = '';
  if (!file) return;
  try {
    if (file.size > 600_000) throw new Error('Choose an experiment or backup smaller than 600 KB.');
    const archive = parseArchive(await file.text()),
      replay = archive.replay,
      data = parseReplay(replay);
    const merged = normalizeProfile({
      version: 1,
      completed: [...profile.completed, ...(archive.profile?.completed || [])],
      mastery: [...(profile.mastery || []), ...(archive.profile?.mastery || [])],
      contracts: mergeContracts(profile.contracts, archive.profile?.contracts),
      seen: [...(profile.seen || []), ...(archive.profile?.seen || [])],
    });
    if (data.config.mission !== null && !canPlay(merged, data.config.mission))
      throw new Error('Complete earlier challenges before importing this challenge.');
    if (data.config.contract != null && !canContract(merged, data.config.contract))
      throw new Error('Unlock this contract before importing it.');
    confirmReset(async () => {
      try {
        saveEpoch++;
        await send('import', { replay });
        profile = merged;
        if (state.status.completed && mission !== null)
          profile = award(
            profile,
            mission,
            state.assessment?.mastery.filter((goal) => goal.earned).map((goal) => goal.code) || [],
          );
        writeProfile(storage, profile);
        renderState(state);
        renderer?.trails.clear();
        await autosave();
        toast('Experiment imported, paused.');
      } catch (error) {
        toast(error.message);
      }
    });
  } catch (error) {
    toast(error.message);
  }
};
$('confirm-cancel').onclick = () => $('confirm-dialog').close();
$('sandbox').onclick = () => confirmReset(() => reset(null, { leave: true }));
const advance = () => {
  if (contract === null) return reset(mission === missions.length - 1 ? null : mission + 1);
  if (!hasNext(contract)) return $('campaign').click();
  return reset(null, { contract: contract + 1 });
};
$('next-mission').onclick = advance;
const victory = installVictory(
  { $ },
  {
    next: advance,
    retry: () => reset(),
    share: () => {
      const title = contract === null ? '' : `${contractTitle(contract)} · `;
      return share(
        resultText(
          title + state.mission_definition.name,
          state.assessment,
          isWatch(contract) ? { years: state.status.held_years } : state.status,
        ),
      );
    },
  },
);
$('clear').onclick = () => confirmReset(() => reset());
$('star-mass').onchange = () => {
  const star_mass = Number($('star-mass').value);
  confirmReset(
    () => reset(mission, { star_mass }),
    () => {
      $('star-mass').value = String(state.config.star_mass);
    },
  );
};
// A name given here goes into the record, so saves, links and branches keep it.
$('name-form').onsubmit = (event) => {
  event.preventDefault();
  const name = cleanName($('world-name').value);
  if (name === null) return toast('Use up to 20 letters, digits, spaces, hyphens or apostrophes.');
  if (name === label(selectedBody)) return;
  void action('command', { command: { type: 'rename', id: selectedBody, name } });
};
$('first-name').onclick = () =>
  action('command', { command: { type: 'rename', id: selectedBody, name: '' } });
$('settle').onclick = () =>
  action('command', { command: { type: 'settle', id: selectedBody, years: 18 } });
$('age-star').onclick = () => action('command', { command: { type: 'age_star' } });
$('collapse-star').onclick = () => action('command', { command: { type: 'collapse' } });
$('explode-star').onclick = () => action('command', { command: { type: 'explode' } });
function showStarAge({ star_age, mission_definition, config }) {
  const open = !mission_definition && config.mission === null && !config.contract;
  $('age-star').hidden = $('age-note').hidden = !open;
  $('collapse-star').hidden = $('collapse-note').hidden = !open || star_age?.stage === 'hole';
  $('explode-star').hidden = $('explode-note').hidden =
    !open || ['hole', 'pulsar'].includes(star_age?.stage);
  $('age-star').disabled = Boolean(star_age);
  $('age-star').textContent = agingLabel(star_age);
}
$('seed').onchange = () => {
  try {
    const seed = parseSeed($('seed').value);
    confirmReset(
      () => reset(mission, { seed }),
      () => {
        $('seed').value = String(state.config.seed);
      },
    );
  } catch (error) {
    toast(error.message);
    $('seed').value = String(state?.config.seed ?? 42);
  }
};
function launchCommand() {
  return launchCommandFor(launchVector());
}
let warnedSpot = null;
$('launch-form').onsubmit = (event) => {
  event.preventDefault();
  if (!ready) return;
  const d = renderer?.draft,
    there = d && !isTour(contract) && occupant(state, d),
    spot = there && `${state.generation}:${state.tick}:${there.id}`;
  // Two worlds in one place become one at once, which is rarely what was meant.
  if (there && spot !== warnedSpot) {
    warnedSpot = spot;
    setPlacement(true, true);
    toast(
      `${label(there.id)} is right here. Move the new world first, or press again to let them merge.`,
    );
    return;
  }
  send('command', { command: launchCommand() })
    .then(() => setPlacement(false))
    .catch((error) => toast(error.message));
};
$('seed-belt').onclick = () =>
  action('command', { command: { type: 'seed_belt', radius: Number($('radius').value) } });
function diskDraft() {
  return diskCommand({
    radius: $('disk-radius').value,
    spread: $('disk-width').value,
    count: $('disk-count').value,
    disorder: $('disk-disorder').value,
  });
}
function updateDisk() {
  $('disk-disorder-value').textContent = $('disk-disorder').value + '%';
  try {
    const command = diskDraft(),
      issue = diskIssue(command, state?.status);
    $('seed-disk').disabled = !ready || Boolean(issue);
    $('disk-summary').textContent =
      issue ||
      `${command.count} fragments · ${(command.radius - command.spread / 2).toFixed(2)}–${(command.radius + command.spread / 2).toFixed(2)} AU`;
  } catch (error) {
    $('seed-disk').disabled = true;
    $('disk-summary').textContent = error.message;
  }
}
for (const id of ['disk-radius', 'disk-width', 'disk-count', 'disk-disorder'])
  $(id).oninput = updateDisk;
$('disk-form').onsubmit = (event) => {
  event.preventDefault();
  try {
    send('command', { command: diskDraft() })
      .then(() => toast('Debris placed. Run the system to watch it evolve.'))
      .catch((error) => toast(error.message));
  } catch (error) {
    toast(error.message);
  }
};
$('kind').addEventListener('change', () => {
  $('body-mass').value = String(START_MASS[$('kind').value]);
  updateDraft();
});
for (const id of ['kind', 'radius', 'speed', 'angle', 'pitch', 'body-mass', 'orbit-direction'])
  $(id).addEventListener('input', updateDraft);
for (const id of ['radius', 'speed'])
  $(id + '-range').oninput = () => {
    $(id).value = $(id + '-range').value;
    updateDraft();
    if (id === 'radius') sound.preview($('kind').value, Number($('radius').value));
  };
$('play').onclick = () => {
  // What was said before is answered, and the first thing to happen may want its place.
  $('toast').hidden = true;
  if (restoring && state?.busy) cancelRestore = true;
  return send('play', { value: state?.busy ? false : !playback.playing }).catch((error) =>
    toast(error.message),
  );
};
$('step').onclick = () => action('step');
$('rewind').onclick = () => action('rewind');
$('undo').onclick = () => action('undo').then(() => renderer?.trails.clear());
$('time-speed').onchange = () => action('speed', { value: Number($('time-speed').value) });
$('view').onclick = () => {
  if (renderer) {
    renderer.tilt = renderer.tilt === 1 ? 0.62 : 1;
    $('view').textContent = renderer.tilt === 1 ? 'Tilt view' : 'Top view';
  }
};
$('display').onclick = () => $('display-dialog').showModal();
$('close-display').onclick = () => $('display-dialog').close();
for (const [id, key] of [
  ['show-grid', 'showGrid'],
  ['show-trails', 'showTrails'],
  ['show-preview', 'showPreview'],
  ['show-ghost', 'showGhost'],
  ['reduce-motion', 'reduceMotion'],
]) {
  $(id).checked = viewSettings[key];
  if (renderer) renderer[key] = viewSettings[key];
  $(id).onchange = () => {
    devicePanel.stop('display settings changed');
    if (key === 'reduceMotion') viewSettings.reduceMotionPinned = true;
    viewSettings[key] = $(id).checked;
    if (renderer) renderer[key] = viewSettings[key];
    writeViewSettings(storage, viewSettings);
  };
}
$('orbit-chimes').checked = viewSettings.chimes;
$('orbit-chimes').onchange = () => {
  sound.chimes = viewSettings.chimes = $('orbit-chimes').checked;
  writeViewSettings(storage, viewSettings);
};
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => {
  if (viewSettings.reduceMotionPinned) return;
  viewSettings.reduceMotion = event.matches;
  $('reduce-motion').checked = event.matches;
  if (renderer) renderer.reduceMotion = event.matches;
});
$('render-quality').value = String(viewSettings.maxDpr);
if (renderer) renderer.maxDpr = viewSettings.maxDpr;
$('render-quality').onchange = () => {
  devicePanel.stop('rendering quality changed');
  viewSettings.maxDpr = Number($('render-quality').value);
  if (renderer) renderer.maxDpr = viewSettings.maxDpr;
  writeViewSettings(storage, viewSettings);
};
$('reset-view').onclick = () => {
  if (renderer) {
    renderer.follow = null;
    renderer.cameraTo(state?.bodies[0].pos || { x: 0, y: 0 }, 3.5);
    renderer.tilt = 0.62;
    $('view').textContent = 'Top view';
  }
};
function setPlacement(enabled, reveal = false) {
  if (renderer) {
    renderer.inputMode = enabled ? 'place' : 'navigate';
    if (enabled && reveal && renderer.draft && state) {
      const d = renderer.draft,
        star = state.bodies[0],
        point = renderer.toScreen(
          star.pos.x + d.radius * Math.cos(d.angle),
          star.pos.y + d.radius * Math.sin(d.angle),
        ),
        canvas = $('universe');
      if (draftOutsideView(point, canvas.clientWidth, canvas.clientHeight)) {
        renderer.follow = null;
        renderer.cameraTo(
          star.pos,
          draftZoom(d, canvas.clientWidth, canvas.clientHeight, renderer.tilt, renderer.zoom),
        );
      }
    }
  }
  updateDraft();
  $('place-mode').setAttribute('aria-pressed', String(enabled));
  $('place-mode').classList.toggle('active', enabled);
  $('scene-hint').textContent = enabled
    ? isTour(contract)
      ? 'Drag the arrow to aim · Run to let the worlds move · Launch when they line up'
      : 'Drag the world to move it, the arrow to aim · Place world to launch'
    : 'Drag to pan · Pinch to zoom · Tap a body for statistics';
}
$('place-mode').onclick = () => {
  const enabled = renderer?.inputMode !== 'place';
  setPlacement(enabled, true);
  if (enabled) {
    document.querySelector('.mobile-tabs [data-panel="sculpt"]').click();
    const panel = document.querySelector('.sculpt-panel');
    panel.scrollTop = 0;
    updateDraft();
  }
};
$('moon-form').onsubmit = (event) => {
  event.preventDefault();
  send('command', {
    command: {
      type: 'launch_moon',
      parent: selectedBody,
      kind: $('moon-kind').value,
      mass: Number($('moon-mass').value),
      distance: Number($('moon-distance').value),
      angle: (Number($('moon-angle').value) * Math.PI) / 180,
      speed: (Number($('moon-direction').value) * Number($('moon-speed').value)) / 100,
    },
  })
    .then(() => {
      renderer?.focus(selectedBody);
      toast('Moon placed. Every body contributes to its orbit.');
    })
    .catch((error) => toast(error.message));
};
for (const [id, direction] of [
  ['spin-forward', 1],
  ['spin-reverse', -1],
])
  $(id).onclick = () => {
    try {
      action('command', {
        command: {
          type: 'spin',
          id: selectedBody,
          rate: spinRate($('spin-rate').value, direction),
        },
      });
    } catch (error) {
      toast(error.message);
    }
  };
$('spin-stop').onclick = () =>
  action('command', { command: { type: 'spin', id: selectedBody, rate: 0 } });
$('fit-view').onclick = () => renderer?.fit();
$('follow-body').onclick = () => renderer?.focus(selectedBody);
$('show-orbit').onclick = () => {
  if (renderer) renderer.selected = selectedBody;
  toast('Blue: current orbit. Amber: the strongest neighboring gravitational pull.');
};
const zoomBy = (factor) => {
  if (!renderer) return;
  renderer.steered = true;
  renderer.cameraTo(renderer.center, clampZoom(renderer.zoom * factor));
};
$('zoom-in').onclick = () => {
  zoomBy(0.8);
};
$('zoom-out').onclick = () => {
  zoomBy(1 / 0.8);
};
for (const button of document.querySelectorAll('[data-panel]'))
  if (button.tagName === 'BUTTON')
    button.onclick = () => {
      const panel = document.querySelector('.sculpt-panel'),
        before = document.body.dataset.panel;
      document.body.dataset.panel = button.dataset.panel;
      // Observing scrolls this shared panel down; sculpting starts at its top.
      if (button.dataset.panel === 'sculpt' && before === 'observe') panel.scrollTop = 0;
      if (button.dataset.panel === 'observe') {
        $('analysis-tools').open = true;
        panel.scrollTop +=
          $('analysis-tools').getBoundingClientRect().top - panel.getBoundingClientRect().top - 8;
      }
      for (const other of document.querySelectorAll('.mobile-tabs button')) {
        other.classList.toggle('active', other === button);
        other.setAttribute('aria-pressed', String(other === button));
      }
    };
new ResizeObserver(() => {
  const goal = $('scene-goal'),
    more = Math.max(0, goal.offsetHeight - (parseFloat(getComputedStyle(goal).lineHeight) || 17));
  document.body.style.setProperty('--more-goal', `${Math.round(more)}px`);
}).observe($('scene-goal'));
$('scene-brief').onclick = () =>
  document.querySelector('.mobile-tabs [data-panel="mission"]')?.click();
$('help').onclick = () => $('help-dialog').showModal();
for (const button of document.querySelectorAll('.dialog-close'))
  button.onclick = () => $('help-dialog').close();
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ready) {
    if (playback.playing) action('play', { value: false });
    autosave();
  }
});
$('sound').classList.toggle('untried', viewSettings.sound === null);
$('sound').onclick = async () => {
  $('sound').disabled = true;
  try {
    const enabled = await sound.toggle();
    viewSettings.sound = enabled;
    writeViewSettings(storage, viewSettings);
    $('sound').classList.remove('untried');
    $('sound').setAttribute('aria-pressed', String(enabled));
    $('sound').setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound');
    $('sound').classList.toggle('active', enabled);
  } catch (error) {
    toast(error.message);
  } finally {
    $('sound').disabled = false;
  }
};
// Sound left on comes back with the first press or key, which browsers require.
if (viewSettings.sound) {
  const resume = (event) => {
    for (const type of ['pointerup', 'keydown']) document.removeEventListener(type, resume, true);
    if (!sound.enabled && !event.target.closest?.('#sound')) $('sound').click();
  };
  for (const type of ['pointerup', 'keydown']) document.addEventListener(type, resume, true);
}
document.addEventListener('visibilitychange', () =>
  sound.visibility(document.hidden).catch(() => {}),
);
if (renderer)
  installInput($('universe'), renderer, {
    onDraft: ({ radius, angle }) => {
      $('radius').value = radius.toFixed(2);
      $('angle').value = String(Math.round(angle));
      updateDraft();
      sound.preview($('kind').value, radius);
    },
    onAim: ({ speed, pitch, direction }) => {
      const limit = Number($('speed').max);
      $('speed').value = String(Math.min(limit, Math.round(speed * 100)));
      $('pitch').value = String(Math.round(pitch));
      $('orbit-direction').value = String(direction);
      updateDraft();
    },
    onSelect: () => selectBody(renderer.selected, true),
  });
// A click leaves the focus on what was clicked, where Space would press it again.
let clicked = false;
document.addEventListener('pointerdown', () => (clicked = true), true);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') clicked = false;
  if (!ready || document.querySelector('dialog[open]') || ownsKeys(event.target, clicked)) return;
  if (event.repeat && (event.code === 'Space' || ['l', 'r'].includes(event.key.toLowerCase())))
    return;
  if (event.code === 'Space') {
    event.preventDefault();
    if (event.target !== $('universe')) event.target.blur?.();
    $('play').click();
  } else if (event.key.toLowerCase() === 'f') {
    event.preventDefault();
    renderer?.fit();
  } else if (event.key === 'Escape' && cinema.open) cinema.leave();
  else if (event.key.toLowerCase() === 'c' && !event.ctrlKey && !event.metaKey) cinema.toggle();
  else if (event.key === 'Escape' && renderer?.inputMode === 'place') $('place-mode').click();
  else if (['w', 'a', 's', 'd'].includes(event.key.toLowerCase()) && renderer) {
    event.preventDefault();
    renderer.follow = null;
    renderer.steered = true;
    renderer.cameraTween = null;
    renderer.panVelocity = null;
    renderer.center = {
      x: renderer.center.x + ({ a: -1, d: 1 }[event.key.toLowerCase()] || 0) * renderer.zoom * 0.08,
      y: renderer.center.y + ({ w: 1, s: -1 }[event.key.toLowerCase()] || 0) * renderer.zoom * 0.08,
    };
    renderer.cameraActiveUntil = performance.now() + 300;
  } else if (event.key.toLowerCase() === 'r') $('rewind').click();
  else if (event.key.toLowerCase() === 'l') $('launch-form').requestSubmit();
  else if (event.key === '[' || event.key === ']') {
    const speeds = $('time-speed'),
      index = speeds.selectedIndex + (event.key === ']' ? 1 : -1);
    if (speeds.options[index]) {
      speeds.selectedIndex = index;
      speeds.dispatchEvent(new Event('change'));
    }
  } else if (event.key === ',' || event.key === '.') void scrub?.jump(event.key === '.' ? 1 : -1);
  else if (event.key === '+' || event.key === '=') $('zoom-in').click();
  else if (event.key === '-') $('zoom-out').click();
  else if (event.target === $('universe') && event.key.startsWith('Arrow')) {
    event.preventDefault();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      $('angle').value = String(
        (Number($('angle').value) + (event.key === 'ArrowLeft' ? 5 : 355)) % 360,
      );
    else
      $('radius').value = Math.max(
        0.25,
        Math.min(6, Number($('radius').value) + (event.key === 'ArrowUp' ? 0.05 : -0.05)),
      ).toFixed(2);
    updateDraft();
  }
});
updateDraft();

$('debug-report').onclick = async () => {
  try {
    const { replay } = await send('export');
    const response = await fetch(new URL('./build-info.json', import.meta.url));
    if (!response.ok)
      throw new Error('Build details could not load. Export the experiment instead.');
    const build = await response.json();
    const { balances } = await send('balances');
    download(
      diagnosticReport(replay, profile, build, {
        balances,
        browser: navigator.userAgent,
        viewport: { width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
        webgl: Boolean(renderer),
        view: viewSettings,
        performance: globalThis.__celestialPerformance || null,
      }),
      'celestial-bug-report.json',
    );
  } catch (error) {
    toast(error.message);
  }
};

$('sound-volume').value = String(Math.round(viewSettings.volume * 100));
$('sound-volume-value').textContent = $('sound-volume').value + '%';
$('sound-volume').oninput = () => {
  viewSettings.volume = Number($('sound-volume').value) / 100;
  sound.setVolume(viewSettings.volume);
  $('sound-volume-value').textContent = $('sound-volume').value + '%';
  writeViewSettings(storage, viewSettings);
};

$('music-volume').value = String(Math.round(viewSettings.musicVolume * 100));
$('music-volume-value').textContent = $('music-volume').value + '%';
$('music-volume').oninput = () => {
  viewSettings.musicVolume = Number($('music-volume').value) / 100;
  sound.setMusicVolume(viewSettings.musicVolume);
  $('music-volume-value').textContent = $('music-volume').value + '%';
  writeViewSettings(storage, viewSettings);
};

let lastResonanceText = '';
function updateResonanceReadings(snapshot) {
  const text = resonanceText(snapshot);
  if (text !== lastResonanceText) {
    lastResonanceText = text;
    $('resonance-readings').textContent = text;
  }
}
$('start-migration').onclick = () =>
  action('command', {
    command: { type: 'migration', id: selectedBody, timescale: Number($('migration-time').value) },
  });
$('stop-migration').onclick = () =>
  action('command', { command: { type: 'migration', id: selectedBody, timescale: 0 } });

const _observatory = new Observatory({
  send,
  trackHistory: (command) => action('command', { command }),
  seek: (tick) => notebookPanel.reviewHistory(tick),
  getState: () => state,
  getSelected: () => selectedBody,
  selectEvent: (event) => {
    selectedBody = event.body;
    if (renderer) {
      renderer.focusEvent(event);
      renderer.encounterOverlay = event.impact || null;
    }
    inspect();
  },
});
const challengeGuide = new ChallengeGuide({
  send,
  getState: () => state,
  trySetup: async (replay) => {
    if (!canPlay(profile, replay.config.mission))
      throw new Error('Complete earlier challenges first.');
    const original = await send('original');
    notebookEntries = preserveOriginal(
      storage,
      notebookEntries,
      original.replay,
      original.snapshot,
    );
    saveEpoch++;
    await send('import', { replay: JSON.stringify(replay) });
    renderer?.fit();
    document.querySelector('.mobile-tabs [data-panel="sculpt"]')?.click();
    await autosave();
    toast(
      'Example setup ready at year zero. Your previous run is in the notebook. Change a condition and run.',
    );
  },
});
const generatorControls = new GeneratorControls({
  storage,
  getState: () => state,
  create: ({ seed, command, play }) =>
    confirmReset(async () => {
      if (await reset(null, { seed, leave: true })) {
        await send('command', { command });
        generatorControls.record(state.config, command, state.rules_version);
        renderer?.fit();
        if (command.style === 'resonance') {
          await send('speed', { value: 16 });
          $('resonance-panel').open = true;
        }
        await autosave();
        if (play) await send('play', { value: true });
        toast(
          'Your seeded universe is ready. Watch an encounter, then try changing one condition.',
        );
      }
    }),
  repeat: ({ config, command, version }) =>
    confirmReset(async () => {
      saveEpoch++;
      await send('import', {
        replay: JSON.stringify({ version, config, commands: [{ tick: 0, command }], end_tick: 0 }),
      });
      renderer?.fit();
      await autosave();
      await send('play', { value: true });
      toast('The same seed and conditions are running again.');
    }),
  save: () => {
    $('checkpoint-name').value =
      `Seed ${state.config.seed} · year ${state.status.years.toFixed(2)}`;
    $('notebook').click();
  },
});

$('watch-orbit').onclick = async () => {
  try {
    const orbit = (state.moon_orbits.find(([id]) => id === selectedBody) ||
      state.orbits.find(([id]) => id === selectedBody))?.[1];
    const speed = orbitalWatchSpeed(orbit?.period_years);
    await send('speed', { value: speed });
    renderer?.focus(selectedBody);
    await send('play', { value: true });
    toast(`Following this orbit at ${speed}×. Use Time to adjust the pace.`);
  } catch (error) {
    toast(error.message);
  }
};

// Editing a launch starts an explicit placement session; disclosure focus is irrelevant.
$('launch-form').addEventListener('input', () => setPlacement(true, true));
$('launch-form').addEventListener('change', () => setPlacement(true, true));

// Feature panels receive one narrow view of the application instead of its
// module state, so each can be exercised in Node with a fake context.
const app = {
  $,
  toast,
  send,
  action,
  download,
  saveFile,
  storage,
  viewSettings,
  inspect,
  confirmReset,
  autosave,
  reset,
  setPlacement,
  redraft: updateDraft,
  seek: (tick) => notebookPanel.reviewHistory(tick),
  selectBody,
  sound,
  bumpSaveEpoch: () => saveEpoch++,
  saveRecords(best) {
    profile = normalizeProfile({ ...profile, records: { ...profile.records, ...best } });
    writeProfile(storage, profile);
  },
  saveSeen(ids) {
    profile = normalizeProfile({ ...profile, seen: [...(profile.seen || []), ...ids] });
    writeProfile(storage, profile);
    sound.event('objective');
  },
  get state() {
    return state;
  },
  get renderer() {
    return renderer;
  },
  get ready() {
    return ready;
  },
  get profile() {
    return profile;
  },
  get missions() {
    return missions;
  },
  get selectedBody() {
    return selectedBody;
  },
  set selectedBody(id) {
    selectedBody = id;
  },
  notebook: {
    get entries() {
      return notebookEntries;
    },
    set entries(next) {
      notebookEntries = next;
    },
  },
};
app.worldLabel = installWorldLabel(app);
const devicePanel = installDevicePanel(app);
const frameLoop = installFrameLoop(app, devicePanel);
const sweepPanel = installSweepPanel(app, () => notebookPanel.show());
const notebookPanel = installNotebookPanel(app, sweepPanel);
installGpuPanel(app);
installCampaignDialog(app);
const ideaCard = installIdeas(app);
const fieldGuide = (app.fieldGuide = installFieldGuide(app)),
  cinema = installCinema(app);
installRecipesDialog(app);
tour = app.tour = installTour(app);
scrub = installScrub(app);
again = installAgain(app);
breakaway = installBreakaway(app);
course = installCourse(app);
offerThrow = installImpactor(app);
installChronicle(app);
