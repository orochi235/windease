import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import {
  boxOf,
  centerOf,
  dragMouse,
  dropAt,
  expectStill,
  openStory,
  settledBox,
} from './fixtures.js';

const STORY = 'paged-grid--cell-drop';
const BAR = 28;

const card = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const board = (page: Page) => page.locator('[data-node-container="board"]');

function shown(page: Page, containerId: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-node-container="${id}"] > [data-node]`)].map((el) =>
        el.getAttribute('data-node'),
      ),
    containerId,
  );
}

/** The center of cell (col, row) of the 3×2 grid, above the page bar. */
async function cellCenter(page: Page, col: number, row: number) {
  const b = await settledBox(board(page));
  const h = b.h - BAR;
  return dropAt({ x: b.x + (b.w * (col + 0.5)) / 3, y: b.y + (h * (row + 0.5)) / 2 });
}

test.describe('paged grid — drops', () => {
  test('flowed cards on page two draw in their new order after an insertion drop', async ({
    page,
  }) => {
    await openStory(page, 'paged-grid--flowed-drop');
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    const first = await settledBox(card(page, 'room-1'));
    const from = centerOf(await settledBox(card(page, 'room-2').locator('.pages-window__bar')));
    await dragMouse(page, from, dropAt({ x: first.x + 4, y: first.y + first.h / 2 }));
    await expect.poll(() => shown(page, 'board')).toEqual(['room-2', 'room-1']);
    const moved = await settledBox(card(page, 'room-2'));
    const next = await settledBox(card(page, 'room-1'));
    expect(moved.y).toBe(next.y);
    expect(moved.x).toBeLessThan(next.x);
  });

  test('the flowed page switcher refuses an incoming card', async ({ page }) => {
    await openStory(page, 'paged-grid--flowed-drop');
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    const button = page.getByRole('button', { name: 'Page 1 of 2' });
    const to = centerOf(await settledBox(button));
    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(page.locator('[data-drop-rejected]')).not.toHaveCount(0);
    await expect(board(page).locator('[data-preview-source]')).toHaveCount(0);
    await page.mouse.up();
    await expectStill(page, () => shown(page, 'board'), ['room-1', 'room-2']);
    expect(await shown(page, 'inbox')).toContain('new-1');
  });

  test('an occupied cell, gutter, and page switcher refuse an incoming card', async ({ page }) => {
    await openStory(page, STORY);
    const switcher = page.getByRole('button', { name: 'Page 2 of 2' });
    await switcher.click();
    const room = await settledBox(card(page, 'room-1'));
    const sources = [
      centerOf(room),
      { x: room.x + room.w + 4, y: room.y + room.h / 2 },
      centerOf(await settledBox(switcher)),
    ];
    for (const to of sources) {
      const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 12 });
      await expect(page.locator('[data-drop-rejected]')).not.toHaveCount(0);
      await page.mouse.up();
      await expect.poll(() => shown(page, 'board')).toEqual(['room-1', 'room-2']);
    }
  });

  test('a phone can drag from the inbox to the rightmost column', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch swipes use the Chromium DevTools protocol.');
    await page.setViewportSize({ width: 375, height: 760 });
    await openStory(page, `${STORY}&mode=preview`);
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    const to = await cellCenter(page, 2, 0);
    expect(to.x).toBeLessThan(375);
    expect(to.y).toBeGreaterThan(from.y);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      for (let step = 1; step <= 12; step++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [
            {
              x: from.x + ((to.x - from.x) * step) / 12,
              y: from.y + ((to.y - from.y) * step) / 12,
            },
          ],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => shown(page, 'board')).toContain('new-1');
      const placed = centerOf(await settledBox(card(page, 'new-1')));
      expect(Math.abs(placed.x - to.x)).toBeLessThan(12);
    } finally {
      await touch.detach();
    }
  });

  test('a phone inbox keeps returned cards full-sized and scrolls them inside its frame', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await openStory(page, `${STORY}&mode=preview`);
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    const inbox = page.getByRole('region', { name: 'Card inbox' });
    const bounds = await settledBox(inbox);
    const grip = card(page, 'room-2').locator('.pages-window__bar');
    await dragMouse(page, centerOf(await settledBox(grip)), {
      x: bounds.x + bounds.w / 2,
      y: bounds.y + bounds.h - 12,
    });
    await expect.poll(() => shown(page, 'inbox')).toContain('room-2');
    await expect.poll(() => inbox.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await grip.scrollIntoViewIfNeeded();
    const returned = await settledBox(grip);
    expect(returned.w).toBeGreaterThan(100);
    expect(returned.h).toBe(24);
    const visible = await settledBox(inbox);
    expect(returned.y + returned.h).toBeLessThanOrEqual(visible.y + visible.h);
    expect(returned.y + returned.h).toBeLessThan((await settledBox(board(page))).y);
  });

  test('a narrow Ladle pane stacks the zones even on a wide browser', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await openStory(page, STORY);
    const host = page.locator('.pages-frame');
    await host.evaluate((el) => {
      el.style.maxWidth = '540px';
    });
    const inbox = await settledBox(page.getByRole('region', { name: 'Card inbox' }));
    const surface = await settledBox(board(page));
    const bounds = await settledBox(host);
    expect(surface.y).toBeGreaterThanOrEqual(inbox.y + inbox.h);
    expect(surface.x + surface.w).toBeLessThanOrEqual(bounds.x + bounds.w + 1);
  });

  test('a full page refuses a drop', async ({ page }) => {
    await openStory(page, STORY);
    await expect.poll(() => shown(page, 'board')).toHaveLength(6);
    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    const to = await cellCenter(page, 1, 0);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(page.locator('[data-drop-rejected]')).not.toHaveCount(0);
    await page.mouse.up();
    await expect.poll(() => shown(page, 'inbox')).toContain('new-1');
    await expect.poll(() => shown(page, 'board')).not.toContain('new-1');
  });

  test('activating a page button ends a held drag before switching pages', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    const full = await cellCenter(page, 1, 0);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(full.x, full.y, { steps: 12 });
    await expect(page.locator('[data-drop-rejected]')).not.toHaveCount(0);
    await page.getByRole('button', { name: 'Page 2 of 2' }).press('Enter');
    await expect.poll(() => shown(page, 'board')).toEqual(['room-1', 'room-2']);
    const empty = await cellCenter(page, 0, 1);
    await page.mouse.move(empty.x, empty.y, { steps: 12 });
    await page.mouse.up();
    await expectStill(page, () => shown(page, 'board'), ['room-1', 'room-2']);
    expect(await shown(page, 'inbox')).toContain('new-1');
  });

  test('on a page with room, a card lands in the cell it is dropped on', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    await expect.poll(() => shown(page, 'board')).toEqual(['room-1', 'room-2']);
    const roomTwo = centerOf(await settledBox(card(page, 'room-2').locator('.pages-window__bar')));
    const inbox = await settledBox(page.locator('[data-node-container="inbox"]'));
    await dragMouse(page, roomTwo, dropAt({ x: inbox.x + inbox.w / 2, y: inbox.y + inbox.h - 20 }));
    await expect.poll(() => shown(page, 'board')).toEqual(['room-1']);

    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    await dragMouse(page, from, await cellCenter(page, 0, 1));
    await expect.poll(() => shown(page, 'board')).toContain('new-1');
    // Bottom left. Flow would fill (1, 0) first, so only cell targeting puts it here.
    await expect
      .poll(async () => {
        const b = await boxOf(board(page));
        const c = centerOf(await boxOf(card(page, 'new-1')));
        return [Math.floor(((c.x - b.x) / b.w) * 3), Math.floor(((c.y - b.y) / (b.h - BAR)) * 2)];
      })
      .toEqual([0, 1]);
    await page.getByRole('button', { name: 'Page 1 of 2' }).click();
    await expect.poll(() => shown(page, 'board')).not.toContain('new-1');
  });

  test('mid-drag, the preview holds the cell under the pointer on the page shown', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    await expect.poll(() => shown(page, 'board')).toEqual(['room-1', 'room-2']);
    const from = centerOf(await settledBox(card(page, 'new-1').locator('.pages-window__bar')));
    const to = await cellCenter(page, 0, 1);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    const ghost = board(page).locator('[data-node="new-1"][data-preview-source]');
    await expect(ghost).toHaveCount(1);
    // The page switchers are the wrapper's affordances; a preview keeps them.
    await expect(page.getByRole('button', { name: 'Page 1 of 2' })).toBeVisible();
    await expect(page.getByTestId('dot-1')).toHaveAttribute('data-current', 'true');
    const b = await settledBox(board(page));
    const c = centerOf(await settledBox(ghost));
    expect([
      Math.floor(((c.x - b.x) / b.w) * 3),
      Math.floor(((c.y - b.y) / (b.h - BAR)) * 2),
    ]).toEqual([0, 1]);
    await page.mouse.up();
  });
});

test.describe('paged — a strategy under a top bar', () => {
  test('a seam sits between its tiles and drags them', async ({ page }) => {
    await openStory(page, 'paged-grid--top-bar-seams');
    const one = await settledBox(card(page, 'one'));
    const two = await settledBox(card(page, 'two'));
    const three = await settledBox(card(page, 'three'));
    expect(one.y - (await settledBox(board(page))).y).toBeCloseTo(BAR + 8, 0);

    // The middle of the gaps beside and below the first tile.
    const column = { x: (one.x + one.w + two.x) / 2, y: one.y + one.h / 2 };
    await dragMouse(page, column, { x: column.x + 40, y: column.y });
    await expect.poll(async () => (await boxOf(card(page, 'one'))).w).toBeCloseTo(one.w + 40, 0);
    const row = { x: one.x + one.w / 2, y: (one.y + one.h + three.y) / 2 };
    await dragMouse(page, row, { x: row.x, y: row.y + 30 });
    await expect.poll(async () => (await boxOf(card(page, 'one'))).h).toBeCloseTo(one.h + 30, 0);
  });

  test('splitting a pane adds one to the row', async ({ page }) => {
    await openStory(page, 'paged-grid--split-row');
    await settledBox(card(page, 'left'));
    await page.getByRole('button', { name: 'Split left' }).click();
    await expect.poll(() => shown(page, 'board')).toEqual(['left', 'new-1', 'right']);
    const [left, added, right] = [
      await settledBox(card(page, 'left')),
      await settledBox(card(page, 'new-1')),
      await settledBox(card(page, 'right')),
    ];
    expect(added.x).toBeGreaterThan(left.x + left.w);
    expect(right.x).toBeGreaterThan(added.x + added.w);
    expect(added.y).toBeCloseTo(left.y, 0);
    await page.getByRole('button', { name: 'Split new-1' }).click();
    await expect.poll(() => shown(page, 'board')).toEqual(['left', 'new-1', 'new-2', 'right']);
  });
});
