import { expect, test } from '@playwright/test';

test('a second attempt shows where the worlds were in the first', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  await page.locator('#launch').click();
  const years = page.locator('#sim-years'),
    ready = async (least) =>
      expect
        .poll(async () => Number(await years.textContent()), { timeout: 20_000 })
        .toBeGreaterThan(least);
  await page.locator('#play').click();
  await ready(1);
  await page.locator('#play').click();
  await page.locator('#rewind').click();
  await expect(years).toHaveText('0.00');
  // The same start draws no rings; a burn sends the world another way.
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('[data-nudge="tangential"][data-amount="0.1"]').click();
  await page.locator('#play').click();
  await expect(page.locator('#toast')).toContainText('faint rings', { timeout: 20_000 });
});
