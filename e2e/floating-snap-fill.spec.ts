import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

/** `snap: 'fill'`: a floating legend dropped on a pane fills it, FancyZones-style. */

const STORY = 'floating--snap-fill';
const LEGEND = '[data-node="legend"]';
const HANDLE = '[data-affordance-hit="floating:drag:legend"]';
const pane = (page: Page, n: number) => page.locator(`[data-node="panel-${n}"]`);

const near = (a: number, b: number) => Math.abs(a - b) <= 1;
function sameBox(a: { x: number; y: number; w: number; h: number }, b: typeof a) {
  return near(a.x, b.x) && near(a.y, b.y) && near(a.w, b.w) && near(a.h, b.h);
}

async function dropOnPane(page: Page, n: number) {
  const handle = await settledBox(page.locator(HANDLE));
  await dragMouse(page, centerOf(handle), centerOf(await settledBox(pane(page, n))));
}

test.describe("floating snap: 'fill'", () => {
  test('dropping the legend on a pane fills that pane', async ({ page }) => {
    await openStory(page, STORY);
    await dropOnPane(page, 2);
    const target = await settledBox(pane(page, 2));
    await expect.poll(async () => sameBox(await boxOf(page.locator(LEGEND)), target)).toBe(true);
  });

  test('the legend follows its pane when the grid reflows', async ({ page }) => {
    await openStory(page, STORY);
    await dropOnPane(page, 1);
    const before = await settledBox(pane(page, 1));
    await page.locator('[data-testid="add-pane"]').click();
    await expect(pane(page, 5)).toBeVisible();
    await expect.poll(async () => (await boxOf(pane(page, 1))).h).toBeLessThan(before.h - 10);
    await expect
      .poll(async () => sameBox(await boxOf(page.locator(LEGEND)), await boxOf(pane(page, 1))))
      .toBe(true);
  });

  test('the legend keeps its place when its pane is split, and when that is undone', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await dropOnPane(page, 2);
    const slot = await settledBox(pane(page, 2));
    await expect.poll(async () => sameBox(await boxOf(page.locator(LEGEND)), slot)).toBe(true);

    await page.getByTestId('toggle-split').click();
    await expect(page.locator('[data-node="panel-2b"]')).toBeVisible();
    await expect.poll(async () => (await boxOf(pane(page, 2))).h).toBeLessThan(slot.h - 10);
    await expect.poll(async () => sameBox(await boxOf(page.locator(LEGEND)), slot)).toBe(true);

    await page.getByTestId('toggle-split').click();
    await expect(page.locator('[data-node="panel-2b"]')).toHaveCount(0);
    await expect.poll(async () => sameBox(await boxOf(pane(page, 2)), slot)).toBe(true);
    await expect.poll(async () => sameBox(await boxOf(page.locator(LEGEND)), slot)).toBe(true);
  });

  test('the reference can overlap the legend from above', async ({ page }) => {
    await openStory(page, `${STORY}&arg-layerComparison=reference-above`);
    await expect(page.locator('[data-node="legend-reference"]')).toBeVisible();
    const point = centerOf(await settledBox(page.locator(LEGEND)));
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node'),
        point,
      ),
    ).toBe('legend-reference');
  });

  test('a pane can be added while pane 2 is split', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('toggle-split').click();
    await expect(page.locator('[data-node="panel-2b"]')).toBeVisible();
    await page.getByTestId('add-pane').click();
    await expect(pane(page, 5)).toHaveText('Pane 5');
  });

  test('the snapped legend button stays usable when a reference and more panes are present', async ({
    page,
  }) => {
    await openStory(page, `${STORY}&arg-layerComparison=legend-above`);
    await expect(page.locator('[data-node="legend-reference"]')).toBeVisible();
    await dropOnPane(page, 1);
    const add = page.getByTestId('add-pane');
    await add.click();
    await expect(pane(page, 5)).toHaveText('Pane 5');
    for (let i = 0; i < 6; i++) await add.click();
    await expect(pane(page, 11)).toHaveText('Pane 11');
    await expect
      .poll(async () => sameBox(await boxOf(page.locator(LEGEND)), await boxOf(pane(page, 1))))
      .toBe(true);
    await page.getByTestId('legend-button').click();
    await expect(page.getByTestId('legend-clicks')).toHaveText('1');
  });

  test('dragging it off the pane frees it back to its own size', async ({ page }) => {
    await openStory(page, STORY);
    const own = await settledBox(page.locator(LEGEND));
    await dropOnPane(page, 4);
    await expect.poll(async () => (await boxOf(page.locator(LEGEND))).w).toBeGreaterThan(own.w);

    // The gap between the panes belongs to none of them.
    const p1 = await settledBox(pane(page, 1));
    const p2 = await settledBox(pane(page, 2));
    const handle = await settledBox(page.locator(HANDLE));
    await dragMouse(page, centerOf(handle), { x: (p1.x + p1.w + p2.x) / 2, y: p1.y + 20 });
    const freed = () => boxOf(page.locator(LEGEND));
    await expect.poll(async () => Math.round((await freed()).w)).toBe(Math.round(own.w));
    await expect.poll(async () => Math.round((await freed()).h)).toBe(Math.round(own.h));
  });

  test('moving within the filled pane keeps the original grab point when leaving it', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const legend = page.locator(LEGEND);
    const own = await settledBox(legend);
    await dropOnPane(page, 1);
    const left = await settledBox(pane(page, 1));
    const right = await settledBox(pane(page, 2));
    await expect.poll(async () => sameBox(await boxOf(legend), left)).toBe(true);

    const y = left.y + 10;
    const gap = (left.x + left.w + right.x) / 2;
    await page.mouse.move(left.x + left.w / 4, y);
    await page.mouse.down();
    await page.mouse.move(left.x + (left.w * 2) / 3, y, { steps: 6 });
    await expect.poll(async () => sameBox(await boxOf(legend), left)).toBe(true);
    await page.mouse.move(gap, y, { steps: 6 });
    await page.mouse.up();

    await expect.poll(async () => near((await boxOf(legend)).x, gap - own.w / 4)).toBe(true);
  });
});
