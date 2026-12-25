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
  // What is at stake: a world with a history.
  await page.locator('#inspect-body').selectOption('1');
  await expect(page.locator('.body-orbit')).toContainText('Life: cities after 45 calm years');
  await page.locator('#inspect-body').selectOption('2');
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

test('a long watch counts the years, ends with the impact and can begin again', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.contract-choice', { hasText: 'THE LONG WATCH' }).click();
  await expect(page.locator('#goal-state')).toContainText('strikes');
  await expect(page.locator('#nudge-controls')).toContainText('3 burns left, and one more');
  await page.locator('#time-speed').selectOption('4');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('THE WATCH IS OVER', { timeout: 20_000 });
  await expect(page.locator('#victory-name')).toContainText(/stood for \d years?/);
  await expect(page.locator('#play')).toContainText('Run');
  await page.locator('#victory-next').click();
  await expect(page.locator('#victory')).toBeHidden();
  await expect(page.locator('#sim-years')).toHaveText('0.00');
  await expect(page.locator('#goal-state')).toContainText('strikes');
});

test('on a phone the first tap previews a burn and the second lights it', async ({ browser }) => {
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    }),
    page = await context.newPage();
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').tap();
  await page.locator('.contract-choice', { hasText: 'RESCUE 1 / 40' }).tap();
  await expect(page.locator('#course')).toContainText('Course · meets');
  const burns = page.locator('#nudge-controls p'),
    out = page.locator('[data-nudge="radial"][data-amount="0.1"]'),
    brake = page.locator('[data-nudge="tangential"][data-amount="-0.1"]');
  await brake.tap();
  await expect(brake).toHaveClass('armed');
  await out.tap();
  await expect(brake).not.toHaveClass('armed');
  await expect(page.locator('#course')).toContainText('After this burn');
  await expect(burns).toContainText('3 burns left');
  await out.tap();
  await expect(burns).toContainText('2 burns left');
  await expect(out).not.toHaveClass('armed');
  await expect(page.locator('#goal-state')).toContainText('No impact in sight');
  await context.close();
});

test('an exodus opens on its world and says how long it stays warm', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'celestial-sculptor.profile.v1',
      JSON.stringify({ version: 1, completed: [0, 1, 2] }),
    ),
  );
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#campaign').click();
  await page.locator('.contract-choice', { hasText: 'EXODUS 1 / 12' }).click();
  await expect(page.locator('#inspect-body')).toHaveValue('1');
  await expect(page.locator('#goal-state')).toContainText('is warm for');
  await page.locator('#time-speed').selectOption('16');
  await page.locator('#play').click();
  await expect(page.locator('#goal-state')).toContainText('Too hot at the near side', {
    timeout: 20_000,
  });
  await expect(page.locator('#goal-state')).toContainText('is over. Drag time back', {
    timeout: 20_000,
  });
});

test('a lost rescue is won by dragging time back, and a second win counts too', async ({
  page,
}) => {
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
  await expect(page.locator('#scrub')).toBeDisabled();
  await page.locator('#time-speed').selectOption('4');
  await page.locator('#play').click();
  await expect(page.locator('#goal-state')).toContainText('was struck', { timeout: 20_000 });
  const back = async (share) => {
    const box = await page.locator('#scrub').boundingBox(),
      y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 9, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, y, { steps: 4 });
    await page.mouse.move(box.x + 9 + (box.width - 18) * share, y, { steps: 4 });
    await page.mouse.up();
  };
  // The chronicle leads back to the moment of the strike, just before it.
  const struck = Number(await page.locator('#sim-years').textContent());
  await page.evaluate(() => document.querySelector('#chronicle').click());
  await page.locator('#chronicle-list button').first().click();
  await expect
    .poll(async () => Number(await page.locator('#sim-years').textContent()))
    .toBeLessThan(struck);
  await expect(page.locator('#goal-state')).toContainText('strikes');
  // Right at the start the burn always comes at the same moment.
  await back(0);
  await expect(page.locator('#goal-state')).toContainText('strikes');
  await expect(page.locator('#play')).toContainText('Run');
  await page.locator('#inspect-body').selectOption('2');
  await page.locator('[data-nudge="radial"][data-amount="0.1"]').click();
  await expect(page.locator('#goal-state')).toContainText('No impact in sight');
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('GARDEN SAVED', { timeout: 25_000 });
  await back(0.7);
  await expect(page.locator('#victory')).toBeHidden();
  await page.locator('#play').click();
  await expect(page.locator('#victory')).toContainText('GARDEN SAVED', { timeout: 25_000 });
});
