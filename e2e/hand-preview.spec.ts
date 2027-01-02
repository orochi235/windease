import { expect, type Page, test } from '@playwright/test';
import { boxOf, settledBox } from './fixtures.js';

/**
 * A preview handed to `useContainerLayout` by hand lays out the drop it names.
 * The story draws each placement as a box, so the boxes' order along the row
 * is the order the preview gives the panes.
 */

const STORY = 'hand-set-preview--hand-set-preview';

async function open(page: Page) {
  await page.goto(`/?story=${STORY}`);
  // 30s for a cold browser and Vite transform; see `openStory` in fixtures.ts.
  await expect(page.locator('[data-placement-box]').first()).toBeVisible({ timeout: 30_000 });
}

/** Pane ids left to right, top to bottom, as the boxes are drawn. */
const order = (page: Page) =>
  page.locator('[data-placement-box]').evaluateAll((els) =>
    els
      .map((el) => ({ id: el.getAttribute('data-placement-box')!, r: el.getBoundingClientRect() }))
      .sort((a, b) => a.r.x - b.r.x || a.r.y - b.r.y)
      .map(({ id }) => id),
  );

const surface = (page: Page) => page.locator('.hand-preview__surface');

test.describe('hand-set preview', () => {
  test('lays out the insert each radio names', async ({ page }) => {
    await open(page);
    await expect.poll(() => order(page)).toEqual(['a', 'p', 'b', 'c']);
    await expect(surface(page)).toHaveAttribute('data-preview', 'true');
    await page.getByLabel('insert at 0').check();
    await expect.poll(() => order(page)).toEqual(['p', 'a', 'b', 'c']);
    await page.getByLabel('insert at 3').check();
    await expect.poll(() => order(page)).toEqual(['a', 'b', 'c', 'p']);
  });

  test('shows the zone as it is with no preview', async ({ page }) => {
    await open(page);
    await page.getByLabel('none').check();
    await expect.poll(() => order(page)).toEqual(['a', 'b', 'c']);
    await expect(surface(page)).toHaveAttribute('data-preview', 'false');
  });

  test('stacks the source over b in a split', async ({ page }) => {
    await open(page);
    await page.getByLabel('split b').check();
    const box = (id: string) => boxOf(page.locator(`[data-placement-box="${id}"]`));
    // Source above b, sharing b's column: the split's group took b's slot.
    await expect
      .poll(async () => {
        const [p, b] = [await box('p'), await box('b')];
        return Math.round(p.x) === Math.round(b.x) && p.y + p.h <= b.y + 1;
      })
      .toBe(true);
  });

  test('routes an insert around a pinned pane', async ({ page }) => {
    await open(page);
    await page.getByLabel('insert at 0').check();
    await page.getByLabel('pin b at 1').check();
    await expect.poll(() => order(page)).toEqual(['p', 'b', 'a', 'c']);
  });
});

test('draws a horizontal split in a turned pane as vertically stacked boxes', async ({ page }) => {
  await page.goto('/?story=hand-set-preview--turned-split');
  const target = page.locator('[data-placement-box="b"]');
  await expect(target).toBeVisible();
  const original = await settledBox(target);
  await page.getByLabel('Preview a split in the turned pane').check();
  await expect(surface(page)).toHaveAttribute('data-preview', 'true');
  const incoming = page.locator('[data-placement-box="p"]');
  await expect(incoming.locator('span')).toHaveCSS('rotate', '90deg');
  const [p, b] = [await settledBox(incoming), await settledBox(target)];
  expect(p.x).toBeCloseTo(original.x);
  expect(b.x).toBeCloseTo(original.x);
  expect(p.w).toBeCloseTo(original.w);
  expect(b.w).toBeCloseTo(original.w);
  expect(p.h).toBeGreaterThan(0);
  expect(p.y + p.h).toBeCloseTo(b.y);
  expect(b.y + b.h).toBeCloseTo(original.y + original.h);
});
