import { POINT_FLOATS } from '../../web/vertices.js';
import { test, expect } from './fixtures.js';

test(
  'close giants have separated rendered surfaces and remain selectable',
  { tag: '@layout' },
  async ({ page }, testInfo) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'celestial-sculptor.experiment.v1',
        JSON.stringify({
          version: 7,
          config: { seed: 42, mission: null, star_mass: 1 },
          commands: [3.2, 3.8].map((radius) => ({
            tick: 0,
            command: {
              type: 'launch_mass',
              kind: 'giant',
              mass: 318,
              radius,
              angle: 2.2,
              speed: 1,
            },
          })),
          end_tick: 0,
        }),
      );
      const upload = WebGL2RenderingContext.prototype.bufferSubData,
        draw = WebGL2RenderingContext.prototype.drawArraysInstanced;
      let vertices;
      WebGL2RenderingContext.prototype.bufferSubData = function (...args) {
        vertices = args[2];
        return upload.apply(this, args);
      };
      WebGL2RenderingContext.prototype.drawArraysInstanced = function (...args) {
        window.__planetVertices = Array.from(vertices);
        return draw.apply(this, args);
      };
    });
    await page.goto('./?fps=1');
    await expect(page.locator('#play')).toBeEnabled();
    await expect(page.locator('#planet-count')).toHaveText('2');
    await expect
      .poll(() => page.evaluate(() => window.__celestialPerformance?.camera?.zoom || 0))
      .toBeGreaterThan(0);
    // The first view settles on whatever shows both paths.
    let zoom = 0;
    await expect
      .poll(async () => {
        const last = zoom;
        zoom = await page.evaluate(() => window.__celestialPerformance.camera.zoom);
        return zoom === last;
      })
      .toBe(true);
    const r = await page.locator('#universe').boundingBox(),
      center = { x: 3.5 * Math.cos(2.2), y: 3.5 * Math.sin(2.2) },
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(
      x - (center.x * r.height) / (2 * zoom),
      y + (center.y * 0.62 * r.height) / (2 * zoom),
      {
        steps: 5,
      },
    );
    await page.waitForTimeout(100);
    await page.mouse.up();
    await page.mouse.move(x, y);
    for (let i = 0; i < 24; i++) {
      const before = await page.evaluate(() => window.__celestialPerformance.camera.zoom);
      if (before < 1.5) break;
      await page.mouse.wheel(0, -150);
      await expect
        .poll(() => page.evaluate(() => window.__celestialPerformance.camera.zoom))
        .toBeLessThan(before * 0.95);
    }
    await expect
      .poll(() => page.evaluate(() => window.__celestialPerformance?.camera?.zoom || 10))
      .toBeLessThan(1.5);
    const geometry = await page.evaluate((record) => {
      const vertices = window.__planetVertices,
        giants = [];
      for (let i = 0; i < vertices.length; i += record)
        if (vertices[i + 6] === 3)
          giants.push({ x: vertices[i], y: vertices[i + 1], radius: vertices[i + 2] * 0.31 });
      const canvas = document.querySelector('#universe').getBoundingClientRect(),
        camera = window.__celestialPerformance.camera;
      return {
        giants,
        canvas: { x: canvas.x, y: canvas.y, width: canvas.width, height: canvas.height },
        camera,
      };
    }, POINT_FLOATS);
    expect(geometry.giants).toHaveLength(2);
    const [a, b] = geometry.giants,
      c = geometry.canvas,
      cam = geometry.camera,
      distance = (Math.hypot(a.x - b.x, (a.y - b.y) * 0.62) * c.height) / (2 * cam.zoom);
    expect(a.radius + b.radius).toBeLessThan(distance);
    await page.mouse.click(
      c.x + c.width / 2 + ((a.x - cam.x) * c.height) / (2 * cam.zoom),
      c.y + c.height / 2 - ((a.y - cam.y) * 0.62 * c.height) / (2 * cam.zoom),
    );
    await expect(page.locator('.body-summary')).toContainText('318 Earth masses');
    if (['desktop', 'phone'].includes(testInfo.project.name))
      await page.screenshot({
        path: testInfo.outputPath(`review-close-giants-${testInfo.project.name}.png`),
      });
  },
);

test('round stellar surface fits within the projected contact radius at every zoom', async ({
  page,
}) => {
  await page.goto('./');
  const samples = await page.evaluate(async () => {
    const { default: init, Simulation } = await import('./pkg/celestial_wasm.js');
    const { Renderer } = await import('./renderer.js');
    await init();
    const sim = new Simulation(JSON.stringify({ seed: 42, mission: null, star_mass: 1 }));
    const state = JSON.parse(sim.snapshot());
    sim.free();
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'width:640px;height:480px';
    const renderer = new Renderer(canvas);
    renderer.setState(state);
    const result = [];
    for (const zoom of [0.12, 0.5, 1.5]) {
      renderer.zoom = zoom;
      renderer.draw(1);
      const gl = renderer.gl;
      const pixel = new Uint8Array(4);
      for (const [x, y] of [
        [1, 0],
        [0, 1],
      ]) {
        // Equal screen-space offsets on either axis must cross the same bright limb.
        for (const distance of [0.75, 1.25]) {
          const r = state.bodies[0].radius * distance;
          const [sx, sy] = renderer.toScreen(x * r * renderer.tilt, y * r);
          gl.readPixels(
            Math.floor(sx * renderer.dpr),
            canvas.height - 1 - Math.floor(sy * renderer.dpr),
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixel,
          );
          result.push({ inside: distance < 1, resolved: zoom < 1, brightness: pixel[0] });
        }
      }
    }
    return result;
  });
  for (const { inside, resolved, brightness } of samples) {
    if (inside) expect(brightness).toBeGreaterThan(180);
    // A few-pixel star is mostly glow; once its limb resolves the disk must stand apart.
    else if (resolved) expect(brightness).toBeLessThan(110);
  }
});
