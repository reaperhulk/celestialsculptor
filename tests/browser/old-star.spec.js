import { expect, test } from '@playwright/test';

test('a sandbox star can grow old once, and undo makes it young again', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#play:not([disabled])');
  await expect(page.locator('#age-star')).toBeHidden();
  await page.locator('#sandbox').click();
  const button = page.locator('#age-star');
  await expect(button).toHaveText('Let this star grow old');
  await button.click();
  await expect(button).toBeDisabled();
  await expect(button).toHaveText('Swelling · 20 years to go');
  await expect(page.locator('#headline')).toContainText('begins to swell');
  await page.locator('#undo').click();
  await expect(button).toBeEnabled();
  await expect(button).toHaveText('Let this star grow old');
});

test('a star can collapse into a black hole that drops out of the light', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#play:not([disabled])');
  await expect(page.locator('#collapse-star')).toBeHidden();
  await page.locator('#sandbox').click();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await expect(page.locator('#scene-context')).toHaveText('Potential habitable zone');
  await page.locator('#collapse-star').click();
  await expect(page.locator('#headline')).toContainText('goes dark');
  await expect(page.locator('#collapse-star')).toBeHidden();
  await expect(page.locator('#age-star')).toHaveText('A black hole now');
  await expect(page.locator('#inspect-body option').first()).toHaveText('The black hole');
  await expect(page.locator('#scene-context')).toHaveText('System view');
  await page.locator('#undo').click();
  await expect(page.locator('#collapse-star')).toBeVisible();
  await expect(page.locator('#inspect-body option').first()).toHaveText('The star');
});
