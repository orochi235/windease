import { expect, type Page, test } from '@playwright/test';
import { centerOf, dropAt, openStory, settledBox } from './fixtures.js';

/**
 * `collapsePolicy` decides what an empty container does with its room. The
 * part only a browser shows is the drag: a sidebar shut to nothing has no box
 * to drop on, and `dragTo` opening it under a held pointer is the way back in.
 */

const STORY = 'policies--collapse--sidebar-that-shuts';
const ROW = 720;
const GAP = 8;
const SIDE = 220;

const handle = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);
const group = (page: Page, id: string) => page.locator(`[data-testid="${id}"]`);

/**
 * The width of the box the row gave `id`. The group itself keeps its borders
 * at any width and is clipped by that box. Read from
 * the element rather than `boundingBox`, which a box shut to zero may not have.
 */
const widthOf = (page: Page, id: string) =>
  group(page, id).evaluate((el) => {
    const frame = el.parentElement;
    const box = frame?.style.display === 'contents' ? frame.parentElement : frame;
    return Math.round((box ?? el).getBoundingClientRect().width);
  });

const parentOf = (page: Page, pane: string) =>
  page
    .locator(`[data-node="${pane}"]`)
    .evaluate((el) => el.getAttribute('data-node-container') ?? '');

async function choose(page: Page, policy: string): Promise<void> {
  await page.getByTestId('policy').selectOption(policy);
  await expect.poll(() => widthOf(page, 'sidebar')).toBe(SIDE);
}

/**
 * Press on `pane` and carry it far enough to start a drag, leaving the button
 * down. A fixed offset rather than a named place: a pane already sitting where
 * it was told to go would never cross the drag threshold.
 */
async function pickUp(page: Page, pane: string): Promise<void> {
  const from = centerOf(await settledBox(handle(page, pane)));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 24, from.y + 24, { steps: 12 });
  // Without this, "the sidebar stayed shut" also passes for a drag that never began.
  await expect(page.locator('[data-drop-target]')).toHaveCount(1);
}

/** Carry the held pane to the middle of `target` as it now stands, and let go. */
async function dropOn(page: Page, target: string): Promise<void> {
  const to = dropAt(centerOf(await settledBox(group(page, target))));
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await expect(group(page, target)).toHaveAttribute('data-drop-target', 'true');
  await page.mouse.up();
}

async function emptyTheSidebar(page: Page): Promise<void> {
  await pickUp(page, 'files');
  await dropOn(page, 'main');
  await expect.poll(() => parentOf(page, 'files')).toBe('main');
}

test.describe('collapsePolicy', () => {
  test('keeps focus on the policy picker while changing the workspace policy', async ({ page }) => {
    await openStory(page, STORY);
    const picker = page.getByTestId('policy');
    await picker.focus();
    await choose(page, 'shut');
    await expect(picker).toBeFocused();
  });

  test('switching policy preserves the emptied sidebar and its width', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('separator').first().press('ArrowRight');
    const stored = page.getByTestId('stored-width');
    const width = await widthOf(page, 'sidebar');
    expect(width).toBeGreaterThan(SIDE);
    await emptyTheSidebar(page);
    for (const [policy, extent] of [
      ['shut', 0],
      ['rail', 24],
      ['stay', width],
    ] as const) {
      await page.getByTestId('policy').selectOption(policy);
      await expect.poll(() => widthOf(page, 'sidebar')).toBe(extent);
      await expect.poll(() => parentOf(page, 'files')).toBe('main');
      await expect(stored).toHaveText(String(width));
    }
  });

  test('keeps the Files pane reachable at the occupied sidebar minimum', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[role="separator"]').first().press('Home');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(72);
    await expect(handle(page, 'files')).toBeVisible();
  });

  test('paints the seam and keeps the occupied main drop target reachable', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.locator('[data-affordance-kind="resize-x"]')).toHaveCSS(
      'background-color',
      'rgb(100, 116, 139)',
    );
    await page.getByRole('separator').first().press('End');
    await expect.poll(() => widthOf(page, 'main')).toBe(72);
    await expect(handle(page, 'editor')).toBeVisible();
    await pickUp(page, 'files');
    await dropOn(page, 'main');
    await expect.poll(() => parentOf(page, 'files')).toBe('main');
  });

  test('a sidebar shuts when its last pane leaves, and keeps its stored width', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await choose(page, 'shut');
    expect(await widthOf(page, 'main')).toBe(ROW - SIDE - GAP);

    await emptyTheSidebar(page);

    await expect.poll(() => widthOf(page, 'sidebar')).toBe(0);
    // The whole row, with no gap held for a pane that is not in it.
    await expect.poll(() => widthOf(page, 'main')).toBe(ROW);
    await expect(page.getByTestId('stored-width')).toHaveText(String(SIDE));
  });

  test('a shut sidebar stays shut under a drag when the policy has no dragTo', async ({ page }) => {
    await openStory(page, STORY);
    await choose(page, 'shut');
    await emptyTheSidebar(page);
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(0);

    await pickUp(page, 'files');
    // Long enough for a reopening to have settled, had one started.
    await page.waitForTimeout(400);
    expect(await widthOf(page, 'sidebar')).toBe(0);
    await page.mouse.up();
  });

  test('dragTo opens a shut sidebar for the drag and takes the drop', async ({ page }) => {
    await openStory(page, STORY);
    await choose(page, 'reopen');
    await emptyTheSidebar(page);
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(0);

    await pickUp(page, 'files');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(SIDE);
    await dropOn(page, 'sidebar');

    await expect.poll(() => parentOf(page, 'files')).toBe('sidebar');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(SIDE);
  });

  test('a sidebar opened for a drag shuts again when the pane lands elsewhere', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await choose(page, 'reopen');
    await emptyTheSidebar(page);

    await pickUp(page, 'editor');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(SIDE);
    await dropOn(page, 'main');

    await expect.poll(() => widthOf(page, 'sidebar')).toBe(0);
    await expect.poll(() => widthOf(page, 'main')).toBe(ROW);
  });

  test('a rail is wide enough to drop on', async ({ page }) => {
    await openStory(page, STORY);
    await choose(page, 'rail');
    await emptyTheSidebar(page);
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(24);
    await expect.poll(() => widthOf(page, 'main')).toBe(ROW - 24 - GAP);

    await pickUp(page, 'files');
    await dropOn(page, 'sidebar');

    await expect.poll(() => parentOf(page, 'files')).toBe('sidebar');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(SIDE);
  });

  test('stay leaves an empty sidebar at its width', async ({ page }) => {
    await openStory(page, STORY);
    await choose(page, 'stay');
    await emptyTheSidebar(page);

    // Nothing is expected to move, so wait out the settle before reading.
    await page.waitForTimeout(400);
    expect(await widthOf(page, 'sidebar')).toBe(SIDE);
    expect(await widthOf(page, 'main')).toBe(ROW - SIDE - GAP);
  });
});

test.describe('an empty group under a seam', () => {
  test('the sidebar keeps room for a drop, at the width it comes back to', async ({ page }) => {
    await openStory(page, STORY);
    await choose(page, 'stay');
    await emptyTheSidebar(page);
    await page.getByRole('separator').first().press('Home');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(72);

    await pickUp(page, 'files');
    await dropOn(page, 'sidebar');
    await expect.poll(() => parentOf(page, 'files')).toBe('sidebar');
    await expect.poll(() => widthOf(page, 'sidebar')).toBe(72);
    await expect(page.getByTestId('stored-width')).toHaveText('72');
  });

  test('the main column keeps room for a drop', async ({ page }) => {
    await openStory(page, STORY);
    for (const pane of ['editor', 'terminal']) {
      await pickUp(page, pane);
      await dropOn(page, 'sidebar');
      await expect.poll(() => parentOf(page, pane)).toBe('sidebar');
    }
    await page.getByRole('separator').first().press('End');
    await expect.poll(() => widthOf(page, 'main')).toBe(72);
    await pickUp(page, 'editor');
    await dropOn(page, 'main');
    await expect.poll(() => parentOf(page, 'editor')).toBe('main');
  });
});

test.describe('collapsePolicy in a grid', () => {
  const GRID_STORY = 'policies--collapse--grid-column-that-shuts';

  test('both grid neighbors are reachable on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStory(page, GRID_STORY);
    for (const id of ['board-left', 'board-right']) {
      const box = await settledBox(group(page, id));
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(390);
    }
    await pickUp(page, 'card-2');
    await dropOn(page, 'board-right');
    await expect.poll(() => parentOf(page, 'card-2')).toBe('board-right');
  });

  test('an emptied group gives its column back, and opens for a drag', async ({ page }) => {
    await openStory(page, GRID_STORY);
    // 720 across three columns with two 8px gaps.
    await expect.poll(() => widthOf(page, 'board-middle')).toBe(235);

    const from = centerOf(await settledBox(handle(page, 'card-2')));
    const to = dropAt(centerOf(await settledBox(group(page, 'board-left'))));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();

    await expect.poll(() => widthOf(page, 'board-middle')).toBe(0);
    // One gap left between the two columns that remain.
    await expect.poll(() => widthOf(page, 'board-left')).toBe(356);
    await expect.poll(() => widthOf(page, 'board-right')).toBe(356);

    const again = centerOf(await settledBox(handle(page, 'card-1')));
    await page.mouse.move(again.x, again.y);
    await page.mouse.down();
    await page.mouse.move(again.x + 20, again.y + 20, { steps: 6 });
    await expect.poll(() => widthOf(page, 'board-middle')).toBe(160);
    await page.mouse.up();
    await expect.poll(() => widthOf(page, 'board-middle')).toBe(0);
  });
});
