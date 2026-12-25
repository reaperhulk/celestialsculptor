import { test, expect } from './fixtures.js';
test('resonance lessons explain evidence without changing the active challenge', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2, 3, 4, 5, 6, 7] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  if (await page.locator('.mobile-tabs').isVisible())
    await page.locator('[data-panel=mission]').click();
  await expect(page.locator('#mission-name')).toHaveText('Celestial clockwork');
  await page.locator('#next-hint').click();
  await expect(page.locator('#mission-hint')).toContainText('bounded');
  await expect(page.locator('#mastery-goals li')).toHaveCount(3);
  await page.locator('#study-example').click();
  await expect(page.locator('#lesson-title')).toHaveText('A ratio is the beginning');
  await expect(page.locator('#lesson-outcome')).toContainText('The challenge was achieved');
  await page.locator('#lesson-case').selectOption('1');
  await expect(page.locator('#lesson-outcome')).toContainText('not achieved');
  await page.locator('#close-lesson').click();
  await expect(page.locator('#planet-count')).toHaveText('0');
  await expect(page.locator('#sim-years')).toHaveText('0.00');
});
test('earned mastery remains visible in the collection and mission map after reload', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({
        version: 1,
        completed: [0, 1, 2, 3, 4],
        mastery: ['4:economy', '4:restraint'],
      }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#collection')).toContainText('2 medals');
  await page.locator('#campaign').click();
  await expect(page.locator('.mission-choice').nth(4)).toContainText('Economy · Restraint');
  await page.reload();
  await expect(page.locator('#collection')).toContainText('2 medals');
});
test('trying a lesson preserves the current run and starts the selected setup at year zero', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2, 3, 4, 5, 6, 7] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  if (await page.locator('.mobile-tabs').isVisible())
    await page.locator('[data-panel=mission]').click();
  await page.locator('#study-example').click();
  await expect(page.locator('#lesson-outcome')).toContainText('achieved');
  await page.locator('#try-lesson').click();
  await expect(page.locator('#lesson-dialog')).not.toBeVisible();
  await expect(page.locator('#planet-count')).toHaveText('2');
  await expect(page.locator('#sim-years')).toHaveText('0.00');
  if (await page.locator('.mobile-tabs').isVisible())
    await expect(page.locator('body')).toHaveAttribute('data-panel', 'sculpt');
  await page.locator('#notebook').click();
  await expect(page.locator('.notebook-entry')).toContainText('Original');
});

test('a returning sculptor earns every Twin gardens medal and continues after reload', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = 'celestial-sculptor.profile.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({ version: 1, completed: Array.from({ length: 10 }, (_, i) => i) }),
      );
  });
  await page.goto('./');
  await expect(page.locator('#mission-name')).toHaveText('Twin gardens');
  await page.locator('#campaign').click();
  await expect(page.locator('#campaign-rank')).toContainText('Master sculptor');
  await expect(page.locator('[aria-current=step]')).toContainText('Twin gardens');
  await page.keyboard.press('Escape');
  for (const radius of ['1', '1.4']) {
    await page.locator('#radius').fill(radius);
    await page.locator('#launch').click();
  }
  await expect(page.locator('#planet-count')).toHaveText('2');
  await page.locator('#time-speed').selectOption('16');
  await page.locator('#play').click();
  await expect(page.locator('#collection')).toContainText('3 medals', { timeout: 15000 });
  await expect(page.locator('#victory')).toBeVisible();
  await expect(page.locator('#victory-medals .earned')).toHaveCount(3);
  await expect(page.locator('#victory-retry')).toBeHidden();
  await page.locator('#victory-next').click();
  await expect(page.locator('#victory')).toBeHidden();
  await expect(page.locator('#mission-name')).toHaveText('Fire and frost');
  await page.reload();
  await expect(page.locator('#collection')).toContainText('11 / 16 discoveries');
  await page.locator('#campaign').click();
  await expect(page.locator('.mission-choice').nth(10)).toContainText(
    'Economy · Restraint · Swift',
  );
  await expect(page.locator('.mission-choice').nth(11)).toBeEnabled();
  await expect(page.locator('.mission-choice').nth(12)).toBeDisabled();
});

test('a world is not placed on top of another without a warning', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  const count = page.locator('#planet-count'),
    launch = page.locator('#launch');
  await launch.click();
  await expect(count).toHaveText('1');
  await launch.click();
  await expect(page.locator('#toast')).toContainText('is right here');
  await expect(count).toHaveText('1');
  await page.locator('#radius').fill('1.6');
  await launch.click();
  await expect(count).toHaveText('2');
});
