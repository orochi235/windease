import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

/** A strict split refuses to leave a pane under its floor, as tmux says "no space for new pane". */

const STORY = 'split-operation--split-and-unsplit';
const panels = (page: Page) => page.locator('[data-node^="p"]');
const refused = (page: Page) => page.getByTestId('split-refused');

test.describe('strict split', () => {
  test('splits while the panes fit, then refuses and leaves the tree alone', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('strict').check();

    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(2);
    await expect(refused(page)).toHaveText('');

    // The 440px host halves to 220px panes; two 120px floors no longer fit.
    await page.getByTestId('split-y').click();
    await expect(refused(page)).toContainText('No space for new pane');
    await expect(panels(page)).toHaveCount(2);
    // Polled: the panes of the split that went through may still be settling.
    await expect
      .poll(async () => {
        const boxes = await Promise.all(
          (await panels(page).all()).map((l) => boxOf(l).catch(() => null)),
        );
        return Math.min(...boxes.map((box) => box?.h ?? 0));
      })
      .toBeGreaterThanOrEqual(120);

    await page.getByTestId('unsplit').click();
    await expect(refused(page)).toHaveText('');
  });

  test('given the row, a split takes room from every pane in it', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('strict').check();
    await page.getByTestId('whole-row').check();
    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(2);

    // Each pane is 217px, too small for two 120px floors, but the 440px row holds three.
    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(3);
    await expect(refused(page)).toHaveText('');
    for (const id of ['p1', 'p2', 'p3']) {
      const { h } = await settledBox(page.locator(`[data-node="${id}"]`));
      expect(h).toBeGreaterThanOrEqual(120);
    }

    await page.getByTestId('split-y').click();
    await expect(refused(page)).toContainText('No space for new pane');
    await expect(panels(page)).toHaveCount(3);
  });

  test('a pane exactly at the floor keeps it when a split wraps it', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('strict').check();
    await page.getByTestId('split-x').click();
    await expect(panels(page)).toHaveCount(2);
    const last = page.locator('[data-node="p2"]');
    const seam = centerOf(await settledBox(page.locator('[data-affordance-hit="resize-x-p1"]')));
    const { w } = await settledBox(last);
    // Drag past the floor so the strip clamps the pane to exactly 120px.
    await dragMouse(page, seam, { x: seam.x + w - 110, y: seam.y });
    await expect.poll(async () => Math.round((await boxOf(last)).w)).toBe(120);

    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(3);
    for (const id of ['p2', 'p3']) {
      const { w } = await settledBox(page.locator(`[data-node="${id}"]`));
      expect(Math.round(w)).toBe(120);
    }
  });

  test('an in-place repeat keeps its existing group available to unsplit', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-y').click();
    await page.getByTestId('split-y').click();
    await expect(panels(page)).toHaveCount(3);
    await expect(refused(page)).toHaveText('');
    await page.getByTestId('unsplit').click();
    await expect(page.locator('[data-node-container="g1"]')).toHaveCount(0);
    await expect(panels(page)).toHaveCount(3);
  });

  test('unsplits the newest horizontal group inside a vertical split', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('split-y').click();
    await page.getByTestId('split-x').click();
    await expect(page.locator('[data-node-container="g2"]')).toHaveCount(1);
    await page.getByTestId('unsplit').click();
    await expect(page.locator('[data-node-container="g2"]')).toHaveCount(0);
    await expect(page.locator('[data-node-container="g1"]')).toHaveCount(1);
  });
});

test('strict splits use layout pixels under a presentation transform', async ({ page }) => {
  await openStory(page, STORY);
  await page.addStyleTag({
    content: '.story-split-host { transform: scale(.5); transform-origin: top left; }',
  });
  await page.getByTestId('strict').check();
  await page.getByTestId('split-both').click();
  await expect(refused(page)).toHaveText('');
  await expect(panels(page)).toHaveCount(4);
});

test('whole-row splits preserve fractional viewport sizes', async ({ page }) => {
  await openStory(page, STORY);
  await page.addStyleTag({
    // The host loses 2px to its border. The nested strip has no gap.
    content: '.story-split-host { height: 361.75px; }',
  });
  await page.getByTestId('strict').check();
  await page.getByTestId('whole-row').check();
  await page.getByTestId('split-y').click();
  await expect(panels(page)).toHaveCount(2);
  await page.getByTestId('split-y').click();
  await expect(refused(page)).toContainText('No space for new pane');
  await expect(panels(page)).toHaveCount(2);
});

test('unsplit refuses to lift seven panes into a clipped row', async ({ page }) => {
  await openStory(page, STORY);
  await page.getByTestId('strict').check();
  await page.getByTestId('split-both').click();
  for (const group of ['g1', 'g1-c1', 'g1-c0']) {
    await page.getByTestId('unsplit').click();
    await expect(page.locator(`[data-node-container="${group}"]`)).toHaveCount(0);
  }
  for (const id of ['p1', 'p2', 'p3']) {
    const seam = centerOf(await settledBox(page.locator(`[data-affordance-hit="resize-x-${id}"]`)));
    const { w } = await settledBox(page.locator(`[data-node="${id}"]`));
    await dragMouse(page, seam, { x: seam.x - (w - 120), y: seam.y });
  }
  await page.getByTestId('split-grid').click();
  await expect(panels(page)).toHaveCount(7);
  await page.getByTestId('unsplit').click();
  await expect(refused(page)).toContainText('No space for new pane');
  await expect(page.locator('[data-node-container="g4"]')).toHaveCount(1);
  await expect(panels(page)).toHaveCount(7);
});
