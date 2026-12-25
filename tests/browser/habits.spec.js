import { test, expect } from '@playwright/test';

test('sound left on returns with the first press, and brackets change the pace', async ({
  page,
}) => {
  const ready = () => expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.goto('./');
  await ready();
  const sound = page.locator('#sound');
  await expect(sound).toHaveClass(/untried/);
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect(sound).not.toHaveClass(/untried/);
  await page.reload();
  await ready();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#universe').press(']');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#time-speed')).toHaveValue('4');
  await page.locator('#universe').press('[');
  await page.locator('#universe').press('[');
  await expect(page.locator('#time-speed')).toHaveValue('0.25');
  await sound.click();
  await page.reload();
  await ready();
  await page.locator('#universe').press(']');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});
