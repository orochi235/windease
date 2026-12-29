import { expect, type Page, test } from '@playwright/test';
import { openStory } from './fixtures.js';

/**
 * `channels` is the one thing a unit test cannot show end to end: a number the
 * strategy attaches, the core carries without reading, and a component applies.
 * These assert it survives the whole trip and moves when the layout re-runs.
 */

const STORY = 'channels--receding-row';

const opacities = (page: Page) =>
  page.getByTestId('card').evaluateAll((els) => els.map((e) => e.textContent!.trim()));

test.describe('channels', () => {
  test('a strategy value reaches the component that renders it', async ({ page }) => {
    await openStory(page, STORY);
    // The ramp is the strategy's, not the DOM's — nothing between them read it.
    expect(await opacities(page)).toEqual(['1.00', '0.80', '0.60', '0.40', '0.20']);
    const faded = page.getByTestId('card').last();
    await expect(faded).toHaveCSS('opacity', '1');
    const surfaceOpacity = await faded.evaluate((el) => getComputedStyle(el, '::before').opacity);
    expect(surfaceOpacity).toBe('0.2');
  });

  test('republishes when config changes the values', async ({ page }) => {
    await openStory(page, STORY);
    const first = page.locator('[data-placement-box="card-1"]');
    const last = page.locator('[data-placement-box="card-5"]');
    await expect(first).toHaveCSS('z-index', '100');
    await expect(last).toHaveCSS('z-index', /^(0|auto)$/);
    await page.getByRole('button', { name: /fade from/ }).click();
    await expect.poll(() => opacities(page)).toEqual(['0.20', '0.40', '0.60', '0.80', '1.00']);
    await expect(first).toHaveCSS('z-index', /^(0|auto)$/);
    await expect(last).toHaveCSS('z-index', '100');
  });

  test('recomputes every channel when the child set changes', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: 'add card' }).click();
    // Six cards, and every value moved — the ramp is over the new count, not
    // the old one with an entry appended.
    await expect
      .poll(() => opacities(page))
      .toEqual(['1.00', '0.84', '0.68', '0.52', '0.36', '0.20']);
  });

  test('the count controls stop at two and nine cards', async ({ page }) => {
    await openStory(page, STORY);
    const add = page.getByRole('button', { name: 'add card' });
    const remove = page.getByRole('button', { name: 'remove card' });
    await add.focus();
    for (let count = 5; count < 9; count++) await page.keyboard.press('Enter');
    await expect(add).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('card')).toHaveCount(9);
    await expect(add).toBeDisabled();
    await remove.focus();
    for (let count = 9; count > 2; count--) await page.keyboard.press('Enter');
    await expect(remove).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('card')).toHaveCount(2);
    await expect(remove).toBeDisabled();
    await expect(add).toBeEnabled();
  });

  test('the zone frame leaves room for the full layout viewport', async ({ page }) => {
    await openStory(page, STORY);
    const clipped = await page
      .getByTestId('card')
      .last()
      .evaluate((card) => {
        const zone = card.closest<HTMLElement>('.windease-zone')!;
        const bounds = zone.getBoundingClientRect();
        const rect = card.getBoundingClientRect();
        return {
          width: zone.clientWidth,
          height: zone.clientHeight,
          right: rect.right - (bounds.left + zone.clientLeft + zone.clientWidth),
          bottom: rect.bottom - (bounds.top + zone.clientTop + zone.clientHeight),
        };
      });
    expect(clipped).toMatchObject({ width: 720, height: 140 });
    expect(clipped.right).toBeLessThanOrEqual(0.05);
    expect(clipped.bottom).toBeLessThanOrEqual(0.05);
  });
});
