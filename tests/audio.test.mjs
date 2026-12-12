import test from 'node:test';
import assert from 'node:assert/strict';
import { Soundscape, score } from '../web/audio.js';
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
    assert.equal(sound.master.gain.value, 0.03);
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
test('the 128 beat score varies by simulation and rests before repeating', () => {
  const pass = Array.from({ length: 128 }, (_, beat) => score(beat, true, true));
  for (const notes of pass)
    for (const [pitch, start, voice, length] of notes) {
      assert.ok(pitch >= 36 && pitch <= 90 && start >= 0 && start < 0.8);
      assert.ok(voice.music && length > (voice.attack ?? 0.012));
    }
  assert.notDeepEqual(pass[0], pass[32]);
  assert.ok(pass[2].length > pass[98].length);
  assert.ok(pass[1].length > score(1, false, false).length);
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
