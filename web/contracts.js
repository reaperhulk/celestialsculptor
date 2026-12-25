// Contracts in the browser: which numbers exist, what is unlocked, what was earned.
// The engine writes every contract; this only names and records them.
export const LADDER_END = 100_000;
export const CONTRACT_UNLOCK = 3;
// Rescues: a fixed set, each one a contract the engine recognises by its number.
export const RESCUE_FIRST = 1_000_001;
export const RESCUE_COUNT = 40;
export const isRescue = (number) => number >= RESCUE_FIRST && number < RESCUE_FIRST + RESCUE_COUNT;
// The long watch: one endless rescue a week, the same for everyone.
export const WATCH_FIRST = 2_000_001;
export const isWatch = (number) => number >= WATCH_FIRST && number < 2_100_000;
// Weeks turn on Monday, on the player's own calendar.
export const watchNumber = (date = new Date()) =>
  WATCH_FIRST -
  2901 +
  Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000 + 3) / 7);
// Exodus: a fixed set where a living world must be carried away from its dying star.
export const EXODUS_FIRST = 3_000_001;
export const EXODUS_COUNT = 12;
export const isExodus = (number) => number >= EXODUS_FIRST && number < EXODUS_FIRST + EXODUS_COUNT;
// Grand tours: a fixed set of flights past other worlds.
export const TOUR_FIRST = 4_000_001;
export const TOUR_COUNT = 16;
export const isTour = (number) => number >= TOUR_FIRST && number < TOUR_FIRST + TOUR_COUNT;
// Breakaway: a fixed set of probes to free from a black hole.
export const BREAKAWAY_FIRST = 5_000_001;
export const BREAKAWAY_COUNT = 12;
export const isBreakaway = (number) =>
  number >= BREAKAWAY_FIRST && number < BREAKAWAY_FIRST + BREAKAWAY_COUNT;
// Each of these puts a living world in danger, and they share the tools that go with it.
export const isDefense = (number) => isRescue(number) || isWatch(number) || isExodus(number);
const LETTERS = { economy: 'e', restraint: 'r', swift: 's' };
export const isSandbox = (config) => config?.mission == null && config?.contract == null;
export const isDaily = (number) => number >= 20_000_101;
export const dailyNumber = (date = new Date()) =>
  date.getFullYear() * 10_000 + (date.getMonth() + 1) * 100 + date.getDate();
export function contractTitle(number) {
  if (isRescue(number)) return `RESCUE ${number - RESCUE_FIRST + 1} / ${RESCUE_COUNT}`;
  if (isWatch(number)) return 'THE LONG WATCH';
  if (isExodus(number)) return `EXODUS ${number - EXODUS_FIRST + 1} / ${EXODUS_COUNT}`;
  if (isTour(number)) return `TOUR ${number - TOUR_FIRST + 1} / ${TOUR_COUNT}`;
  if (isBreakaway(number)) return `BREAKAWAY ${number - BREAKAWAY_FIRST + 1} / ${BREAKAWAY_COUNT}`;
  if (!isDaily(number)) return `CONTRACT ${number}`;
  const date = new Date(
    Math.floor(number / 10_000),
    (Math.floor(number / 100) % 100) - 1,
    number % 100,
  );
  return `DAILY · ${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}
// Records map a contract number to the medals won, such as { 7: 'er' }.
export function normalizeContracts(value) {
  const records = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return records;
  const entries = Object.entries(value).filter(
    ([number, medals]) => /^[1-9]\d{0,7}$/.test(number) && typeof medals === 'string',
  );
  // Old daily results make room first; the ladder is never forgotten.
  for (const [number, medals] of entries.slice(-2000))
    records[number] = [...'ers'].filter((letter) => medals.includes(letter)).join('');
  return records;
}
export function nextContract(records) {
  let number = 1;
  while (records?.[number] !== undefined && number < LADDER_END - 1) number++;
  return number;
}
// The first unwon rescue, or the last one once every garden is saved.
export function nextRescue(records) {
  let number = RESCUE_FIRST;
  while (records?.[number] !== undefined && isRescue(number + 1)) number++;
  return number;
}
export function nextExodus(records) {
  let number = EXODUS_FIRST;
  while (records?.[number] !== undefined && isExodus(number + 1)) number++;
  return number;
}
export function nextTour(records) {
  let number = TOUR_FIRST;
  while (records?.[number] !== undefined && isTour(number + 1)) number++;
  return number;
}
export function nextBreakaway(records) {
  let number = BREAKAWAY_FIRST;
  while (records?.[number] !== undefined && isBreakaway(number + 1)) number++;
  return number;
}
// Numbers already won in the same series as `number`, newest first.
export function wonBefore(records, number) {
  const series = [isRescue, isExodus, isTour, isBreakaway, (n) => n < LADDER_END].find((of) =>
    of(number),
  );
  if (!series) return [];
  return Object.keys(records || {})
    .map(Number)
    .filter((won) => won !== number && series(won))
    .sort((a, b) => b - a)
    .slice(0, 100);
}
export const canContract = (profile, number) =>
  profile.completed.length >= CONTRACT_UNLOCK &&
  (isRescue(number)
    ? number <= nextRescue(profile.contracts)
    : isExodus(number)
      ? number <= nextExodus(profile.contracts)
      : isTour(number)
        ? number <= nextTour(profile.contracts)
        : isBreakaway(number)
          ? number <= nextBreakaway(profile.contracts)
          : isDaily(number) || isWatch(number) || number <= nextContract(profile.contracts));
export function awardContract(profile, number, codes = []) {
  const records = profile.contracts || {},
    earned = codes.map((code) => LETTERS[code] || '').join('');
  return {
    ...profile,
    contracts: normalizeContracts({ ...records, [number]: (records[number] || '') + earned }),
  };
}
export const contractMedals = (profile, number) =>
  Object.entries(LETTERS)
    .filter(([, letter]) => profile.contracts?.[number]?.includes(letter))
    .map(([code]) => code);
// Consecutive days with a finished daily contract, ending today or yesterday.
export function dailyStreak(records, today = new Date()) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let streak = 0;
  if (records?.[dailyNumber(day)] === undefined) day.setDate(day.getDate() - 1);
  while (records?.[dailyNumber(day)] !== undefined) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}
// Joining two devices' records keeps every medal from both.
export function mergeContracts(a = {}, b = {}) {
  const merged = { ...a };
  for (const [number, medals] of Object.entries(b || {}))
    merged[number] = (merged[number] || '') + medals;
  return normalizeContracts(merged);
}
