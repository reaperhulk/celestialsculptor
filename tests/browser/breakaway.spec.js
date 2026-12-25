import { expect, test } from '@playwright/test';

test('a probe waits for the lowest point, boosts once and is free', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'celestial-sculptor.profile.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ version: 1, completed: [0, 1, 2] }));
  });
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.contract-choice', { hasText: 'BREAKAWAY 1 / 12' }).click();
  const goal = page.locator('#goal-state');
  await expect(goal).toContainText('Falling inward');
  await expect(page.locator('#inspect-body')).toHaveValue('1');
  await expect(page.locator('#course')).toContainText('still held by the black hole');
  await expect(page.locator('#creation-tools')).toBeHidden();
  await expect(page.locator('#place-mode')).toBeHidden();
  await page.locator('#to-lowest').click();
  await expect(goal).toContainText('At the lowest point', { timeout: 20_000 });
  await expect(page.locator('#play')).toContainText('Run');
  const boost = page.locator('[data-nudge="tangential"][data-amount="0.1"]');
  await boost.click();
  await expect(goal).toContainText('Nothing can hold the probe now');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('THE PROBE IS FREE', { timeout: 30_000 });
  await expect(page.locator('#victory-next')).toHaveText('Next breakaway');
});
