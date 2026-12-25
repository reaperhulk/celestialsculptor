const KEY = 'celestial-sculptor.view.v1';
const defaults = {
  showFps: false,
  showGrid: true,
  showTrails: true,
  showPreview: true,
  showGhost: true,
  reduceMotion: false,
  maxDpr: 2,
  volume: 0.7,
  musicVolume: 0.6,
  chimes: true,
  // null until the player first decides; browsers still wait for a gesture.
  sound: null,
};
export function readViewSettings(storage, reducedMotion = false) {
  const settings = { ...defaults, reduceMotion: reducedMotion, reduceMotionPinned: false };
  try {
    const text = storage.getItem(KEY);
    if (!text || text.length > 2048) return settings;
    const value = JSON.parse(text);
    if (value.version !== 1) return settings;
    for (const key of [
      'showGrid',
      'showTrails',
      'showPreview',
      'showGhost',
      'reduceMotion',
      'showFps',
      'chimes',
      'sound',
    ])
      if (typeof value[key] === 'boolean') settings[key] = value[key];
    // A stored choice outranks the system setting until the player changes it.
    settings.reduceMotionPinned = typeof value.reduceMotion === 'boolean';
    if (Number.isFinite(value.volume) && value.volume >= 0 && value.volume <= 1)
      settings.volume = value.volume;
    if (Number.isFinite(value.musicVolume) && value.musicVolume >= 0 && value.musicVolume <= 1)
      settings.musicVolume = value.musicVolume;
    if ([1, 2].includes(value.maxDpr)) settings.maxDpr = value.maxDpr;
  } catch {
    /* Device settings are optional. */
  }
  return settings;
}
export function writeViewSettings(storage, settings) {
  try {
    storage.setItem(KEY, JSON.stringify({ version: 1, ...settings }));
    return true;
  } catch {
    return false;
  }
}
