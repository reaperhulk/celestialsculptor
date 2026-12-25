import { test, expect } from './fixtures.js';

test('dragging the launch arrow aims the next world and forecasts its fate', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#forecast')).toContainText('bound');
  const handles = () =>
    page.evaluate(async () => {
      const { aimPoint } = await import('./preview.js');
      const canvas = document.querySelector('#universe').getBoundingClientRect();
      const value = (id) => Number(document.getElementById(id).value);
      const draft = { radius: value('radius'), angle: 0, speed: value('speed') / 100 };
      const [x, y] = aimPoint(draft, 3.5, canvas.height);
      const scale = canvas.height / 7;
      return {
        x: canvas.left + canvas.width / 2 + x * scale,
        y: canvas.top + canvas.height / 2 - y * scale * 0.62,
      };
    });
  const from = await handles();
  // Pull the arrow down towards circular speed; it snaps at exactly 100%.
  await page.locator('#speed').fill('100');
  const to = await handles();
  await page.locator('#speed').fill('130');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x + 1, to.y + 1, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#speed')).toHaveValue('100');
  await expect(page.locator('#forecast')).toContainText('calm and inside the green band');
  // Diving straight at the star is called out before it is launched.
  await page.locator('#speed').fill('3');
  await expect(page.locator('#forecast')).toContainText('falls into the star');
  await expect(page.locator('#forecast')).toHaveAttribute('data-tone', 'danger');
  await page.locator('#speed').fill('100');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await expect(page.locator('#forecast')).toBeHidden();
});
