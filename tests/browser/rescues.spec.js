import { test, expect } from '@playwright/test';

test('a rescue warns, previews a burn, and is won by using it', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'celestial-sculptor.profile.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ version: 1, completed: [0, 1, 2] }));
  });
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.contract-choice', { hasText: 'RESCUE 1 / 40' }).click();
  await expect(page.locator('#goal-state')).toContainText('strikes');
  // The first intruder is already selected, with its burns at hand.
  await expect(page.locator('#inspect-body')).toHaveValue('2');
  await expect(page.locator('#course')).toContainText('Course · meets');
  const burn = page.locator('[data-nudge="radial"][data-amount="0.1"]');
  await burn.hover();
  await expect(page.locator('#course')).toHaveText('After this burn · clear for 4.0 years.');
  await expect(page.locator('#goal-state')).toContainText('strikes');
  await burn.click();
  await expect(page.locator('#goal-state')).toContainText('No impact in sight');
  await page.locator('#time-speed').selectOption('4');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('GARDEN SAVED', {
    timeout: 25_000,
  });
});
