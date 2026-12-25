import { isDark } from './old-star.js';
import { isProbe, label } from './names.js';
export const MIN_ZOOM = 0.003,
  MAX_ZOOM = 20;
export const clampZoom = (value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
// As close as the middle of the view may come: a globe there fills nine tenths of the
// height and no more, or a star would leave nothing on screen but white.
// A probe is drawn at one size, so there is nothing more to see from nearer.
const PROBE = 0.03,
  SMALL = 0.3 * 3.003e-6;
export function closest(bodies, center, at = (body) => body.pos) {
  let zoom = MIN_ZOOM;
  for (const body of bodies) {
    const radius = isProbe(body.id) ? PROBE : body.radius;
    if (!(radius / 0.9 > zoom)) continue;
    const p = at(body),
      aside = Math.hypot(p.x - center.x, p.y - center.y) / radius;
    if (aside < 1) zoom = Math.max(zoom, (radius / 0.9) * (1 - aside * aside));
  }
  return zoom;
}
export function worldAt(pixel, width, height, center, zoom, tilt) {
  return {
    x: center.x + ((pixel.x - width / 2) * 2 * zoom) / height,
    y: center.y - ((pixel.y - height / 2) * 2 * zoom) / (height * tilt),
  };
}
export function anchoredZoom(pixel, width, height, center, zoom, tilt, nextZoom) {
  const anchor = worldAt(pixel, width, height, center, zoom, tilt),
    value = clampZoom(nextZoom);
  return {
    zoom: value,
    center: {
      x: anchor.x - ((pixel.x - width / 2) * 2 * value) / height,
      y: anchor.y + ((pixel.y - height / 2) * 2 * value) / (height * tilt),
    },
  };
}
export function panCenter(center, dx, dy, height, zoom, tilt) {
  return {
    x: center.x - (dx * 2 * zoom) / height,
    y: center.y + (dy * 2 * zoom) / (height * tilt),
  };
}
export function pinchCamera(anchor, pixel, width, height, zoom, tilt) {
  const value = clampZoom(zoom);
  return {
    zoom: value,
    center: {
      x: anchor.x - ((pixel.x - width / 2) * 2 * value) / height,
      y: anchor.y + ((pixel.y - height / 2) * 2 * value) / (height * tilt),
    },
  };
}
export function sceneContext(state, center, zoom, width, height, tilt, follow) {
  const tracked = state.bodies.find((b) => b.id === follow),
    host = zoom < 0.5 ? (tracked?.parent ?? tracked?.id) : null;
  if (host && isProbe(host)) return `${label(host)} · on its way`;
  if (host) {
    const count = state.bodies.filter((b) => b.parent === host).length,
      body = state.bodies.find((b) => b.id === host),
      // What circles another sun is a planet.
      kept = body?.kind === 'dwarf' ? 'planet' : 'moon';
    // Nobody expects a moon around a rock or a comet.
    if (!count && body?.mass <= SMALL) return label(host);
    return `${label(host)} · ${count || 'no'} ${kept}${count === 1 ? '' : 's'}`;
  }
  const star = state.bodies[0],
    hx = (zoom * width) / Math.max(1, height),
    hy = zoom / tilt,
    dx = Math.abs(star.pos.x - center.x),
    dy = Math.abs(star.pos.y - center.y);
  const near = Math.hypot(Math.max(0, dx - hx), Math.max(0, dy - hy)),
    far = Math.hypot(dx + hx, dy + hy);
  // Nothing is warm around a star that has gone out.
  return !isDark(state) && near <= state.status.zone_outer && far >= state.status.zone_inner
    ? 'Potential habitable zone'
    : 'System view';
}
