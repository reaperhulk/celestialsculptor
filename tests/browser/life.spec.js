import { test, expect } from '@playwright/test';

test('forests are brought to a mild world, and undo takes them back', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#sandbox').click();
  await expect(page.locator('#mission-index')).toHaveText('OPEN EXPLORATION');
  const sculpt = page.locator('.mobile-tabs [data-panel="sculpt"]');
  if (await sculpt.isVisible()) await sculpt.click();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('#settle').click();
  await expect(page.locator('.body-orbit')).toContainText('Life: forests after 18 calm years');
  await expect(page.locator('#settle')).toBeHidden();
  await page.locator('#undo').click();
  await expect(page.locator('#settle')).toBeVisible();
  // The star, and a world outside the band, have no use for it.
  await page.locator('#inspect-body').selectOption('0');
  await expect(page.locator('#settle')).toBeHidden();
});
