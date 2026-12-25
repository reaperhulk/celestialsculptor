// Keep a phase clock: small RAF jitter must not turn a 60-Hz target into 30 fps.
export class FrameClock {
  constructor() {
    this.next = -Infinity;
    this.fps = 0;
  }
  // `cost` is what the last frame took. A still scene never spends more than a quarter of
  // the page's time on twinkling stars, however slow the device or large the swarm.
  due(
    now,
    { playing = false, batterySaver = false, reduceMotion = false, hidden = false, cost = 0 } = {},
  ) {
    if (hidden) {
      this.next = -Infinity;
      return false;
    }
    const fps = playing ? (batterySaver ? 30 : 60) : reduceMotion ? 15 : 30,
      interval = playing ? 1000 / fps : Math.max(1000 / fps, Math.min(250, cost * 4));
    if (fps !== this.fps) {
      this.fps = fps;
      this.next = now;
    }
    if (now < this.next - 0.5) return false;
    this.next = now - this.next > interval ? now + interval : this.next + interval;
    return true;
  }
}
