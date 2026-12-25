import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('cinema view fills the screen, saves a picture and restores the workshop', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  const before = await page.locator('#universe').boundingBox(),
    size = page.viewportSize();
  await page.locator('#cinema').click();
  await expect(page.locator('#cinema-exit')).toBeInViewport();
  const filled = await page.locator('#universe').boundingBox();
  expect(filled).toEqual({ x: 0, y: 0, ...size });
  await expect(page.locator('#cinema-tour')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.sculpt-panel')).toHaveJSProperty('inert', true);
  await page.mouse.move(40, 200);
  const saving = page.waitForEvent('download');
  await page.locator('#cinema-photo').click();
  const picture = await saving;
  expect(picture.suggestedFilename()).toMatch(/^celestial-\d+-year-0\.0\.png$/);
  const bytes = await readFile(await picture.path());
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  // A blank frame compresses to almost nothing.
  expect(bytes.length).toBeGreaterThan(40_000);
  await page.mouse.click(size.width / 2, 120);
  await expect(page.locator('#cinema-tour')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#universe').press('Escape');
  await expect(page.locator('#cinema-bar')).toBeHidden();
  await expect(page.locator('.sculpt-panel')).toHaveJSProperty('inert', false);
  expect(await page.locator('#universe').boundingBox()).toEqual(before);
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('2');
});
