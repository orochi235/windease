import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'parallel-zones--drag-between';

function focusedNode(page: Page) {
  return page.evaluate(
    () => document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? null,
  );
}

/** Let a keypress and the focus effect it schedules land before asserting. */
function settleFrames(page: Page) {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

/** Which container a node currently renders inside, per the DOM. */
function zoneOf(page: Page, nodeId: string) {
  return page.evaluate(
    (id) =>
      document
        .querySelector(`[data-node="${id}"]`)
        ?.closest('[data-node-container]')
        ?.getAttribute('data-node-container') ?? null,
    nodeId,
  );
}

test.describe('sibling root zones', () => {
  test('both drop zones are reachable during a drag on a narrow phone', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Touch swipes use the Chromium DevTools protocol.');
    await page.setViewportSize({ width: 360, height: 740 });
    await openStory(page, `${STORY}&mode=preview`);
    const from = centerOf(await settledBox(page.locator('[data-node="left-a"] .pz-panel')));
    const to = centerOf(await settledBox(page.locator('[data-node="right-a"] .pz-panel')));
    expect(to.x).toBeGreaterThan(from.x);
    expect(to.x).toBeLessThan(360);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      for (let step = 1; step <= 12; step++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: from.x + ((to.x - from.x) * step) / 12, y: to.y }],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => zoneOf(page, 'left-a')).toBe('right-zone');
    } finally {
      await touch.detach();
    }
  });

  // The two zones are separate roots composed by the story's own flexbox, so
  // nothing in the store relates them — only the origins each root publishes.
  test('an arrow key crosses from one root zone to the other', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="left-a"]').click();
    await expect.poll(() => focusedNode(page)).toBe('left-a');

    await page.keyboard.press('ArrowRight');

    // left-a is the top of three; right-a is the top of two, so it is the
    // nearer of the right zone's panes by a wide margin.
    await expect.poll(() => focusedNode(page)).toBe('right-a');
  });

  test('shift+arrow reparents a panel into the other root zone', async ({ page }) => {
    await openStory(page, STORY);
    expect(await zoneOf(page, 'left-b')).toBe('left-zone');
    await page.locator('[data-node="left-b"]').click();
    await expect.poll(() => focusedNode(page)).toBe('left-b');

    await page.keyboard.press('Shift+ArrowRight');

    await expect.poll(() => zoneOf(page, 'left-b')).toBe('right-zone');
    await expect.poll(() => focusedNode(page)).toBe('left-b');
  });

  test('shift+arrow respects the drop target capacity', async ({ page }) => {
    await openStory(page, STORY);
    for (const id of ['left-a', 'left-b']) {
      await page.locator(`[data-node="${id}"]`).click();
      await expect.poll(() => focusedNode(page)).toBe(id);
      await page.keyboard.press('Shift+ArrowRight');
      await expect.poll(() => zoneOf(page, id)).toBe('right-zone');
    }

    await page.locator('[data-node="left-c"]').click();
    await expect.poll(() => focusedNode(page)).toBe('left-c');
    await page.keyboard.press('Shift+ArrowRight');
    await settleFrames(page);
    expect(await zoneOf(page, 'left-c')).toBe('left-zone');
    await expect(page.locator('[data-node-container="right-zone"] > [data-node]')).toHaveCount(4);
  });

  test('an arrow key at the outer edge is inert', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await openStory(page, STORY);
    await page.locator('[data-node="right-b"]').click();
    await expect.poll(() => focusedNode(page)).toBe('right-b');

    await page.keyboard.press('ArrowRight');
    await settleFrames(page);

    expect(await focusedNode(page)).toBe('right-b');
    expect(await zoneOf(page, 'right-b')).toBe('right-zone');
    expect(errors).toEqual([]);
  });
});
