import { expect, test } from '@playwright/test';

test('stand on a world, look around, and come back to the same view of the system', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.experiment.v1',
      JSON.stringify({
        version: 7,
        config: { seed: 42, mission: null, star_mass: 1 },
        commands: [
          ['rocky', 1.1, 1],
          ['giant', 2, 1.6],
        ].map(([kind, radius, angle]) => ({
          tick: 0,
          command: { type: 'launch', kind, radius, angle, speed: 1 },
        })),
        end_tick: 512,
      }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#inspect-body').selectOption('0');
  await expect(page.locator('#stand-here')).toBeDisabled();
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('#stand-here').click();
  const caption = page.locator('.ground-caption');
  await expect(caption).toContainText('garden world');
  await expect(caption).toContainText('Morning');
  // Dragging turns the head and reaches nothing behind it.
  const box = await page.locator('#universe').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#inspect-body')).toHaveValue('1');
  await page.locator('#cinema-stand').click();
  await expect(caption).toHaveCount(0);
  await page.locator('#cinema-stand').click();
  await expect(caption).toBeVisible();
  await page.locator('#cinema-exit').click();
  await expect(caption).toHaveCount(0);
  await expect(page.locator('.topbar')).toBeVisible();
  expect(errors).toEqual([]);
});
test('the cinema controls all fit on a phone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } }),
    page = await context.newPage();
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#universe').focus();
  await page.keyboard.press('c');
  for (const button of await page.locator('#cinema-bar button:visible').all()) {
    const { x, width } = await button.boundingBox();
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(360);
  }
  await context.close();
});
