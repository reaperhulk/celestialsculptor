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
export function installScrub(app) {
  const { $ } = app,
    slider = $('scrub'),
    seeker = new Seeker((tick) => app.seek(tick));
  let held = false;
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
    update(state) {
      const end = state.timeline_end || 0;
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
