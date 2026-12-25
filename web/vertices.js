// Trails of 64 worlds, guides and rings, a dozen impacts, and two dozen comet tails.
export const LINE_CAPACITY = 64 * 192 * 12 + 2400 * 12 + 12 * 90 * 12 + 24 * 24 * 12;
export class VertexStream {
  constructor(capacity) {
    this.data = new Float32Array(capacity);
    this.length = 0;
  }
  ensure(capacity) {
    if (capacity <= this.data.length) return false;
    const data = new Float32Array(2 ** Math.ceil(Math.log2(capacity)));
    data.set(this.data);
    this.data = data;
    return true;
  }
  reset() {
    this.length = 0;
    return this;
  }
  view() {
    return this.data.subarray(0, this.length);
  }
  line(ax, ay, bx, by, c, alpha) {
    let i = this.length;
    if (i + 12 > this.data.length) throw new RangeError('Line vertex capacity exceeded');
    const d = this.data;
    d[i++] = ax;
    d[i++] = ay;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = alpha;
    d[i++] = bx;
    d[i++] = by;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = alpha;
    this.length = i;
  }
  // A piece of a soft ribbon of light, `wide` at each end in scene units. It travels as a
  // line whose alpha is the width, below zero. All pieces share the ribbon's `axis`, so they
  // meet without a seam; `fade` is how bright the far end is beside the near one.
  band(ax, ay, wideA, bx, by, wideB, color, fade, axis) {
    // Zero would read as an ordinary line.
    this.line(ax, ay, bx, by, color, -Math.max(wideA, 1e-6));
    const d = this.data,
      i = this.length - 4;
    d[i] = axis[0];
    d[i + 1] = axis[1];
    d[i + 2] = fade;
    d[i + 3] = -wideB;
  }
}
// Floats in one point() record.
export const POINT_FLOATS = 23;
const NO_STYLE = [0, 0, 0, 0],
  DEFAULT_LIGHT = [-0.6, 0.5, 1];
export class PlanetStream extends VertexStream {
  point(
    x,
    y,
    size,
    c,
    kind,
    selected,
    style = NO_STYLE,
    light = DEFAULT_LIGHT,
    heat = 0,
    glow = NO_STYLE,
    life = 0,
    ring = 0,
    shadow = NO_STYLE,
  ) {
    let i = this.length;
    if (i + POINT_FLOATS > this.data.length)
      throw new RangeError('Planet vertex capacity exceeded');
    const d = this.data;
    d[i++] = x;
    d[i++] = y;
    d[i++] = size;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = kind;
    d[i++] = selected;
    d[i++] = style[0];
    d[i++] = style[1];
    d[i++] = style[2];
    d[i++] = style[3];
    d[i++] = light[0];
    d[i++] = light[1];
    d[i++] = light[2];
    d[i++] = heat;
    d[i++] = glow[0];
    d[i++] = glow[1];
    d[i++] = glow[2];
    d[i++] = life;
    d[i++] = ring;
    d[i++] = shadow[0];
    d[i++] = shadow[1];
    this.length = i;
  }
}
