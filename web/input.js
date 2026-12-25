import { anchoredZoom, clampZoom, panCenter, pinchCamera, worldAt } from './camera.js';
import { displayDiameter } from './appearance.js';
import { aimFromPoint } from './preview.js';
export function wheelZoom(delta, mode = 0, height = 800) {
  if (!Number.isFinite(delta)) return 1;
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? height : 1);
  return Math.exp(Math.max(-150, Math.min(150, pixels)) * 0.002);
}
export function launchFromPoint(x, y, star = { x: 0, y: 0 }) {
  const dx = x - star.x,
    dy = y - star.y;
  return {
    radius: Math.max(0.25, Math.min(6, Math.hypot(dx, dy))),
    angle: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
  };
}
export function nearestBody(
  bodies,
  x,
  y,
  toScreen,
  threshold = 24,
  size = () => 0,
  position = (body) => body.pos,
) {
  let best = null,
    distance = Infinity;
  for (const body of bodies) {
    const p = position(body),
      [sx, sy] = toScreen(p.x, p.y),
      d = Math.hypot(x - sx, y - sy),
      drawn = size(body),
      radius = Math.max(threshold, Number.isFinite(drawn) ? drawn : 0);
    if (d < radius && d < distance) {
      distance = d;
      best = body.id;
    }
  }
  return best;
}
export function installInput(canvas, renderer, { onDraft, onAim = () => {}, onSelect }) {
  const pointers = new Map();
  let pinch = null,
    gesture = null,
    lastTap = null;
  const pixel = (event) => {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  };
  // Zooming keeps a followed world in the middle; only a drag lets go of it.
  const following = () => renderer.follow !== null && renderer.follow !== undefined;
  const active = () => {
    renderer.cameraActiveUntil = performance.now() + 800;
    renderer.cameraTween = null;
    renderer.panVelocity = null;
    renderer.follow = null;
    renderer.steered = true;
  };
  // The draft world and its arrow tip can be dragged whenever they are visible.
  const grabbed = (event) => {
    const handles = renderer.draftHandles?.(),
      p = pixel(event),
      reach = event.pointerType === 'touch' ? 30 : 18;
    if (!handles) return null;
    for (const name of ['aim', 'world'])
      if (Math.hypot(handles[name][0] - p.x, handles[name][1] - p.y) < reach) return name;
    return null;
  };
  const updateAim = (event) => {
    const [x, y] = renderer.toWorld(event.clientX, event.clientY),
      star = renderer.state.bodies[0].pos;
    onAim(aimFromPoint(renderer.draft, x - star.x, y - star.y, renderer.zoom, canvas.clientHeight));
  };
  const updateDraft = (event) => {
    const [x, y] = renderer.toWorld(event.clientX, event.clientY);
    onDraft(launchFromPoint(x, y, renderer.state?.bodies[0].pos));
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    renderer.panVelocity = null;
    pointers.set(event.pointerId, pixel(event));
    if (pointers.size === 2) {
      if (!following()) active();
      const [a, b] = [...pointers.values()],
        middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      pinch = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom: renderer.zoom,
        anchor: worldAt(
          middle,
          canvas.clientWidth,
          canvas.clientHeight,
          renderer.center,
          renderer.zoom,
          renderer.tilt,
        ),
      };
      gesture = null;
      return;
    }
    if (pointers.size === 1)
      gesture = {
        handle: grabbed(event),
        start: pixel(event),
        last: pixel(event),
        center: { ...renderer.center },
        moved: false,
        time: performance.now(),
        velocity: { x: 0, y: 0 },
      };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    const p = pixel(event);
    pointers.set(event.pointerId, p);
    renderer.cameraActiveUntil = performance.now() + 800;
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance > 5 && following()) {
        renderer.cameraTween = null;
        renderer.zoom = clampZoom((pinch.zoom * pinch.distance) / distance);
      } else if (distance > 5) {
        const next = pinchCamera(
          pinch.anchor,
          { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
          canvas.clientWidth,
          canvas.clientHeight,
          (pinch.zoom * pinch.distance) / distance,
          renderer.tilt,
        );
        renderer.zoom = next.zoom;
        renderer.center = next.center;
      }
      return;
    }
    if (!gesture) return;
    if (gesture.handle) {
      gesture.moved = true;
      // A probe leaves from home, so only its direction and speed can be drawn.
      if (gesture.handle === 'aim' || renderer.tour) updateAim(event);
      else updateDraft(event);
      return;
    }
    const dx = p.x - gesture.start.x,
      dy = p.y - gesture.start.y;
    if (Math.hypot(dx, dy) > 4) gesture.moved = true;
    if (gesture.moved && !gesture.started) {
      gesture.started = true;
      gesture.center = { ...renderer.center };
      active();
    }
    if (gesture.moved) {
      if (renderer.inputMode === 'place' && !renderer.tour) updateDraft(event);
      else {
        const now = performance.now(),
          dt = Math.max(8, now - gesture.time),
          before = renderer.center;
        renderer.center = panCenter(
          gesture.center,
          dx,
          dy,
          canvas.clientHeight,
          renderer.zoom,
          renderer.tilt,
        );
        gesture.velocity = {
          x: (renderer.center.x - before.x) / dt,
          y: (renderer.center.y - before.y) / dt,
        };
        gesture.time = now;
      }
    }
    gesture.last = p;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (gesture && pointers.size === 1) {
      if (!gesture.moved && !gesture.handle) {
        const p = pixel(event),
          id = nearestBody(
            renderer.state?.bodies || [],
            p.x,
            p.y,
            (x, y) => renderer.toScreen(x, y),
            event.pointerType === 'touch' ? 28 : 18,
            (b) =>
              renderer.bodyScale?.radius(b) ??
              displayDiameter(b, canvas.clientHeight, renderer.zoom) * 0.31,
            (b) => renderer.displayPositions.get(b.id) || b.pos,
          );
        if (id !== null) {
          renderer.selected = id;
          onSelect();
          if (lastTap?.id === id && performance.now() - lastTap.time < 360) renderer.focus(id);
          lastTap = { id, time: performance.now() };
        } else if (renderer.inputMode === 'place') updateDraft(event);
      } else if (
        !gesture.handle &&
        renderer.inputMode !== 'place' &&
        performance.now() - gesture.time < 80
      ) {
        renderer.panVelocity = gesture.velocity;
        renderer.lastCameraTime = performance.now();
      }
    }
    pointers.delete(event.pointerId);
    pinch = null;
    gesture = null;
    if (pointers.size === 1) {
      const p = [...pointers.values()][0];
      gesture = {
        start: p,
        last: p,
        center: { ...renderer.center },
        moved: true,
        time: performance.now(),
        velocity: { x: 0, y: 0 },
      };
    }
  });
  for (const type of ['pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, (event) => {
      pointers.delete(event.pointerId);
      pinch = null;
      gesture = null;
    });
  canvas.addEventListener('dblclick', (event) => {
    event.preventDefault();
    if (renderer.selected !== null) renderer.focus(renderer.selected);
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const factor = wheelZoom(event.deltaY, event.deltaMode, canvas.clientHeight);
      if (following()) {
        renderer.cameraActiveUntil = performance.now() + 800;
        // On the way to a world, change where the flight ends.
        const flight = renderer.cameraTween || renderer;
        flight.zoom = clampZoom(flight.zoom * factor);
        return;
      }
      active();
      const next = anchoredZoom(
        pixel(event),
        canvas.clientWidth,
        canvas.clientHeight,
        renderer.center,
        renderer.zoom,
        renderer.tilt,
        renderer.zoom * factor,
      );
      renderer.zoom = next.zoom;
      renderer.center = next.center;
    },
    { passive: false },
  );
}

// The world that is already where a new one would start, if any.
export function occupant(state, { radius, angle }) {
  const star = state.bodies[0].pos,
    x = star.x + radius * Math.cos(angle),
    y = star.y + radius * Math.sin(angle);
  return state.bodies.find(
    (body, i) => i && Math.hypot(body.pos.x - x, body.pos.y - y) < Math.max(0.015, 3 * body.radius),
  );
}

// Whether a key belongs to the focused control or to the game. Text fields always keep theirs.
// A button, list or slider keeps them only for someone who moved there with the keyboard.
export function ownsKeys(target, clicked) {
  if (target.matches?.('textarea, input:not([type=range], [type=checkbox])')) return true;
  return !clicked && Boolean(target.matches?.('button, select, input, summary, a'));
}
