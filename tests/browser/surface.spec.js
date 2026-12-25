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
  await expect(page.locator('#scene-stand')).toBeHidden();
  await page.locator('#inspect-body').selectOption('1');
  await expect(page.locator('#stand-here')).toBeEnabled();
  await page.locator('#scene-stand').click();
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
  // A comet can be called down from here, and the view stays on the ground for it.
  await page.locator('#cinema-throw').click();
  await expect(page.locator('#toast')).toContainText('Incoming');
  await expect(caption).toBeVisible();
  await page.locator('#cinema-exit').click();
  await expect(caption).toHaveCount(0);
  await expect(page.locator('#cinema-throw')).toBeHidden();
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
test('the ground has sights of its own, up to the last one', async ({ page }) => {
  const at = (command) => ({ tick: 0, command: { angle: 0, speed: 1, ...command } });
  await page.addInitScript(
    (commands) =>
      localStorage.setItem(
        'celestial-sculptor.experiment.v1',
        JSON.stringify({
          version: 7,
          config: { seed: 42, mission: null, star_mass: 1 },
          commands,
          end_tick: 0,
        }),
      ),
    [
      at({ type: 'launch_mass', kind: 'giant', mass: 300, radius: 1.6, angle: 1 }),
      at({ type: 'launch_moon', parent: 1, kind: 'rocky', mass: 0.05, distance: 0.03 }),
      at({ type: 'launch', kind: 'rocky', radius: 1, speed: 0.05 }),
    ],
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#inspect-body').selectOption('2');
  await page.locator('#stand-here').click();
  await expect(page.locator('#phenomenon')).toContainText('Something enormous overhead');
  await page.locator('#cinema-exit').click();
  await page.locator('#inspect-body').selectOption('3');
  await page.locator('#stand-here').click();
  await expect(page.locator('.ground-caption')).toBeVisible();
  await page.locator('#universe').focus();
  await page.keyboard.press('Space');
  // The view returns to orbit, and its message leaves the buttons free.
  const toast = page.locator('#toast');
  await expect(toast).toContainText('Back to orbit', { timeout: 20_000 });
  await expect(toast).toBeVisible();
  const [message, bar] = [
    await toast.boundingBox(),
    await page.locator('#cinema-bar').boundingBox(),
  ];
  expect(message.y + message.height).toBeLessThanOrEqual(bar.y);
  await expect(page.locator('#phenomenon')).toContainText('The last thing anyone saw', {
    timeout: 20_000,
  });
});
