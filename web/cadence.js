// Keep a phase clock: small RAF jitter must not turn a 60-Hz target into 30 fps.
export class FrameClock {
  constructor() {
    this.next = -Infinity;
    this.fps = 0;
  }
  // `cost` is what the last frame took, graphics included. A still scene never spends more
  // than a quarter of the page's time on twinkling stars, however slow the device or large
  // the swarm.
  due(
    now,
    { playing = false, batterySaver = false, reduceMotion = false, hidden = false, cost = 0 } = {},
  ) {
    if (hidden) {
      this.next = -Infinity;
      return false;
    }
    const fps = playing ? (batterySaver ? 30 : 60) : reduceMotion ? 15 : 30,
      interval = playing ? 1000 / fps : Math.max(1000 / fps, Math.min(1000, cost * 4));
    if (fps !== this.fps) {
      this.fps = fps;
      this.next = now;
    }
    if (now < this.next - 0.5) return false;
    this.next = now - this.next > interval ? now + interval : this.next + interval;
    return true;
  }
}

// Lowers the drawing resolution while frames hold the page, and gives it back slowly.
// It watches the time from one drawn frame to the next callback, because a slow graphics
// processor delays that and nothing else: the drawing calls themselves return at once.
const SLOW = 180,
  FAST = 45,
  // This many in a row: shaders compiling at the start take a few long frames too.
  TREND = 4;
// Half the pixels of a dense display still look sharp; a plain one has fewer to give.
export const resolutionFloor = (pixelRatio) => Math.max(0.5, Math.min(1, 0.7 / pixelRatio));
export class ResolutionGovernor {
  constructor() {
    this.scale = 1;
    this.slow = 0;
    this.fast = 0;
    // Frames that must run freely before a finer picture is tried. Doubles whenever one
    // proves too much, so the picture never flickers between two sizes.
    this.patience = 180;
  }
  // `gap` is how long the page was held after a drawn frame. Returns the scale to draw at.
  record(gap, floor = 0.5) {
    if (gap > SLOW) {
      this.fast = 0;
      if (++this.slow >= TREND && this.scale > floor) {
        // Fill cost follows the area, so aim straight for a comfortable frame.
        const step = Math.max(0.45, Math.min(0.85, Math.sqrt((SLOW * 0.6) / gap)));
        this.scale = Math.max(floor, this.scale * step);
        this.slow = 0;
        this.patience *= 2;
      }
    } else {
      this.slow = 0;
      this.fast = gap < FAST ? this.fast + 1 : 0;
      if (this.scale < 1 && this.fast >= this.patience) {
        this.scale = Math.min(1, this.scale * 1.2);
        this.fast = 0;
      }
    }
    return this.scale;
  }
}
