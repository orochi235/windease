import { expect, type Page, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'seam-bury--hide-on-overshoot';

const seam = (page: Page, after: string) =>
  page.locator(`[data-affordance-hit="resize-x-hide-${after}"]`);
const pane = (page: Page, id: string) => page.locator(`[data-node="hide-${id}"]`);
const hidden = (page: Page) => page.getByTestId('sj-hidden');

async function width(page: Page, id: string): Promise<number> {
  return Math.round((await settledBox(pane(page, id))).w);
}

/** A pane's width in a frame turned a quarter, which runs down the page. */
async function extentDownPage(page: Page, id: string): Promise<number> {
  return Math.round((await settledBox(pane(page, id))).h);
}

/** Pushes the sidebar's seam left to its floor, then `past` further, and
 *  leaves the button down. */
async function pushSidebarShut(page: Page, past: number): Promise<void> {
  const s = seam(page, 'sidebar');
  const travel =
    Number(await s.getAttribute('aria-valuenow')) - Number(await s.getAttribute('aria-valuemin'));
  const from = centerOf(await settledBox(s));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - travel, from.y, { steps: 8 });
  await page.mouse.move(from.x - travel - past, from.y, { steps: 4 });
}

test.describe("seam bury overshoot: 'hide'", () => {
  test('releasing past the floor hides the pane and the editor takes its space', async ({
    page,
  }) => {
    await openStory(page, STORY);
    expect(await width(page, 'sidebar')).toBe(200);
    await pushSidebarShut(page, 40);
    await expect(pane(page, 'sidebar')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();

    await expect(pane(page, 'sidebar')).toHaveCount(0);
    await expect(hidden(page)).toHaveText('hide-sidebar');
    // 800 less padding 16 and one gap 8, less the outline's 180.
    await expect.poll(() => width(page, 'editor')).toBe(596);
  });

  test('showing the pane brings it back at the width it had before the drag', async ({ page }) => {
    await openStory(page, STORY);
    await pushSidebarShut(page, 40);
    await page.mouse.up();
    await expect(hidden(page)).toHaveText('hide-sidebar');

    await page.getByTestId('sj-show-hide-sidebar').click();
    await expect(hidden(page)).toHaveText('(nothing)');
    await expect.poll(() => width(page, 'sidebar')).toBe(200);
    await expect.poll(() => width(page, 'editor')).toBe(388);
  });

  test('dragging the handle it leaves behind brings the pane back at that width', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await pushSidebarShut(page, 40);
    await page.mouse.up();
    await expect(hidden(page)).toHaveText('hide-sidebar');

    const handle = page.locator('[data-affordance-hit="reveal-x-hide-sidebar"]');
    const from = centerOf(await settledBox(handle));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y, { steps: 8 });
    await expect(handle).toHaveAttribute('data-reveal-armed', 'true');
    await expect(page.locator('[data-reveal-live]')).toContainText('Sidebar will show');
    await page.mouse.up();

    await expect(hidden(page)).toHaveText('(nothing)');
    await expect.poll(() => width(page, 'sidebar')).toBe(200);
    await expect.poll(() => width(page, 'editor')).toBe(388);
  });

  test('Escape while armed hides nothing', async ({ page }) => {
    await openStory(page, STORY);
    await pushSidebarShut(page, 40);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(hidden(page)).toHaveText('(nothing)');
    await expect(pane(page, 'sidebar')).toHaveCount(1);
  });

  test('the keyboard hides and restores the pane without losing the resize seam', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await seam(page, 'sidebar').focus();
    // 80px to the floor at 8px a press, then past the 24px threshold.
    for (let i = 0; i < 10 + 4; i++) await page.keyboard.press('ArrowLeft');
    await expect(pane(page, 'sidebar')).toHaveAttribute('data-bury-armed', 'true');
    await expect(page.locator('[data-bury-live]').first()).toContainText('will hide');
    await page.keyboard.press('Enter');
    await expect(hidden(page)).toHaveText('hide-sidebar');

    await page.getByTestId('sj-show-hide-sidebar').press('Enter');
    await expect(pane(page, 'sidebar')).toBeVisible();
    await expect(seam(page, 'sidebar')).toBeFocused();
  });

  test('restoring the last pane from the keyboard focuses the seam before it', async ({ page }) => {
    await openStory(page, STORY);
    await seam(page, 'editor').focus();
    // 60px to the outline's floor at 8px a press, then past the 24px threshold.
    for (let i = 0; i < 8 + 4; i++) await page.keyboard.press('ArrowRight');
    await expect(pane(page, 'outline')).toHaveAttribute('data-bury-armed', 'true');
    await page.keyboard.press('Enter');
    await expect(hidden(page)).toHaveText('hide-outline');

    await page.getByTestId('sj-show-hide-outline').press('Enter');
    await expect(pane(page, 'outline')).toBeVisible();
    await expect(seam(page, 'editor')).toBeFocused();
  });

  test('restoring a pane from below a tall frame scrolls its seam into view', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 500 });
    await openStory(page, STORY);
    await page.getByTestId('sj-turn').check();
    await seam(page, 'sidebar').focus();
    // Arrows follow the screen, and the turn puts the sidebar above its seam.
    for (let i = 0; i < 10 + 4; i++) await page.keyboard.press('ArrowUp');
    await expect(pane(page, 'sidebar')).toHaveAttribute('data-bury-armed', 'true');
    await page.keyboard.press('Enter');
    await expect(hidden(page)).toHaveText('hide-sidebar');

    const show = page.getByTestId('sj-show-hide-sidebar');
    await show.scrollIntoViewIfNeeded();
    await show.press('Enter');
    await expect(seam(page, 'sidebar')).toBeFocused();
    await expect(seam(page, 'sidebar')).toBeInViewport();
  });

  test('in a frame turned a quarter, the seam and the handle it leaves follow the pointer down the page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 1200 });
    await openStory(page, STORY);
    await page.getByTestId('sj-turn').check();
    const extent = () => extentDownPage(page, 'sidebar');
    await expect.poll(extent).toBe(200);

    const s = seam(page, 'sidebar');
    const grab = centerOf(await settledBox(s));
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x, grab.y + 50, { steps: 5 });
    await expect.poll(extent).toBe(250);
    await page.mouse.move(grab.x, grab.y - 80, { steps: 8 });
    await expect.poll(extent).toBe(120);
    await page.mouse.move(grab.x, grab.y - 120, { steps: 4 });
    await expect(pane(page, 'sidebar')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(hidden(page)).toHaveText('hide-sidebar');

    const handle = page.locator('[data-affordance-hit="reveal-x-hide-sidebar"]');
    const from = centerOf(await settledBox(handle));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 40, { steps: 8 });
    await expect(handle).toHaveAttribute('data-reveal-armed', 'true');
    await page.mouse.up();
    await expect(hidden(page)).toHaveText('(nothing)');
    await expect.poll(extent).toBe(200);
  });
});

test('the editor fills the row after resizing and hiding the sidebar', async ({ page }) => {
  await openStory(page, STORY);
  const from = centerOf(await settledBox(seam(page, 'sidebar')));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 30, from.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => width(page, 'sidebar')).toBe(170);

  await pushSidebarShut(page, 40);
  await page.mouse.up();
  await expect(hidden(page)).toHaveText('hide-sidebar');
  await expect.poll(() => width(page, 'editor')).toBe(596);

  await page.getByTestId('sj-show-hide-sidebar').click();
  await expect.poll(() => width(page, 'sidebar')).toBe(170);
  await expect.poll(() => width(page, 'editor')).toBe(418);
});
