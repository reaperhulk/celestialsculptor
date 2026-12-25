import { test, expect } from '@playwright/test';

test('a thrown comet is aimed at the selected world and arrives', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#comet-shower')).toBeHidden();
  await page.locator('#sandbox').click();
  await expect(page.locator('#comet-shower')).toBeVisible();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('#throw-tools summary').click();
  await page.locator('#time-speed').selectOption('4');
  await page.locator('[data-throw="comet"]').click();
  await expect(page.locator('#toast')).toContainText('Incoming');
  await expect(page.locator('#outcome-totals')).toContainText(
    /[1-9]\d* (merger|graze|disruption)/,
    { timeout: 20_000 },
  );
});
test('the note about a throw makes room for the news of the hit', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#sandbox').click();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('#throw-tools summary').click();
  await page.locator('[data-throw="world"]').click();
  await expect(page.locator('#toast')).toContainText('Incoming');
  await expect(page.locator('#headline')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#toast')).toBeHidden({ timeout: 1000 });
});
test('a comet shower sends eight comets inward', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#sandbox').click();
  await page.locator('#comet-shower').click();
  await expect(page.locator('#planet-count')).toHaveText('8');
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'true');
});
test('a passing star comes through the system and leaves it', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  await expect(page.locator('#passing-star')).toBeVisible();
  await page.locator('#launch').click();
  await page.locator('#time-speed').selectOption('4');
  await page.locator('#passing-star').click();
  await expect(page.locator('#toast')).toContainText('Nothing it passes');
  await expect(page.locator('#phenomenon')).toContainText('A star passes by', { timeout: 15_000 });
  await expect(page.locator('#outcome-totals')).toContainText('1 escape', { timeout: 20_000 });
});
