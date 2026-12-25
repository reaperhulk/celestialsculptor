import { expect, test } from '@playwright/test';

test('a world keeps the name it is given through a reload, and can have its own back', async ({
  page,
}, info) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  await expect(page.locator('#mission-name')).toHaveText('Your universe');
  if (info.project.name === 'phone')
    await page.locator('.mobile-tabs [data-panel="sculpt"]').click();
  await page.locator('#launch').click();
  await expect(page.locator('#planet-count')).toHaveText('1');
  await page.locator('#inspect-body').selectOption('1');
  await page.locator('#name-tools summary').click();
  const first = await page.locator('#world-name').inputValue();
  await page.locator('#world-name').fill('<oops>');
  await page.locator('#name-form button').click();
  await expect(page.locator('#toast')).toContainText('letters');
  await page.locator('#world-name').fill('New Oslo');
  await page.locator('#name-form button').click();
  await expect(page.locator('#inspector')).toContainText('New Oslo · rocky world');
  await expect(page.locator('#inspect-body option[value="1"]')).toContainText('New Oslo');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('celestial-sculptor.experiment.v1')))
    .toContain('New Oslo');
  await page.reload();
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#inspect-body').selectOption('1');
  await expect(page.locator('#inspector')).toContainText('New Oslo');
  await page.locator('#name-tools summary').click();
  await page.locator('#first-name').click();
  await expect(page.locator('#inspector')).toContainText(`${first} · rocky world`);
  await expect(page.locator('#first-name')).toBeHidden();
});
