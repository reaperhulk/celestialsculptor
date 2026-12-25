import { test, expect } from './fixtures.js';

test('a contract is accepted, fulfilled, recorded and followed by the next', async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'celestial-sculptor.profile.v1';
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ version: 1, completed: [0, 1, 2] }));
  });
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await expect(page.locator('.contract-choice')).toHaveCount(7);
  await expect(page.locator('.contract-choice').nth(1)).toContainText('DAILY');
  await page.locator('.contract-choice').first().click();
  await expect(page.locator('#mission-index')).toHaveText('CONTRACT 1');
  await expect(page.locator('#recipes')).toBeHidden();
  // Play the engine's own solution so the test follows any change to the generator.
  const goal = await page.locator('#objectives li').innerText();
  const launches = goal.includes('gardens')
    ? [['rocky', '1.15']]
    : goal.includes('0.7 AU')
      ? [['rocky', '0.45']]
      : goal.includes('ice')
        ? [['ice', '3.9']]
        : [['giant', '2.4']];
  for (const [kind, radius] of launches) {
    await page.locator('#kind').selectOption(kind);
    if (kind === 'giant') await page.locator('#mass-tools summary').click();
    if (kind === 'giant') await page.locator('#body-mass').fill('60');
    await page.locator('#radius').fill(radius);
    await page.locator('#launch').click();
  }
  if (launches[0][0] === 'giant') {
    await page.locator('#inspect-body').selectOption('1');
    await page.locator('#moon-tools summary').first().click();
    await page.locator('#add-moon').click();
  }
  await page.locator('#time-speed').selectOption('16');
  await page.locator('#play').click();
  await expect(page.locator('#victory-heading')).toHaveText('CONTRACT FULFILLED', {
    timeout: 15000,
  });
  await page.locator('#victory-next').click();
  await expect(page.locator('#mission-index')).toHaveText('CONTRACT 2', { timeout: 15000 });
  // The new run is autosaved a moment after it starts; only then does a reload keep it.
  await page.waitForFunction(() =>
    Object.values({ ...localStorage }).some((text) => /\\?"contract\\?":2\b/.test(text)),
  );
  await page.reload();
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#mission-index')).toHaveText('CONTRACT 2');
  await page.locator('#sandbox').click();
  await expect(page.locator('#mission-name')).toHaveText('Your universe');
});

test('every discovery can still be reached below a full list of contracts', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [...Array(16).keys()] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await expect(page.locator('.contract-choice')).toHaveCount(7);
  await expect(page.locator('#atlas-parts [aria-current]')).toHaveText('Contracts');
  await page.locator('#atlas-parts button', { hasText: 'Discoveries' }).click();
  await expect(page.locator('#atlas-parts [aria-current]')).toHaveText('Discoveries');
  await expect(page.locator('.mission-choice').first()).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('#close-missions')).toBeInViewport();
  await page.locator('.mission-choice').nth(1).click();
  await expect(page.locator('#mission-name')).toHaveText('A place for life');
});
