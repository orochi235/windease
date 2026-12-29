import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

const STORY = 'desktop-overlap--drop-on-top';

/** The middle of the area where Back's and Front's pane strips overlap. */
async function overlap(page: Page): Promise<{ x: number; y: number }> {
  const body = (id: string) => page.locator(`[data-node="${id}"] .fit-strip-body`);
  const a = await boxOf(body('back'));
  const b = await boxOf(body('front'));
  const x0 = Math.max(a.x, b.x);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y0 = Math.max(a.y, b.y);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  expect(x1 - x0).toBeGreaterThan(40);
  expect(y1 - y0).toBeGreaterThan(40);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

async function dropPane(page: Page, pane: string): Promise<void> {
  const from = await settledBox(page.locator(`[data-node="${pane}"]`));
  await dragMouse(page, { x: from.x + from.w / 2, y: from.y + from.h / 2 }, await overlap(page));
}

const windowOf = (page: Page, pane: string) =>
  page.evaluate(
    (id) =>
      document
        .querySelector(`[data-node="${id}"]`)
        ?.parentElement?.closest('[data-node]')
        ?.getAttribute('data-node'),
    pane,
  );

test('a pane dropped where two windows overlap joins the one drawn on top', async ({ page }) => {
  await openStory(page, STORY);
  // Front was registered after Back, so it starts on top.
  await dropPane(page, 'one');
  await expect.poll(() => windowOf(page, 'one')).toBe('front');

  // Raising Back puts it on top, and the same drop now goes to it.
  await page.locator('[data-affordance-hit="desktop:drag:back"]').click();
  await dropPane(page, 'two');
  await expect.poll(() => windowOf(page, 'two')).toBe('back');
});

test('a drop on the front title bar reaches the front window', async ({ page }) => {
  await openStory(page, STORY);
  const frontTitle = await settledBox(page.locator('[data-node="front"] .desktop-window__bar'));
  const backBody = await settledBox(page.locator('[data-node="back"] .fit-strip-body'));
  const dest = {
    x: (frontTitle.x + backBody.x + backBody.w) / 2,
    y: frontTitle.y + frontTitle.h / 2,
  };
  const pane = page.locator('[data-node="one"]');
  await dragMouse(page, centerOf(await settledBox(pane)), dest);
  await expect.poll(() => windowOf(page, 'one')).toBe('front');
});

test('the exposed title bar moves a window', async ({ page }) => {
  await openStory(page, STORY);
  const back = page.locator('[data-node="back"]');
  const original = await settledBox(back);
  const from = centerOf(await settledBox(back.locator('.desktop-window__bar')));
  await dragMouse(page, from, { x: from.x + 45, y: from.y + 20 });
  await expect.poll(async () => (await boxOf(back)).x).toBeCloseTo(original.x + 45, 0);
  await expect.poll(async () => (await boxOf(back)).y).toBeCloseTo(original.y + 20, 0);
});

test('a window dragged past an edge stops there and moves nothing else', async ({ page }) => {
  await openStory(page, STORY);
  const window = (id: string) => page.locator(`[data-node="${id}"]`);
  const hint = page.locator('.desktop-hint');
  const tray = await settledBox(window('tray'));
  const back = await settledBox(window('back'));
  const front = await settledBox(window('front'));
  const hintAt = await settledBox(hint);
  // The tray starts 16px in and 290px down a 440 by 400 surface.
  const desk = { x: tray.x - 16, y: tray.y - 290, w: 440, h: 400 };
  expect(hintAt.y).toBeGreaterThanOrEqual(desk.y + desk.h);

  const drags = [
    { by: { x: -90, y: 0 }, at: { x: desk.x, y: tray.y } },
    { by: { x: 0, y: 150 }, at: { x: desk.x, y: desk.y + desk.h - tray.h } },
    { by: { x: 150, y: 0 }, at: { x: desk.x + desk.w - tray.w, y: desk.y + desk.h - tray.h } },
    { by: { x: 0, y: -360 }, at: { x: desk.x + desk.w - tray.w, y: desk.y } },
  ];
  for (const { by, at } of drags) {
    const from = centerOf(await settledBox(window('tray').locator('.desktop-window__bar')));
    await dragMouse(page, from, { x: from.x + by.x, y: from.y + by.y });
    await expect.poll(() => boxOf(window('tray'))).toEqual({ ...tray, ...at });
    await expectStill(page, () => boxOf(window('back')), back);
    await expectStill(page, () => boxOf(window('front')), front);
    await expectStill(page, () => boxOf(hint), hintAt);
  }
});

test('the surface keeps its size in a narrow auto-height host', async ({ page }) => {
  await openStory(page, STORY);
  const tray = page.locator('[data-node="tray"]');
  await page.locator('[data-node-container="overlap-desk"]').evaluate((el) => {
    for (let host = el.parentElement; host; host = host.parentElement) host.style.height = 'auto';
  });
  await page.setViewportSize({ width: 420, height: 800 });
  const box = await settledBox(tray);
  expect(box.w).toBe(400);
  const hint = await settledBox(page.locator('.desktop-hint'));
  expect(hint.y).toBeGreaterThanOrEqual(box.y + box.h);
});

test('a title bar another window covers is not a tab stop until it shows again', async ({
  page,
}) => {
  await openStory(page, STORY);
  const window = (id: string) => page.locator(`[data-node="${id}"]`);
  const handle = (id: string) => page.locator(`[data-affordance-hit="desktop:drag:${id}"]`);
  const back = await settledBox(window('back'));
  const front = await settledBox(window('front'));
  const from = centerOf(await settledBox(handle('front')));
  const over = { x: from.x + back.x - front.x, y: from.y + back.y - front.y };
  await expect(handle('back')).toHaveAttribute('tabindex', '0');

  await dragMouse(page, from, over);
  await expect.poll(() => boxOf(window('front'))).toEqual(back);
  await expect(handle('back')).toHaveCount(0);
  await expect(handle('front')).toHaveAttribute('tabindex', '0');

  await dragMouse(page, over, from);
  await expect.poll(() => boxOf(window('front'))).toEqual(front);
  await expect(handle('back')).toHaveAttribute('tabindex', '0');
});

test('arrow keys keep focus on a title bar they move under a higher window', async ({ page }) => {
  await openStory(page, STORY);
  const back = page.locator('[data-node="back"]');
  const tray = page.locator('[data-node="tray"]');
  const handle = page.locator('[data-affordance-hit="desktop:drag:back"]');
  // The tray is wider than Back's bar, so stepping down puts the whole bar where the tray is.
  const from = centerOf(await settledBox(tray.locator('.desktop-window__bar')));
  await dragMouse(page, from, { x: from.x, y: from.y - 190 });
  const over = await settledBox(tray);
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 30 && (await settledBox(back)).y < over.y + 8; i++) {
    await page.keyboard.press('ArrowDown');
  }
  const at = await settledBox(back);
  expect(at.y + 26).toBeLessThanOrEqual(over.y + over.h);
  expect(at.y).toBeGreaterThanOrEqual(over.y);
  await expect(handle).toBeFocused();
});
