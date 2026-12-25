import { test, expect } from '@playwright/test';

test('the chronicle tells what happened and copies as text', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => (globalThis.copied = text) },
    }),
  );
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#sandbox').click();
  await expect(page.locator('#sandbox')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#chronicle').click();
  const dialog = page.locator('#chronicle-dialog');
  await expect(dialog.locator('li')).toHaveCount(1);
  await expect(dialog.locator('li')).toContainText('sets out 1.00 AU from the star');
  await expect(page.locator('#chronicle-now')).toContainText('One world remains');
  await page.locator('#chronicle-copy').click();
  await expect(page.locator('#chronicle-copy')).toHaveText('Copied');
  expect(await page.evaluate(() => globalThis.copied)).toContain('The chronicle of system');
  await page.locator('#close-chronicle').click();
  await expect(dialog).toBeHidden();
});
