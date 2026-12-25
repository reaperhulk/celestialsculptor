// What a world looks like, from 0 to 1. The seed and the world's number decide it, as they
// decide its name, so a system keeps its faces but no two systems share them.
import { HOME_SEED } from './names.js';
// Our own neighbors look like themselves: gray Mercury, cloudy Venus, rusty Mars, banded Jupiter.
const HOME = [0.5717, 0.155, 0.88, 0.0167, 0.82, 0.7367];
// Challenges share a seed, so each brings its own number to what only the eye sees.
export const lookOf = (config) =>
  ((config?.seed ?? 42) + 7919 * (config?.mission ?? 0) + 104729 * (config?.contract ?? 0)) >>> 0;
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
