import { expect, type Page, test } from '@playwright/test';
import { type Box, boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

/**
 * A pane saved with a `placement.share` in one kind of container, dragged
 * into another kind. The share travels with it; these check the box it lands
 * in is still one a user can see and grab.
 */

const SWAY = 'exotic--trees--sway-workspace';
const GOLDEN = 'exotic--trees--golden-layout';

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
/** A pane's title bar, which its container's `reorder: 'handle'` makes the drag handle. */
const handle = (page: Page, id: string) => page.getByTestId(`xt-pane-${id}`);
const group = (page: Page, id: string) => page.getByTestId(`xt-group-${id}`);
/** `id`'s node sits inside `groupId`'s chrome, so the drop moved it there. */
const landedIn = (page: Page, id: string, groupId: string) =>
  expect(group(page, groupId).locator(`[data-node="${id}"]`)).toHaveCount(1);

async function drag(page: Page, sourceId: string, to: { x: number; y: number }) {
  const from = centerOf(await settledBox(handle(page, sourceId)));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x, to.y, { steps: 2 });
  await page.mouse.up();
}

function expectFinite(box: Box) {
  for (const v of [box.x, box.y, box.w, box.h]) expect(Number.isFinite(v)).toBe(true);
  expect(box.w).toBeGreaterThanOrEqual(0);
  expect(box.h).toBeGreaterThanOrEqual(0);
}

/** `inner` sits inside `outer`, give or take a border. */
function expectInside(inner: Box, outer: Box, slack = 2) {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - slack);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - slack);
  expect(inner.x + inner.w).toBeLessThanOrEqual(outer.x + outer.w + slack);
  expect(inner.y + inner.h).toBeLessThanOrEqual(outer.y + outer.h + slack);
}

test.describe('exotic trees', () => {
  test('the Properties map follows the responsive workspace width', async ({ page }) => {
    await openStory(page, SWAY);
    const frame = page.locator('.xt-frame');
    const mapRoot = page
      .getByRole('img', { name: /Layout map/ })
      .locator('rect')
      .first();
    const live = page.locator('.xt-zone');
    for (const width of [360, 460]) {
      await frame.evaluate((element, px) => {
        element.style.width = `${px}px`;
      }, width);
      await expect
        .poll(async () =>
          Math.abs(Number(await mapRoot.getAttribute('width')) - (await boxOf(live)).w),
        )
        .toBeLessThan(1);
    }
  });

  test('uses one tab stop and moves focus and selection with the tablist keys', async ({
    page,
  }) => {
    await openStory(page, GOLDEN);
    const chat = page.getByTestId('xt-tab-chat');
    const preview = page.getByTestId('xt-tab-preview');
    await expect(chat).toHaveAttribute('tabindex', '0');
    await expect(preview).toHaveAttribute('tabindex', '-1');
    await chat.press('ArrowRight');
    await expect(preview).toBeFocused();
    await expect(preview).toHaveAttribute('aria-selected', 'true');
    await expect(chat).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('Tab');
    const panel = page.getByRole('tabpanel', { name: 'Preview' });
    await expect(panel).toBeFocused();
    await expect(preview).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!);
    await expect(chat).not.toHaveAttribute('aria-controls');
    await preview.focus();
    await page.keyboard.press('Home');
    await expect(chat).toBeFocused();
    await expect(chat).toHaveAttribute('aria-selected', 'true');
  });

  test('Tab from the focused Dockview tab stops on its pane once', async ({ page }) => {
    await openStory(page, 'exotic--trees--presets');
    await page.getByTestId('preset-picker').selectOption('dockview-vscode');
    const tab = page.getByTestId('xt-tab-util.ts');
    const focusInPane = () =>
      node(page, 'util.ts').evaluate((pane) => pane.contains(document.activeElement));
    await tab.focus();
    await page.keyboard.press('Tab');
    await expect.poll(focusInPane).toBe(true);
    await page.keyboard.press('Tab');
    await expect.poll(focusInPane).toBe(false);
  });

  test('a tab stack keeps one tab stop while it previews an incoming pane', async ({ page }) => {
    await openStory(page, SWAY);
    const stack = group(page, 'tabbed-0-2');
    const strip = stack.getByRole('tablist').first();
    const from = centerOf(await settledBox(handle(page, 'nvim')));
    const box = await settledBox(stack);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.w / 2, box.y + box.h * 0.6, { steps: 12 });
    await expect(strip.locator('[role="tab"][aria-selected="true"]')).toHaveCount(0);
    await expect(strip.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
    await page.mouse.up();
  });

  test('keeps the second Dockview tab reachable in a narrow stack', async ({ page }) => {
    await openStory(page, 'exotic--trees--presets');
    await page.getByTestId('preset-picker').selectOption('dockview-vscode');
    await page.locator('.xt-frame').evaluate((el) => {
      el.style.width = '340px';
    });
    const timeline = page.getByTestId('xt-tab-timeline');
    const strip = timeline.locator('..');
    const stripBox = await settledBox(strip);
    const tabBox = await settledBox(timeline);
    expect(tabBox.x + tabBox.w).toBeLessThanOrEqual(stripBox.x + stripBox.w + 1);
    await timeline.click();
    await expect(timeline).toHaveAttribute('aria-selected', 'true');
  });

  test('the Golden Layout tab responds along the bottom of its reserved bar', async ({ page }) => {
    await openStory(page, GOLDEN);
    const preview = page.getByTestId('xt-tab-preview');
    await expect(preview).toHaveCSS('height', '24px');
    await preview.click({ position: { x: 10, y: 22 } });
    await expect(preview).toHaveAttribute('aria-selected', 'true');
  });

  test('the saved trading desk scrolls to its order tickets on a laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openStory(page, 'exotic--trees--presets');
    await page.getByTestId('preset-picker').selectOption('trading-desk-4k');
    const ticket = handle(page, 'ticket-cl');
    await ticket.scrollIntoViewIfNeeded();
    await expect(ticket).toBeInViewport();
    const frame = page.locator('.xt-frame--saved');
    await expect.poll(() => frame.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  });

  test('an inactive Dockview tab label can be dragged to another group', async ({ page }) => {
    await openStory(page, 'exotic--trees--presets');
    await page.getByTestId('preset-picker').selectOption('dockview-vscode');
    const tab = page.getByTestId('xt-tab-main.tsx');
    await expect(tab).toHaveAttribute('aria-selected', 'false');
    const terminal = await settledBox(group(page, 'group-3'));
    await dragMouse(page, centerOf(await settledBox(tab)), centerOf(terminal));
    await expect(group(page, 'group-3').getByTestId('xt-tab-main.tsx')).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
  test('a short Sway workspace fits every reserved stacked tab', async ({ page }) => {
    await openStory(page, SWAY);
    const stack = page.locator('.xt-stack').filter({ has: page.getByTestId('xt-tab-irssi') });
    for (const source of ['nvim', 'shell']) {
      const target = await settledBox(stack);
      await drag(page, source, { x: target.x + target.w / 2, y: target.y + target.h * 0.7 });
      await expect(stack.getByTestId(`xt-tab-${source}`)).toHaveAttribute('aria-selected', 'true');
    }
    await page.locator('.xt-frame').evaluate((element) => {
      element.style.width = '250px';
    });
    const strip = stack.getByRole('tablist');
    await expect(strip.getByRole('tab')).toHaveCount(5);
    await expect
      .poll(async () => {
        const frame = await boxOf(stack);
        const last = await boxOf(strip.getByRole('tab').last());
        return last.y + last.h - frame.y - frame.h;
      })
      .toBeLessThanOrEqual(1);
  });

  test('the selected tab also names its panel when the content is a split group', async ({
    page,
  }) => {
    await openStory(page, SWAY);
    const strip = page
      .getByRole('tablist')
      .filter({ has: page.getByRole('tab', { name: 'Firefox', exact: true }) });
    const groupTab = strip.getByRole('tab').last();
    await groupTab.click();
    const panel = page.getByRole('tabpanel').filter({ has: page.getByTestId('xt-pane-devtools') });
    await expect(panel).toHaveAttribute('id', (await groupTab.getAttribute('aria-controls'))!);
    await expect(panel).toHaveAttribute('aria-labelledby', (await groupTab.getAttribute('id'))!);
  });

  test('a shared pane from a horizontal split fills a tabbed container', async ({ page }) => {
    await openStory(page, SWAY);
    const tabs = await settledBox(group(page, 'tabbed-0-2'));

    // nvim carries placement.share from the splith it was saved in.
    await drag(page, 'nvim', { x: tabs.x + tabs.w / 2, y: tabs.y + tabs.h * 0.6 });

    await landedIn(page, 'nvim', 'tabbed-0-2');
    await expect(page.getByTestId('xt-tab-nvim')).toHaveAttribute('aria-selected', 'true');
    // The whole body under the 20px tab band, less the 1px border each side.
    await expect.poll(async () => (await boxOf(node(page, 'nvim'))).w).toBeGreaterThan(tabs.w - 4);
    await expect
      .poll(async () => (await boxOf(node(page, 'nvim'))).h)
      .toBeGreaterThan(tabs.h - 20 - 4);
    const pane = await settledBox(node(page, 'nvim'));
    expectFinite(pane);
    expectInside(pane, tabs);
  });

  test('a shared pane from a horizontal split lands inside a vertical one', async ({ page }) => {
    await openStory(page, SWAY);
    const column = await settledBox(group(page, 'splitv-0-0'));
    const htop = await settledBox(node(page, 'htop'));

    // Over htop, whose innermost container is the vertical split itself.
    await drag(page, 'nvim', { x: htop.x + htop.w / 2, y: htop.y + htop.h * 0.75 });

    await landedIn(page, 'nvim', 'splitv-0-0');
    // It spans the column; its width share means nothing here, so it takes the mean share.
    await expect
      .poll(async () => (await boxOf(node(page, 'nvim'))).w)
      .toBeGreaterThan(column.w - 4);
    await expect.poll(async () => (await boxOf(node(page, 'nvim'))).h).toBeGreaterThan(20);
    const pane = await settledBox(node(page, 'nvim'));
    expectFinite(pane);
    expectInside(pane, column);
    // htop and the stacked group still share the column between them.
    const after = await settledBox(node(page, 'htop'));
    expectInside(after, column);
    expect(after.h).toBeGreaterThan(0);
  });

  test('a Golden Layout tab dragged into another stack takes its body', async ({ page }) => {
    await openStory(page, GOLDEN);
    const chat = await settledBox(group(page, 'stack-chat'));

    await drag(page, 'terminal', { x: chat.x + chat.w / 2, y: chat.y + chat.h / 2 });

    await landedIn(page, 'terminal', 'stack-chat');
    await expect(page.getByTestId('xt-tab-terminal')).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(async () => (await boxOf(node(page, 'terminal'))).w)
      .toBeGreaterThan(chat.w - 4);
    const pane = await settledBox(node(page, 'terminal'));
    expectFinite(pane);
    expectInside(pane, chat);
  });

  test('a Golden Layout tab dropped on the bottom edge of a stack splits it', async ({ page }) => {
    await openStory(page, GOLDEN);
    const chat = await settledBox(group(page, 'stack-chat'));

    await drag(page, 'terminal', { x: chat.x + chat.w / 2, y: chat.y + chat.h * 0.9 });

    await expect(group(page, 'stack-chat').locator('[data-node="terminal"]')).toHaveCount(0);
    await expect
      .poll(async () => {
        const [c, t] = [
          await boxOf(group(page, 'stack-chat')),
          await boxOf(node(page, 'terminal')),
        ];
        return t.y >= c.y + c.h - 2 && Math.abs(t.x - c.x) < 4;
      })
      .toBe(true);
    // Golden Layout puts the dropped tab in a one-tab stack of its own, whose strip draws it.
    await expect(page.getByTestId('xt-tab-terminal')).toHaveCount(1);
    // The split group drags like the row it split: its pane still moves by its title bar.
    const files = await settledBox(group(page, 'stack-files'));
    await drag(page, 'terminal', { x: files.x + files.w / 2, y: files.y + files.h / 2 });
    await landedIn(page, 'terminal', 'stack-files');
  });

  test('a Golden Layout tab dropped on a stack’s tab strip joins the stack', async ({ page }) => {
    await openStory(page, GOLDEN);
    const strip = await settledBox(page.getByTestId('xt-tab-chat'));

    await drag(page, 'terminal', { x: strip.x + strip.w + 20, y: strip.y + strip.h / 2 });

    await landedIn(page, 'terminal', 'stack-chat');
  });

  test('a Golden Layout stack whose last tab is dragged out is removed', async ({ page }) => {
    await openStory(page, GOLDEN);
    const chat = await settledBox(group(page, 'stack-chat'));
    const files = await settledBox(group(page, 'stack-files'));

    await drag(page, 'search', { x: chat.x + chat.w / 2, y: chat.y + chat.h / 2 });

    await landedIn(page, 'search', 'stack-chat');
    await expect(group(page, 'stack-search')).toHaveCount(0);
    // The stack above it takes the column's whole height.
    await expect
      .poll(async () => (await boxOf(group(page, 'stack-files'))).h)
      .toBeGreaterThan(files.h);
  });
});

test.describe('a seam drag resizing a group of nested panes', () => {
  test('moves the panes inside with the group, not eased behind it', async ({ page }) => {
    await page.goto('/?story=exotic--trees--presets&mode=preview');
    await expect(page.locator('[data-node]').first()).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('preset-picker').selectOption('emacs-side-windows');
    const seam = page.locator('[data-affordance-hit="resize-x-init-el"]');
    const from = centerOf(await settledBox(seam));

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 90, from.y, { steps: 6 });

    // Mid-drag: nothing inside the resized group animates, and its panes
    // already fill it.
    const durations = await page.evaluate(() =>
      ['help', 'messages'].flatMap((id) =>
        getComputedStyle(document.querySelector(`[data-node="${id}"]`) as Element)
          .transitionDuration.split(',')
          .map((s) => Number.parseFloat(s)),
      ),
    );
    expect(durations.every((d) => d === 0)).toBe(true);
    // biome-ignore lint/plugin: read with the button down; a settle would let an eased pane catch up
    const [outer, inner] = [await boxOf(node(page, 'main-right')), await boxOf(node(page, 'help'))];
    expect(Math.abs(outer.w - inner.w)).toBeLessThanOrEqual(4);

    await page.mouse.up();
  });
});

test.describe('a squeezed layout, saved bigger than the screen it is shown on', () => {
  for (const seamId of ['resize-x-group-1', 'resize-x-branch-0.1', 'resize-y-group-2']) {
    test(`Dockview's ${seamId} follows the pointer`, async ({ page }) => {
      await page.goto('/?story=exotic--trees--presets&mode=preview');
      await expect(page.locator('[data-node]').first()).toBeVisible({ timeout: 30_000 });
      await page.getByTestId('preset-picker').selectOption('dockview-vscode');
      const seam = page.locator(`[data-affordance-hit="${seamId}"]`);
      const start = await settledBox(seam);
      const from = centerOf(start);
      const vertical = start.h > start.w;
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(vertical ? from.x + 40 : from.x, vertical ? from.y : from.y + 40, {
        steps: 8,
      });
      await page.mouse.up();
      await expect
        .poll(async () => {
          const end = await boxOf(seam);
          const moved = vertical ? end.x - start.x : end.y - start.y;
          return Math.abs(moved - 40);
        })
        .toBeLessThanOrEqual(1);
    });
  }
});

test.describe('Emacs: a split left with one window', () => {
  test('dragging one of two windows out collapses the split into its parent', async ({ page }) => {
    await page.goto('/?story=exotic--trees--presets&mode=preview');
    await expect(page.locator('[data-node]').first()).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('preset-picker').selectOption('emacs-side-windows');
    await expect(group(page, 'main-right')).toHaveCount(1);
    const shell = await settledBox(node(page, 'shell'));

    await drag(page, 'help', { x: shell.x + shell.w / 2, y: shell.y + shell.h / 2 });

    await expect(group(page, 'main-right')).toHaveCount(0);
    await expect(group(page, 'main-area').locator('[data-node="messages"]')).toHaveCount(1);
  });
});

test('focus follows a Golden Layout tab to its new group', async ({ page }) => {
  await openStory(page, GOLDEN);
  const search = page.getByTestId('xt-tab-search');
  const chat = page.getByTestId('xt-tab-chat');
  const destination = page.getByRole('tablist', { name: /^Chat, Preview/ }).filter({ has: chat });
  await expect(destination).toBeVisible();
  await search.focus();
  await dragMouse(page, centerOf(await settledBox(search)), centerOf(await settledBox(chat)));
  await expect(
    page.getByRole('tablist').filter({ has: chat }).getByTestId('xt-tab-search'),
  ).toBeFocused();
});

test('a Dockview tab dragged to a group’s main-axis edge gets its own tab group', async ({
  page,
}) => {
  await openStory(page, 'exotic--trees--presets');
  await page.getByTestId('preset-picker').selectOption('dockview-vscode');
  const original = group(page, 'group-2');
  const tab = original.getByTestId('xt-tab-main.tsx');
  await expect(tab).toHaveAttribute('aria-selected', 'false');
  const box = await settledBox(original);
  await dragMouse(page, centerOf(await settledBox(tab)), {
    x: box.x + box.w * 0.6,
    y: box.y + box.h - 10,
  });
  await expect(original.getByTestId('xt-tab-main.tsx')).toHaveCount(0);
  await expect(page.getByTestId('xt-tab-main.tsx')).toHaveAttribute('aria-selected', 'true');
});
