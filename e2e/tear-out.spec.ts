import { expect, type Page, test } from '@playwright/test';
import { type Box, boxOf, centerOf, dropAt, openStory, settledBox } from './fixtures.js';

/**
 * Tear-out is a drop outside the stack onto its floating ancestor, and the
 * torn tab lands where the cursor lets go — geometry jsdom does not have.
 */

const STORY = 'tear-out--tear-out';

const floating = (page: Page) => page.getByTestId('to-floating');
const docked = (page: Page) => page.getByTestId('to-docked');
const studioScale = (page: Page) =>
  page
    .locator('[data-node-container="studio"]')
    .evaluate(
      (studio) => studio.getBoundingClientRect().width / (studio as HTMLElement).offsetWidth,
    );

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x, to.y, { steps: 2 });
  await page.mouse.up();
}

/** How far `id`'s box is from `want` on the worst of the edges `want` names. */
async function drift(page: Page, id: string, want: Partial<Box>): Promise<number> {
  const box = await boxOf(page.getByTestId(id));
  const keys = Object.keys(want) as (keyof Box)[];
  return Math.max(...keys.map((k) => Math.abs(box[k] - (want[k] ?? 0))));
}

/** The story with the stack's `tearSize` set to 240x200. */
async function openFixed(page: Page) {
  await page.goto(`/?story=${STORY}&arg-size=fixed`);
  await expect(page.locator('[data-node]').first()).toBeVisible({ timeout: 30_000 });
}

/** Tear `id` out of the stack and let go at `frac` of the canvas's box. */
async function tearOut(page: Page, id: string, frac = { x: 0.3, y: 0.3 }) {
  const canvas = await settledBox(page.getByTestId('canvas'));
  const to = dropAt({ x: canvas.x + canvas.w * frac.x, y: canvas.y + canvas.h * frac.y });
  await drag(page, centerOf(await settledBox(page.getByTestId(`tab-${id}`))), to);
  return to;
}

test.describe('tear-out', () => {
  test('arrow, Home, and End keys focus and select tabs', async ({ page }) => {
    await openStory(page, STORY);
    const layers = page.getByRole('tab', { name: 'Layers' });
    const channels = page.getByRole('tab', { name: 'Channels' });
    const paths = page.getByRole('tab', { name: 'Paths' });
    await layers.focus();
    await page.keyboard.press('ArrowRight');
    await expect(channels).toBeFocused();
    await expect(channels).toHaveAttribute('aria-selected', 'true');
    const panel = page.getByRole('tabpanel', { name: 'Channels' });
    await expect(panel).toBeVisible();
    const panelId = await panel.getAttribute('id');
    expect(panelId).toBeTruthy();
    await expect(channels).toHaveAttribute('aria-controls', panelId!);
    const panelIds = await page
      .getByRole('tab')
      .evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute('aria-controls')));
    expect(new Set(panelIds).size).toBe(3);
    await page.keyboard.press('Tab');
    await expect(panel).toBeFocused();
    await channels.focus();
    await page.keyboard.press('End');
    await expect(paths).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(layers).toBeFocused();
    await page.keyboard.press('Home');
    await expect(layers).toHaveAttribute('aria-selected', 'true');
  });

  test('names the tablist and gives modified navigation back to the browser', async ({ page }) => {
    await openStory(page, STORY);
    const tablist = page.getByRole('tablist', { name: 'Studio panels' });
    await expect(tablist).toBeVisible();
    const channels = tablist.getByRole('tab', { name: 'Channels' });
    await channels.click();
    const delivered = await channels.evaluate((tab) =>
      tab.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Home',
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      ),
    );
    expect(delivered).toBe(true);
    await expect(channels).toBeFocused();
    await expect(channels).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tablist.getByRole('tab', { name: 'Layers' })).toBeFocused();
  });

  test('hands focus to the active tab when its focused sibling tears out', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('tab', { name: 'Layers' }).focus();
    await tearOut(page, 'layers');
    await expect(floating(page)).toHaveText('layers');
    await expect(page.getByRole('tab', { name: 'Channels' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    const paths = page.getByRole('tab', { name: 'Paths' });
    await expect(paths).toBeFocused();
    await expect(paths).toHaveAttribute('aria-selected', 'true');
  });

  test('floats and docks a focused tab using only the keyboard', async ({ page }) => {
    await openStory(page, STORY);
    const channels = page.getByRole('tab', { name: 'Channels' });
    await page.getByRole('tab', { name: 'Layers' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(channels).toBeFocused();
    await page.keyboard.down('Shift');
    await page.keyboard.down('Enter');
    await expect(floating(page)).toHaveText('channels');
    const dock = page.getByRole('button', { name: 'Dock Channels' });
    await expect(dock).toBeFocused();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await expect(floating(page)).toHaveText('channels');
    await expect(dock).toBeFocused();
    await page.keyboard.up('Enter');
    await page.keyboard.up('Shift');
    await page.keyboard.press('Enter');
    await expect(floating(page)).toHaveText('');
    await expect(channels).toBeFocused();
    await expect(channels).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Channels' })).toBeVisible();
  });

  test('hands focus to the Dock button when the focused final tab tears out', async ({ page }) => {
    await openFixed(page);
    await tearOut(page, 'layers', { x: 0.05, y: 0.05 });
    await tearOut(page, 'channels', { x: 0.5, y: 0.05 });
    await page.getByRole('tab', { name: 'Paths' }).focus();
    await tearOut(page, 'paths', { x: 0.05, y: 0.5 });
    await expect(docked(page)).toHaveText('');
    await expect(page.getByRole('button', { name: 'Dock Paths' })).toBeFocused();
  });

  for (const size of ['body', 'fixed']) {
    test(`keyboard tears in ${size} size leave every Dock button visible`, async ({ page }) => {
      await page.goto(`/?story=${STORY}&arg-size=${size}`);
      const names = ['Layers', 'Channels', 'Paths'];
      for (const name of names) {
        await page.getByRole('tab', { name }).focus();
        await page.keyboard.press('Shift+Enter');
        await expect(page.getByRole('button', { name: `Dock ${name}` })).toBeFocused();
      }
      for (const name of names) {
        // A trial click fails while another element covers the button.
        await page.getByRole('button', { name: `Dock ${name}` }).click({ trial: true });
      }
    });
  }

  test('a keyboard tear during an incoming preview still gets the stack body size', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await tearOut(page, 'layers', { x: 0.05, y: 0.02 });
    const want = await settledBox(page.getByTestId('palette-layers'));
    const stack = page.getByTestId('stack');
    await page.getByRole('tab', { name: 'Channels' }).focus();
    const from = centerOf(await settledBox(page.getByTestId('chip-layers')));
    const to = centerOf(await settledBox(stack.getByRole('tablist')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(stack.locator('[data-preview="true"]')).toHaveCount(1);
    await page.getByRole('tab', { name: 'Channels' }).focus();
    await page.keyboard.press('Shift+Enter');
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Dock Channels' })).toBeVisible();
    await expect
      .poll(() => drift(page, 'palette-channels', { w: want.w, h: want.h }))
      .toBeLessThan(0.5);
  });

  test('keeps every docked tab associated with a panel during an incoming preview', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await tearOut(page, 'layers');
    const stack = page.getByTestId('stack');
    const tablist = stack.getByRole('tablist');
    const from = centerOf(await settledBox(page.getByTestId('chip-layers')));
    const to = centerOf(await settledBox(tablist));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(stack.locator('[data-preview="true"]')).toHaveCount(1);

    const tabs = tablist.getByRole('tab');
    await expect(tabs).toHaveCount(2);
    await expect(tablist.locator('[aria-selected="true"]')).toHaveCount(0);
    await expect(tablist.locator('[tabindex="0"]')).toHaveCount(1);
    expect(
      await tabs.evaluateAll((elements) =>
        elements.every((tab) => {
          const panel = tab.ownerDocument.getElementById(tab.getAttribute('aria-controls') ?? '');
          return panel?.getAttribute('role') === 'tabpanel' && panel.hidden;
        }),
      ),
    ).toBe(true);
    await page.mouse.up();
    await expect(page.getByRole('tab', { name: 'Layers' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('arrow keys follow the visual order of an RTL strip', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('stack').evaluate((stack) => stack.setAttribute('dir', 'rtl'));
    await page.getByTestId('tab-channels').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('tab-layers')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('tab-paths')).toBeFocused();
  });

  test('docks a tab at the right-hand start of an RTL strip', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('stack').evaluate((stack) => stack.setAttribute('dir', 'rtl'));
    await tearOut(page, 'paths', { x: 0.2, y: 0.5 });
    await expect(floating(page)).toHaveText('paths');

    const layers = await settledBox(page.getByTestId('tab-layers'));
    const channels = await settledBox(page.getByTestId('tab-channels'));
    expect(layers.x).toBeGreaterThan(channels.x);
    const to = { x: layers.x + layers.w * 0.9, y: layers.y + layers.h / 2 };
    await drag(page, centerOf(await settledBox(page.getByTestId('chip-paths'))), to);

    await expect(floating(page)).toHaveText('');
    await expect(docked(page)).toHaveText('paths layers channels');
  });

  test('fits both the tab source and canvas on an ordinary mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openStory(page, STORY);
    await expect(page.getByTestId('tab-layers')).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByTestId('canvas')).toBeInViewport({ ratio: 0.99 });
    await tearOut(page, 'layers');
    await expect(floating(page)).toHaveText('layers');
  });

  test('a tab dragged onto the canvas floats with its corner at the drop point', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await expect(docked(page)).toHaveText('layers channels paths');
    const stack = await settledBox(page.locator('[data-node-container="panels"]'));
    const scale = await studioScale(page);

    // Near the top: a body-sized panel is nearly as tall as the canvas, and
    // any lower the strategy clamps it back inside.
    const to = await tearOut(page, 'channels', { x: 0.3, y: 0.02 });

    await expect(floating(page)).toHaveText('channels');
    await expect(docked(page)).toHaveText('layers paths');
    // The tab body's size: the stack's box less its 30px strip.
    const want = { x: to.x, y: to.y, w: stack.w, h: stack.h - 30 * scale };
    await expect.poll(() => drift(page, 'palette-channels', want)).toBeLessThan(0.5);
  });

  test('changing the size control applies the new tearSize to later tears', async ({ page }) => {
    await openStory(page, STORY);
    await tearOut(page, 'channels', { x: 0.05, y: 0.05 });
    const channels = await settledBox(page.getByTestId('palette-channels'));
    await page.getByTestId('addon-control').click();
    await page.locator('input[name="size"][value="fixed"]').check();
    await page.getByRole('button', { name: 'Close modal' }).click();

    const scale = await studioScale(page);
    const to = await tearOut(page, 'layers', { x: 0.6, y: 0.3 });
    const want = { x: to.x, y: to.y, w: 240 * scale, h: 200 * scale };
    await expect.poll(() => drift(page, 'palette-layers', want)).toBeLessThan(0.5);
    await expect.poll(() => drift(page, 'palette-channels', channels)).toBeLessThan(0.5);
  });

  test('a floating tab dragged onto the tab strip docks there as the shown tab', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await tearOut(page, 'layers', { x: 0.2, y: 0.5 });
    await expect(floating(page)).toHaveText('layers');

    // Onto the strip, just left of the middle of the last tab.
    const paths = await settledBox(page.getByTestId('tab-paths'));
    const to = { x: paths.x + paths.w * 0.25, y: paths.y + paths.h / 2 };
    await drag(page, centerOf(await settledBox(page.getByTestId('chip-layers'))), to);

    await expect(floating(page)).toHaveText('');
    await expect(docked(page)).toHaveText('channels layers paths');
    await expect(page.getByTestId('tab-layers')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('page-layers')).toBeVisible();
  });

  test('a drag that stays in the strip reorders instead of tearing', async ({ page }) => {
    await openStory(page, STORY);
    const paths = await settledBox(page.getByTestId('tab-paths'));
    const from = centerOf(await settledBox(page.getByTestId('tab-layers')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(paths.x + paths.w * 0.9, paths.y + paths.h / 2, { steps: 12 });
    await expect(page.getByTestId('page-channels')).toBeVisible();
    await expect(page.getByTestId('tab-channels')).toHaveAttribute('aria-selected', 'true');
    await page.mouse.up();
    await expect(floating(page)).toHaveText('');
    await expect(docked(page)).toHaveText('channels paths layers');
  });

  test('a floating tab moves by its top band without docking', async ({ page }) => {
    await openFixed(page);
    await tearOut(page, 'paths', { x: 0.2, y: 0.2 });
    const before = await settledBox(page.getByTestId('palette-paths'));

    await drag(
      page,
      { x: before.x + 60, y: before.y + 10 },
      { x: before.x + 160, y: before.y + 70 },
    );

    await expect(floating(page)).toHaveText('paths');
    const want = { x: before.x + 100, y: before.y + 60 };
    await expect.poll(() => drift(page, 'palette-paths', want)).toBeLessThan(0.5);
  });
});
