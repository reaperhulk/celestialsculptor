import { test, expect } from '@playwright/test';

test('a first sighting is announced, recorded and kept after reload', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#sandbox').click();
  // The switch resets the launch fields, so type only once it is done.
  await expect(page.locator('#sandbox')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#field-guide')).toHaveText('Field guide · 0 / 49');
  const idea = page.locator('#idea');
  await expect(idea).toContainText('A garden in the light');
  await page.locator('#next-idea').click();
  await expect(idea).toContainText('Three gardens');
  await page.locator('#speed').fill('0');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#time-speed').selectOption('4');
  await page.locator('#play').click();
  const note = page.locator('#phenomenon');
  await expect(note).toContainText('Into the fire', { timeout: 20_000 });
  await note.click();
  const entry = page.locator('[data-phenomenon="absorb"]');
  await expect(entry).toBeInViewport();
  await expect(entry).toHaveClass('found');
  await expect(entry).toContainText('chemical trace');
  await expect(page.locator('.guide-list .unseen')).toHaveCount(48);
  // The dive that ended in the star was also the fastest world so far.
  await page.locator('#guide-page-records').click();
  await expect(page.locator('[data-record="dive"]')).toContainText('km/s');
  await expect(page.locator('[data-record="cities"]')).toContainText('Not yet');
  await page.locator('#close-guide').click();
  await page.reload();
  await expect(page.locator('#field-guide')).toHaveText('Field guide · 1 / 49');
});
