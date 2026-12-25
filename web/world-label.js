// A name beside the world under the pointer, or beside the selected one.
import { nearestBody } from './input.js';
import { worldType } from './appearance.js';
import { isComet } from './effects.js';
import { canLive, livingWorld } from './life.js';
import { isProbe, label } from './names.js';

export function describe(body, state) {
  if (isProbe(body.id)) return 'on its way';
  if (body.parent !== null && body.parent !== undefined) return `moon of ${label(body.parent)}`;
  const moons = state.bodies.filter((b) => b.parent === body.id).length,
    orbit = state.orbits.find(([id]) => id === body.id)?.[1],
    parts = [
      orbit?.habitable && canLive(state, body.id)
        ? livingWorld(state, body.id)
        : isComet(body, orbit)
          ? 'comet'
          : worldType(body.kind, body.mass),
    ];
  if (orbit && !orbit.bound) parts.push('leaving');
  // What circles another sun is a planet, whatever the books call it.
  const kept = body.kind === 'dwarf' ? 'planet' : 'moon';
  if (moons) parts.push(`${moons} ${kept}${moons === 1 ? '' : 's'}`);
  return parts.join(' · ');
}
export function installWorldLabel(app) {
  const { $ } = app,
    canvas = $('universe'),
    tag = $('world-label'),
    name = document.createElement('strong'),
    detail = document.createElement('small');
  tag.append(name, detail);
  let pointer = null,
    shown = '';
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    // A pressed pointer is dragging the view, not asking about a world.
    pointer =
      event.pointerType === 'mouse' && !event.buttons
        ? { x: event.clientX - box.left, y: event.clientY - box.top }
        : null;
    if (app.renderer) app.renderer.cameraActiveUntil = performance.now() + 300;
  });
  canvas.addEventListener('pointerleave', () => (pointer = null));
  function subject(renderer) {
    if (renderer.ground) return null;
    // The star needs no caption, and a tour introduces each world as it arrives.
    if (renderer.director) return renderer.director.subject;
    const place = (body) => renderer.displayPositions.get(body.id) || body.pos;
    const hovered =
      pointer &&
      nearestBody(
        renderer.state.bodies,
        pointer.x,
        pointer.y,
        (x, y) => renderer.toScreen(x, y),
        14,
        (body) => renderer.bodyScale.radius(body),
        place,
      );
    canvas.classList.toggle('over-world', Number.isInteger(hovered));
    return hovered || (renderer.clean ? null : renderer.selected);
  }
  return {
    update() {
      const renderer = app.renderer,
        state = renderer?.state,
        id = state && subject(renderer),
        body = id ? state.bodies.find((b) => b.id === id) : null,
        position = body && renderer.displayPositions.get(id);
      let point = position && renderer.toScreen(position.x, position.y);
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (point && (point[0] < 0 || point[1] < 0 || point[0] > width || point[1] > height))
        point = null;
      if (tag.hidden !== !point) tag.hidden = !point;
      if (!point) return;
      const text = `${label(id)}\n${describe(body, state)}`;
      if (text !== shown) {
        shown = text;
        [name.textContent, detail.textContent] = text.split('\n');
      }
      // Below the globe, and never past the edge of the scene.
      const half = tag.offsetWidth / 2 + 6,
        x = Math.max(half, Math.min(width - half, point[0])),
        drop = Math.min(renderer.bodyScale.radius(body), height / 3) + 9,
        y =
          point[1] + drop + tag.offsetHeight > height - 4
            ? point[1] - drop - tag.offsetHeight
            : point[1] + drop;
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
    },
  };
}
