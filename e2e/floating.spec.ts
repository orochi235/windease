import { expect, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const BAND_STORY = 'floating--handle-band';
const WHOLE_STORY = 'floating--whole-panel-handle';
const RESTORE_STORY = 'floating--restore-then-split';

const LEGEND = '[data-node="legend"]';
const HANDLE = '[data-affordance-hit="floating:drag:legend"]';
const ZONE = '.windease-zone';

/**
 * The legend's offset inside the zone's content box — the container the
 * strategy lays out against. The zone has a 1px border, so the bounding box
 * alone is a pixel off on every edge.
 *
 * Read as it stands, so assert on it through `expect.poll`.
 */
async function offsetInZone(page: import('@playwright/test').Page) {
  const zone = await boxOf(page.locator(ZONE));
  const legend = await boxOf(page.locator(LEGEND));
  const border = await page.locator(ZONE).evaluate((el) => {
    const s = getComputedStyle(el);
    return { left: Number.parseFloat(s.borderLeftWidth), top: Number.parseFloat(s.borderTopWidth) };
  });
  const inner = {
    x: zone.x + border.left,
    y: zone.y + border.top,
    w: zone.w - border.left * 2,
    h: zone.h - border.top * 2,
  };
  return {
    left: Math.round(legend.x - inner.x),
    top: Math.round(legend.y - inner.y),
    right: Math.round(inner.x + inner.w - (legend.x + legend.w)),
    bottom: Math.round(inner.y + inner.h - (legend.y + legend.h)),
  };
}

test.describe('floating panel', () => {
  test('seeds at the default anchor, 12px in from the bottom left', async ({ page }) => {
    await openStory(page, BAND_STORY);
    await expect.poll(() => offsetInZone(page)).toMatchObject({ left: 12, bottom: 12 });
  });

  test('seeds at top right when it is the only enabled corner', async ({ page }) => {
    await openStory(page, `${BAND_STORY}&arg-bottomLeft=false&arg-bottomRight=false`);
    await expect(page.locator('.floating-hint')).toContainText('Snapping corners: top-right');
    await expect.poll(() => offsetInZone(page)).toMatchObject({ top: 12, right: 12 });
  });

  test('arrow keys move the panel from its focused handle', async ({ page }) => {
    await openStory(page, BAND_STORY);
    await expect.poll(() => offsetInZone(page)).toMatchObject({ left: 12, bottom: 12 });
    const handle = page.locator(HANDLE);
    await expect(handle).toHaveAttribute('aria-label', /^move /);
    await handle.focus();
    // Ten presses of 8px each way, well clear of the corner's snap threshold.
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
    await expect.poll(() => offsetInZone(page)).toMatchObject({ left: 92, bottom: 92 });
  });

  test('a drag toward the bottom-right corner snaps it to a 12px inset', async ({ page }) => {
    await openStory(page, BAND_STORY);
    const zone = await settledBox(page.locator(ZONE));
    const handle = await settledBox(page.locator(HANDLE));

    // Aim past the corner: the clamp stops the panel at the edge and the
    // per-axis threshold captures it from there.
    await dragMouse(page, centerOf(handle), { x: zone.x + zone.w + 40, y: zone.y + zone.h + 40 });

    await expect.poll(() => offsetInZone(page)).toMatchObject({ right: 12, bottom: 12 });
  });

  test('dragging back off the corner leaves it free', async ({ page }) => {
    await openStory(page, BAND_STORY);
    const zone = await settledBox(page.locator(ZONE));
    let handle = await settledBox(page.locator(HANDLE));
    await dragMouse(page, centerOf(handle), { x: zone.x + zone.w + 40, y: zone.y + zone.h + 40 });
    await expect.poll(() => offsetInZone(page)).toMatchObject({ right: 12, bottom: 12 });

    handle = await settledBox(page.locator(HANDLE));
    const from = centerOf(handle);
    await dragMouse(page, from, { x: from.x - 80, y: from.y - 80 });

    await expect.poll(async () => (await offsetInZone(page)).right).toBeGreaterThan(60);
    await expect.poll(async () => (await offsetInZone(page)).bottom).toBeGreaterThan(60);
  });

  test('never snaps to top-left, which the item excludes', async ({ page }) => {
    await openStory(page, BAND_STORY);
    const zone = await settledBox(page.locator(ZONE));
    const handle = await settledBox(page.locator(HANDLE));

    await dragMouse(page, centerOf(handle), { x: zone.x - 40, y: zone.y - 40 });

    // Clamped into the corner, but resting at 0 rather than the 12px inset a
    // snap would give it.
    await expect.poll(() => offsetInZone(page)).toMatchObject({ left: 0, top: 0 });
  });

  test('the band leaves the rest of the panel clickable', async ({ page }) => {
    await openStory(page, BAND_STORY);
    await page.locator('[data-testid="legend-button"]').click();
    await expect(page.locator('[data-testid="legend-clicks"]')).toHaveText('1');
  });

  test('a tall handle band leaves the legend button clickable', async ({ page }) => {
    await openStory(page, `${BAND_STORY}&arg-handleSize=80`);
    await page.getByTestId('legend-button').click();
    await expect(page.getByTestId('legend-clicks')).toHaveText('1');
  });

  test('a whole-panel handle swallows the click', async ({ page }) => {
    await openStory(page, WHOLE_STORY);
    const button = await settledBox(page.locator('[data-testid="legend-button"]'));
    const at = centerOf(button);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('[data-testid="legend-clicks"]')).toHaveText('0');
  });
});

test.describe('floating panel snapping to panes', () => {
  const STORY = 'floating--snap-to-panes';

  /** How far the legend's corner sits in from `pane`'s, in whole pixels. */
  async function insetFrom(page: import('@playwright/test').Page, pane: { x: number; y: number }) {
    const legend = await boxOf(page.locator(LEGEND));
    return { x: Math.round(legend.x - pane.x), y: Math.round(legend.y - pane.y) };
  }

  test('captures the corner of a tiled pane, not just the zone', async ({ page }) => {
    await openStory(page, STORY);
    const pane = await settledBox(page.locator('[data-node="panel-4"]'));
    const legend = await settledBox(page.locator(LEGEND));
    const handle = await settledBox(page.locator(HANDLE));
    const from = centerOf(handle);

    // Aim the legend's top-left a few px off the pane's top-left resting origin.
    await dragMouse(page, from, {
      x: from.x + (pane.x + 12 - legend.x) + 5,
      y: from.y + (pane.y + 12 - legend.y) + 5,
    });

    await expect.poll(() => insetFrom(page, pane)).toEqual({ x: 12, y: 12 });
  });

  test('a pane corner captures nothing when snapToPanes is off', async ({ page }) => {
    await openStory(page, 'floating--handle-band');
    const pane = await settledBox(page.locator('[data-node="panel-4"]'));
    const legend = await settledBox(page.locator(LEGEND));
    const handle = await settledBox(page.locator(HANDLE));
    const from = centerOf(handle);

    await dragMouse(page, from, {
      x: from.x + (pane.x + 12 - legend.x) + 5,
      y: from.y + (pane.y + 12 - legend.y) + 5,
    });

    await expect.poll(() => insetFrom(page, pane)).toEqual({ x: 17, y: 17 });
  });
});

test.describe('floating layer', () => {
  const TOP_STORY = 'floating--top-layer';

  /** The node a real pointer lands on at the legend's center. */
  async function hitAtLegend(page: import('@playwright/test').Page) {
    const c = centerOf(await settledBox(page.locator(LEGEND)));
    return page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node') ?? null,
      c,
    );
  }

  test('a legend on the top layer draws over the later floating reference', async ({ page }) => {
    await openStory(page, TOP_STORY);
    expect(await hitAtLegend(page)).toBe('legend');
  });

  test('a legend with no top layer draws underneath the later floating reference', async ({
    page,
  }) => {
    await openStory(page, `${TOP_STORY}&arg-layer=false`);
    expect(await hitAtLegend(page)).toBe('legend-reference');
  });
});

test.describe('floating over a resizable grid', () => {
  test('the first floating pane receives hits where its body covers a tile seam', async ({
    page,
  }) => {
    await openStory(page, 'floating--resizable-tiles');
    const legend = page.locator('[data-node="legend"]');
    const from = centerOf(await settledBox(page.locator(HANDLE)));
    const body = centerOf(await settledBox(legend));
    const seam = page.locator('[data-affordance-hit="resize-x-panel-1"]');
    const overlap = centerOf(await settledBox(seam));
    await dragMouse(page, from, { x: from.x + overlap.x - body.x, y: from.y + overlap.y - body.y });
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) =>
            document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node'),
          overlap,
        ),
      )
      .toBe('legend');
  });

  test("dragging a pane's span seam widens it through the grid", async ({ page }) => {
    await openStory(page, 'floating--resizable-tiles');
    const pane = page.locator('[data-node="panel-1"]');
    const before = await settledBox(pane);
    const seam = page.locator('[data-affordance-hit="resize-x-panel-1"]');
    const from = centerOf(await settledBox(seam));
    await dragMouse(page, from, { x: from.x + before.w, y: from.y });
    await expect.poll(async () => (await boxOf(pane)).w).toBeGreaterThan(before.w * 1.5);
  });
});

test.describe('floating panel after a snapshot restore', () => {
  test('a split after a snapshot restore takes the dragged legend’s slot', async ({ page }) => {
    await openStory(page, RESTORE_STORY);
    await expect.poll(() => offsetInZone(page)).toMatchObject({ left: 12, bottom: 12 });
    const handle = await settledBox(page.locator(HANDLE));
    const from = centerOf(handle);
    // Well clear of every corner, so no snap moves it.
    await dragMouse(page, from, { x: from.x + 120, y: from.y - 90 });
    const dragged = await settledBox(page.locator(LEGEND));

    const restore = page.getByTestId('restore-split');
    await restore.focus();
    await restore.press('Enter');
    await expect(restore).toBeFocused();
    await expect(restore).toHaveAttribute('aria-disabled', 'true');

    const group = page.locator('[data-node="legend-split"]');
    await expect(group.locator(LEGEND)).toHaveCount(1);
    const split = await settledBox(group);
    expect(Math.abs(split.x - dragged.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(split.y - dragged.y)).toBeLessThanOrEqual(1);
    await expect(group.locator(LEGEND)).toContainText('Docked in split');
    await expect(group.locator(LEGEND)).not.toContainText('handle');
    await expect(group.locator(LEGEND)).not.toContainText('snaps to');
    const button = group.getByTestId('legend-button');
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click();
    await expect(group.getByTestId('legend-clicks')).toHaveText('1');
  });
});
