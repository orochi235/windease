import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import {
  type Box,
  boxOf,
  centerOf,
  dragMouse,
  expectStill,
  openStory,
  settledBox,
} from './fixtures.js';

const SHADE = 'desktop--shade';
const ICON = 'desktop--icon-minimize';
const BEHAVIOR_STORY = 'desktop--behavior';
const BEHAVIOR = `${BEHAVIOR_STORY}&mode=preview`;

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);

/** The node a real pointer would land on at this point. */
function hitAt(page: Page, p: { x: number; y: number }) {
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return el?.closest('[data-node]')?.getAttribute('data-node') ?? null;
  }, p);
}

function overlapCenter(a: Box, b: Box): { x: number; y: number } {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  expect(right).toBeGreaterThan(left);
  expect(bottom).toBeGreaterThan(top);
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

test('drags the title of a narrow window at its resize floor', async ({ page }) => {
  await openStory(page, 'desktop--narrow-window&mode=preview');
  const window = node(page, 'narrow-window');
  const before = await settledBox(window);
  expect(before.w).toBe(12);
  const title = page.locator('[data-affordance="desktop:drag:narrow-window"]');
  const band = await settledBox(title);
  const from = { x: band.x + band.w / 2, y: band.y + band.h / 2 };
  await dragMouse(page, from, { x: from.x + 40, y: from.y + 20 });
  await expect.poll(async () => (await boxOf(window)).x).toBeCloseTo(before.x + 40, 0);
  await expect.poll(async () => (await boxOf(window)).y).toBeCloseTo(before.y + 20, 0);
  expect((await settledBox(window)).w).toBe(before.w);
});

test.describe('desktop stacking', () => {
  test('a window draws over the icon beneath it', async ({ page }) => {
    await openStory(page, SHADE);
    const p = overlapCenter(
      await settledBox(node(page, 'icon-2')),
      await settledBox(node(page, 'win-3')),
    );
    expect(await hitAt(page, p)).toBe('win-3');
  });

  test('the later window is on top where two overlap', async ({ page }) => {
    await openStory(page, SHADE);
    const p = overlapCenter(
      await settledBox(node(page, 'win-1')),
      await settledBox(node(page, 'win-2')),
    );
    expect(await hitAt(page, p)).toBe('win-2');
  });

  test('pressing a window raises it', async ({ page }) => {
    await openStory(page, SHADE);
    const one = await settledBox(node(page, 'win-1'));
    const p = overlapCenter(one, await settledBox(node(page, 'win-2')));
    // Its left edge, clear of both other windows.
    await page.mouse.click(one.x + 12, one.y + one.h / 2);
    await expect.poll(() => hitAt(page, p)).toBe('win-1');
  });
});

test.describe('desktop minimize', () => {
  test('shade rolls a window up where it stands', async ({ page }) => {
    await openStory(page, SHADE);
    const before = await settledBox(node(page, 'win-2'));
    await page.getByTestId('minimize-win-2').click();
    await expect
      .poll(() => boxOf(node(page, 'win-2')))
      .toMatchObject({ x: before.x, y: before.y, w: before.w, h: 28 });
  });

  test('keyboard focus raises the window and names its minimize and restore controls', async ({
    page,
  }) => {
    await openStory(page, SHADE);
    const toggle = page.getByRole('button', { name: 'Minimize win-1' });
    const rect = await settledBox(toggle);
    const point = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    expect(await hitAt(page, point)).toBe('win-3');
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await expect.poll(() => hitAt(page, point)).toBe('win-1');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Restore win-1' })).toBeFocused();
  });

  test('the shaded window retains keyboard focus when its control raises it', async ({ page }) => {
    await openStory(page, SHADE);
    const window = node(page, 'win-1');
    const before = await settledBox(window);
    const toggle = page.getByTestId('minimize-win-1');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => boxOf(window)).toMatchObject({ h: 28 });
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => boxOf(window)).toEqual(before);
    await expect(toggle).toBeFocused();
  });

  test('icon mode sends a window to the icon row, and pressing it restores it', async ({
    page,
  }) => {
    await openStory(page, ICON);
    const before = await settledBox(node(page, 'win-2'));
    const lastIcon = await settledBox(node(page, 'icon-3'));

    await page.getByTestId('minimize-win-2').click();
    const win = () => boxOf(node(page, 'win-2'));
    await expect.poll(win).toMatchObject({ y: lastIcon.y, w: 72, h: 64 });
    await expect.poll(async () => (await win()).x).toBeGreaterThan(lastIcon.x);

    await page.getByTestId('restore-win-2').click();
    await expect.poll(win).toEqual(before);
  });

  test('icon minimization transfers keyboard focus to Restore and back', async ({ page }) => {
    await openStory(page, ICON);
    const minimize = page.getByTestId('minimize-win-2');
    const restore = page.getByTestId('restore-win-2');
    await minimize.focus();
    await page.keyboard.press('Enter');
    await expect(restore).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(minimize).toBeFocused();
  });

  test('restoring an icon raises its window above the last window pressed', async ({ page }) => {
    await openStory(page, ICON);
    const first = await settledBox(node(page, 'win-1'));
    const third = await settledBox(node(page, 'win-3'));
    await page.mouse.click(first.x + 12, first.y + first.h / 2);
    await page.getByTestId('minimize-win-1').click();
    await page.mouse.click(third.x + 16, third.y + 20);
    await page.getByTestId('restore-win-1').click();
    await expect.poll(() => hitAt(page, overlapCenter(first, third))).toBe('win-1');
  });
});

/** Where placement `(0, 0)` lands: inside the desktop's border. */
function deskOf(page: Page): Promise<{ x: number; y: number }> {
  return page.locator('[data-node-container="desktop"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + el.clientLeft, y: r.y + el.clientTop };
  });
}

/** A point on `id`'s title bar, clear of its right-hand corner. */
async function barOf(page: Page, id: string) {
  const b = await settledBox(node(page, id));
  return { box: b, at: { x: b.x + 40, y: b.y + 12 } };
}

test.describe('desktop behavior keys', () => {
  test('a title-bar press raises a window without moving it', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const { box, at } = await barOf(page, 'win-1');
    const second = await settledBox(node(page, 'win-2'));
    const overlap = { ...overlapCenter(box, second), y: second.y + 36 };
    expect(await hitAt(page, overlap)).toBe('win-2');
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => hitAt(page, overlap)).toBe('win-1');
    await expectStill(page, () => boxOf(node(page, 'win-1')), box);
  });
  test('drag moves a window by its title bar', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const { box, at } = await barOf(page, 'win-1');
    await dragMouse(page, at, { x: at.x + 60, y: at.y + 40 });
    const win = () => boxOf(node(page, 'win-1'));
    await expect.poll(async () => (await win()).x - box.x).toBeCloseTo(60, 0);
    await expect.poll(async () => (await win()).y - box.y).toBeCloseTo(40, 0);
  });

  test("drag: 'y' moves a window vertically only", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-drag=y`);
    const { box, at } = await barOf(page, 'win-1');
    await dragMouse(page, at, { x: at.x + 60, y: at.y + 40 });
    await expect.poll(async () => (await boxOf(node(page, 'win-1'))).y - box.y).toBeCloseTo(40, 0);
    expect((await settledBox(node(page, 'win-1'))).x).toBeCloseTo(box.x, 0);
  });

  test("clamp: 'all' stops a dragged window at the desktop's edge", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-clamp=all`);
    const desk = await deskOf(page);
    const { box, at } = await barOf(page, 'win-1');
    const to = { x: 1, y: 1 };
    // Far enough that only the clamp keeps the window on the desktop.
    expect(box.x + to.x - at.x).toBeLessThan(desk.x - 20);
    expect(box.y + to.y - at.y).toBeLessThan(desk.y - 5);
    await dragMouse(page, at, to);
    const win = () => boxOf(node(page, 'win-1'));
    await expect.poll(async () => (await win()).x).toBeCloseTo(desk.x, 0);
    await expect.poll(async () => (await win()).y).toBeCloseTo(desk.y, 0);
  });

  test("clamp: 'bar' keeps the title bar on the desktop, body hanging below", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-clamp=bar`);
    const { at } = await barOf(page, 'win-2');
    await dragMouse(page, at, { x: at.x, y: at.y + 400 });
    // The release lies past the scroller's bottom edge, so the drag auto-scrolls the desktop
    // by however long it lingered there; read the origin after it, not before.
    // The story lays out against a 360px viewport, which its border-box does not shrink.
    await expect
      .poll(async () => (await boxOf(node(page, 'win-2'))).y - (await deskOf(page)).y)
      .toBeCloseTo(360 - 26, 0);
  });

  test('a window past the left edge opens scrolled out of view and scrolls into it', async ({
    page,
  }) => {
    await openStory(page, BEHAVIOR);
    const scroller = page.getByTestId('desktop-scroller');
    const view = await settledBox(scroller);
    // The desktop's origin stays at the scroller's left edge.
    expect((await deskOf(page)).x).toBeCloseTo(view.x + 1, 0);
    expect((await settledBox(node(page, 'win-3'))).x).toBeLessThan(view.x);

    await scroller.evaluate((el) => {
      el.scrollLeft = 0;
    });
    await expect.poll(async () => (await boxOf(node(page, 'win-3'))).x).toBeCloseTo(view.x + 1, 0);
  });

  /**
   * Win-2 measured against win-3, the other window this drag never touches,
   * plus its own size. Neither coordinate space holds still here: the grab
   * point sits inside the auto-scroll margin on both axes, so the scroller
   * moves under the windows by however many samples fit in the gesture — an
   * engine-speed accident — and win-1 crossing the content origin re-bases
   * every content coordinate. Both of those move win-2 and win-3 by the same
   * amount, so the gap between them is what "left where they are" means.
   */
  async function othersGap(page: Page) {
    const two = await settledBox(node(page, 'win-2'));
    const three = await settledBox(node(page, 'win-3'));
    return { x: three.x - two.x, y: three.y - two.y, w: two.w, h: two.h };
  }

  test('dragging a window past the left edge leaves the others where they are', async ({
    page,
  }) => {
    await openStory(page, BEHAVIOR);
    const before = await othersGap(page);
    const { box, at } = await barOf(page, 'win-1');
    const lead = (await settledBox(node(page, 'win-2'))).x - box.x;
    await dragMouse(page, at, { x: 1, y: at.y });
    // The drag has to have landed, or the others stayed put for want of one.
    await expect
      .poll(async () => (await boxOf(node(page, 'win-2'))).x - (await boxOf(node(page, 'win-1'))).x)
      .toBeGreaterThan(lead + 30);
    await expectStill(page, () => othersGap(page), before);
  });

  test('growing the left overflow preserves the physical origin in an RTL scroller', async ({
    page,
  }) => {
    await openStory(page, BEHAVIOR);
    const scroller = page.getByTestId('desktop-scroller');
    const drag = page.locator('[data-affordance-hit="desktop:drag:win-1"]');
    await scroller.evaluate((el) => {
      el.setAttribute('dir', 'rtl');
    });
    await drag.focus();
    await scroller.evaluate((el) => {
      el.scrollLeft = -30;
    });
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(-30);
    const origin = (await deskOf(page)).x;
    const leading = await scroller.evaluate((el) => el.scrollWidth);
    for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowLeft');
    await expect.poll(() => scroller.evaluate((el) => el.scrollWidth)).toBeGreaterThan(leading);
    await expect.poll(async () => (await deskOf(page)).x).toBeCloseTo(origin, 0);
  });

  test("overflowMode: 'clip' leaves nothing to scroll to", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-overflowMode=clip`);
    const scroller = page.getByTestId('desktop-scroller');
    const extent = await scroller.evaluate((el) => ({
      over: el.scrollWidth - el.clientWidth,
      left: el.scrollLeft,
    }));
    expect(extent).toEqual({ over: 0, left: 0 });
  });

  test('a pressed title bar can leave and reenter the clipped desktop', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-overflowMode=clip`);
    const { at } = await barOf(page, 'win-1');
    const handle = page.locator('[data-affordance-hit="desktop:drag:win-1"]');
    const frame = await settledBox(page.getByTestId('desktop-scroller'));
    const outside = frame.y + frame.h + 40;
    const win = () => boxOf(node(page, 'win-1'));

    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x, outside);
    await expect.poll(async () => (await win()).y).toBeGreaterThan(frame.y + frame.h);
    await expect(handle).toBeAttached();
    await page.mouse.move(at.x, at.y + 40);
    await expect.poll(async () => (await win()).y).toBeLessThan(frame.y + frame.h);
    await page.mouse.move(at.x, outside);
    await page.mouse.up();
    await expect(handle).toHaveCount(0);
  });

  test('the clipped desktop omits off-screen window controls and explains the active behavior', async ({
    page,
  }) => {
    await openStory(page, `${BEHAVIOR}&arg-overflowMode=clip&arg-drag=false&arg-minimize=icon`);
    await expect(page.locator('[data-affordance-hit$=":win-3"]')).toHaveCount(0);
    await expect(page.locator('[data-affordance-hit^="desktop:drag:"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'minimize win-1' })).toBeVisible();
    const hint = page.locator('.desktop-hint');
    await expect(hint).toContainText('Moving windows is disabled.');
    await expect(hint).toContainText('Minimize sends the window to the icon shelf.');
  });

  test('focus cannot scroll to an out-of-frame cascade window in clip mode', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-overflowMode=clip&arg-wrap=false`);
    for (let i = 0; i < 12; i++) await page.getByTestId('add-window').click();
    const scroller = page.getByTestId('desktop-scroller');
    await expect(node(page, 'new-12')).toBeAttached();
    await expect(page.locator('[data-affordance-hit$=":new-12"]')).toHaveCount(0);
    await scroller.evaluate((el) => {
      el.scrollTop = 500;
    });
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBe(0);
  });

  test('the minimize box rolls a window up and back down', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const before = await settledBox(node(page, 'win-1'));
    const toggle = page.getByRole('button', { name: 'minimize win-1' });
    const hit = await settledBox(toggle);
    const glyphWidth = await toggle.evaluate((el) => getComputedStyle(el, '::before').width);
    expect(Number.parseFloat(glyphWidth)).toBeCloseTo(hit.w - 2, 0);
    await page.mouse.click(hit.x + hit.w - 2, hit.y + hit.h / 2);
    await expect.poll(() => boxOf(node(page, 'win-1'))).toMatchObject({ ...before, h: 28 });

    await page.getByRole('button', { name: 'restore win-1' }).press('Enter');
    await expect.poll(() => boxOf(node(page, 'win-1'))).toEqual(before);
  });

  test('there is no minimize box unless minimizable is set', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-minimizable=false`);
    await expect(page.getByRole('button', { name: 'minimize win-1' })).toHaveCount(0);
  });

  test("clamp brings back a window left on a monitor that's gone", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-clamp=all`);
    const desk = await deskOf(page);
    expect((await settledBox(node(page, 'win-3'))).x).toBeCloseTo(desk.x, 0);
  });

  test('the clipped desktop explains how to recover the off-screen window', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-overflowMode=clip`);
    const hint = page.locator('.desktop-hint');
    await expect(hint).toContainText('Clipping hides win-3.');
    await expect(hint).toContainText('Turn on clamp');
  });
});

test.describe('desktop resize', () => {
  test('dragging the bottom-right corner resizes a window in place', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    // win-2 is on top, so its corner is clear of the others.
    const before = await settledBox(node(page, 'win-2'));
    const corner = { x: before.x + before.w - 3, y: before.y + before.h - 3 };
    await dragMouse(page, corner, { x: corner.x + 40, y: corner.y + 30 });
    await expect
      .poll(async () => (await boxOf(node(page, 'win-2'))).w - before.w)
      .toBeCloseTo(40, 0);
    await expect
      .poll(async () => (await boxOf(node(page, 'win-2'))).h - before.h)
      .toBeCloseTo(30, 0);
    const after = await settledBox(node(page, 'win-2'));
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.y).toBeCloseTo(before.y, 0);
  });

  test('dragging the left edge moves the window with it, keeping its right edge', async ({
    page,
  }) => {
    await openStory(page, BEHAVIOR);
    const before = await settledBox(node(page, 'win-1'));
    const edge = { x: before.x + 3, y: before.y + before.h / 2 };
    await dragMouse(page, edge, { x: edge.x - 20, y: edge.y });
    await expect
      .poll(async () => (await boxOf(node(page, 'win-1'))).x - before.x)
      .toBeCloseTo(-20, 0);
    const after = await settledBox(node(page, 'win-1'));
    expect(after.x + after.w).toBeCloseTo(before.x + before.w, 0);
  });

  test('there are no resize edges unless resizable is set', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-resizable=false`);
    await expect(page.locator('[data-affordance-hit^="desktop:resize:"]')).toHaveCount(0);
  });
});

test.describe('desktop layer', () => {
  /** Raise win-2 the way the story does, by a click on its title bar. */
  async function raiseWin2(page: Page) {
    const { at } = await barOf(page, 'win-2');
    await page.mouse.click(at.x, at.y);
  }

  test('a window on the top layer stays over a window raised after it', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const p = overlapCenter(
      await settledBox(node(page, 'palette')),
      await settledBox(node(page, 'win-2')),
    );
    const readDepth = () =>
      node(page, 'win-2').evaluate((el) => Number(getComputedStyle(el).zIndex));
    const originalDepth = await readDepth();
    expect(await hitAt(page, p)).toBe('palette');
    await raiseWin2(page);
    await expect.poll(readDepth).toBeGreaterThan(originalDepth);
    expect(await hitAt(page, p)).toBe('palette');
  });

  test('without the layer, raising a window covers the palette', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-layer=false`);
    const p = overlapCenter(
      await settledBox(node(page, 'palette')),
      await settledBox(node(page, 'win-2')),
    );
    await raiseWin2(page);
    await expect.poll(() => hitAt(page, p)).toBe('win-2');
  });
});

test.describe('desktop iconFrom', () => {
  test("iconFrom: 'bottom-left' lines icons up from the desktop's bottom-left", async ({
    page,
  }) => {
    await openStory(page, BEHAVIOR);
    const desk = await deskOf(page);
    const disk = await settledBox(node(page, 'disk'));
    const trash = await settledBox(node(page, 'trash'));
    expect(disk.x).toBeCloseTo(desk.x, 0);
    expect(disk.y + disk.h).toBeCloseTo(desk.y + 360, 0);
    expect(trash.x).toBeCloseTo(disk.x + disk.w + 8, 0);
    expect(trash.y).toBeCloseTo(disk.y, 0);
  });

  test('clicking a static shelf icon preserves icon order', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const disk = node(page, 'disk');
    const before = await settledBox(disk);
    await disk.click();
    await expectStill(page, () => boxOf(disk), before);
  });

  test('a window minimized to an icon joins the row at the bottom', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-minimize=icon`);
    const trash = await settledBox(node(page, 'trash'));
    await page.getByRole('button', { name: 'minimize win-1' }).click();
    const icon = () => boxOf(node(page, 'win-1'));
    await expect.poll(icon).toMatchObject({ y: trash.y, w: 72, h: 64 });
    await expect.poll(async () => (await icon()).x).toBeCloseTo(trash.x + trash.w + 8, 0);
  });

  test('a full clipped shelf shades the next minimized window until scrolling is enabled', async ({
    page,
  }) => {
    await openStory(
      page,
      `${BEHAVIOR_STORY}&arg-overflowMode=clip&arg-minimize=icon&arg-iconFrom=top-left`,
    );
    const add = page.getByTestId('add-window');
    for (let i = 1; i <= 28; i++) {
      await add.dispatchEvent('click');
      await page
        .getByRole('button', { name: `minimize new-${i}`, exact: true })
        .dispatchEvent('click');
    }
    await add.click();
    await page.getByRole('button', { name: 'minimize new-29', exact: true }).click();
    const last = node(page, 'new-29');
    const restore = page.getByRole('button', { name: 'restore new-29', exact: true });
    await expect(restore).toBeInViewport();
    await expect.poll(async () => (await boxOf(last)).w).toBe(160);
    await page.getByTestId('addon-control').click();
    await page.getByRole('radio', { name: 'scroll', exact: true }).check();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await boxOf(last)).w).toBe(72);
    const frame = await settledBox(page.getByTestId('desktop-scroller'));
    await expect
      .poll(async () => {
        const { y, h } = await boxOf(last);
        return y + h;
      })
      .toBeGreaterThan(frame.y + frame.h);
  });

  test("iconFrom: 'top-right' lines them up from the top-right", async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-iconFrom=top-right`);
    const desk = await deskOf(page);
    const disk = await settledBox(node(page, 'disk'));
    expect(disk.x + disk.w).toBeCloseTo(desk.x + 480, 0);
    expect(disk.y).toBeCloseTo(desk.y, 0);
  });
});

test.describe('desktop wrap', () => {
  /** Adds `n` unpositioned windows; the story cascades them 40px apart. */
  async function addWindows(page: Page, n: number) {
    for (let i = 0; i < n; i++) await page.getByTestId('add-window').click();
    await expect(node(page, `new-${n}`)).toBeVisible();
  }

  test('the cascade starts again at the top-left once a window would leave', async ({ page }) => {
    await openStory(page, BEHAVIOR);
    const desk = await deskOf(page);
    await addWindows(page, 8);
    // new-7 sits at 240: 240 + 100 fits the 360px desktop; new-8 at 280 would not.
    await expect
      .poll(async () => (await boxOf(node(page, 'new-7'))).y - desk.y)
      .toBeCloseTo(240, 0);
    await expect.poll(async () => (await boxOf(node(page, 'new-8'))).x).toBeCloseTo(desk.x, 0);
    await expect.poll(async () => (await boxOf(node(page, 'new-8'))).y).toBeCloseTo(desk.y, 0);
  });

  test('without wrap, the cascade runs on past the edge', async ({ page }) => {
    await openStory(page, `${BEHAVIOR}&arg-wrap=false`);
    const desk = await deskOf(page);
    await addWindows(page, 8);
    await expect
      .poll(async () => (await boxOf(node(page, 'new-8'))).y - desk.y)
      .toBeCloseTo(280, 0);
  });

  for (const wrap of [true, false]) {
    test(`raising a window keeps the cascade going with wrap ${wrap}`, async ({ page }) => {
      await openStory(page, `${BEHAVIOR}&arg-wrap=${wrap}`);
      await addWindows(page, 2);
      const first = await settledBox(node(page, 'new-1'));
      const second = await settledBox(node(page, 'new-2'));
      const overlap = { ...overlapCenter(first, second), y: second.y + 44 };
      expect(await hitAt(page, overlap)).toBe('new-2');
      await page.mouse.click(first.x + 12, first.y + first.h / 2);
      await expect.poll(() => hitAt(page, overlap)).toBe('new-1');
      await expectStill(page, () => boxOf(node(page, 'new-1')), first);
      await expectStill(page, () => boxOf(node(page, 'new-2')), second);
      await page.getByTestId('add-window').click();
      const third = await settledBox(node(page, 'new-3'));
      expect(third.x - first.x).toBeCloseTo(80, 0);
      expect(third.y - first.y).toBeCloseTo(80, 0);
    });
  }
});

test.describe('desktop raise policy', () => {
  const RAISE = 'desktop--raise-policy';

  for (const mode of ['click', 'focus'] as const) {
    test(`raise: '${mode}' brings a pressed window to the top`, async ({ page }) => {
      await openStory(page, `${RAISE}&arg-raise=${mode}`);
      const one = await settledBox(node(page, 'win-1'));
      const p = overlapCenter(one, await settledBox(node(page, 'win-2')));
      expect(await hitAt(page, p)).toBe('win-2');
      await page.mouse.click(one.x + 12, one.y + one.h / 2);
      await expect.poll(() => hitAt(page, p)).toBe('win-1');
    });
  }

  test('Tab raises a window whose focused counter is covered', async ({ page }) => {
    await openStory(page, RAISE);
    const counter = page.getByTestId('press-win-1');
    const point = centerOf(await settledBox(counter));
    expect(await hitAt(page, point)).toBe('win-3');
    await node(page, 'win-1').focus();
    await page.keyboard.press('Tab');
    await expect(counter).toBeFocused();
    await expect.poll(() => hitAt(page, point)).toBe('win-1');
    await page.getByTestId('press-win-3').click();
    await expect.poll(() => hitAt(page, point)).toBe('win-3');
    await page.getByTestId('press-win-2').focus();
    await counter.focus();
    await expect.poll(() => hitAt(page, point)).toBe('win-1');
  });

  test('counter controls retain a window-specific name while their count changes', async ({
    page,
  }) => {
    await openStory(page, RAISE);
    const press = page.getByRole('button', { name: 'Increment counter for win-2' });
    await expect(press).toHaveAccessibleDescription('0 presses');
    await press.click();
    await expect(press).toHaveAccessibleDescription('1 press');
  });

  test('switching the live raise policy preserves window counters and updates how windows raise', async ({
    page,
  }) => {
    await openStory(page, `${RAISE}&arg-raise=focus`);
    const press = page.getByTestId('press-win-2');
    await press.click();
    await expect(press).toHaveText('1');

    await page.getByTestId('addon-control').click();
    await page.getByRole('radio', { name: 'click', exact: true }).check();
    await page.keyboard.press('Escape');
    await expect(press).toHaveText('1');

    const one = await settledBox(node(page, 'win-1'));
    const overlap = overlapCenter(one, await settledBox(node(page, 'win-2')));
    await expect.poll(() => hitAt(page, overlap)).toBe('win-2');
    await node(page, 'win-1').focus();
    await expectStill(page, () => hitAt(page, overlap), 'win-2');
    await page.mouse.click(one.x + 12, one.y + one.h / 2);
    await expect.poll(() => hitAt(page, overlap)).toBe('win-1');
  });

  test('a previous selection raises when focus mode is enabled again', async ({ page }) => {
    await openStory(page, `${RAISE}&arg-raise=focus`);
    const first = await settledBox(node(page, 'win-1'));
    const second = await settledBox(node(page, 'win-2'));
    const overlap = overlapCenter(first, second);
    const switchTo = async (mode: 'click' | 'focus') => {
      await page.getByTestId('addon-control').click();
      await page.getByRole('radio', { name: mode, exact: true }).check();
      await page.keyboard.press('Escape');
    };
    await node(page, 'win-1').focus();
    await expect.poll(() => hitAt(page, overlap)).toBe('win-1');
    await switchTo('click');
    await page.mouse.click(second.x + second.w - 12, second.y + second.h / 2);
    await expect.poll(() => hitAt(page, overlap)).toBe('win-2');
    await switchTo('focus');
    await node(page, 'win-1').focus();
    await expect.poll(() => hitAt(page, overlap)).toBe('win-1');
  });

  test("raise: 'click' still delivers the press that raised the window", async ({ page }) => {
    await openStory(page, `${RAISE}&arg-raise=click`);
    // win-2 sits under win-3, but its title bar is clear of every other window.
    await expect(node(page, 'win-2')).toHaveCSS('z-index', '2');
    const press = page.getByTestId('press-win-2');
    await press.click();
    await expect(node(page, 'win-2')).toHaveCSS('z-index', '3');
    await expect(press).toHaveText('1');
  });
});
