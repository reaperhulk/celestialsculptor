import { normalizeContracts } from './contracts.js';
import { normalizeSeen } from './phenomena.js';
import { normalizeRecords } from './records.js';

export const MISSION_COUNT = 16;
export const PROFILE_KEY = 'celestial-sculptor.profile.v1';
export function normalizeProfile(value) {
  if (value?.version !== 1 || !Array.isArray(value.completed) || value.completed.length > 100)
    return { version: 1, completed: [] };
  const earned = new Set(
      value.completed.filter((m) => Number.isInteger(m) && m >= 0 && m < MISSION_COUNT),
    ),
    completed = [];
  for (let mission = 0; mission < MISSION_COUNT && earned.has(mission); mission++)
    completed.push(mission);
  const mastery =
    Array.isArray(value.mastery) && value.mastery.length <= 96
      ? [
          ...new Set(
            value.mastery.filter(
              (code) =>
                typeof code === 'string' &&
                /^([0-9]|1[0-5]):(economy|restraint|swift)$/.test(code) &&
                completed.includes(Number(code.split(':')[0])),
            ),
          ),
        ]
      : [];
  const contracts = normalizeContracts(value.contracts),
    seen = normalizeSeen(value.seen),
    records = normalizeRecords(value.records);
  return {
    version: 1,
    completed,
    ...(mastery.length ? { mastery } : {}),
    ...(Object.keys(contracts).length ? { contracts } : {}),
    ...(seen.length ? { seen } : {}),
    ...(Object.keys(records).length ? { records } : {}),
  };
}
export function canPlay(profile, mission) {
  return (
    Number.isInteger(mission) &&
    mission >= 0 &&
    mission < MISSION_COUNT &&
    Array.from({ length: mission }, (_, i) => i).every((i) => profile.completed.includes(i))
  );
}
export function nextMission(profile) {
  return Math.min(
    MISSION_COUNT - 1,
    Array.from({ length: MISSION_COUNT }, (_, i) => i).find(
      (i) => !profile.completed.includes(i),
    ) ?? MISSION_COUNT - 1,
  );
}
export function award(profile, mission, mastery = []) {
  if (!canPlay(profile, mission)) return profile;
  return normalizeProfile({
    ...profile,
    version: 1,
    completed: [...profile.completed, mission],
    mastery: [...(profile.mastery || []), ...mastery.map((code) => `${mission}:${code}`)],
  });
}
export function readProfile(storage) {
  try {
    const text = storage.getItem(PROFILE_KEY);
    return normalizeProfile(text?.length > 65536 ? null : JSON.parse(text));
  } catch {
    return normalizeProfile(null);
  }
}
export function writeProfile(storage, profile) {
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
