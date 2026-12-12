const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// MIDI pitches, spacing, decay and synthesis parameters
const cues = {
  complete: [[50, 57, 62, 66, 69, 71, 74], 0.145, 2.1, { level: 0.29 }],
  satellite: [[64, 76], 0.22, 1.64, { level: 0.23 }],
  disruption: [[55, 50, 42, 33], 0.093, 0.91, { wave: 'triangle', bend: 0.65 }],
  graze: [[83, 78], 0.083, 0.44, { bend: 0.83, level: 0.18 }],
  collision: [[48, 36], 0.035, 0.56, { wave: 'triangle', bend: 0.39 }],
  absorb: [[45, 40], 0.17, 1.32, { bend: 0.51, attack: 0.09 }],
  escape: [[81, 76, 69, 57], 0.21, 1.23, { bend: 0.94 }],
  seed: [[52, 59, 64, 71], 0.14, 0.88, { level: 0.22 }],
  nudge: [[62, 64], 0.085, 0.29, { bend: 1.08 }],
  migration: [[50, 57], 0.29, 1.24, { bend: 1.5 }],
  spin: [[69, 76, 69, 76], 0.065, 0.31, { level: 0.16 }],
  placed: [[57, 64], 0.075, 0.36, { wave: 'triangle' }],
  launch: [[45, 52, 59], 0.18, 1.4, {}],
};
// Sound is opt-in and entirely local. No media downloads or autoplay attempts.
export class Soundscape {
  constructor() {
    this.enabled = false;
    this.context = null;
    this.voices = 0;
    this.volume = 0.7;
    this.musicVolume = 0.6;
    this.musicVoices = 0;
    this.beat = 0;
    this.nextBeat = 0;
  }
  setMusicVolume(value) {
    if (!Number.isFinite(value)) return;
    this.musicVolume = Math.max(0, Math.min(1, value));
    if (this.music) {
      const now = this.context.currentTime;
      this.music.gain.cancelScheduledValues(now);
      this.music.gain.setTargetAtTime(this.musicVolume, now, 0.04);
    }
  }
  setVolume(value) {
    if (!Number.isFinite(value)) return;
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master)
      this.master.gain.setTargetAtTime(0.12 * this.volume, this.context.currentTime, 0.04);
  }
  startClock() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.schedule(), 100);
    this.timer.unref?.();
  }
  schedule() {
    if (!this.enabled || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (this.nextBeat < now) this.nextBeat = now + 0.04;
    while (this.nextBeat < now + 0.24) {
      for (const [pitch, delay, voice, duration] of score(this.beat, this.playing, this.rich))
        this.note(hz(pitch), this.nextBeat - now + delay, duration, voice);
      this.nextBeat += 0.8;
      this.beat = (this.beat + 1) % 128;
    }
  }
  async toggle() {
    if (!this.context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) throw new Error('Sound is unavailable in this browser.');
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = 0.12 * this.volume;
      this.master.connect(this.context.destination);
      this.music = this.context.createGain();
      this.music.gain.value = this.musicVolume;
      this.music.connect(this.master);
    }
    const enabled = !this.enabled;
    if (enabled) await this.context.resume();
    else await this.context.suspend();
    this.enabled = enabled;
    if (enabled) {
      this.event('launch');
      this.startClock();
    } else clearInterval(this.timer);
    return this.enabled;
  }
  note(frequency, start, duration = 0.65, voice = {}, index = 0) {
    if (
      !this.enabled ||
      this.context?.state !== 'running' ||
      (voice.music ? this.musicVoices >= 16 : this.voices >= 12)
    )
      return;
    const ctx = this.context,
      osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime + start;
    osc.type = voice.wave || 'sine';
    osc.frequency.setValueAtTime(frequency, now);
    if (voice.bend) osc.frequency.setTargetAtTime(frequency * voice.bend, now, duration * 0.16);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      (voice.level ?? 0.32) * 0.89 ** index,
      now + (voice.attack ?? 0.012),
    );
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    gain.gain.linearRampToValueAtTime(0, now + duration + 0.035);
    osc.connect(gain);
    const bus = voice.music ? this.music : this.master;
    const pan = ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.value = voice.pan ?? (index % 2 ? 1 : -1) * 0.21;
      gain.connect(pan);
      pan.connect(bus);
    } else gain.connect(bus);
    osc.start(now);
    osc.stop(now + duration + 0.05);
    const counter = voice.music ? 'musicVoices' : 'voices';
    this[counter]++;
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      pan?.disconnect();
      this[counter]--;
    };
  }
  event(kind) {
    if (kind === 'complete' && this.enabled) {
      const now = this.context.currentTime,
        gain = this.music.gain;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(this.musicVolume * 0.24, now, 0.08);
      gain.setTargetAtTime(this.musicVolume, now + 2, 0.65);
    }
    const cue = cues[kind];
    if (!Array.isArray(cue)) return;
    const [notes, spacing, duration, voice] = cue;
    notes.forEach((pitch, i) => this.note(hz(pitch), spacing * i, duration, voice, i));
  }
  async visibility(hidden) {
    if (!this.context || !this.enabled) return;
    if (hidden) {
      await this.context.suspend();
      clearInterval(this.timer);
    } else {
      await this.context.resume();
      if (this.enabled) this.startClock();
    }
  }
}

// Four passes over an eight-bar theme. Each entry holds bass, pad and bell pitches.
const bars = [
  [45, 60, 64, 76, 79, 83],
  [41, 60, 64, 81, 79, 76],
  [48, 59, 64, 79, 83, 86],
  [43, 60, 62, 84, 81, 79],
  [38, 57, 65, 77, 81, 84],
  [41, 57, 60, 79, 77, 72],
  [40, 55, 62, 71, 76, 79],
  [43, 59, 64, 81, 76, 74],
];
const bass = { music: true, attack: 0.13, level: 0.24 };
export function score(beat, playing, rich) {
  const bar = Math.floor(beat / 4) % 8,
    pulse = beat % 4,
    pass = Math.floor(beat / 32);
  const [root, low, high, ...melody] = bars[bar],
    notes = [];
  if (!pulse) notes.push([root, 0, bass, 3.65]);
  if (!pulse) notes.push([low, 0.08, { music: true, level: 0.134, attack: 0.62, pan: -0.37 }, 4.5]);
  if (!pulse) notes.push([high, 0.24, { music: true, level: 0.105, attack: 0.82, pan: 0.37 }, 4.1]);
  if (pulse !== 1 && (pass !== 3 || pulse === 0))
    notes.push([
      (pass === 1 ? melody.reverse() : melody)[pulse === 0 ? 0 : pulse - 1],
      pulse === 3 ? 0.34 : 0,
      { music: true, level: 0.16, attack: 0.032 },
      2.36,
    ]);
  if (playing && pass !== 3)
    notes.push([
      [low, high, root + 12, high][pulse],
      0.4,
      { music: true, wave: 'triangle', level: 0.074, pan: pulse % 2 ? 0.29 : -0.29 },
      0.72,
    ]);
  if (rich && pulse === 1)
    notes.push([high + 12, 0.12, { music: true, level: 0.085, attack: 0.14, pan: 0.46 }, 1.83]);
  if (pass === 2 && pulse === 3)
    notes.push([root + 12, 0, { music: true, level: 0.14, attack: 0.05 }, 0.81]);
  return notes;
}
