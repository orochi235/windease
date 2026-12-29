import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { centerOf, dragMouse, dropAt, openStory, settledBox } from './fixtures.js';

const DESKTOPS = 'pages--desktops';
const FLOWED = 'pages--flowed';

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const pageButton = (page: Page, n: number, of: number) =>
  page.getByRole('button', { name: `Page ${n} of ${of}` });

/** Ids of the children a container renders, in DOM order. */
function shown(page: Page, containerId: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-node-container="${id}"] > [data-node]`)].map((el) =>
        el.getAttribute('data-node'),
      ),
    containerId,
  );
}

test.describe('pages — desktops', () => {
  test('the page switcher refuses incoming windows', async ({ page }) => {
    await openStory(page, DESKTOPS);
    const bar = node(page, 'photos').locator('.pages-window__bar');
    await dragMouse(
      page,
      centerOf(await settledBox(bar)),
      centerOf(await settledBox(pageButton(page, 2, 4))),
    );
    await expect.poll(() => shown(page, 'inbox')).toContain('photos');
    await expect(pageButton(page, 1, 4)).toHaveAttribute('aria-current', 'page');
  });

  test('the title bar moves a window and its position survives a page switch', async ({ page }) => {
    await openStory(page, DESKTOPS);
    const mail = node(page, 'mail');
    const before = await settledBox(mail);
    const start = centerOf(await settledBox(mail.locator('.pages-window__bar')));
    await dragMouse(page, start, { x: start.x + 55, y: start.y + 35 });
    const after = await settledBox(mail);
    expect(after.x).toBeGreaterThan(before.x + 40);
    expect(after.y).toBeGreaterThan(before.y + 20);
    await pageButton(page, 2, 4).click();
    await pageButton(page, 1, 4).click();
    const returned = await settledBox(mail);
    expect(returned.x).toBeCloseTo(after.x, 0);
    expect(returned.y).toBeCloseTo(after.y, 0);
  });

  test('a narrow preview stacks the inbox and desk within reach', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openStory(page, `${DESKTOPS}&mode=preview`);
    const inbox = await settledBox(page.locator('.pages-inbox'));
    const desk = await settledBox(page.locator('.pages-desk'));
    expect(desk.y).toBeGreaterThan(inbox.y + inbox.h);
    expect(desk.x + desk.w).toBeLessThanOrEqual(360);
    const bar = node(page, 'photos').locator('.pages-window__bar');
    await dragMouse(page, centerOf(await settledBox(bar)), {
      x: desk.x + desk.w / 2,
      y: desk.y + desk.h - 40,
    });
    await expect.poll(() => shown(page, 'desk')).toContain('photos');
  });

  test('shows only the first desktop at first', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await expect.poll(() => shown(page, 'desk')).toEqual(['mail', 'editor']);
  });

  test('a page button switches desktops', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await expect(pageButton(page, 1, 4)).toHaveAttribute('aria-current', 'page');
    await pageButton(page, 2, 4).click();
    await expect.poll(() => shown(page, 'desk')).toEqual(['music']);
    await expect(pageButton(page, 2, 4)).toHaveAttribute('aria-current', 'page');
    await expect(pageButton(page, 1, 4)).not.toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('dot-1')).toHaveAttribute('data-current', 'true');
  });

  test('page up and down step through desktops and stop at the ends', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await page.getByRole('region', { name: 'Virtual desktops' }).focus();
    await page.keyboard.press('PageUp');
    await expect.poll(() => shown(page, 'desk')).toEqual(['mail', 'editor']);
    await page.keyboard.press('PageDown');
    await page.keyboard.press('PageDown');
    await expect.poll(() => shown(page, 'desk')).toEqual(['notes']);
  });

  test('page shortcuts leave focus outside the story alone', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '#';
      link.textContent = 'Outside the desktop demo';
      document.body.append(link);
      link.focus();
    });
    await page.keyboard.press('PageDown');
    await expect(pageButton(page, 1, 4)).toHaveAttribute('aria-current', 'page');
  });

  test('page shortcuts repeat from a focused window', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await node(page, 'mail').focus();
    await expect(node(page, 'mail')).toBeFocused();
    await page.keyboard.press('PageDown');
    await expect.poll(() => shown(page, 'desk')).toEqual(['music']);
    await page.keyboard.press('PageDown');
    await expect.poll(() => shown(page, 'desk')).toEqual(['notes']);
  });

  test('a page shortcut leaves focus on an inbox window', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await node(page, 'photos').focus();
    await page.keyboard.press('PageDown');
    await expect.poll(() => shown(page, 'desk')).toEqual(['music']);
    await expect(node(page, 'photos')).toBeFocused();
  });

  test("a window's menu sends it to another desktop", async ({ page }) => {
    await openStory(page, DESKTOPS);
    const menu = page.getByTestId('move-mail');
    await menu.focus();
    await menu.selectOption('3');
    await expect.poll(() => shown(page, 'desk')).toEqual(['editor']);
    await expect(pageButton(page, 1, 4)).toBeFocused();
    for (let i = 0; i < 3; i++) await page.keyboard.press('PageDown');
    await expect.poll(() => shown(page, 'desk')).toEqual(['mail']);
  });

  test('a window dragged in lands on the desktop shown', async ({ page }) => {
    await openStory(page, DESKTOPS);
    await pageButton(page, 2, 4).click();
    await expect.poll(() => shown(page, 'desk')).toEqual(['music']);
    const bar = node(page, 'photos').locator('.pages-window__bar');
    const desk = await settledBox(page.locator('[data-node-container="desk"]'));
    await dragMouse(page, centerOf(await settledBox(bar)), {
      x: desk.x + desk.w - 60,
      y: desk.y + 60,
    });
    await expect.poll(() => shown(page, 'desk')).toContain('photos');
    await pageButton(page, 1, 4).click();
    await expect.poll(() => shown(page, 'desk')).toEqual(['mail', 'editor']);
  });

  test('clicking an exposed window recovers its page menu after a new arrival', async ({
    page,
  }) => {
    await openStory(page, DESKTOPS);
    const mail = node(page, 'mail');
    const photos = node(page, 'photos').locator('.pages-window__bar');
    const desk = await settledBox(page.locator('[data-node-container="desk"]'));
    await dragMouse(page, centerOf(await settledBox(photos)), {
      x: desk.x + desk.w - 40,
      y: desk.y + desk.h - 48,
    });
    const menu = page.getByTestId('move-mail');
    const menuIsExposed = () =>
      menu.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === el;
      });
    await expect.poll(menuIsExposed).toBe(false);
    const { x, y, w } = await settledBox(mail);
    await page.mouse.click(x + w - 6, y + 9);
    await expect.poll(menuIsExposed).toBe(true);
    await menu.selectOption('3');
    await expect.poll(() => shown(page, 'desk')).not.toContain('mail');
  });
});

test.describe('pages — flowed', () => {
  test('Tab enters the tiles and arrows move between them', async ({ page }) => {
    await openStory(page, `${FLOWED}&mode=preview`);
    await page.getByRole('region', { name: 'Paged tiles' }).focus();
    await page.keyboard.press('Tab');
    await expect(node(page, 'tile-1')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(node(page, 'tile-2')).toBeFocused();
    await page.keyboard.press('Shift+ArrowRight');
    await expect
      .poll(async () => (await shown(page, 'tiles')).slice(0, 3))
      .toEqual(['tile-1', 'tile-3', 'tile-2']);
  });

  test('a narrow preview fits every visible tile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openStory(page, `${FLOWED}&mode=preview`);
    await settledBox(node(page, 'tile-1'));
    const edges = await page
      .locator('[data-node-container="tiles"] > [data-node]')
      .evaluateAll((tiles) => tiles.map((tile) => tile.getBoundingClientRect().right));
    expect(Math.max(...edges)).toBeLessThanOrEqual(360);
  });

  test('the gap above a row targets the same column as the row', async ({ page }) => {
    await openStory(page, FLOWED);
    const from = centerOf(await settledBox(node(page, 'tile-12')));
    const onto = await settledBox(node(page, 'tile-8'));
    await dragMouse(page, from, dropAt({ x: onto.x + onto.w / 2, y: onto.y - 1 }));
    await expect
      .poll(async () => (await shown(page, 'tiles')).slice(6, 9))
      .toEqual(['tile-7', 'tile-12', 'tile-8']);
  });

  test('tiles fill a page and spill onto the next', async ({ page }) => {
    await openStory(page, FLOWED);
    const first = await shown(page, 'tiles');
    expect(first[0]).toBe('tile-1');
    await pageButton(page, 2, 2).click();
    await expect.poll(async () => (await shown(page, 'tiles')).at(-1)).toBe('tile-23');
    await expect.poll(async () => (await shown(page, 'tiles'))[0]).toBe(`tile-${first.length + 1}`);
  });

  test('adding tiles past a full page adds a page', async ({ page }) => {
    await openStory(page, FLOWED);
    const perPage = (await shown(page, 'tiles')).length;
    const add = page.getByRole('button', { name: 'Add a tile' });
    for (let n = 23; n < perPage * 2 + 1; n++) await add.click();
    await expect(pageButton(page, 3, 3)).toBeVisible();
  });

  test('page shortcuts still work with focus on the add button', async ({ page }) => {
    await openStory(page, FLOWED);
    const add = page.getByRole('button', { name: 'Add a tile' });
    await add.click();
    await expect(add).toBeFocused();
    await page.keyboard.press('PageDown');
    await expect(pageButton(page, 2, 2)).toHaveAttribute('aria-current', 'page');
  });

  test('page shortcuts repeat from a clicked tile', async ({ page }) => {
    await openStory(page, FLOWED);
    await node(page, 'tile-1').click();
    await expect(node(page, 'tile-1')).toBeFocused();
    await page.keyboard.press('PageDown');
    await expect(pageButton(page, 2, 2)).toHaveAttribute('aria-current', 'page');
    await expect(node(page, 'tile-1')).toHaveCount(0);
    await page.keyboard.press('PageUp');
    await expect(pageButton(page, 1, 2)).toHaveAttribute('aria-current', 'page');
  });

  test('dropping on the page switcher leaves the page and tile order unchanged', async ({
    page,
  }) => {
    await openStory(page, FLOWED);
    const first = await shown(page, 'tiles');
    await dragMouse(
      page,
      centerOf(await settledBox(node(page, 'tile-1'))),
      centerOf(await settledBox(pageButton(page, 2, 2))),
    );
    await expect(pageButton(page, 1, 2)).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => shown(page, 'tiles')).toEqual(first);
  });

  test('a lone tile stays on its own page after a drop into unused room', async ({ page }) => {
    await openStory(page, FLOWED);
    const perPage = (await shown(page, 'tiles')).length;
    const add = page.getByRole('button', { name: 'Add a tile' });
    for (let n = 23; n < perPage * 2 + 1; n++) await add.click();
    await pageButton(page, 3, 3).click();
    const last = `tile-${perPage * 2 + 1}`;
    const tile = await settledBox(node(page, last));
    const from = centerOf(tile);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(tile.x + tile.w * 2, from.y, { steps: 10 });
    await expect(page.locator('[data-node-container="tiles"]')).toHaveAttribute(
      'data-preview',
      'true',
    );
    await expect(page.locator('[data-drop-rejected]')).toHaveCount(0);
    await page.mouse.up();
    await expect.poll(() => shown(page, 'tiles')).toEqual([last]);
    await pageButton(page, 1, 3).click();
    await expect.poll(async () => (await shown(page, 'tiles'))[0]).toBe('tile-1');
  });

  test('changing pages while holding a drag leaves the tile order untouched', async ({ page }) => {
    await openStory(page, FLOWED);
    const first = await shown(page, 'tiles');
    const from = centerOf(await settledBox(node(page, 'tile-1')));
    const to = centerOf(await settledBox(node(page, 'tile-3')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.getByRole('region', { name: 'Paged tiles' }).focus();
    await expect(page.locator('[data-node-container="tiles"]')).toHaveAttribute(
      'data-preview',
      'true',
    );
    await page.keyboard.press('PageDown');
    await expect(pageButton(page, 2, 2)).toHaveAttribute('aria-current', 'page');
    await page.mouse.up();
    await pageButton(page, 1, 2).click();
    await expect.poll(() => shown(page, 'tiles')).toEqual(first);
  });

  test('Page Up on the first page leaves the active drag intact', async ({ page }) => {
    await openStory(page, FLOWED);
    const from = centerOf(await settledBox(node(page, 'tile-1')));
    const to = centerOf(await settledBox(node(page, 'tile-3')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.getByRole('region', { name: 'Paged tiles' }).focus();
    const tiles = page.locator('[data-node-container="tiles"]');
    await expect(tiles).toHaveAttribute('data-preview', 'true');
    await page.keyboard.press('PageUp');
    await expect(tiles).toHaveAttribute('data-preview', 'true');
    await page.mouse.up();
    await expect.poll(async () => (await shown(page, 'tiles'))[0]).toBe('tile-2');
  });

  test('activating a page button ends a held drag before switching pages', async ({ page }) => {
    await openStory(page, FLOWED);
    const first = await shown(page, 'tiles');
    const from = centerOf(await settledBox(node(page, 'tile-1')));
    const over = centerOf(await settledBox(node(page, 'tile-3')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(over.x, over.y, { steps: 10 });
    await expect(page.locator('[data-node-container="tiles"]')).toHaveAttribute(
      'data-preview',
      'true',
    );
    await pageButton(page, 2, 2).press('Enter');
    await expect(pageButton(page, 2, 2)).toHaveAttribute('aria-current', 'page');
    const head = (await shown(page, 'tiles'))[0]!;
    const destination = centerOf(await settledBox(node(page, head)));
    await page.mouse.move(destination.x, destination.y, { steps: 10 });
    await page.mouse.up();
    await pageButton(page, 1, 2).click();
    await expect.poll(() => shown(page, 'tiles')).toEqual(first);
  });

  test('a tile dropped on page 2 lands before the tile it was dropped on', async ({ page }) => {
    await openStory(page, FLOWED);
    await pageButton(page, 2, 2).click();
    await expect.poll(async () => (await shown(page, 'tiles')).at(-1)).toBe('tile-23');
    const tile = page.getByRole('group', { name: '23', exact: true });
    await expect(tile).toHaveText('23');
    const head = (await shown(page, 'tiles'))[0] as string;
    const from = centerOf(await settledBox(node(page, 'tile-23')));
    const onto = await settledBox(node(page, head));
    await dragMouse(page, from, dropAt({ x: onto.x + (3 * onto.w) / 4, y: onto.y + onto.h / 2 }));
    // A seam counted among page 2's tiles alone would put it before tile-1.
    await expect
      .poll(async () => (await shown(page, 'tiles')).slice(0, 2))
      .toEqual(['tile-23', head]);
    await expect(tile).toHaveText('23');
    await pageButton(page, 1, 2).click();
    await expect.poll(async () => (await shown(page, 'tiles'))[0]).toBe('tile-1');
  });
});
