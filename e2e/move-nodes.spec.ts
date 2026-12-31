import { expect, type Page, test } from '@playwright/test';
import { openStory } from './fixtures.js';

/**
 * `moveNodes` differs from a `moveNode` loop in two ways a unit test can assert
 * but a host only meets through a gesture: the run keeps its order against one
 * insertion point, and a lock is found before anything moves. A loop that meets
 * the lock halfway is undone by the `transact` around it.
 */

const STORY = 'store--moving-several-nodes--one-batch-versus-a-loop';

const board = (page: Page, which: 'loop' | 'batch') =>
  page.locator(`.pol-row > .pol-column:nth-child(${which === 'loop' ? 1 : 2})`);

const order = (page: Page, which: 'loop' | 'batch', parent: 'src' | 'dock') =>
  board(page, which).getByTestId(`order-${parent}`);

/** Charlie starts unlocked; the second test is the one that needs the lock. */
async function lockCharlie(page: Page): Promise<void> {
  await page.getByTestId('lock-charlie').check();
}

test.describe('moveNodes', () => {
  test('Shift+Arrow cannot rearrange either comparison board', async ({ page }) => {
    await openStory(page, STORY);
    await board(page, 'loop').locator('[data-node="alpha"]').press('Shift+ArrowDown');
    for (const which of ['loop', 'batch'] as const) {
      await expect(order(page, which, 'src')).toHaveText('alpha bravo charlie delta');
      await expect(order(page, which, 'dock')).toHaveText('echo');
    }
  });

  test('selecting Echo includes the existing Dock pane in tree order', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.locator('.pol-prose')).toContainText('Src panes before Dock panes');
    await board(page, 'loop').getByTestId('pick-echo').check();
    await page.getByTestId('move-loop').click();
    await page.getByTestId('move-batch').click();
    await expect(order(page, 'loop', 'src')).toHaveText('(gone)');
    await expect(order(page, 'batch', 'src')).toHaveText('(gone)');
    await expect(order(page, 'loop', 'dock')).toHaveText('echo charlie bravo alpha');
    await expect(order(page, 'batch', 'dock')).toHaveText('alpha bravo charlie echo');
  });

  test('selecting every Src pane dissolves Src only in the loop', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.locator('.pol-prose')).toContainText('leaves an empty Src');
    await board(page, 'loop').getByTestId('pick-delta').check();
    await page.getByTestId('move-loop').click();
    await page.getByTestId('move-batch').click();
    await expect(order(page, 'loop', 'src')).toHaveText('(gone)');
    await expect(order(page, 'batch', 'src')).toBeEmpty();
    await expect(order(page, 'loop', 'dock')).toHaveText('delta charlie bravo alpha echo');
    await expect(order(page, 'batch', 'dock')).toHaveText('alpha bravo charlie delta echo');
  });

  test('the run keeps source order against one insertion point', async ({ page }) => {
    await openStory(page, STORY);

    const alpha = board(page, 'loop').getByTestId('pick-alpha');
    await alpha.uncheck();
    await alpha.check();
    await board(page, 'loop').getByTestId('move-loop').click();
    await board(page, 'batch').getByTestId('move-batch').click();

    // The loop inserts each node at 0 in turn, so the run lands reversed.
    await expect(order(page, 'loop', 'dock')).toHaveText('charlie bravo alpha echo');
    await expect(order(page, 'batch', 'dock')).toHaveText('alpha bravo charlie echo');
  });

  test('selecting only the first Dock pane leaves both comparisons available to edit', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const loop = board(page, 'loop');
    for (const id of ['alpha', 'bravo', 'charlie']) await loop.getByTestId(`pick-${id}`).uncheck();
    await loop.getByTestId('pick-echo').check();
    await expect(page.getByTestId('move-loop')).toBeDisabled();
    await expect(page.getByTestId('move-batch')).toBeDisabled();
    await loop.getByTestId('pick-alpha').check();
    await expect(page.getByTestId('move-loop')).toBeEnabled();
    await expect(page.getByTestId('move-batch')).toBeEnabled();
  });

  test('a second comparison starts from the same tree as the first', async ({ page }) => {
    await openStory(page, STORY);
    const loop = board(page, 'loop').getByTestId('move-loop');
    const batch = board(page, 'batch').getByTestId('move-batch');
    for (let run = 0; run < 2; run++) {
      await loop.click();
      await expect(loop).toBeDisabled();
      await expect(board(page, 'batch').getByTestId('pick-delta')).toBeDisabled();
      await batch.click();
      await expect(batch).toBeDisabled();
      await expect(order(page, 'loop', 'dock')).toHaveText('charlie bravo alpha echo');
      await expect(order(page, 'batch', 'dock')).toHaveText('alpha bravo charlie echo');
      await page.getByRole('button', { name: 'Reset' }).click();
      for (const which of ['loop', 'batch'] as const) {
        await expect(order(page, which, 'src')).toHaveText('alpha bravo charlie delta');
      }
    }
  });

  test('a lock halfway down the set leaves both boards as they were', async ({ page }) => {
    await openStory(page, STORY);
    await board(page, 'loop').getByTestId('pick-charlie').uncheck();
    for (const which of ['loop', 'batch'] as const) {
      await board(page, which).getByTestId(`move-${which}`).click();
      await expect(order(page, which, 'dock')).toContainText('bravo');
    }
    await lockCharlie(page);
    for (const which of ['loop', 'batch'] as const) {
      await expect(order(page, which, 'src')).toHaveText('alpha bravo charlie delta');
      await expect(board(page, which).getByTestId('pick-charlie')).toBeChecked();
    }

    await board(page, 'loop').getByTestId('move-loop').click();
    await board(page, 'batch').getByTestId('move-batch').click();

    await expect(board(page, 'loop').getByTestId('error-loop')).toContainText('LockedError');
    await expect(board(page, 'batch').getByTestId('error-batch')).toContainText('LockedError');
    await board(page, 'loop').getByTestId('pick-charlie').uncheck();
    await expect(page.getByTestId('error-loop')).toHaveCount(0);
    await expect(page.getByTestId('error-batch')).toHaveCount(0);

    for (const which of ['loop', 'batch'] as const) {
      await expect(order(page, which, 'dock')).toHaveText('echo');
      await expect(order(page, which, 'src')).toHaveText('alpha bravo charlie delta');
    }
  });
});
