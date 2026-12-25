// The story of a system, told from its recorded events and where things stand now.
import { IGNITION } from './geometry.js';
import { lifeStage, lifeYears } from './life.js';
import { inSentence, label, named } from './names.js';
import { isDark, starName } from './old-star.js';

const EARTH = 3.003e-6,
  BEFORE = 24;
const earths = (mass) => {
  const value = mass / EARTH;
  return `${value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2)} Earths`;
};
export const isFragment = (id) => label(id).startsWith('Fragment');
export const list = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

// Two equals make a new world between them; a giant hardly feels a small one.
function merger(name, { consumed, mass, masses = [] }) {
  const other = label(consumed),
    share = masses.length ? Math.min(...masses) / mass : 0.2;
  if (share > 0.35) return `${name} and ${other} crash into one world of ${earths(mass)}`;
  // The one that was there first keeps its name, even inside something far heavier.
  if (masses[1] > masses[0]) return `${other} swallows ${name} and takes its name`;
  if (share < 0.02) return `${name} swallows ${other} and hardly notices`;
  return `${name} swallows ${other} and grows to ${earths(mass)}`;
}
// One event in a sentence. The journal and the chronicle share these words.
export const tell = (event) => inSentence(sentence(event));
function sentence(event) {
  const name = label(event.body),
    impact = event.impact;
  switch (event.kind) {
    case 'placed': {
      const [, distance, speed] = event.text.match(/at ([\d.]+) AU and (\d+)% orbital speed/) || [];
      return distance
        ? `${name} sets out ${Number(distance).toFixed(2)} AU from the star${speed === '100' ? '' : `, at ${speed}% speed`}`
        : named(event.text);
    }
    case 'collision':
      if (impact?.mass >= IGNITION && Math.max(...(impact.masses || [])) < IGNITION)
        return `${name} swallows ${label(impact.consumed)} and begins to shine, a brown dwarf`;
      return impact?.consumed == null ? named(event.text) : merger(name, impact);
    case 'graze':
    case 'disruption': {
      const other = event.text.match(/\d+ (?:&|and) (\d+)/)?.[1],
        pieces = event.text.match(/into (\d+)/)?.[1];
      if (!other) return named(event.text);
      return event.kind === 'graze'
        ? `${name} and ${label(Number(other))} scrape past each other`
        : `${name} and ${label(Number(other))} shatter into ${pieces} pieces`;
    }
    case 'escape':
      return `${name} slips away into interstellar space`;
    case 'absorb':
      return `${name} falls into the ${/black hole/.test(event.text) ? 'black hole' : 'star'}`;
    case 'complete':
      return 'Every condition is met. A discovery is made';
    default:
      return named(event.text);
  }
}
// Accretion comes in hundreds of tiny strikes, so runs of fragments become one line.
export function chronicle(state, events) {
  const lines = [];
  let run = null;
  const settle = () => {
    if (!run) return;
    const { counts, tick, last, together } = run,
      parts = [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, count]) => (count === 1 ? label(id) : `${label(id)} (${count})`));
    if (parts.length) lines.push({ tick, last, text: `Fragments rain down on ${list(parts)}` });
    if (together)
      lines.push({
        tick,
        last,
        text:
          together === 1
            ? 'Two fragments cling together'
            : `Fragments cling together, ${together} times over`,
      });
    run = null;
  };
  for (const event of events) {
    if (event.kind === 'spin') continue;
    // Debris jostling debris is weather, not history.
    if (
      ['graze', 'disruption'].includes(event.kind) &&
      isFragment(event.body) &&
      /\d+ (?:&|and) (\d+)/.test(event.text) &&
      isFragment(Number(event.text.match(/\d+ (?:&|and) (\d+)/)[1]))
    )
      continue;
    const consumed = event.kind === 'collision' ? event.impact?.consumed : null;
    if (consumed != null && isFragment(consumed)) {
      run ??= { tick: event.tick, last: event.tick, counts: new Map(), together: 0 };
      run.last = event.tick;
      if (isFragment(event.body)) run.together++;
      else run.counts.set(event.body, (run.counts.get(event.body) || 0) + 1);
      continue;
    }
    const previous = lines.at(-1);
    if (event.kind === 'placed' && !run && previous?.placed && previous.tick === event.tick) {
      previous.placed.push(event.body);
      previous.text = inSentence(`${list(previous.placed.map(label))} set out together`);
      continue;
    }
    settle();
    // A moon that falls to pieces is not also swallowed whole.
    if (event.kind === 'ring' && previous?.event?.kind === 'collision')
      if (previous.tick === event.tick && previous.event.body === event.body) lines.pop();
    lines.push({
      tick: event.tick,
      last: event.tick,
      text: tell(event),
      event,
      ...(event.kind === 'placed' ? { placed: [event.body] } : {}),
    });
  }
  settle();
  return { lines, now: present(state) };
}
function present(state) {
  const orbits = new Map(state.orbits),
    worlds = state.bodies.filter((b) => b.id !== 0 && b.kind !== 'dust' && b.parent == null),
    moons = state.bodies.filter((b) => b.parent != null),
    fragments = state.bodies.filter((b) => b.kind === 'dust').length;
  if (!worlds.length)
    return fragments
      ? `Only dust circles the star: ${fragments} ${fragments === 1 ? 'fragment' : 'fragments'}, and time.`
      : isDark(state)
        ? `${starName(state)} is alone in the dark.`
        : 'The star burns alone.';
  const sentences = [
      worlds.length === 1
        ? `One world remains: ${label(worlds[0].id)}.`
        : `${worlds.length} worlds circle the ${starName(state).slice(4)}${worlds.length <= 12 ? `: ${list(worlds.map((b) => label(b.id)))}` : ''}.`,
    ],
    gardens = worlds.filter((b) => orbits.get(b.id)?.habitable),
    suns = worlds.filter((b) => b.kind === 'dwarf'),
    planets = worlds.filter((b) => b.kind !== 'dwarf'),
    leaving = worlds.filter((b) => orbits.get(b.id)?.bound === false);
  // The most alive first, each stage with its own words.
  for (const [stage, one, many] of [
    [4, 'sends ships to its own sky', 'send ships to their own skies'],
    [3, 'glows with cities at night', 'glow with cities at night'],
    [2, 'is green with forests', 'are green with forests'],
    [1, 'has seas under its clouds', 'have seas under their clouds'],
    [0, 'could hold an ocean', 'could hold oceans'],
  ]) {
    const here = gardens.filter((b) => lifeStage(lifeYears(state, b.id)) === stage);
    if (here.length)
      sentences.push(
        `${list(here.slice(0, 4).map((b) => label(b.id)))} ${here.length === 1 ? one : many}.`,
      );
  }
  if (planets.length > 1) {
    const heaviest = planets.reduce((a, b) => (b.mass > a.mass ? b : a));
    sentences.push(`${label(heaviest.id)} is the largest, at ${earths(heaviest.mass)}.`);
  }
  if (suns.length)
    sentences.push(
      `${list(suns.slice(0, 4).map((b) => label(b.id)))} ${suns.length === 1 ? 'is a sun of its own' : 'are suns of their own'}.`,
    );
  if (moons.length) {
    const hosts = new Map(),
      company = (id, count) => {
        const word = suns.some((b) => b.id === id) ? 'planet' : 'moon';
        return count === 1 ? `a ${word}` : `${count} ${word}s`;
      };
    for (const moon of moons) hosts.set(moon.parent, (hosts.get(moon.parent) || 0) + 1);
    sentences.push(
      `${list([...hosts].slice(0, 4).map(([id, count]) => `${label(id)} keeps ${company(id, count)}`))}.`,
    );
  }
  if (leaving.length)
    sentences.push(
      `${list(leaving.slice(0, 4).map((b) => label(b.id)))} ${leaving.length === 1 ? 'is' : 'are'} on the way out.`,
    );
  if (fragments)
    sentences.push(
      fragments === 1
        ? 'One fragment still drifts there.'
        : `${fragments} fragments drift between them.`,
    );
  return inSentence(sentences.join(' '));
}
const year = (tick) => (tick / 512).toFixed(tick < 5120 ? 1 : 0);
export const when = ({ tick, last }) =>
  year(tick) === year(last) ? `Year ${year(tick)}` : `Years ${year(tick)}–${year(last)}`;
export function chronicleText(title, state, { lines, now }) {
  return [
    title,
    '',
    ...lines.map((line) => `${when(line)}. ${line.text}.`),
    '',
    `Year ${year(state.tick)}. ${now}`,
  ].join('\n');
}

export function installChronicle(app) {
  const { $, send, toast } = app;
  let told = '';
  $('chronicle').onclick = async () => {
    try {
      const state = app.state,
        { history } = await send('observations', { filter: { body: 0, inner: 0, outer: 0 } }),
        story = chronicle(state, history.events),
        title = `The chronicle of system ${state.config.seed}`;
      told = chronicleText(title, state, story);
      $('chronicle-title').textContent = title;
      $('chronicle-list').replaceChildren(
        ...story.lines.map((line) => {
          const li = document.createElement('li'),
            time = document.createElement('span'),
            text = document.createElement('p');
          time.textContent = when(line);
          if (line.tick > 0 && (line.event?.impact?.position || line.event?.position)) {
            // Look at the moment itself, from a little before it.
            const visit = document.createElement('button');
            visit.textContent = `${line.text}.`;
            visit.title = 'Go back to this moment';
            visit.onclick = async () => {
              $('chronicle-dialog').close();
              try {
                await app.seek(Math.max(0, line.tick - BEFORE));
                app.renderer?.focusEvent(line.event);
                toast('Press Run to watch it happen again.');
              } catch (error) {
                toast(error.message);
              }
            };
            text.append(visit);
          } else text.textContent = `${line.text}.`;
          li.append(time, text);
          return li;
        }),
      );
      $('chronicle-now').textContent = `Year ${year(state.tick)}. ${story.now}`;
      $('chronicle-dialog').showModal();
      $('chronicle-list').scrollTop = 0;
    } catch (error) {
      toast(error.message);
    }
  };
  $('chronicle-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(told);
      toast('Chronicle copied.');
      $('chronicle-copy').textContent = 'Copied';
      setTimeout(() => ($('chronicle-copy').textContent = 'Copy text'), 1500);
    } catch {
      $('chronicle-copy').textContent = 'Copying is blocked here';
    }
  };
  $('close-chronicle').onclick = () => $('chronicle-dialog').close();
}
