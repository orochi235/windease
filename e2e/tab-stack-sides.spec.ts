import { expect, type Page, test } from '@playwright/test';
import { boxOf, openStory, settledBox } from './fixtures.js';

/** The stack's tab band on each edge, as one strip or as stacked title bars. */

const STORY = 'tab-stack--tabs-and-side';
const TAB = 24;

const open = (page: Page, tabs: string, side: string) =>
  openStory(page, `${STORY}&arg-tabs=${tabs}&arg-side=${side}`);
const tab = (page: Page, id: string) => page.locator(`[data-testid="tab-${id}"]`);
const body = (page: Page, id: string) => page.locator(`[data-testid="body-${id}"]`);
const stack = (page: Page) => page.locator('[data-testid="stack-sided"]');

test.describe('stack tab band', () => {
  for (const [side, orientation, key] of [
    ['top', 'vertical', 'ArrowDown'],
    ['left', 'horizontal', 'ArrowRight'],
    ['right', 'horizontal', 'ArrowRight'],
  ] as const) {
    test(`stacked ${side} tabs navigate along their visual order`, async ({ page }) => {
      await open(page, 'stacked', side);
      await expect(page.getByRole('tablist')).toHaveAttribute('aria-orientation', orientation);
      await tab(page, 'editor').press(key);
      const preview = tab(page, 'preview');
      await expect(preview).toBeFocused();
      await expect(preview).toHaveAttribute('aria-selected', 'true');
      if (orientation === 'horizontal') {
        await expect(preview).toHaveCSS('writing-mode', 'vertical-rl');
        expect(
          await preview.evaluate((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const text = range.getBoundingClientRect();
            const button = el.getBoundingClientRect();
            return text.left >= button.left && text.right <= button.right;
          }),
        ).toBe(true);
      }
    });
  }

  test('stacked title bars push the body down one bar per pane', async ({ page }) => {
    await open(page, 'stacked', 'top');
    const frame = await settledBox(stack(page));
    const b = await settledBox(body(page, 'editor'));
    expect(Math.round(b.y - frame.y)).toBeGreaterThanOrEqual(3 * TAB);
    expect(Math.round(b.y - frame.y)).toBeLessThanOrEqual(3 * TAB + 2);

    const editor = await settledBox(tab(page, 'editor'));
    const preview = await settledBox(tab(page, 'preview'));
    expect(Math.round(preview.y - editor.y)).toBe(TAB);
  });

  test('adding a pane grows the band by one bar', async ({ page }) => {
    await open(page, 'stacked', 'top');
    const before = await settledBox(body(page, 'editor'));
    await page.locator('[data-testid="add-pane"]').click();
    await expect(tab(page, 'extra-1')).toBeVisible();
    await expect
      .poll(async () => Math.round((await boxOf(body(page, 'editor'))).y - before.y))
      .toBe(TAB);
  });

  test('changing the band style and edge keeps the panes and the selected tab', async ({
    page,
  }) => {
    await open(page, 'strip', 'top');
    const add = page.getByTestId('add-pane');
    for (let i = 0; i < 8; i++) await add.click();
    await tab(page, 'extra-1').click();
    await page.getByTestId('addon-control').click();
    await page.locator('input[name="tabs"][value="stacked"]').check();
    await page.locator('input[name="side"][value="bottom"]').check();
    await page.getByRole('button', { name: 'Close modal' }).click();
    await expect(page.getByText("side: 'bottom'")).toBeVisible();
    await expect(page.getByTestId('ts-band').getByRole('tab')).toHaveCount(11);
    await expect(tab(page, 'extra-1')).toHaveAttribute('aria-selected', 'true');
    // More bars than the designed height holds still leave the pane its room.
    expect((await settledBox(body(page, 'extra-1'))).h).toBeGreaterThanOrEqual(70);
  });

  test('switching a large strip to stacked side bars leaves the body its full width', async ({
    page,
  }) => {
    await open(page, 'strip', 'left');
    const add = page.getByTestId('add-pane');
    for (let i = 0; i < 19; i++) await add.click();
    await page.getByTestId('addon-control').click();
    await page.locator('input[name="tabs"][value="stacked"]').check();
    await page.getByRole('button', { name: 'Close modal' }).click();
    await expect(page.getByTestId('ts-band').getByRole('tab')).toHaveCount(22);
    expect((await settledBox(body(page, 'editor'))).w).toBeCloseTo(120, 1);
  });

  test('clicking a stacked title bar shows its pane', async ({ page }) => {
    await open(page, 'stacked', 'bottom');
    await tab(page, 'console').click();
    await expect(body(page, 'console')).toBeVisible();
    await expect(body(page, 'editor')).toHaveCount(0);
    // The band is at the bottom, so the body starts at the top.
    await expect
      .poll(async () =>
        Math.round((await boxOf(body(page, 'console'))).y - (await boxOf(stack(page))).y),
      )
      .toBeLessThanOrEqual(2);
    await expect
      .poll(async () => {
        const b = await boxOf(body(page, 'console'));
        return (await boxOf(tab(page, 'editor'))).y - (b.y + b.h - 2);
      })
      .toBeGreaterThanOrEqual(0);
  });

  test('a left strip band puts the tabs in a column and the body to its right', async ({
    page,
  }) => {
    await open(page, 'strip', 'left');
    const editor = await settledBox(tab(page, 'editor'));
    const preview = await settledBox(tab(page, 'preview'));
    expect(preview.y).toBeGreaterThan(editor.y);
    const b = await settledBox(body(page, 'editor'));
    expect(b.x).toBeGreaterThanOrEqual(editor.x + editor.w - 1);
    await tab(page, 'preview').click();
    await expect(body(page, 'preview')).toBeVisible();
  });

  test('a right strip band puts the body to its left', async ({ page }) => {
    await open(page, 'strip', 'right');
    const b = await settledBox(body(page, 'editor'));
    const editor = await settledBox(tab(page, 'editor'));
    expect(editor.x).toBeGreaterThanOrEqual(b.x + b.w - 1);
  });
});
