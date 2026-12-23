import { test, expect } from '@playwright/test';

test('the hidden Life key steps a glider, wraps and undoes without resetting the drawing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  const key = page.getByRole('button', { name: /Conway’s Life/ });
  const glider = page.getByRole('button', { name: 'Glider' });
  const step = page.getByRole('button', { name: 'Step', exact: true });
  const drawing = () => page.locator('.pixel-grid [role="row"]').evaluateAll(rows =>
    rows.map(row => [...row.querySelectorAll('button')].reduce((n, cell) =>
      2 * n + Number(cell.getAttribute('aria-pressed') === 'true'), 0)));
  await expect(key).toHaveAttribute('aria-expanded', 'false');
  await expect(glider).toBeHidden();
  const initial = await drawing();
  await key.press('Enter');
  await glider.press('Space');
  const seed = [0, 32, 16, 112, 0, 0, 0, 0];
  expect(await drawing()).toEqual(seed);
  await step.focus();
  await expect(step).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Space');
  expect(await drawing()).toEqual([0, 0, 16, 8, 56, 0, 0, 0]);
  await expect(page.locator('#life-panel [role=status]')).toHaveText('Generation 4');
  for (let i = 4; i < 32; i++) await page.keyboard.press('Space');
  expect(await drawing()).toEqual(seed);
  await page.locator('[data-undo]').focus();
  for (let i = 0; i < 33; i++) await page.keyboard.press('Enter');
  expect(await drawing()).toEqual(initial);
  await expect(page.locator('[data-undo]')).toBeDisabled();
  await expect(page.locator('.pixel-grid button[tabindex="0"]')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await key.press('Space');
  await expect(step).toBeHidden();
  expect(await drawing()).toEqual(initial);
});
