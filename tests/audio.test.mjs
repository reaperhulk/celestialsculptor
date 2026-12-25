import test from 'node:test';
import assert from 'node:assert/strict';
import { SCORE_BEATS, Soundscape, lookKey, score, starKey } from '../web/audio.js';
class Node {
  constructor() {
    this.gain = {
      value: 0,
      cancelScheduledValues() {},
      setTargetAtTime(value) {
        this.value = value;
      },
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    };
    this.frequency = {
      value: 0,
      cancelScheduledValues() {},
      setTargetAtTime(value) {
        this.value = value;
      },
      setValueAtTime() {},
    };
    this.disconnected = false;
  }
  connect() {}
  disconnect() {
    this.disconnected = true;
  }
  start() {}
  stop() {}
}
class Context {
  constructor() {
    this.state = 'suspended';
    this.currentTime = 0;
    this.nodes = [];
  }
  createGain() {
    return new Node();
  }
  createOscillator() {
    const node = new Node();
    this.nodes.push(node);
    return node;
  }
  async resume() {
    if (this.reject) throw Error('gesture required');
    this.state = 'running';
  }
  async suspend() {
    this.state = 'suspended';
  }
}
test('audio only reports enabled after successful resume and bounds voice resources', async () => {
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = Context;
  try {
    const sound = new Soundscape();
    sound.setVolume(0.25);
    await sound.toggle();
    assert.equal(sound.master.gain.value, 0.2375);
    sound.setVolume(2);
    assert.equal(sound.volume, 1);
    sound.setVolume(NaN);
    assert.equal(sound.volume, 1);
    assert.equal(sound.enabled, true);
    for (let i = 0; i < 50; i++) sound.event('collision');
    assert.equal(sound.voices, 12);
    const notes = sound.context.nodes.filter((node) => node.onended);
    for (const node of notes) {
      node.onended();
      assert.equal(node.disconnected, true);
    }
    assert.equal(sound.voices, 0);
    await sound.toggle();
    sound.context.reject = true;
    await assert.rejects(sound.toggle(), /gesture/);
    assert.equal(sound.enabled, false);
    sound.context.reject = false;
    await sound.toggle();
    await sound.visibility(true);
    assert.equal(sound.context.state, 'suspended');
    await sound.visibility(false);
    assert.equal(sound.context.state, 'running');
  } finally {
    globalThis.AudioContext = previous;
  }
});
test('the score varies by simulation, has an answer and rests before repeating', () => {
  const pass = Array.from({ length: SCORE_BEATS }, (_, beat) => score(beat, true, true));
  for (const notes of pass)
    for (const [pitch, start, voice, length] of notes) {
      assert.ok(pitch >= 36 && pitch <= 98 && start >= 0 && start < 0.8);
      assert.ok(voice.music && length > (voice.attack ?? 0.012));
    }
  assert.notDeepEqual(pass[0], pass[32]);
  assert.notDeepEqual(pass[0], pass[128]);
  assert.ok(pass[2].length > pass[98].length);
  assert.ok(pass[1].length > score(1, false, false).length);
  // A threatened garden adds a heartbeat to every beat, inside the same limits.
  for (let beat = 0; beat < SCORE_BEATS; beat++) {
    const calm = score(beat, true, true),
      tense = score(beat, true, true, true);
    assert.equal(tense.length, calm.length + 2);
    for (const [pitch, start, voice, length] of tense)
      assert.ok(pitch >= 36 && pitch <= 98 && start < 0.8 && length > (voice.attack ?? 0.012));
  }
});
test('every stage of life is heard, and the busiest moment fits the voice limit', () => {
  const played = (life) =>
    Array.from({ length: SCORE_BEATS }, (_, beat) => score(beat, true, true, true, life));
  let fewer = 0;
  for (const life of [1, 2, 3, 4]) {
    const count = played(life).flat().length;
    assert.ok(life === 1 ? count === played(0).flat().length : count > fewer);
    fewer = count;
  }
  const sounding = played(4).flatMap((notes, beat) =>
    notes.map(([pitch, start, , length]) => {
      assert.ok(pitch >= 36 && pitch <= 104 && start < 0.8);
      return [beat * 0.8 + start, beat * 0.8 + start + length + 0.05];
    }),
  );
  const most = Math.max(
    ...sounding.map(([at]) => sounding.filter(([from, to]) => from <= at && to > at).length),
  );
  assert.ok(most <= 22, `${most} at once`);
});
test('the score has an independent mixer and skips missed beats', async () => {
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = Context;
  const sound = new Soundscape();
  try {
    await sound.toggle();
    sound.setMusicVolume(0);
    assert.equal(sound.music.gain.value, 0);
    sound.schedule();
    sound.context.currentTime = 101;
    sound.schedule();
    assert.equal(sound.beat, 2);
    assert.equal(sound.voices, 3);
    assert.ok(sound.musicVoices > 0);
    sound.event('complete');
    assert.equal(sound.music.gain.value, 0);
  } finally {
    if (sound.enabled) await sound.toggle();
    globalThis.AudioContext = previous;
  }
});
test('each kind of star has its own key, shared by music, cues and chimes', async () => {
  assert.deepEqual(
    [0.7, 1, 1.4].map((mass) => starKey(mass)),
    [-3, 0, 2],
  );
  assert.equal(starKey(1, true), -5, 'a black hole sings lower than any star');
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = Context;
  const sound = new Soundscape(),
    heard = [];
  try {
    await sound.toggle();
    sound.note = (frequency) => heard.push(frequency);
    for (const key of [0, -3]) {
      sound.key = key;
      sound.chime({ kind: 'rocky', distance: 1 });
      sound.event('placed');
    }
    const half = heard.length / 2;
    for (let i = 0; i < half; i++)
      assert.ok(Math.abs(12 * Math.log2(heard[i] / heard[i + half]) - 3) < 1e-9);
  } finally {
    if (sound.enabled) await sound.toggle();
    globalThis.AudioContext = previous;
  }
});
test('wind and surf start once, ease between levels and leave nothing behind', async () => {
  class Rich extends Context {
    constructor() {
      super();
      this.sampleRate = 800;
      this.made = [];
      for (const kind of ['Gain', 'Oscillator', 'BiquadFilter', 'BufferSource'])
        this[`create${kind}`] = () => {
          const node = new Node();
          node.Q = {};
          this.made.push(node);
          return node;
        };
    }
    createBuffer(_, length) {
      return {
        copyToChannel: (data) => assert.ok(data.every(Number.isFinite) && data.length === length),
      };
    }
  }
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = Rich;
  const sound = new Soundscape();
  try {
    sound.ambience({ wind: 1, sea: 1 });
    assert.equal(sound.weather, undefined, 'silent until sound is on');
    await sound.toggle();
    const before = sound.context.made.length;
    sound.ambience({ wind: 1, sea: 0 });
    const made = sound.context.made.length;
    sound.ambience({ wind: 1, sea: 0 });
    sound.ambience({ wind: 0.2, sea: 1 });
    sound.ambience({ wind: 0.1, sea: 0, rumble: 1 });
    sound.ambience({ wind: 0.1, sea: 0, hiss: 1 });
    assert.equal(sound.context.made.length, made, 'one set of nodes for the whole visit');
    const { source, nodes } = sound.weather;
    assert.equal(nodes.length, made - before);
    sound.ambience(null);
    source.onended();
    assert.ok(nodes.every((node) => node.disconnected));
    assert.equal(sound.weather, null);
  } finally {
    if (sound.enabled) await sound.toggle();
    globalThis.AudioContext = previous;
  }
});
test('a pulsar adds an even tick, five to a second, and nothing else', () => {
  const ticks = [];
  for (let beat = 0; beat < 8; beat++) {
    const calm = score(beat, true, true),
      timed = score(beat, true, true, false, 0, true),
      added = timed.filter(([, , , length]) => length < 0.1);
    assert.equal(timed.length, calm.length + 4);
    ticks.push(...added.map(([, start]) => beat * 0.8 + start));
  }
  ticks.forEach((at, i) => assert.ok(Math.abs(at - i * 0.2) < 1e-9));
});
test('keys stay within a small step of home and differ between neighbors', () => {
  const keys = Array.from({ length: 16 }, (_, mission) => lookKey(42 + 7919 * mission));
  assert.ok(keys.every((key) => Math.abs(key) <= 3));
  keys.forEach((key, i) => i && assert.notEqual(key, keys[i - 1]));
});
