import { test, expect } from './fixtures.js';

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#play')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('real worker launches a world, completes a goal, and unlocks the next', async ({ page }) => {
  await expect(page.locator('#orbit-reading')).toContainText('Elliptical');
  await page.locator('#speed').fill('100');
  await page.locator('#speed').dispatchEvent('input');
  await expect(page.locator('#orbit-reading')).toContainText('Circular');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#time-speed').selectOption('16');
  await page.locator('#play').click();
  await expect(page.locator('#goal-state')).toContainText('Discovery made', { timeout: 15000 });
  await expect(page.locator('#play')).toHaveText('▶ Run');
  if (await page.locator('.mobile-tabs').isVisible())
    await page.locator('.mobile-tabs [data-panel="mission"]').click();
  await page.locator('#next-mission').click();
  await expect(page.locator('#mission-name')).toHaveText('A place for life');
  await expect(page.locator('#kind option[value="ice"]')).toBeEnabled();
});

test(
  'viewport fits the game and keeps playback and creation reachable',
  { tag: '@layout' },
  async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      width: innerWidth,
      height: innerHeight,
      body: document.body.getBoundingClientRect().height,
      canvas: document.querySelector('canvas').getBoundingClientRect().height,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width);
    expect(dimensions.body).toBeLessThanOrEqual(dimensions.height + 1);
    expect(dimensions.scrollHeight).toBeLessThanOrEqual(dimensions.height + 1);
    expect(dimensions.canvas).toBeGreaterThan(170);
    await expect(page.locator('#launch')).toBeInViewport();
    await expect(page.locator('#play')).toBeInViewport();
  },
);

test('autosave reload restores a paused experiment', async ({ page }) => {
  await page.locator('#launch').click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('celestial-sculptor.experiment.v1') || '{"commands":[]}')
            .commands.length,
      ),
    )
    .toBe(1);
  await page.reload();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await expect(page.locator('#play')).toHaveText('▶ Run');
});

test(
  'help and challenge map work with keyboard dismissal',
  { tag: '@layout' },
  async ({ page }) => {
    await page.locator('#help').click();
    await expect(page.locator('#help-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#help-dialog')).toBeHidden();
    await page.locator('#campaign').click();
    await expect(page.locator('.mission-choice')).toHaveCount(16);
    await expect(page.locator('.mission-choice').nth(1)).toBeDisabled();
  },
);
test('an inspected world can be nudged and the edit undone', async ({ page }) => {
  await page.locator('#sandbox').click();
  await page.locator('#launch').click();
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('[data-nudge="tangential"][data-amount="0.1"]').click();
  await expect
    .poll(async () =>
      Number((await page.locator('#inspector').innerText()).match(/e = ([^\n]+)/)[1]),
    )
    .toBeCloseTo(0.21, 3);
  await page.locator('#undo').click();
  await expect
    .poll(async () =>
      Number((await page.locator('#inspector').innerText()).match(/e = ([^\n]+)/)[1]),
    )
    .toBeLessThan(1e-6);
});
test('sandbox starting points create editable paused systems', async ({ page }) => {
  await page.locator('#sandbox').click();
  if (await page.locator('.mobile-tabs').isVisible())
    await page.locator('.mobile-tabs [data-panel="mission"]').click();
  await page.locator('#recipes').click();
  await page.getByRole('button', { name: 'A quiet garden' }).click();
  await expect(page.locator('#planet-count')).toHaveText('3');
  await expect(page.locator('#play')).toHaveText('▶ Run');
  await expect(page.locator('#mission-name')).toHaveText('Your universe');
});
test('graphics context loss leaves physics usable and recovery resumes drawing', async ({
  page,
}) => {
  await page.locator('#launch').click();
  await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    window.restoreGraphics = gl.getExtension('WEBGL_lose_context');
    if (!window.restoreGraphics) throw Error('Context-loss test extension missing');
    window.restoreGraphics.loseContext();
  });
  await expect(page.locator('#toast')).toContainText('Graphics paused');
  await page.locator('#step').click();
  await expect(page.locator('#sim-years')).toHaveText('0.03');
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.evaluate(() => window.restoreGraphics.restoreContext());
  await expect(page.locator('#toast')).toContainText('Graphics restored');
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelector('canvas').getContext('webgl2').isContextLost()),
    )
    .toBe(false);
  await page.locator('#step').click();
  await expect(page.locator('#sim-years')).toHaveText('0.06');
});
test('replacement confirmation pauses time and cancellation resumes the same run', async ({
  page,
}) => {
  await page.locator('#launch').click();
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveText('Ⅱ Pause');
  await page.locator('#clear').click();
  await expect(page.locator('#confirm-dialog')).toBeVisible();
  await expect(page.locator('#play')).toHaveText('▶ Run');
  const tick = await page.locator('#universe').getAttribute('data-tick');
  await page.waitForTimeout(120);
  await expect(page.locator('#universe')).toHaveAttribute('data-tick', tick);
  await page.locator('#confirm-cancel').click();
  await expect(page.locator('#play')).toHaveText('Ⅱ Pause');
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#play').click();
});
test('rejected stellar conditions keep the existing mode and restore the controls', async ({
  page,
}) => {
  await page.locator('#sandbox').click();
  await page.evaluate(() =>
    document.querySelector('#star-mass').add(new Option('Invalid test mass', '99')),
  );
  await page.locator('#star-mass').selectOption('99');
  await expect(page.locator('#toast')).toContainText('Invalid stellar mass');
  await expect(page.locator('#star-mass')).toHaveValue('1');
  await expect(page.locator('#mission-name')).toHaveText('Your universe');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
});
test(
  'notifications stay inside the scene and clear the primary controls',
  { tag: '@layout' },
  async ({ page }) => {
    await page.locator('#sandbox').click();
    await expect(page.locator('#undo')).toBeDisabled();
    await page.locator('#seed-belt').click();
    await page.locator('#undo').click();
    await expect(page.locator('#undo')).toBeDisabled();
    await page.locator('#disk-tools summary').click();
    await page.locator('#seed-disk').click();
    await expect(page.locator('#toast')).toBeVisible();
    const bounds = await page.evaluate(() => ({
      toast: document.querySelector('#toast').getBoundingClientRect().toJSON(),
      scene: document.querySelector('#universe').getBoundingClientRect().toJSON(),
      launch: document.querySelector('#launch').getBoundingClientRect().toJSON(),
    }));
    expect(bounds.toast.bottom).toBeLessThanOrEqual(bounds.scene.bottom);
    expect(bounds.toast.width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  },
);
test('scene keyboard controls work without repeating placements or stealing field input', async ({
  page,
}) => {
  await page.locator('#radius').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('▶ Run');
  await page.locator('#universe').focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#radius')).toHaveValue('1.05');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#angle')).toHaveValue('5');
  await page.keyboard.press('l');
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page
    .locator('#universe')
    .evaluate((canvas) =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', repeat: true, bubbles: true }),
      ),
    );
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('Ⅱ Pause');
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('▶ Run');
});
test('Space still runs time after a click, and still presses a button reached by keyboard', async ({
  page,
}) => {
  await page.locator('#sandbox').click();
  await expect(page.locator('#mission-name')).toHaveText('Your universe');
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('Ⅱ Pause');
  await page.locator('#sandbox').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('▶ Run');
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.keyboard.press('Tab');
  await page.locator('#step').focus();
  const age = await page.locator('#sim-years').textContent();
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('▶ Run');
  await expect(page.locator('#sim-years')).not.toHaveText(age);
});

test('music can be silenced independently and reload never enables audio', async ({ page }) => {
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#display').click();
  await page.locator('#music-volume').fill('0');
  await expect(page.locator('#music-volume-value')).toHaveText('0%');
  await expect(page.locator('#sound-volume')).toHaveValue('70');
  await page.locator('#close-display').click();
  await page.reload();
  await expect(page.locator('#play')).toBeEnabled();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#music-volume')).toHaveValue('0');
});
