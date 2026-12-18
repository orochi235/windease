import { expect, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const STORY = 'split-operation--split-and-unsplit';

const panels = (page: import('@playwright/test').Page) => page.locator('[data-node^="p"]');

/** Every panel's box once it has settled. Panels are the leaves — groups render
 *  nothing of their own, so `[data-node]` on a panel is the visible rect. */
async function panelBoxes(page: import('@playwright/test').Page) {
  const locators = await panels(page).all();
  return Promise.all(locators.map((l) => settledBox(l)));
}

/** The same boxes as they stand, for a poll to retry. */
async function panelBoxesNow(page: import('@playwright/test').Page) {
  const locators = await panels(page).all();
  return Promise.all(locators.map((l) => boxOf(l)));
}

test.describe('split operation', () => {
  test('repeated x splits tile without collapsing a pane', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-x').click();
    await page.getByTestId('split-x').click();
    await expect(panels(page)).toHaveCount(3);

    // splitStrategy's buildTree gave panel k a width of W / 2^k, so the third
    // pane collapsed. Every pane must have real width now.
    await expect
      .poll(async () => Math.min(...(await panelBoxesNow(page)).map((b) => b.w)))
      .toBeGreaterThan(20);
    // And they must not overlap.
    await expect
      .poll(async () => {
        const boxes = (await panelBoxesNow(page)).sort((a, b) => a.x - b.x);
        return Math.max(...boxes.slice(1).map((b, i) => boxes[i]!.x + boxes[i]!.w - b.x));
      })
      .toBeLessThanOrEqual(1);
  });

  test('a split with no room for another pane is refused', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-x').click();
    await expect(panels(page)).toHaveCount(2);
    const gutter = centerOf(await settledBox(page.locator('[data-affordance-hit="resize-x-p1"]')));
    const last = await settledBox(page.locator('[data-node="p2"]'));
    await dragMouse(page, gutter, { x: gutter.x + last.w - 4, y: gutter.y });
    await expect
      .poll(async () => (await boxOf(page.locator('[data-node="p2"]'))).w)
      .toBeLessThan(30);

    await page.getByTestId('split-x').click();
    await expect(page.getByTestId('split-refused')).toContainText('No space for new pane');
    await expect(panels(page)).toHaveCount(2);
  });

  test("direction 'both' produces a 2x2", async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-both').click();
    await expect(panels(page)).toHaveCount(4);

    const distinct = async (key: 'x' | 'y') =>
      new Set((await panelBoxesNow(page)).map((b) => Math.round(b[key]))).size;
    const smallest = async (key: 'w' | 'h') =>
      Math.min(...(await panelBoxesNow(page)).map((b) => b[key]));
    await expect.poll(() => distinct('x')).toBe(2);
    await expect.poll(() => distinct('y')).toBe(2);
    await expect.poll(() => smallest('w')).toBeGreaterThan(20);
    await expect.poll(() => smallest('h')).toBeGreaterThan(20);
  });

  test('dragging a gutter moves space between panes and conserves the total', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-x').click();
    await expect(panels(page)).toHaveCount(2);

    const before = (await panelBoxes(page)).sort((a, b) => a.x - b.x);
    const totalBefore = before.reduce((sum, b) => sum + b.w, 0);
    // strip emits a trailing-edge affordance on every non-last child.
    const gutter = await settledBox(page.locator('[data-affordance-hit^="resize-x-"]').first());
    const start = centerOf(gutter);

    await dragMouse(page, start, { x: start.x + 100, y: start.y });

    await expect
      .poll(async () => (await panelBoxesNow(page)).sort((a, b) => a.x - b.x)[0]?.w)
      .toBeGreaterThan(before[0]!.w + 60);
    const after = await panelBoxes(page);
    expect(after.reduce((sum, b) => sum + b.w, 0)).toBeCloseTo(totalBefore, 0);
  });

  test('unsplit is unavailable after a flat split and dissolves every group after a two-axis split', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const unsplit = page.getByTestId('unsplit');
    await expect(unsplit).toBeDisabled();
    await page.getByTestId('split-x').click();
    await expect(unsplit).toBeDisabled();

    await page.getByTestId('split-both').click();
    const columns = page.locator('[data-node$="-c0"], [data-node$="-c1"]');
    await expect(columns).toHaveCount(2);
    await unsplit.click();
    await expect(columns).toHaveCount(2);
    await unsplit.click();
    await expect(columns).toHaveCount(1);
    await unsplit.click();
    await expect(columns).toHaveCount(0);
    await expect(unsplit).toBeDisabled();
    await expect(panels(page)).toHaveCount(5);
  });

  test('removing a pane promotes the survivor when auto-unsplit is enabled', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(2);
    await page.getByRole('checkbox', { name: 'auto-unsplit' }).check();
    await page.getByTestId('remove-pane').click();
    await expect(panels(page)).toHaveCount(1);
    await expect(page.locator('[data-node="g1"]')).toHaveCount(0);
    await expect(page.getByTestId('unsplit')).toBeDisabled();
  });

  test('unsplit returns the tree to its previous shape', async ({ page }) => {
    await openStory(page, STORY);
    await expect(panels(page)).toHaveCount(1);

    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(2);

    await page.getByTestId('unsplit').click();
    await expect(panels(page)).toHaveCount(2);

    // unsplit dissolves the group, it does not destroy children — both panels
    // come back up to the root strip, now side by side on its x axis.
    await expect
      .poll(async () => {
        const [first, second] = await panelBoxesNow(page);
        return Math.round(first?.y ?? Number.NaN) - Math.round(second?.y ?? Number.NaN);
      })
      .toBe(0);
  });
});
