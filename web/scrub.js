import { isFragment } from './chronicle.js';

// The slider beside the play button: drag it back to look at an earlier moment, and press
// Run there to take another road.
const LIVE_BODIES = 64,
  LIVE_TICKS = 512 * 60;
// Small, young systems are rebuilt fast enough to follow the thumb.
export const followsThumb = (state) =>
  state.bodies.length <= LIVE_BODIES && state.timeline_end <= LIVE_TICKS;

// Only the newest wish counts while an earlier one is still being answered.
export class Seeker {
  constructor(seek) {
    this.seek = seek;
    this.busy = false;
    this.next = null;
  }
  async to(tick) {
    this.next = tick;
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.next !== null) {
        const wanted = this.next;
        this.next = null;
        await this.seek(wanted);
      }
    } catch {
      // The notebook already says why; the run on screen is unchanged.
      this.next = null;
    } finally {
      this.busy = false;
    }
  }
}
// What is worth going back to, by color. Launches and small debris are not.
const COLORS = {
  collision: '#ff9a56',
  disruption: '#ff9a56',
  intruder: '#ff9a56',
  escape: '#7fb7ff',
  absorb: '#ff6a5a',
  star: '#ffe08a',
  complete: '#8fe3a5',
  life: '#8fe3a5',
  postcard: '#f3e6c8',
};
const MOST_MARKS = 32,
  LEAD = 24,
  isDebris = (id) => id != null && isFragment(id);
// The great moments of this run, kept as they go by, since a state only carries the latest.
export class Moments {
  constructor() {
    this.clear();
  }
  clear() {
    this.list = [];
    this.last = -1;
    this.end = 0;
  }
  hear(state) {
    const end = state.timeline_end || 0;
    // Another road was taken, or another system opened: what came after is no longer true.
    if (end < this.end) this.list = this.list.filter((moment) => moment.tick <= end);
    if (!end || state.config.seed !== this.seed) this.clear();
    this.seed = state.config.seed;
    this.end = end;
    for (const { tick, kind, body, impact } of state.events) {
      if (!tick || !COLORS[kind] || (impact && [body, impact.consumed].some(isDebris))) continue;
      // One mark is enough for everything that happened in the same instant.
      if (this.list.some((m) => m.tick === tick)) continue;
      this.list.push({ tick, kind });
      if (this.list.length > MOST_MARKS) this.list.shift();
    }
  }
  // The next moment on the line from here, shown a little before it, or either end.
  beside(tick, way) {
    const stops = [0, ...this.list.map((m) => Math.max(0, m.tick - LEAD)), this.end].sort(
      (a, b) => a - b,
    );
    return way > 0
      ? (stops.find((stop) => stop > tick) ?? this.end)
      : (stops.findLast((stop) => stop < tick) ?? 0);
  }
  // Ticks on the line, as background layers. The thumb is 16 pixels wide, so its center
  // never reaches the ends of the slider.
  layers() {
    return this.list
      .map(({ tick, kind }) => {
        const at = tick / Math.max(1, this.end);
        return `linear-gradient(${COLORS[kind]},${COLORS[kind]}) calc(${(100 * at).toFixed(2)}% + ${(7 - 14 * at).toFixed(1)}px) 50% / 2px 14px no-repeat`;
      })
      .join(',');
  }
}
export function installScrub(app) {
  const { $ } = app,
    slider = $('scrub'),
    seeker = new Seeker((tick) => app.seek(tick));
  const moments = new Moments();
  let held = false,
    drawn = '';
  slider.oninput = async () => {
    if (!held) {
      held = true;
      // Time stands still while it is being looked through.
      if (app.state.playing) await app.send('play', { value: false }).catch(() => {});
    }
    $('sim-years').textContent = (slider.value / 512).toFixed(2);
    slider.style.setProperty('--at', `${(100 * slider.value) / slider.max}%`);
    if (followsThumb(app.state)) void seeker.to(Number(slider.value));
  };
  slider.onchange = () => {
    held = false;
    void seeker.to(Number(slider.value));
  };
  return {
    async jump(way) {
      const { state } = app,
        to = moments.beside(state.tick, way);
      if (to === state.tick || seeker.busy || state.busy) return;
      if (state.playing) await app.send('play', { value: false }).catch(() => {});
      await seeker.to(to);
    },
    update(state) {
      const end = state.timeline_end || 0;
      moments.hear(state);
      const marks = moments.layers() || 'none';
      if (marks !== drawn) slider.style.background = drawn = marks;
      if (held || seeker.busy) return;
      slider.max = String(end);
      slider.value = String(state.tick);
      slider.disabled = !end || (state.busy && !state.reviewing);
      slider.setAttribute(
        'aria-valuetext',
        `Year ${(state.tick / 512).toFixed(1)} of ${(end / 512).toFixed(1)}`,
      );
      slider.classList.toggle('past', state.reviewing && state.tick < end);
      slider.style.setProperty('--at', `${end ? (100 * state.tick) / end : 100}%`);
    },
  };
}
