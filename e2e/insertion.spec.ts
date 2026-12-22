import { expect, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

/**
 * Insertion ordering is only observable where `<Container>`'s own drop-target
 * registration survives. A consumer that calls `useDropTarget` for the same
 * zone id clobbers it — child effects run before parent effects — and every
 * drop appends instead.
 */
const STORY = 'playground--playground';

function orderIn(page: import('@playwright/test').Page, containerId: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-node-container="${id}"] [data-node]`)].map((e) =>
        e.getAttribute('data-node'),
      ),
    containerId,
  );
}

test.describe('drop insertion index', () => {
  test('a drop aimed at index 0 is routed around the pinned head', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: '+ Panel → Main' }).click();
    const firstPanel = page.locator('[data-node="panel-1"]');
    await firstPanel.getByTitle('Pin', { exact: true }).click();
    await expect(firstPanel.getByTitle('Unpin', { exact: true })).toBeVisible();
    await expect.poll(() => orderIn(page, 'main')).toEqual(['panel-1', 'panel-2', 'panel-3']);

    // A crowded zone scrolls, and panel-3 starts partly past its bottom edge:
    // there the zone's resize seam covers the handle's center (in Firefox,
    // whose text sits a few px lower), and the press starts a resize instead.
    const handleEl = page.locator('[data-windease-drag-handle="panel-3"]');
    await handleEl.evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
    const handle = centerOf(await settledBox(handleEl));
    const first = await settledBox(firstPanel);

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    // A drop above the first cell's midpoint asks for index 0. The pinned
    // panel keeps that slot, so the dragged panel takes the one after it.
    await page.mouse.move(first.x + 8, first.y + 8, { steps: 15 });
    await page.mouse.up();

    await expect.poll(() => orderIn(page, 'main')).toEqual(['panel-1', 'panel-3', 'panel-2']);
  });

  test('dragging a panel into another zone lands it there', async ({ page }) => {
    await openStory(page, STORY);
    const handle = centerOf(
      await settledBox(page.locator('[data-windease-drag-handle="panel-1"]')),
    );
    const sidebar = centerOf(await settledBox(page.locator('[data-node-container="sidebar"]')));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(sidebar.x, sidebar.y, { steps: 15 });
    await page.mouse.up();

    await expect.poll(() => orderIn(page, 'sidebar')).toContain('panel-1');
    expect(await orderIn(page, 'main')).not.toContain('panel-1');
  });
});
