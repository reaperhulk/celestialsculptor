import { test, expect } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });
test('after one visit the game opens and runs without a network', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await expect
    .poll(
      () =>
        page
          .evaluate(async () => Boolean(await caches.match('./build-info.json')))
          .catch(() => false),
      { timeout: 20_000 },
    )
    .toBe(true);
  await context.setOffline(true);
  await page.goto('./?from=home');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#step').click();
  await expect(page.locator('#universe')).toHaveAttribute('data-tick', '16');
  expect(await page.evaluate(() => caches.keys())).toHaveLength(1);
});
