import { orbitPitch } from './chimes.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// MIDI pitches, spacing, decay and synthesis parameters
const cues = {
  complete: [[50, 57, 62, 66, 69, 71, 74], 0.145, 2.1, { level: 0.29 }],
  objective: [[69, 76], 0.09, 0.7, { level: 0.2 }],
  satellite: [[64, 76], 0.22, 1.64, { level: 0.23 }],
  disruption: [[55, 50, 42, 33], 0.093, 0.91, { wave: 'triangle', bend: 0.65 }],
  graze: [[83, 78], 0.083, 0.44, { bend: 0.83, level: 0.18 }],
  collision: [[48, 36], 0.035, 0.56, { wave: 'triangle', bend: 0.39 }],
  absorb: [[45, 40], 0.17, 1.32, { bend: 0.51, attack: 0.09 }],
  escape: [[81, 76, 69, 57], 0.21, 1.23, { bend: 0.94 }],
  seed: [[52, 59, 64, 71], 0.14, 0.88, { level: 0.22 }],
  // A rescue's warning, two low bells, and the major lift once the sky is clear.
  alarm: [[57, 56, 57, 56], 0.24, 0.9, { wave: 'triangle', level: 0.24 }],
  // A new shape in the dark: one far, low call.
  intruder: [[45, 52], 0.5, 2.2, { wave: 'triangle', level: 0.2, attack: 0.08 }],
  clear: [[62, 66, 69, 74], 0.1, 1.5, { level: 0.22 }],
  // A new sun: a chord that climbs out of the lowest note.
  ignite: [[33, 45, 52, 57, 61, 64, 69], 0.16, 2.6, { level: 0.26, attack: 0.05 }],
  // A star's last days: a slow, falling fifth far below everything.
  star: [[50, 45, 38, 33], 0.42, 3.4, { wave: 'triangle', bend: 0.94, level: 0.26, attack: 0.09 }],
  // A star goes out: everything slides down into one note.
  dark: [[57, 50, 45, 38, 26], 0.22, 4.4, { wave: 'triangle', bend: 0.5, level: 0.28 }],
  // A star blows apart: a hammer blow far below, and a chord that keeps ringing.
  nova: [[21, 28, 33, 45, 52, 59, 64], 0.05, 5.2, { wave: 'triangle', bend: 0.72, level: 0.34 }],
  // Life takes hold: a rising pentatonic breath. Its end is the same shape, falling.
  life: [[62, 66, 69, 73, 78], 0.13, 1.9, { level: 0.2, attack: 0.04 }],
  // A postcard arrives: two small bells and an open fifth above them.
  postcard: [[79, 83, 86, 91], 0.09, 1.6, { level: 0.16, attack: 0.01 }],
  // A ring is born: thin glass, settling.
  ring: [[90, 85, 83, 78, 74], 0.11, 2.4, { level: 0.15, attack: 0.02 }],
  extinct: [[57, 53, 50, 45], 0.26, 1.9, { wave: 'triangle', bend: 0.8, level: 0.24 }],
  nudge: [[62, 64], 0.085, 0.29, { bend: 1.08 }],
  migration: [[50, 57], 0.29, 1.24, { bend: 1.5 }],
  spin: [[69, 76, 69, 76], 0.065, 0.31, { level: 0.16 }],
  placed: [[57, 64], 0.075, 0.36, { wave: 'triangle' }],
  launch: [[45, 52, 59], 0.18, 1.4, {}],
};
// Partials for one world's bell: [frequency ratio, level, seconds].
const bells = {
  rocky: [
    [1, 0.2, 1.1],
    [3.01, 0.05, 0.35],
  ],
  ice: [
    [2, 0.12, 1.7],
    [5.42, 0.035, 0.8],
  ],
  giant: [
    [0.5, 0.24, 2.6],
    [1, 0.12, 1.9],
    [1.51, 0.05, 1.2],
  ],
  dwarf: [
    [0.5, 0.26, 3.4],
    [0.75, 0.1, 2.6],
    [2, 0.04, 1.4],
  ],
};
// Decaying stereo noise for the reverb. Seeded, so every session has the same room.
export function impulse(length, channel) {
  const data = new Float32Array(length);
  let seed = 0x2f6e2b1 + channel * 977,
    smooth = 0;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const t = i / length;
    // The tail darkens as it fades.
    smooth += (seed / 2 ** 31 - smooth) * (0.75 - 0.6 * t);
    data[i] = smooth * (1 - t) ** 3.2;
  }
  return data;
}
// Loud enough to hear on a phone; the limiter below holds the busiest moments.
const MASTER = 0.95;
// Each kind of star has its own key: small ones sound lower and warmer.
// Around a black hole the music sinks by a fourth.
export const starKey = (mass, hole = false) =>
  (mass < 0.85 ? -3 : mass > 1.2 ? 2 : 0) - (hole ? 5 : 0);
// Challenges and seeds each sit a little higher or lower, as they each have their own sky.
export const lookKey = (look) => [0, 2, -2, 3, -1][look % 5];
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
    this.chimes = true;
    this.key = 0;
    this.lastChimes = new Map();
    this.lastPreview = null;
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
      this.master.gain.setTargetAtTime(MASTER * this.volume, this.context.currentTime, 0.04);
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
      for (const [pitch, delay, voice, duration] of score(
        this.beat,
        this.playing,
        this.rich,
        this.tense,
        this.life,
        this.pulsar,
      ))
        this.note(hz(pitch + this.key), this.nextBeat - now + delay, duration, voice);
      this.nextBeat += 0.8;
      this.beat = (this.beat + 1) % SCORE_BEATS;
    }
  }
  async toggle() {
    if (!this.context) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) throw new Error('Sound is unavailable in this browser.');
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = MASTER * this.volume;
      this.connectOutput();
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
  // Everything that is heard, as a stream to record. Null while sound is off.
  tap() {
    if (!this.enabled || !this.context?.createMediaStreamDestination) return null;
    const node = this.context.createMediaStreamDestination(),
      { out } = this;
    out.connect(node);
    return { stream: node.stream, close: () => out.disconnect(node) };
  }
  // Master feeds a limiter directly and through a long, quiet reverb.
  connectOutput() {
    const ctx = this.context,
      limiter = ctx.createDynamicsCompressor?.() || null;
    if (limiter) {
      limiter.threshold.value = -9;
      limiter.ratio.value = 8;
      limiter.connect(ctx.destination);
    }
    const out = limiter || ctx.destination;
    this.master.connect(out);
    this.out = limiter || this.master;
    const room = ctx.createConvolver?.();
    if (!room) return;
    const length = Math.round(ctx.sampleRate * 3.2),
      buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (const channel of [0, 1]) buffer.copyToChannel(impulse(length, channel), channel);
    room.buffer = buffer;
    const wet = ctx.createGain();
    wet.gain.value = 0.9;
    this.master.connect(room);
    room.connect(wet);
    wet.connect(out);
  }
  // A short filtered burst gives impacts a body that oscillators alone lack.
  thud(mass = 1, level = 0.5) {
    const ctx = this.context;
    if (!this.enabled || ctx?.state !== 'running' || !ctx.createBufferSource || this.voices >= 12)
      return;
    const size = Math.max(0, Math.min(1, Math.log10(Math.max(mass, 0.1) * 10) / 4)),
      seconds = 0.35 + 0.9 * size,
      now = ctx.currentTime,
      length = Math.round(ctx.sampleRate * seconds),
      buffer = ctx.createBuffer(1, length, ctx.sampleRate),
      source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    buffer.copyToChannel(impulse(length, 3), 0);
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500 - 900 * size, now);
    filter.frequency.setTargetAtTime(90, now, seconds * 0.25);
    gain.gain.value = level * (0.7 + 1.6 * size);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    this.voices++;
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      this.voices--;
    };
  }
  // What the air sounds like to someone standing in it: wind, surf where there is
  // water, and on a moon its giant squeezes the rumble of volcanoes or the hiss of fountains,
  // felt through the ground. Levels ease from 0 to 1; null lets it fade away.
  ambience(levels) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const ctx = this.context,
      now = ctx.currentTime;
    if (!this.weather) {
      if (!levels || !ctx.createBiquadFilter) return;
      const length = ctx.sampleRate * 7,
        buffer = ctx.createBuffer(2, length, ctx.sampleRate),
        source = ctx.createBufferSource();
      for (const channel of [0, 1]) {
        const data = new Float32Array(length);
        let seed = 77 + channel;
        for (let i = 0; i < length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
          data[i] = seed / 2 ** 31;
        }
        // The end runs into the beginning without a click.
        const seam = Math.round(ctx.sampleRate / 4);
        for (let i = 0; i < seam; i++)
          data[length - seam + i] =
            data[length - seam + i] * Math.sqrt(1 - i / seam) +
            data[seam - 1 - i] * Math.sqrt(i / seam);
        buffer.copyToChannel(data, channel);
      }
      source.buffer = buffer;
      source.loop = true;
      const nodes = [source],
        branch = (type, frequency, q, rate, sway, depth) => {
          const filter = ctx.createBiquadFilter(),
            swell = ctx.createGain(),
            level = ctx.createGain(),
            slow = ctx.createOscillator(),
            tune = ctx.createGain(),
            lift = ctx.createGain();
          filter.type = type;
          filter.frequency.value = frequency;
          filter.Q.value = q;
          slow.frequency.value = rate;
          tune.gain.value = sway;
          lift.gain.value = depth;
          swell.gain.value = 1 - depth;
          level.gain.value = 0;
          slow.connect(tune);
          tune.connect(filter.frequency);
          slow.connect(lift);
          lift.connect(swell.gain);
          source.connect(filter);
          filter.connect(swell);
          swell.connect(level);
          level.connect(this.master);
          slow.start(now);
          nodes.push(slow, filter, swell, level, tune, lift);
          return level.gain;
        };
      this.weather = {
        nodes,
        source,
        wind: branch('bandpass', 420, 0.9, 0.07, 180, 0.35),
        sea: branch('lowpass', 620, 0.3, 0.13, 260, 0.48),
        rumble: branch('lowpass', 85, 0.8, 0.19, 35, 0.6),
        hiss: branch('bandpass', 2400, 0.7, 0.11, 700, 0.5),
      };
      source.start(now);
    }
    const { wind, sea, rumble, hiss, nodes, source } = this.weather,
      key = `${levels?.wind} ${levels?.sea} ${levels?.rumble} ${levels?.hiss}`;
    if (key === this.weather.key) return;
    this.weather.key = key;
    wind.setTargetAtTime(0.27 * (levels?.wind || 0), now, 0.8);
    sea.setTargetAtTime(0.26 * (levels?.sea || 0), now, 0.8);
    rumble.setTargetAtTime(0.75 * (levels?.rumble || 0), now, 0.8);
    hiss.setTargetAtTime(0.05 * (levels?.hiss || 0), now, 0.8);
    if (levels) return;
    this.weather = null;
    for (const node of nodes) node.stop?.(now + 5);
    source.onended = () => nodes.forEach((node) => node.disconnect());
  }
  // The note of a world, spread across the stereo field by orbital distance.
  chime({ id = null, kind = 'rocky', distance = 1, level = 1 }) {
    if (!this.enabled) return;
    const now = this.context.currentTime;
    if (id !== null) {
      // Fast playback turns bells into a texture instead of a machine gun.
      if (now - (this.lastChimes.get(id) ?? -1) < 0.32) return;
      this.lastChimes.set(id, now);
      if (this.lastChimes.size > 256) this.lastChimes.clear();
    }
    const pan = ((id ?? 1) % 2 ? 1 : -1) * Math.min(0.6, 0.12 * distance);
    for (const [ratio, loudness, seconds] of bells[kind] || bells.rocky)
      this.note(hz(orbitPitch(distance) + this.key) * ratio, 0, seconds, {
        level: loudness * level,
        attack: 0.006,
        pan,
      });
  }
  // While a launch distance changes, sound each new note once.
  preview(kind, distance) {
    const pitch = orbitPitch(distance);
    if (pitch === this.lastPreview) return;
    const first = this.lastPreview === null;
    this.lastPreview = pitch;
    if (!first) this.chime({ kind, distance, level: 0.45 });
  }
  note(frequency, start, duration = 0.65, voice = {}, index = 0) {
    if (
      !this.enabled ||
      this.context?.state !== 'running' ||
      (voice.music ? this.musicVoices >= 22 : this.voices >= 12)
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
    // A second, slightly sharp oscillator and a low-pass turn a plain wave into strings.
    const twin = voice.detune ? ctx.createOscillator() : null,
      filter = voice.cutoff && ctx.createBiquadFilter ? ctx.createBiquadFilter() : null;
    if (filter) {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(voice.cutoff * 0.6, now);
      filter.frequency.linearRampToValueAtTime(voice.cutoff, now + duration * 0.45);
      filter.connect(gain);
    }
    osc.connect(filter || gain);
    if (twin) {
      twin.type = osc.type;
      twin.frequency.setValueAtTime(frequency * 2 ** (voice.detune / 1200), now);
      twin.connect(filter || gain);
      twin.start(now);
      twin.stop(now + duration + 0.05);
    }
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
      twin?.disconnect();
      filter?.disconnect();
      gain.disconnect();
      pan?.disconnect();
      this[counter]--;
    };
  }
  event(kind, impact = null) {
    if (impact || kind === 'absorb')
      this.thud((impact?.mass || 0) / 3.003e-6, kind === 'graze' ? 0.22 : 0.5);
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
    notes.forEach((pitch, i) => this.note(hz(pitch + this.key), spacing * i, duration, voice, i));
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

// Four passes over an eight-bar theme, then four over its answer, which stays lower and
// moves more slowly before it climbs home. Each entry holds bass, pad and bell pitches.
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
const answer = [
  [38, 57, 64, 77, 76, 72],
  [40, 55, 62, 74, 71, 67],
  [41, 57, 64, 76, 72, 69],
  [43, 55, 62, 74, 76, 79],
  [45, 60, 67, 83, 79, 76],
  [41, 60, 69, 84, 81, 77],
  [40, 60, 67, 79, 76, 83],
  [43, 57, 62, 81, 83, 86],
];
export const SCORE_BEATS = 256;
const bass = { music: true, wave: 'triangle', cutoff: 420, attack: 0.13, level: 0.26 };
const strings = { music: true, wave: 'sawtooth', detune: 9, cutoff: 820, attack: 1.1 };
export function score(beat, playing, rich, tense = false, life = 0, pulsar = false) {
  const bar = Math.floor(beat / 4) % 8,
    pulse = beat % 4,
    pass = Math.floor(beat / 32) % 4;
  const [root, low, high, ...melody] = (beat < 128 ? bars : answer)[bar],
    notes = [];
  if (!pulse) notes.push([root, 0, bass, 3.65]);
  if (!pulse) notes.push([low, 0.08, { ...strings, level: 0.052, pan: -0.42 }, 4.5]);
  if (!pulse) notes.push([high, 0.24, { ...strings, level: 0.044, attack: 1.4, pan: 0.42 }, 4.1]);
  if (pulse !== 1 && (pass !== 3 || pulse === 0))
    notes.push([
      (pass === 1 ? melody.reverse() : melody)[pulse === 0 ? 0 : pulse - 1],
      pulse === 3 ? 0.34 : 0,
      { music: true, level: 0.16, attack: 0.032 },
      2.36,
    ]);
  // A glassy octave rides on the first bell of each bar.
  if (!pulse && pass !== 3)
    notes.push([melody[0] + 12, 0.01, { music: true, level: 0.03, attack: 0.004 }, 1.3]);
  if (playing && pass !== 3)
    notes.push([
      [low, high, root + 12, high][pulse],
      0.4,
      { music: true, wave: 'triangle', level: 0.074, pan: pulse % 2 ? 0.29 : -0.29 },
      0.72,
    ]);
  // Each stage of life adds its own small voice: birds once there are forests, a quick
  // pattern like lit windows over the cities, and one long climbing call for the ships.
  if (life >= 2 && bar % 2 && pulse === 2)
    for (const [i, up] of [0, 2, 7].entries())
      notes.push([
        high + 24 + up,
        0.1 + i * 0.09,
        { music: true, level: 0.035, attack: 0.012, pan: bar % 4 === 1 ? 0.55 : -0.55 },
        0.2,
      ]);
  if (life >= 3 && pass !== 3 && pulse % 2)
    for (const [i, pitch] of [low + 12, high + 12, low + 24].entries())
      notes.push([
        pitch,
        0.05 + i * 0.2,
        { music: true, wave: 'triangle', cutoff: 1500, level: 0.04, attack: 0.008, pan: 0.2 },
        0.3,
      ]);
  if (life >= 4 && bar === 6 && !pulse)
    notes.push([root + 31, 0, { ...strings, level: 0.05, bend: 1.4983, attack: 0.9 }, 3.4]);
  // Something is on course for a living world: a heartbeat under the theme.
  if (tense)
    for (const delay of [0.02, 0.3])
      notes.push([
        root,
        delay,
        {
          music: true,
          wave: 'triangle',
          cutoff: 260,
          attack: 0.02,
          level: delay < 0.1 ? 0.34 : 0.22,
        },
        0.24,
      ]);
  // A pulsar keeps time: a small dry tick, the first of each bar a little brighter.
  if (pulsar)
    for (let i = 0; i < 4; i++)
      notes.push([
        i || pulse ? 88 : 95,
        i * 0.2,
        { music: true, level: i ? 0.045 : 0.075, attack: 0.002, pan: i % 2 ? 0.36 : -0.36 },
        0.055,
      ]);
  if (rich && pulse === 1)
    notes.push([high + 12, 0.12, { music: true, level: 0.085, attack: 0.14, pan: 0.46 }, 1.83]);
  if (pass === 2 && pulse === 3)
    notes.push([root + 12, 0, { music: true, level: 0.14, attack: 0.05 }, 0.81]);
  return notes;
}
