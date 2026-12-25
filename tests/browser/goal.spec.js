import { test, expect } from '@playwright/test';

test('the goal over the scene is whole and the controls stay clear of it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [...Array(16).keys()] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  for (const mission of [15, 0, 1]) {
    await page.locator('#campaign').click();
    await page.locator('.mission-choice').nth(mission).click();
    await expect(page.locator('#mission-index')).toContainText(
      `CHALLENGE ${String(mission + 1).padStart(2, '0')}`,
    );
    const goal = page.locator('#scene-goal');
    expect(await goal.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.querySelector('.view-controls').getBoundingClientRect().top -
            document.querySelector('#scene-brief').getBoundingClientRect().bottom,
        ),
      )
      .toBeGreaterThanOrEqual(0);
  }
});
