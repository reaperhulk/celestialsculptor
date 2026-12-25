// The line above the scene: for a few seconds it tells the latest thing worth looking up for.
import { tell } from './chronicle.js';
import { cueOf } from './life.js';
import { label } from './names.js';

const WEIGHT = {
    ignite: 5,
    star: 6,
    dark: 6,
    nova: 6,
    extinct: 5,
    intruder: 4,
    life: 4,
    ring: 4,
    postcard: 4,
    escape: 3,
    absorb: 3,
    disruption: 3,
    collision: 2,
    satellite: 1,
    graze: 1,
  },
  HOLD = 7000;
const fragment = (id) => id != null && label(id).startsWith('Fragment');
export class Headline {
  constructor() {
    this.clear();
  }
  clear() {
    this.text = null;
    this.weight = 0;
    this.until = 0;
  }
  // Something weightier interrupts; anything lighter waits its turn and is dropped.
  hear(events, bodies, now) {
    for (const event of events) {
      const weight = WEIGHT[cueOf(event, bodies)] || 0;
      if (!weight || fragment(event.body) || fragment(event.impact?.consumed)) continue;
      if (now < this.until && weight < this.weight) continue;
      this.text = tell(event);
      this.weight = weight;
      this.until = now + HOLD;
    }
  }
  read(now) {
    return now < this.until ? this.text : null;
  }
}
