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
  }
  setVolume(value) {
    if (!Number.isFinite(value)) return;
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master)
      this.master.gain.setTargetAtTime(0.12 * this.volume, this.context.currentTime, 0.04);
  }
  async toggle() {
    if (!this.context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) throw new Error('Sound is unavailable in this browser.');
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = 0.12 * this.volume;
      this.master.connect(this.context.destination);
      this.ambient = this.context.createGain();
      this.ambient.gain.value = 0.04;
      this.ambient.connect(this.master);
      for (const frequency of [55, 82.4069, 110.12]) {
        const oscillator = this.context.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        oscillator.connect(this.ambient);
        oscillator.start();
      }
    }
    const enabled = !this.enabled;
    if (enabled) await this.context.resume();
    else await this.context.suspend();
    this.enabled = enabled;
    if (enabled) this.event('launch');
    return this.enabled;
  }
  note(frequency, start, duration = 0.65, voice = {}, index = 0) {
    if (!this.enabled || this.context?.state !== 'running' || this.voices >= 12) return;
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
    const pan = ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.value = (index % 2 ? 1 : -1) * 0.21;
      gain.connect(pan);
      pan.connect(this.master);
    } else gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
    this.voices++;
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      pan?.disconnect();
      this.voices--;
    };
  }
  event(kind) {
    const cue = cues[kind];
    if (!Array.isArray(cue)) return;
    const [notes, spacing, duration, voice] = cue;
    notes.forEach((pitch, i) => this.note(hz(pitch), spacing * i, duration, voice, i));
  }
  async visibility(hidden) {
    if (!this.context || !this.enabled) return;
    if (hidden) await this.context.suspend();
    else await this.context.resume();
  }
}
