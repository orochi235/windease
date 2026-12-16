import { expect, type Page, test } from '@playwright/test';
import { boxOf, openStory } from './fixtures.js';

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
