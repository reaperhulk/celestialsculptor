import { test, expect } from '@playwright/test';

test('a shared link opens the same system and keeps what was there', async ({ page }) => {
  // The clipboard needs a permission in some browsers; the address bar is the fallback.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text) => (globalThis.copied = text) },
    }),
  );
  const ready = () => expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.goto('./');
  await ready();
  await page.locator('#sandbox').click();
  // The switch resets the launch fields, so type only once it is done.
  await expect(page.locator('#sandbox')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#radius').fill('2.5');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.locator('#share').click();
  await expect(page.locator('#toast')).toContainText('Link copied');
  const link = await page.evaluate(() => globalThis.copied);
  expect(link).toContain('#system=');

  await page.locator('#clear').click();
  await page.locator('#confirm-ok').click();
  await expect(page.locator('#planet-count')).toHaveText('0');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');

  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage['celestial-sculptor.experiment.v1']).commands.length,
      ),
    )
    .toBe(1);
  // A fresh visit, as the person who receives it would have.
  await page.goto('about:blank');
  await page.goto(link);
  await ready();
  await expect(page.locator('#toast')).toContainText('A shared system');
  expect(new URL(page.url()).hash).toBe('');
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#inspect-body').selectOption('1');
  await expect(page.locator('#inspector')).toContainText('2.5');
  await page.locator('#notebook').click();
  await expect(page.locator('#notebook-list')).toContainText('Original');
});
