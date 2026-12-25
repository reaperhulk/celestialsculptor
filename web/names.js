import { isBreakaway, isTour } from './contracts.js';
// Every world has a name. The experiment's seed and the world's number decide it, so
// replays, shared systems and reloads agree without storing anything.
const POOL =
  `Abren Acanth Adira Aelis Alder Alune Amarel Amoret Andovar Anwen Arda Aruna Asher Aster
Avela Azmar Balen Bellis Beryl Bexley Birch Brisa Calder Callow Calyx Caraway Cassia Cedra
Ceres-Lo Cinder Clove Corin Corva Cyra Dahl Damson Delphi Dione-Ka Doran Drift Dunmere Eboli
Edda Eider Elowen Ember Endor-Vey Esker Estrel Evanth Fable Fallow Fennel Fenwick Fern Firth
Galen Garnet Gorse Halcyon Harrow Hazel Heron Hollin Hyacin Idris Illyr Imber Indigo Inkeri
Iona Isolde Ivar Jaro Jessamy Junia Juniper Kael Kestrel Kiri Koru Larch Lark Laurel Leda-Ru
Lichen Linnet Lorne Lumen Lyric Maren Marlow Meander Merrin Mica Mirel Mistral Moss Myrrh
Nacre Nerida Nettle Niamh Nimbus Nocturne Norrin Oberyn Ochre Odile Olwen Onyx Opaline Orrin
Osier Otava Pavo Peregrin Petrel Pomelo Quill Quince Rainer Reed Rhea-Mi Rill Rowan Rune Sable
Saffron Sedge Selka Senna Sequin Sable-Ty Sorrel Sylvan Talus Tamsin Tarn Teasel Teal Tern
Thistle Thrush Tindra Torrin Umber Una Valerian Vesper Vireo Wend Willow Wisp Wren Yarrow Ysolde
Zephyr Zinnia`.split(/\s+/);
// The seed of our own system, whose worlds already have names.
export const HOME_SEED = 1957;
const HOME = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'The Moon'];
export const NAME_COUNT = POOL.length;
const roman = (n) =>
  [
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ].reduce((text, [value, digit]) => {
    while (n >= value) {
      text += digit;
      n -= value;
    }
    return text;
  }, '');
// A step coprime with the pool visits every name once before any repeats.
export function nameOf(seed, id) {
  if (seed === HOME_SEED && HOME[id - 1]) return HOME[id - 1];
  const start = (Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0) % NAME_COUNT,
    turn = Math.floor((id - 1) / NAME_COUNT);
  let step = 1 + ((Math.imul(seed + 77, 0x85ebca6b) >>> 0) % (NAME_COUNT - 1));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  while (gcd(step, NAME_COUNT) !== 1) step++;
  const name = POOL[(start + (id - 1) * step) % NAME_COUNT];
  return turn ? `${name} ${roman(turn + 1)}` : name;
}

// Challenges share a seed, so each brings its own number to what only the eye sees.
export const lookOf = (config) =>
  ((config?.seed ?? 42) + 7919 * (config?.mission ?? 0) + 104729 * (config?.contract ?? 0)) >>> 0;
// Contracts bring their own names as well; the campaign keeps the ones its texts know.
const nameSeed = (config) => lookOf({ ...config, mission: null });

// The names of the system on screen. Until one is set, worlds keep their numbers.
let seed = null,
  crew = Infinity,
  // The one probe that was here from the start.
  captive = null,
  system,
  debris = new Set(),
  worlds = new Set();
export function nameSystem(state) {
  const next = state?.config ? nameSeed(state.config) : null;
  if (seed !== next || system !== state?.generation) {
    debris = new Set();
    worlds = new Set();
  }
  seed = next;
  // On a tour everything launched is a probe, numbered after the worlds it visits.
  crew = isTour(state?.config?.contract) ? state.status.objectives[0].target + 1 : Infinity;
  captive = isBreakaway(state?.config?.contract) ? 1 : null;
  system = state?.generation;
  // Fragments keep their number after they are gone, unless one grew into a world.
  // A world keeps its name even when a collision leaves only a fragment of it.
  for (const body of state?.bodies || [])
    if (body.kind !== 'dust') {
      worlds.add(body.id);
      debris.delete(body.id);
    } else if (!worlds.has(body.id)) debris.add(body.id);
}
// Names the player has given in this system, by world. True when something changed.
let given = new Map(),
  record = '';
export function giveNames(names = []) {
  const next = JSON.stringify(names);
  if (next === record) return false;
  record = next;
  given = new Map(names.map(({ id, name }) => [id, name]));
  return true;
}
export const isNamed = (id) => given.has(id);
// What the engine accepts as a name, or null.
export function cleanName(text) {
  const name = text.normalize('NFC').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  return name && [...name].length <= 20 && /^[\p{Alphabetic}\p{N} '-]+$/u.test(name) ? name : null;
}
export const isProbe = (id) => id > crew || id === captive;
export const label = (id) =>
  seed === null || !(id > 0)
    ? `World ${id}`
    : id === captive
      ? 'Probe'
      : id > crew
        ? id > crew + 1
          ? `Probe ${id - crew}`
          : 'Probe'
        : given.has(id)
          ? given.get(id)
          : debris.has(id)
            ? `Fragment ${id}`
            : nameOf(seed, id);
// "The Moon" opens a sentence; further in it is "the Moon".
export const inSentence = (text) => text.replace(/(?<=[a-z,;:] )The Moon\b/g, 'the Moon');
// Engine messages speak of numbered worlds.
export const named = (text) =>
  seed === null
    ? text
    : inSentence(
        text
          .replace(
            /\bWorlds (\d+) (&|and) (\d+)\b/g,
            (_, a, __, b) => `${label(+a)} and ${label(+b)}`,
          )
          .replace(/\b[Ww]orld (\d+)\b/g, (_, id) => label(+id)),
      );
