import { expect, test } from '@playwright/test';
test('two presses are enough to give a giant two moons on paths of their own', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2, 3, 4, 5, 6] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.mission-choice[aria-current]').click();
  await expect(page.locator('#mission-name')).toHaveText('A family of moons');
  const add = page.locator('#add-moon'),
    distance = page.locator('#moon-distance'),
    first = await distance.inputValue();
  await add.click();
  await expect(distance).not.toHaveValue(first);
  const second = await distance.inputValue();
  await distance.fill(first);
  await expect(page.locator('#moon-guidance')).toContainText('Another moon already travels here');
  await distance.fill(second);
  await add.click();
  await expect(page.locator('#goal-state')).toContainText('Conditions met');
  await page.locator('#time-speed').selectOption('16');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toBeVisible({ timeout: 30_000 });
});
