import { test, expect } from '@playwright/test';

test('a probe waits for its moment, leaves home and sends a postcard back', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.contract-choice', { hasText: 'TOUR 1 / 16' }).click();
  await expect(page.locator('#goal-state')).toContainText('Leaving now');
  // Where a probe starts and what it weighs are not the player's to choose.
  if (await page.locator('.mobile-tabs').isVisible())
    await page.locator('.mobile-tabs [data-panel="sculpt"]').click();
  await expect(page.locator('#radius')).toBeHidden();
  await page.locator('#mass-tools summary').click();
  await page.locator('#speed').fill('129');
  await page.locator('#pitch').fill('10');
  await expect(page.locator('#forecast')).toContainText('misses');
  // The worlds move until this same launch would pass the one on the list.
  const launched = page.waitForFunction(
    () => {
      if (!document.querySelector('#forecast').textContent.includes('Leaving now passes'))
        return false;
      document.querySelector('#launch').click();
      return true;
    },
    null,
    { timeout: 25_000, polling: 50 },
  );
  await page.locator('#play').click();
  await launched;
  await page.locator('#play').click();
  await expect(page.locator('#course')).toContainText('On course past');
  await expect(page.locator('#nudge-controls')).toContainText('3 burns left');
  await page.locator('#gentle-burns').check();
  await expect(page.locator('[data-nudge="radial"]').first()).toHaveText('Outward 2%');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('EVERY POSTCARD SENT', { timeout: 25_000 });
  await expect(page.locator('#victory-album figure canvas')).toHaveCount(1);
  // The picture is a landscape, not an empty frame.
  const shades = await page.locator('#victory-album canvas').evaluate((card) => {
    const { data } = card.getContext('2d').getImageData(0, 0, card.width, card.height);
    return new Set(data.filter((_, i) => i % 4 === 0)).size;
  });
  expect(shades).toBeGreaterThan(20);
  const saved = page.waitForEvent('download');
  await page.locator('#victory-album button').click();
  expect((await saved).suggestedFilename()).toMatch(/^postcard-.+\.png$/);
  await page.locator('#victory-next').click();
  await expect(page.locator('#mission-index')).toHaveText('TOUR 2 / 16');
});
