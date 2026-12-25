import { expect, test } from '@playwright/test';

test('a collision can be watched again, slowly, and time goes on as before', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  await page.evaluate(() => document.querySelector('#recipes').click());
  await page.locator('.recipe-choice', { hasText: 'When worlds collide' }).click();
  await expect(page.locator('#toast')).toContainText('When worlds collide');
  const again = page.locator('#watch-again'),
    pace = page.locator('#time-speed'),
    year = async () => Number(await page.locator('#sim-years').textContent());
  await expect(again).toBeHidden();
  await page.locator('#play').click();
  await expect(again).toBeVisible({ timeout: 20_000 });
  await again.click();
  await expect(pace).toHaveValue('0.0625');
  const back = await year();
  expect(back).toBeLessThan(0.36);
  // The same strike once more, then the old pace returns by itself.
  await expect(page.locator('#headline')).toContainText('shatter', { timeout: 20_000 });
  await expect(pace).toHaveValue('1', { timeout: 20_000 });
  await expect.poll(year, { timeout: 20_000 }).toBeGreaterThan(back + 0.2);
  await expect(page.locator('#play')).toContainText('Pause');
  // Nothing was left behind in the notebook.
  expect(await page.evaluate(() => JSON.stringify(localStorage).includes('Original · year'))).toBe(
    false,
  );
});
