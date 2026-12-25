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
test('the page never grows beyond the screen, whichever panel is open', async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('./');
    await expect(page.locator('#play')).toBeEnabled();
    await page.locator('#sandbox').click();
    await page.evaluate(() => document.getElementById('launch').click());
    await expect(page.locator('#planet-count')).toHaveText('1');
    for (const panel of ['mission', 'observe', 'sculpt']) {
      if (viewport.width < 760) await page.locator(`[data-panel="${panel}"]`).click();
      await page.evaluate(() => document.getElementById('inspect-body').scrollIntoView());
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(
        0,
      );
    }
  }
});
