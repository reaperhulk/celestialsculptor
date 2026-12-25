import { expect, test } from '@playwright/test';

test('a companion star can be placed in the sandbox and lights a world of its own', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  const choice = page.locator('#kind option[value="dwarf"]');
  // Challenges never offer one.
  await expect(choice).toHaveAttribute('hidden', '');
  await page.locator('#sandbox').click();
  await expect(page.locator('#sandbox')).toHaveAttribute('aria-pressed', 'true');
  await expect(choice).not.toHaveAttribute('hidden', '');
  await page.locator('#kind').selectOption('dwarf');
  await page.locator('#radius').fill('4');
  await expect(page.locator('#mass-help')).toHaveText(
    'Costs 2000 matter. Red dwarf, 0.18 solar masses.',
  );
  await page.locator('#mass-tools summary').first().click();
  await page.locator('#body-mass').fill('20000');
  await expect(page.locator('#mass-help')).toContainText('Brown dwarf');
  await page.locator('#body-mass').fill('60000');
  await page.locator('#launch').click();
  await expect(page.locator('#inspect-body option')).toHaveCount(2);
  await expect(page.locator('#inspect-body')).toContainText('red dwarf');
  await expect(page.locator('#matter')).toContainText('8,000');
});
test('worlds that circle both suns are read about both', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#play')).toBeEnabled();
  await page.locator('#sandbox').click();
  await page.locator('#recipes').click();
  await page.locator('.recipe-choice', { hasText: 'Two sunsets' }).click();
  await expect(page.locator('#inspect-body option')).toHaveCount(5);
  await page.locator('#inspect-body').selectOption('2');
  await expect(page.locator('#inspector')).toContainText('Potentially habitable');
  await page.locator('#inspector summary').click();
  await expect(page.locator('#inspector')).toContainText('around both stars');
  await page.locator('#inspect-body').selectOption('1');
  await expect(page.locator('#inspector')).toContainText('around the star');
});
