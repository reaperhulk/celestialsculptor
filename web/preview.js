import { launchPath } from './geometry.js';
export class PreviewCache {
  constructor() {
    this.key = null;
    this.path = [];
  }
  update(draft) {
    const key = draft ? `${draft.radius}:${draft.angle}:${draft.speed}:${draft.radial || 0}` : null;
    if (key !== this.key) {
      this.key = key;
      this.path = draft ? launchPath(draft.radius, draft.angle, draft.speed, draft.radial) : [];
    }
    return this.path;
  }
}
// Reveal a launch site only when the player changes its conditions, never while panning.
export function draftOutsideView(point, width, height, margin = 32) {
  return (
    point[0] < margin ||
    point[0] > width - margin ||
    point[1] < margin ||
    point[1] > height - margin
  );
}
export function draftZoom(draft, width, height, tilt, zoom, margin = 32) {
  return (
    Math.max(
      zoom,
      (Math.abs(draft.radius * Math.cos(draft.angle)) * height) / Math.max(1, width - 2 * margin),
      (Math.abs(draft.radius * Math.sin(draft.angle)) * tilt * height) /
        Math.max(1, height - 2 * margin),
    ) * 1.05
  );
}

// The aiming arrow: its length in the orbital plane is proportional to launch speed.
export const aimLength = (zoom, height) =>
  (Math.min(84, Math.max(48, height * 0.17)) * 2 * zoom) / height;
export function aimPoint(draft, zoom, height) {
  const scale = aimLength(zoom, height),
    cos = Math.cos(draft.angle),
    sin = Math.sin(draft.angle),
    out = draft.radius + (draft.radial || 0) * scale,
    along = draft.speed * scale;
  return [out * cos - along * sin, out * sin + along * cos];
}
// The inverse: a dragged arrow tip, relative to the star, as launch controls.
export function aimFromPoint(draft, x, y, zoom, height, limit = 2.2) {
  const scale = aimLength(zoom, height),
    cos = Math.cos(draft.angle),
    sin = Math.sin(draft.angle),
    radial = (x * cos + y * sin - draft.radius) / scale,
    along = (y * cos - x * sin) / scale;
  let speed = Math.min(limit, Math.hypot(radial, along)),
    pitch = (Math.atan2(radial, Math.abs(along)) * 180) / Math.PI;
  // Circular launches are the common goal, so the arrow settles there.
  if (Math.abs(pitch) < 4) pitch = 0;
  if (pitch === 0 && Math.abs(speed - 1) < 0.04) speed = 1;
  return { speed, pitch, direction: along < 0 ? -1 : 1 };
}
