// What a world looks like, from 0 to 1. The seed and the world's number decide it, as they
// decide its name, so a system keeps its faces but no two systems share them.
import { HOME_SEED, lookOf } from './names.js';
// Our own neighbors look like themselves: gray Mercury, cloudy Venus, rusty Mars, banded Jupiter.
const HOME = [0.5717, 0.155, 0.88, 0.0167, 0.82, 0.7367];
let seed = null,
  salt = 0;
export function faceSystem(state) {
  const next = state?.config ? lookOf(state.config) : null;
  if (next === seed) return;
  seed = next;
  salt = (Math.imul(seed ^ 0x2545f491, 0x9e3779b1) >>> 0) / 2 ** 32;
}
export const faceOf = (id) =>
  seed === HOME_SEED && HOME[id - 1] !== undefined ? HOME[id - 1] : (id * 0.6180339 + salt) % 1;
// The kinds of ground, by where 6 times the face falls. The shaders use the same edges:
// rust, ochre, basalt, rose, iron, bone, and one whose clouds never open.
export const GROUNDS = [0.2, 0.36, 0.5, 0.62, 0.74, 0.86];
export const groundOf = (face) => {
  const x = (face * 6) % 1;
  return GROUNDS.filter((edge) => x >= edge).length;
};
export const CLOUDED = 6;
const DRY = [
    'Rusty deserts',
    'Ochre plains',
    'Gray basalt, full of craters',
    'Rose-colored highlands',
    'Dark, iron-rich ground',
    'Pale, dusty ground',
    'Hidden under yellow cloud',
  ],
  FROZEN = ['Blue ice', 'White ice', 'Amber ice, stained by haze', 'Faintly violet ice'],
  BANDS = [
    'Bands of cream and rust',
    'Bands of pale gold',
    'Deep blue bands',
    'Plum and rose bands',
  ];
const pick = (x, edges) => edges.filter((edge) => x >= edge).length;
// What someone passing by would say about a world. `heat` is how scorched it is, 0 to 1.
export function portrait(body, heat = 0) {
  const face = faceOf(body.id);
  if (body.kind === 'giant')
    return `${BANDS[pick((face * 3.7) % 1, [0.34, 0.56, 0.8])]}${face > 0.625 ? ', and a slim ring' : ', and broad rings'}`;
  if (body.kind === 'ice') return FROZEN[pick((face * 6) % 1, [0.36, 0.62, 0.8])];
  if (body.kind !== 'rocky') return '';
  if ((body.material?.ice || 0) / body.mass > 0.3) return 'Rock under a coat of ice';
  if (heat > 0.3) return 'Scorched ground with glowing cracks';
  return DRY[groundOf(face)];
}
