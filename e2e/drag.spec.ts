import { expect, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'parallel-zones--drag-between';

/** Which container a node currently renders inside, per the DOM. */
function zoneOf(page: import('@playwright/test').Page, nodeId: string) {
  return page.evaluate(
    (id) =>
      document
        .querySelector(`[data-node="${id}"]`)
        ?.closest('[data-node-container]')
        ?.getAttribute('data-node-container') ?? null,
    nodeId,
  );
}

/** Rendered child order inside a container, per the DOM. */
function orderIn(page: import('@playwright/test').Page, containerId: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-node-container="${id}"] [data-node]`)].map((e) =>
        e.getAttribute('data-node'),
      ),
    containerId,
  );
}

test.describe('drag between zones', () => {
  test('dropping a panel on the other zone reparents it', async ({ page }) => {
    await openStory(page, STORY);
    expect(await zoneOf(page, 'left-a')).toBe('left-zone');

    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-a"]')));
    const target = centerOf(await settledBox(page.locator('[data-node-container="right-zone"]')));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 15 });
    await page.mouse.up();

    await expect.poll(() => zoneOf(page, 'left-a')).toBe('right-zone');
  });

  test('the panes of the zone a drop lands in end where its preview put them', async ({ page }) => {
    await openStory(page, STORY);
    const right = ['right-a', 'right-b'].map((id) => page.locator(`[data-node="${id}"]`));
    const before = await settledBox(right[0]!);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-a"]')));
    const target = centerOf(await settledBox(page.locator('[data-node-container="right-zone"]')));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 15 });
    // A third pane joins the column, so each one it holds gives up height.
    await expect.poll(async () => (await boxOf(right[0]!)).h).toBeLessThan(before.h * 0.85);
    const previewed = await Promise.all(right.map((l) => settledBox(l)));
    await page.mouse.up();
    await expect.poll(() => zoneOf(page, 'left-a')).toBe('right-zone');

    const committed = await Promise.all(right.map((l) => settledBox(l)));
    for (const [k, box] of committed.entries()) {
      for (const key of ['x', 'y', 'w', 'h'] as const) {
        expect(Math.abs(box[key] - previewed[k]![key])).toBeLessThanOrEqual(1);
      }
    }
  });

  test('escape mid-drag cancels without moving the node', async ({ page }) => {
    await openStory(page, STORY);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-a"]')));
    const target = centerOf(await settledBox(page.locator('[data-node-container="right-zone"]')));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 15 });
    await page.keyboard.press('Escape');
    await page.mouse.up();

    expect(await zoneOf(page, 'left-a')).toBe('left-zone');
  });

  test('releasing outside every drop target leaves the node put', async ({ page }) => {
    await openStory(page, STORY);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-b"]')));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(5, 5, { steps: 15 });
    await page.mouse.up();

    expect(await zoneOf(page, 'left-b')).toBe('left-zone');
  });

  test('finishes a mouse drag released over an iframe', async ({ page }) => {
    await openStory(page, STORY);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-a"]')));
    await page.evaluate(() => {
      const frame = document.createElement('iframe');
      frame.title = 'Outside the drop targets';
      frame.srcdoc = '<p>Another browsing context</p>';
      Object.assign(frame.style, {
        position: 'fixed',
        right: '0',
        bottom: '0',
        width: '140px',
        height: '140px',
        zIndex: '1000',
      });
      document.body.append(frame);
    });
    const frame = page.locator('iframe[title="Outside the drop targets"]');
    const point = centerOf(await settledBox(frame));
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(handle.x + 20, handle.y);
    const ghost = page.getByTestId('windease-drag-overlay');
    await expect(ghost).toBeVisible();
    await page.mouse.move(point.x, point.y, { steps: 12 });
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    expect(await zoneOf(page, 'left-a')).toBe('left-zone');
  });

  test('a cross-zone drop lands at the cursor, not appended', async ({ page }) => {
    await openStory(page, STORY);
    expect(await orderIn(page, 'right-zone')).toEqual(['right-a', 'right-b']);

    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="left-a"]')));
    const first = await settledBox(page.locator('[data-node="right-a"]'));

    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    // Above the first child's midpoint resolves to insertIndex 0.
    await page.mouse.move(first.x + 8, first.y + 4, { steps: 15 });
    await page.mouse.up();

    await expect.poll(() => orderIn(page, 'right-zone')).toEqual(['left-a', 'right-a', 'right-b']);
  });
});
