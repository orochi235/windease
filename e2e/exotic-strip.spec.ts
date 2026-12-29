import { expect, type Page, test } from '@playwright/test';
import { PRESETS } from '../src/nuts/strip-scenarios/index.js';
import { boxOf, centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

/**
 * Real-software strip layouts driven by a real pointer. Each preset is one
 * pick of the story's `preset` arg, which Ladle reads from `arg-preset`.
 * `src/layout/strip.exotic.test.ts` checks the same presets headlessly.
 */

const STORY = 'exotic--strip--presets';

async function openPreset(page: Page, id: string): Promise<void> {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`no preset ${id}`);
  // Preview mode drops Ladle's sidebar, which otherwise covers the right third of wide presets.
  await openStory(page, `${STORY}&mode=preview&arg-preset=${id}`);
  // The default pick can paint before the URL arg lands; the caption says which one is up.
  await expect(page.getByTestId('preset-source')).toHaveText(preset.source);
}

const seam = (page: Page, id: string) => page.locator(`[data-affordance-hit="${id}"]`);
const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);

/**
 * Press a seam, move it `delta` px along its axis in steps, and release unless
 * told not to. `grab` offsets the press along the axis from the seam's center.
 * Throws unless the press lands on that seam: a wide preset can put it under
 * the frame's scroll edge, and a sliver pane puts a neighbor's hit area over it.
 */
async function dragSeam(
  page: Page,
  id: string,
  delta: number,
  axis: 'x' | 'y',
  release = true,
  grab = 0,
): Promise<{ x: number; y: number }> {
  await seam(page, id).scrollIntoViewIfNeeded();
  const c = centerOf(await settledBox(seam(page, id)));
  const from = axis === 'x' ? { x: c.x + grab, y: c.y } : { x: c.x, y: c.y + grab };
  const hit = await page.evaluate(
    ({ x, y }) =>
      document
        .elementFromPoint(x, y)
        ?.closest('[data-affordance-hit]')
        ?.getAttribute('data-affordance-hit') ?? null,
    from,
  );
  if (hit !== id) throw new Error(`press for ${id} lands on ${hit}`);
  const to = axis === 'x' ? { x: from.x + delta, y: from.y } : { x: from.x, y: from.y + delta };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: Math.max(4, Math.ceil(Math.abs(delta) / 4)) });
  if (release) await page.mouse.up();
  return to;
}

async function valueAttr(page: Page, id: string, name: string): Promise<number> {
  return Number(await seam(page, id).getAttribute(name));
}

test.describe('blender layout workspace', () => {
  test('pushing the timeline past its header floor arms it, and release buries it', async ({
    page,
  }) => {
    await openPreset(page, 'blender-layout-workspace');
    const id = 'resize-y-bl-main';
    const travel =
      (await valueAttr(page, id, 'aria-valuemax')) - (await valueAttr(page, id, 'aria-valuenow'));
    expect(travel).toBe(70);
    const at = await dragSeam(page, id, travel, 'y', false);
    // The move that lands on the floor still reads unpinned; overshoot arrives in later moves.
    await page.mouse.move(at.x, at.y + 40, { steps: 5 });
    await expect(pane(page, 'bl-timeline')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(pane(page, 'bl-timeline')).toHaveCount(0);
    await expect(pane(page, 'bl-status')).toHaveCount(1);
    const main = await settledBox(pane(page, 'bl-main'));
    const status = await settledBox(pane(page, 'bl-status'));
    expect(status.y - (main.y + main.h)).toBeCloseTo(2, 0);
  });

  test('backing off under the 24px threshold disarms, and the timeline survives', async ({
    page,
  }) => {
    await openPreset(page, 'blender-layout-workspace');
    const at = await dragSeam(page, 'resize-y-bl-main', 70, 'y', false);
    await expect.poll(async () => (await boxOf(pane(page, 'bl-timeline'))).h).toBeCloseTo(26);
    await page.mouse.move(at.x, at.y + 40, { steps: 5 });
    await expect(pane(page, 'bl-timeline')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.move(at.x, at.y + 10, { steps: 3 });
    await expect(page.locator('[data-node][data-bury-armed]')).toHaveCount(0);
    await page.mouse.up();
    await expect(pane(page, 'bl-timeline')).toHaveCount(1);
    expect((await settledBox(pane(page, 'bl-timeline'))).h).toBeGreaterThanOrEqual(26 - 0.5);
  });

  test('the fixed-height top bar seam is pinned both ways and never arms', async ({ page }) => {
    await openPreset(page, 'blender-layout-workspace');
    await dragSeam(page, 'resize-y-bl-topbar', 80, 'y', false);
    await expect(page.locator('[data-node][data-bury-armed]')).toHaveCount(0);
    await page.mouse.up();
    await expect(pane(page, 'bl-main')).toHaveCount(1);
  });

  test('merging the viewport while zoomed keeps the editors zoomed until unzoom', async ({
    page,
  }) => {
    await openPreset(page, 'blender-layout-workspace');
    await page.getByTestId('xs-zoom').selectOption('bl-main');
    const id = 'resize-x-bl-viewport';
    const travel =
      (await valueAttr(page, id, 'aria-valuemin')) - (await valueAttr(page, id, 'aria-valuenow'));
    const at = await dragSeam(page, id, travel, 'x', false);
    await page.mouse.move(at.x - 40, at.y, { steps: 5 });
    await expect(pane(page, 'bl-viewport')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(page.getByTestId('xs-frame')).toHaveAttribute('data-xs-zoomed', '');
    await expect(pane(page, 'bl-outliner')).toHaveCount(1);
    await expect(pane(page, 'bl-timeline')).toHaveCount(0);
    await page.getByTestId('xs-zoom').selectOption('');
    await expect(pane(page, 'bl-timeline')).toHaveCount(1);
    await expect(pane(page, 'bl-right')).toHaveCount(0);
  });

  test('a nested outliner seam resizes inside its own column', async ({ page }) => {
    await openPreset(page, 'blender-layout-workspace');
    const before = await settledBox(pane(page, 'bl-outliner'));
    const viewport = await settledBox(pane(page, 'bl-viewport'));
    await dragSeam(page, 'resize-y-bl-outliner', 40, 'y');
    await expect
      .poll(async () => (await boxOf(pane(page, 'bl-outliner'))).h)
      .toBeCloseTo(before.h + 40, 0);
    await expectStill(page, () => boxOf(pane(page, 'bl-viewport')), viewport);
  });

  test('merging the Outliner gives Properties the whole right column, and the main row one header of floor', async ({
    page,
  }) => {
    await openPreset(page, 'blender-layout-workspace');
    expect(await valueAttr(page, 'resize-y-bl-main', 'aria-valuemin')).toBe(54);
    const column = await settledBox(pane(page, 'bl-right'));
    const id = 'resize-y-bl-outliner';
    const travel =
      (await valueAttr(page, id, 'aria-valuenow')) - (await valueAttr(page, id, 'aria-valuemin'));
    const at = await dragSeam(page, id, -travel, 'y', false);
    await page.mouse.move(at.x, at.y - 40, { steps: 5 });
    await expect(pane(page, 'bl-outliner')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(pane(page, 'bl-outliner')).toHaveCount(0);
    await expect(pane(page, 'bl-right')).toHaveCount(0);
    const editor = await settledBox(pane(page, 'bl-properties'));
    expect(editor.x).toBeCloseTo(column.x, 0);
    expect(editor.y).toBeCloseTo(column.y, 0);
    expect(editor.w).toBeCloseTo(column.w, 0);
    expect(editor.h).toBeCloseTo(column.h, 0);
    await expect.poll(() => valueAttr(page, 'resize-y-bl-main', 'aria-valuemin')).toBe(26);
  });
});

test.describe('blender recursive split', () => {
  test('overshoot cannot merge away a subdivided neighbor', async ({ page }) => {
    await openPreset(page, 'blender-recursive-split');
    const id = 'resize-x-area-0';
    const travel =
      (await valueAttr(page, id, 'aria-valuemax')) - (await valueAttr(page, id, 'aria-valuenow'));
    const at = await dragSeam(page, id, travel, 'x', false);
    await page.mouse.move(at.x + 40, at.y, { steps: 5 });
    await expect(pane(page, 'split-1')).not.toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(pane(page, 'split-1')).toHaveCount(1);
    await expect(pane(page, 'area-10')).toHaveCount(1);
  });

  test('the outermost seam moves, and the innermost overflowing one is disabled', async ({
    page,
  }) => {
    await openPreset(page, 'blender-recursive-split');
    await expect(seam(page, 'resize-y-area-9')).toHaveAttribute('aria-disabled', 'true');
    const before = await settledBox(pane(page, 'area-0'));
    await dragSeam(page, 'resize-x-area-0', 40, 'x');
    await expect
      .poll(async () => (await boxOf(pane(page, 'area-0'))).w)
      .toBeCloseTo(before.w + 40, 0);
  });
});

test.describe('bloomberg four-panel', () => {
  test('floors past the container disable every seam, and pushing one changes nothing', async ({
    page,
  }) => {
    await openPreset(page, 'bloomberg-four-panel');
    for (const id of ['resize-y-bbg-row-1', 'resize-x-bbg-1', 'resize-x-bbg-3']) {
      await expect(seam(page, id)).toHaveAttribute('aria-disabled', 'true');
    }
    const before = await settledBox(pane(page, 'bbg-1'));
    await dragSeam(page, 'resize-x-bbg-1', 120, 'x', false);
    await expect(page.locator('[data-node][data-bury-armed]')).toHaveCount(0);
    await page.mouse.up();
    await expectStill(page, () => boxOf(pane(page, 'bbg-1')), before);
  });
});

test('the Properties map includes the scrollable extent of the Firefox tabs', async ({ page }) => {
  await openPreset(page, 'firefox-100-tabs');
  await page.getByRole('tab', { name: 'Properties' }).click();
  const map = page.getByRole('img', { name: /Layout map/ });
  await expect
    .poll(async () => {
      const viewBox = await map.getAttribute('viewBox');
      return Number(viewBox?.split(' ')[2] ?? 0);
    })
    .toBeGreaterThan(1280);
  expect(
    await map.evaluate((element) => {
      const svg = element as unknown as SVGSVGElement;
      const frame = svg.viewBox.baseVal;
      const labels = svg.querySelectorAll('text');
      return (
        labels.length > 0 &&
        [...labels].every((label) => {
          const box = label.getBBox();
          return box.y >= frame.y && box.y + box.height <= frame.y + frame.height;
        })
      );
    }),
  ).toBe(true);
  expect(
    await map.evaluate((element) => {
      const svg = element as unknown as SVGSVGElement;
      const frame = svg.viewBox.baseVal;
      return [...svg.querySelectorAll('rect')].every((rect) => {
        const box = rect.getBBox();
        const edge = Number.parseFloat(getComputedStyle(rect).strokeWidth) / 2;
        const epsilon = 0.01;
        return (
          box.x - edge >= frame.x - epsilon &&
          box.y - edge >= frame.y - epsilon &&
          box.x + box.width + edge <= frame.x + frame.width + epsilon &&
          box.y + box.height + edge <= frame.y + frame.height + epsilon
        );
      });
    }),
  ).toBe(true);
});

test('tmux marks the active window when a pane in the 40-pane layout is zoomed', async ({
  page,
}) => {
  await openPreset(page, 'tmux-even-horizontal-40');
  const zoom = page.getByTestId('xs-zoom');
  const status = () =>
    page.getByTestId('xs-frame').evaluate((el) => getComputedStyle(el, '::after').content);
  await expect.poll(status).toContain('0:bash*  1:vim-  2:htop');
  await zoom.selectOption('pane-0');
  await expect.poll(status).toContain('0:bash*Z  1:vim-  2:htop');
  await zoom.selectOption('');
  await expect.poll(status).toContain('0:bash*  1:vim-  2:htop');
});

test.describe('tmux, one pane zoomed', () => {
  test('the zoomed pane fills the window, and unzooming gives every pane its width back', async ({
    page,
  }) => {
    await openPreset(page, 'tmux-zoomed');
    const status = () =>
      page.getByTestId('xs-frame').evaluate((el) => getComputedStyle(el, '::after').content);
    await expect.poll(status).toContain('0:dev*Z');
    const zone = await settledBox(page.locator('[data-node-container="tmux-z"]'));
    await expect
      .poll(async () => {
        const b = await boxOf(pane(page, 'tz-vim'));
        return [Math.round(b.x - zone.x), Math.round(b.w - zone.w)];
      })
      .toEqual([0, 0]);
    await expect(pane(page, 'tz-shell')).toHaveCount(0);

    await page.getByTestId('xs-zoom').selectOption('');
    await expect.poll(status).toContain('0:dev*');
    await expect.poll(status).not.toContain('0:dev*Z');
    await expect(pane(page, 'tz-shell')).toHaveCount(1);
    // Saved at 40 and 80 cells, so the shell comes back half the editor's width.
    await expect
      .poll(async () => {
        const [shell, vim] = [
          await boxOf(pane(page, 'tz-shell')),
          await boxOf(pane(page, 'tz-vim')),
        ];
        return Math.round((shell.w / vim.w) * 100) / 100;
      })
      .toBe(0.5);
  });
});

test.describe('tmux even-horizontal, 40 panes', () => {
  test('forty panes and thirty-nine borders end at the right edge', async ({ page }) => {
    await openPreset(page, 'tmux-even-horizontal-40');
    const zone = await settledBox(page.locator('[data-node-container="tmux"]'));
    const last = await settledBox(pane(page, 'pane-39'));
    expect(last.x + last.w).toBeCloseTo(zone.x + zone.w, 0);
    expect((await settledBox(pane(page, 'pane-0'))).w).toBeCloseTo(32, 0);
    expect((await settledBox(pane(page, 'pane-10'))).w).toBeCloseTo(32, 0);
    expect((await settledBox(pane(page, 'pane-11'))).w).toBeCloseTo(24, 0);
    expect(last.w).toBeCloseTo(30, 0);
  });

  test('a border dragged 13px snaps to the nearest whole cell, moving only its two panes', async ({
    page,
  }) => {
    await openPreset(page, 'tmux-even-horizontal-40');
    const zone = page.locator('[data-node-container="tmux"]');
    // Pressing the seam scrolls it into view, so compare offsets within the zone, not page boxes.
    const relative = async (id: string, read = settledBox) => {
      const [p, z] = [await read(pane(page, id)), await read(zone)];
      return { x: Math.round(p.x - z.x), w: Math.round(p.w) };
    };
    expect(await relative('pane-0')).toEqual({ x: 0, w: 32 });
    const c = await relative('pane-2');
    await dragSeam(page, 'resize-x-pane-0', 13, 'x');
    // 32 + 13 is nearest six cells.
    await expect.poll(async () => (await relative('pane-0', boxOf)).w).toBe(48);
    await expect.poll(async () => (await relative('pane-1', boxOf)).w).toBe(16);
    expect(await relative('pane-2')).toEqual(c);
  });
});

test.describe('vscode at its minimum width with every sidebar open', () => {
  test('every seam in the overflowing row is disabled, and arrowing one changes nothing', async ({
    page,
  }) => {
    await openPreset(page, 'vscode-every-sidebar');
    await expect(seam(page, 'resize-x-vs-sidebar')).toHaveAttribute('aria-disabled', 'true');
    // Focus scrolls the seam into view, which moves every page box under it —
    // so take the reference after focusing, leaving the arrow key as the only
    // thing that could move the pane. The preset only overflows where the
    // scrollbars take layout space, which is why this passes on macOS.
    await seam(page, 'resize-x-vs-sidebar').focus();
    const before = await settledBox(pane(page, 'vs-sidebar'));
    await page.keyboard.press('ArrowLeft');
    await expectStill(page, () => boxOf(pane(page, 'vs-sidebar')), before);
  });

  test('the editor stops at its minimum and stays visible when the panel is enlarged', async ({
    page,
  }) => {
    await openPreset(page, 'vscode-every-sidebar');
    const id = 'resize-y-vs-editor';
    const travel =
      (await valueAttr(page, id, 'aria-valuenow')) - (await valueAttr(page, id, 'aria-valuemin'));
    const at = await dragSeam(page, id, -travel, 'y', false);
    await page.mouse.move(at.x, at.y - 70, { steps: 10 });
    await expect(pane(page, 'vs-editor')).not.toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(pane(page, 'vs-editor')).toBeVisible();
    expect((await settledBox(pane(page, 'vs-editor'))).h).toBeCloseTo(70, 0);
  });
});

test.describe('firefox tabs reorder by drag', () => {
  // The preset declares `reorder: true`; the story draws a tab as a plain
  // element with no drag handle of its own.
  test('a tab dragged past its neighbor takes the slot after it', async ({ page }) => {
    await openPreset(page, 'firefox-3-tabs');
    await expect(pane(page, 'tab-1')).toHaveAttribute('data-windease-touch-scroll', 'hold');
    const first = await settledBox(pane(page, 'tab-1'));
    const second = await settledBox(pane(page, 'tab-2'));
    expect(first.x).toBeLessThan(second.x);

    const from = centerOf(first);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(second.x + second.w * 0.75, from.y, { steps: 15 });
    await page.mouse.up();

    await expect
      .poll(async () => (await boxOf(pane(page, 'tab-1'))).x - (await boxOf(pane(page, 'tab-2'))).x)
      .toBeGreaterThan(0);
  });
});

test.describe('firefox with 100 tabs', () => {
  test('click moves selection from the current tab', async ({ page }) => {
    await openPreset(page, 'firefox-100-tabs');
    const initial = page.getByRole('tab', { name: 'Tab 5', exact: true });
    const clicked = page.getByRole('tab', { name: 'Tab 1', exact: true });
    await expect(initial).toHaveAttribute('aria-selected', 'true');
    await clicked.click();
    await expect(clicked).toHaveAttribute('aria-selected', 'true');
    await expect(clicked).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(initial).toHaveAttribute('aria-selected', 'false');
  });

  test('uses one tab stop and moves Firefox selection with the tab keys', async ({ page }) => {
    await openPreset(page, 'firefox-100-tabs');
    const strip = page.getByRole('tablist', { name: 'Firefox tabs' });
    await expect(strip.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
    await strip.getByRole('tab', { selected: true }).press('End');
    const last = strip.getByRole('tab', { selected: true });
    await expect(last).toBeFocused();
    await expect(last).toHaveText('Tab 97');
    await last.press('Home');
    await expect(strip.getByRole('tab', { selected: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(strip.locator(':focus')).toHaveCount(0);
  });

  test('scrolls a keyboard-selected tab clear of the pinned group', async ({ page }) => {
    await openPreset(page, 'firefox-100-tabs');
    const frame = page.getByTestId('xs-frame');
    const earlier = page.getByRole('tab', { name: 'Tab 14', exact: true });
    const later = page.getByRole('tab', { name: 'Tab 15', exact: true });
    const pin = await settledBox(pane(page, 'firefox-pinned'));
    const before = await settledBox(earlier);
    await frame.evaluate((el, left) => {
      el.scrollLeft = left;
    }, before.x - pin.x);
    await later.evaluate((el) => el.focus({ preventScroll: true }));
    await page.keyboard.press('ArrowLeft');

    await expect(earlier).toBeFocused();
    await expect(earlier).toHaveAttribute('aria-selected', 'true');
    await expect
      .poll(async () => (await boxOf(earlier)).x)
      .toBeGreaterThanOrEqual(pin.x + pin.w - 1);
  });

  test('the tab run overflows into a scrolling frame, and the last tab scrolls into view', async ({
    page,
  }) => {
    await openPreset(page, 'firefox-100-tabs');
    const frame = page.locator('.xs-frame');
    const [scrollW, clientW] = await frame.evaluate((el) => [el.scrollWidth, el.clientWidth]);
    expect(scrollW).toBeGreaterThan(clientW);
    await frame.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect(pane(page, 'tab-97')).toBeInViewport();
    expect((await settledBox(pane(page, 'tab-97'))).w).toBeCloseTo(76, 0);
  });

  test('the scrolling tab strip leaves touch swipes native and still reorders by mouse', async ({
    page,
  }) => {
    await openPreset(page, 'firefox-100-tabs');
    const source = pane(page, 'tab-1');
    await expect(source).toHaveAttribute('data-windease-touch-scroll', 'hold');
    expect(await source.evaluate((el) => (el as HTMLElement).style.touchAction)).toBe('');
    const target = await settledBox(pane(page, 'tab-3'));
    await dragMouse(page, centerOf(await settledBox(source)), {
      x: target.x + target.w * 0.85,
      y: centerOf(target).y,
    });
    await expect.poll(async () => (await settledBox(source)).x).toBeGreaterThan(target.x - 4);
  });
});

test.describe('firefox pinned tabs', () => {
  const pinnedOrder = (page: Page) =>
    page
      .locator('[data-node-container="firefox-pinned"] > [data-node]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-node')));

  test('a zoomed pinned strip still has one selectable and tabbable tab', async ({ page }) => {
    await openPreset(page, 'firefox-100-tabs');
    await page.getByTestId('xs-zoom').selectOption('firefox-pinned');
    const strip = page.getByRole('tablist', { name: 'Firefox tabs' });
    const pinned = strip.getByRole('tab', { name: 'Pinned 2' });
    await expect(pinned).toHaveAttribute('title', 'Pinned 2');
    await expect(strip.getByRole('tab', { selected: true })).toHaveCount(1);
    await pinned.click();
    await expect(pinned).toHaveAttribute('aria-selected', 'true');
    await expect(pinned).toHaveAttribute('tabindex', '0');
    await expect(strip.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
  });

  test('an ordinary tab cannot take a pinned position', async ({ page }) => {
    await openPreset(page, 'firefox-100-tabs');
    const first = await settledBox(pane(page, 'pinned-1'));
    const source = await settledBox(pane(page, 'tab-4'));
    await dragMouse(page, centerOf(source), { x: first.x + 2, y: centerOf(first).y });
    await expect.poll(() => pinnedOrder(page)).toEqual(['pinned-1', 'pinned-2', 'pinned-3']);
    await expect(pane(page, 'tab-4')).toHaveCount(1);
  });

  test('pinned tabs reorder within their own strip and stay there when dragged out', async ({
    page,
  }) => {
    await openPreset(page, 'firefox-100-tabs');
    const from = centerOf(await settledBox(pane(page, 'pinned-1')));
    const last = await settledBox(pane(page, 'pinned-3'));
    await dragMouse(page, from, { x: last.x + last.w - 3, y: centerOf(last).y });
    await expect.poll(() => pinnedOrder(page)).toEqual(['pinned-2', 'pinned-3', 'pinned-1']);
    const outside = await settledBox(pane(page, 'tab-4'));
    await dragMouse(page, centerOf(await settledBox(pane(page, 'pinned-1'))), centerOf(outside));
    await expect.poll(() => pinnedOrder(page)).toEqual(['pinned-2', 'pinned-3', 'pinned-1']);
  });

  test('stay at the start of the strip while the other tabs scroll under them', async ({
    page,
  }) => {
    await openPreset(page, 'firefox-100-tabs');
    const frame = page.getByTestId('xs-frame');
    const origin = (await settledBox(frame)).x;
    const at = async (id: string, read = boxOf) =>
      Math.round((await read(pane(page, id))).x - origin);
    const pinned = [await at('pinned-1', settledBox), await at('pinned-3', settledBox)];
    const tab = await at('tab-1', settledBox);

    await frame.evaluate((el) => {
      el.scrollLeft = 600;
    });

    await expect.poll(() => at('tab-1')).toBe(tab - 600);
    await expect.poll(() => at('pinned-1')).toBe(pinned[0]);
    expect(await at('pinned-3', settledBox)).toBe(pinned[1]);
    await expect(pane(page, 'firefox-pinned')).toHaveCSS('background-color', 'rgb(240, 240, 244)');
  });
});

test.describe('vscode: a sidebar dragged shut hides', () => {
  /** Pushes the Explorer's seam left past its floor and lets go, which hides it. */
  async function hideExplorer(page: Page): Promise<void> {
    const id = 'resize-x-vh-sidebar';
    const travel =
      (await valueAttr(page, id, 'aria-valuenow')) - (await valueAttr(page, id, 'aria-valuemin'));
    const at = await dragSeam(page, id, -travel, 'x', false);
    await page.mouse.move(at.x - 40, at.y, { steps: 5 });
    await expect(pane(page, 'vh-sidebar')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(pane(page, 'vh-sidebar')).toHaveCount(0);
    await expect(page.getByTestId('xs-hidden')).toHaveText('vh-sidebar');
  }

  const width = (page: Page, id: string) => async () => Math.round((await boxOf(pane(page, id))).w);

  test('pushing the Explorer past its floor hides it, and dragging its handle out brings the row back', async ({
    page,
  }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    await hideExplorer(page);
    await expect(page.getByTestId('xs-zoom').locator('option[value="vh-sidebar"]')).toHaveCount(0);
    // The rest of the row goes back as the drag found it, and the editor takes the space.
    await expect.poll(width(page, 'vh-editor')).toBe(1600 - 48 - 300);
    await expect.poll(width(page, 'vh-aux')).toBe(300);

    await dragSeam(page, 'reveal-x-vh-sidebar', 40, 'x', false);
    await expect(seam(page, 'reveal-x-vh-sidebar')).toHaveAttribute('data-reveal-armed', 'true');
    await page.mouse.up();
    await expect(page.getByTestId('xs-hidden')).toHaveText('(nothing)');
    await expect(seam(page, 'reveal-x-vh-sidebar')).toHaveCount(0);
    await expect.poll(width(page, 'vh-sidebar')).toBe(300);
    await expect.poll(width(page, 'vh-editor')).toBe(1600 - 48 - 300 - 300);
  });

  test('a handle let go inside its threshold leaves the Explorer hidden', async ({ page }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    await hideExplorer(page);
    await dragSeam(page, 'reveal-x-vh-sidebar', 12, 'x');
    await expect(page.getByTestId('xs-hidden')).toHaveText('vh-sidebar');
  });

  test('the secondary sidebar, hidden at the right edge, drags back out to the left', async ({
    page,
  }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    const id = 'resize-x-vh-editor';
    const travel =
      (await valueAttr(page, id, 'aria-valuemax')) - (await valueAttr(page, id, 'aria-valuenow'));
    const at = await dragSeam(page, id, travel, 'x', false);
    await page.mouse.move(at.x + 40, at.y, { steps: 5 });
    await expect(pane(page, 'vh-aux')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(page.getByTestId('xs-hidden')).toHaveText('vh-aux');

    await dragSeam(page, 'reveal-x-vh-aux', -40, 'x');
    await expect(page.getByTestId('xs-hidden')).toHaveText('(nothing)');
    await expect.poll(width(page, 'vh-aux')).toBe(300);
  });

  test('Enter on the handle shows the Explorer', async ({ page }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    await hideExplorer(page);
    await seam(page, 'reveal-x-vh-sidebar').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('xs-hidden')).toHaveText('(nothing)');
    await expect.poll(width(page, 'vh-sidebar')).toBe(300);
  });

  test('Reset puts the workbench back as it opened', async ({ page }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    await dragSeam(page, 'resize-x-vh-sidebar', 60, 'x');
    await expect.poll(width(page, 'vh-sidebar')).toBe(360);
    await hideExplorer(page);

    await page.getByTestId('preset-reset').click();
    await expect(page.getByTestId('xs-hidden')).toHaveText('(nothing)');
    await expect.poll(width(page, 'vh-sidebar')).toBe(300);
    await expect.poll(width(page, 'vh-editor')).toBe(1600 - 48 - 300 - 300);
  });
});

test.describe('leftover space placed by justify', () => {
  test('firefox: three tabs take their 225px cap from the left and leave the rest empty', async ({
    page,
  }) => {
    await openPreset(page, 'firefox-3-tabs');
    const zone = await settledBox(page.locator('[data-node-container="firefox-few"]'));
    for (const [i, id] of ['tab-1', 'tab-2', 'tab-3'].entries()) {
      const tab = await settledBox(pane(page, id));
      expect(tab.w).toBeCloseTo(225, 0);
      expect(tab.x - zone.x).toBeCloseTo(i * 225, 0);
    }
  });

  test('obsidian: the capped note sits centered between the sidebars', async ({ page }) => {
    await openPreset(page, 'obsidian-readable-line');
    const zone = await settledBox(page.locator('[data-node-container="obsidian"]'));
    const files = await settledBox(pane(page, 'ob-files'));
    const note = await settledBox(page.locator('.ob-editor'));
    const outline = await settledBox(pane(page, 'ob-outline'));
    expect(files.x - zone.x).toBeCloseTo(0, 0);
    expect(outline.x + outline.w - zone.x).toBeCloseTo(1920, 0);
    expect(note.x - (files.x + files.w)).toBeCloseTo(outline.x - (note.x + note.w), 0);
  });
});

test.describe('panes stored below their floor, capped, hinted or squeezed', () => {
  test('acme: dragging the layout box reorders its window', async ({ page }) => {
    await openPreset(page, 'acme-column');
    const source = page.getByTestId('xs-pane-mkfile').locator('[data-windease-handle]');
    const tag = await settledBox(source);
    const target = await settledBox(pane(page, 'main.c'));
    await dragMouse(
      page,
      { x: tag.x + 10, y: tag.y + 7 },
      {
        x: target.x + target.w / 2,
        y: target.y + target.h * 0.75,
      },
    );
    await expect.poll(async () => (await boxOf(pane(page, 'mkfile'))).y).toBeGreaterThan(target.y);
  });

  test('acme: a collapsed window can be dragged by its layout box', async ({ page }) => {
    await openPreset(page, 'acme-column');
    const before = await settledBox(pane(page, 'dat.h'));
    const target = await settledBox(pane(page, 'main.c'));
    const grab = { x: before.x + 10, y: before.y + before.h / 2 };
    expect(
      await page.evaluate(
        ({ x, y }) =>
          document.elementFromPoint(x, y)?.closest('[data-windease-handle]')?.textContent,
        grab,
      ),
    ).toBe('dat.h');
    await dragMouse(page, grab, { x: target.x + target.w / 2, y: target.y + target.h * 0.75 });
    await expect.poll(async () => (await boxOf(pane(page, 'dat.h'))).y).toBeGreaterThan(target.y);
  });

  test('acme: every divider owns its grab band, including both sides of +Errors', async ({
    page,
  }) => {
    await openPreset(page, 'acme-column');
    await settledBox(pane(page, 'mail'));
    const dividers = page.locator('[data-affordance-hit^="resize-y-"]');
    for (const id of ['resize-y-util.c', 'resize-y-+Errors']) {
      await expect(seam(page, id)).toHaveCount(1);
    }
    const missed = await dividers.evaluateAll((seams) =>
      seams.flatMap((seam) => {
        seam.scrollIntoView({ block: 'center' });
        const box = seam.getBoundingClientRect();
        const hit = (x: number, offset: number) =>
          document
            .elementFromPoint(box.x + x, box.y + box.height / 2 + offset)
            ?.closest('[data-affordance-hit]');
        const id = seam.getAttribute('data-affordance-hit');
        const overlapping = [-1, 1].some(
          (offset) =>
            document
              .elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2 + offset)
              .filter((el) => el.hasAttribute('data-affordance-hit')).length > 1,
        );
        return [
          ...(overlapping ? [`${id} overlaps a neighbor`] : []),
          ...[-0.25, 0, 0.25].flatMap((offset) => [
            ...(hit(box.width / 2, offset) === seam ? [] : [`${id} at ${offset}`]),
            ...(hit(10, offset) ? [`${id} covers the layout box at ${offset}`] : []),
          ]),
        ];
      }),
    );
    expect(missed).toEqual([]);
  });

  test('acme: a divider reached by keyboard paints an unclipped focus outline', async ({
    page,
  }) => {
    await openPreset(page, 'acme-column');
    const divider = seam(page, 'resize-y-mkfile');
    await expect(divider).toBeVisible();
    for (let i = 0; i < 60 && !(await divider.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press('Tab');
    await expect(divider).toBeFocused();
    expect(
      await divider.evaluate((el) => {
        const style = getComputedStyle(el);
        return [
          el.matches(':focus-visible'),
          style.outlineStyle,
          style.outlineWidth,
          style.clipPath,
        ];
      }),
    ).toEqual([true, 'solid', '2px', 'none']);
  });

  test('acme: dragging down from a tag-line window never shrinks it', async ({ page }) => {
    await openPreset(page, 'acme-column');
    const before = await settledBox(pane(page, 'mkfile'));
    await dragSeam(page, 'resize-y-mkfile', 16, 'y');
    expect((await settledBox(pane(page, 'mkfile'))).h).toBeGreaterThanOrEqual(before.h - 0.5);
  });

  test('vscode: dragging the explorer seam leaves the activity bar at 48px', async ({ page }) => {
    await openPreset(page, 'vscode-hinted-sidebars');
    await dragSeam(page, 'resize-x-vh-sidebar', 16, 'x');
    expect((await settledBox(pane(page, 'vh-activity'))).w).toBeCloseTo(48, 0);
  });

  test('xcode: dragging the navigator seam leaves the inspector alone', async ({ page }) => {
    await openPreset(page, 'xcode-restored-on-laptop');
    const inspector = await settledBox(pane(page, 'xc-inspector'));
    await dragSeam(page, 'resize-x-xc-navigator', 40, 'x');
    expect((await settledBox(pane(page, 'xc-inspector'))).w).toBeCloseTo(inspector.w, 0);
  });

  test('obsidian: the note keeps a 700px line when wide, and room for text at its floor', async ({
    page,
  }) => {
    await openPreset(page, 'obsidian-readable-line');
    const line = () =>
      page.locator('.ob-editor').evaluate((el) => {
        const style = getComputedStyle(el);
        return el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
    await settledBox(page.locator('.ob-editor'));
    expect(await line()).toBeCloseTo(700, 0);
    const files = await settledBox(pane(page, 'ob-files'));
    await dragSeam(page, 'resize-x-ob-files', -16, 'x');
    expect((await settledBox(pane(page, 'ob-files'))).w).toBeCloseTo(files.w - 16, 0);
    expect(await line()).toBeCloseTo(700, 0);

    await seam(page, 'resize-x-ob-files').press('End');
    await expect.poll(async () => (await boxOf(pane(page, 'ob-note'))).w).toBeCloseTo(64, 0);
    expect(await line()).toBeGreaterThan(40);
  });

  test('photoshop: dragging a minimized group smaller never grows it', async ({ page }) => {
    await openPreset(page, 'photoshop-minimized-group');
    const before = await settledBox(pane(page, 'ps-properties'));
    await dragSeam(page, 'resize-y-ps-properties', -16, 'y');
    expect((await settledBox(pane(page, 'ps-properties'))).h).toBeLessThanOrEqual(before.h + 0.5);
  });

  test('slack: channel and thread both fit inside the window', async ({ page }) => {
    await openPreset(page, 'slack-thread-open');
    // The zone widens itself by any reported overflow, so measure against the window.
    const zone = await settledBox(page.locator('[data-node-container="slack"]'));
    const thread = await settledBox(pane(page, 'sl-thread'));
    expect(thread.x + thread.w).toBeCloseTo(zone.x + 1120, 0);
    for (const [id, width] of [
      ['sl-rail', 70],
      ['sl-sidebar', 260],
      ['sl-channel', 400],
      ['sl-thread', 390],
    ] as const) {
      expect((await settledBox(pane(page, id))).w).toBeCloseTo(width, 0);
    }
  });
});

test('Firefox reveals selection in a narrow strip on mount and after unzoom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openPreset(page, 'firefox-100-tabs');
  const strip = page.getByRole('tablist', { name: 'Firefox tabs' });
  const selected = strip.getByRole('tab', { selected: true });
  await expect(selected).toHaveText('Tab 5');
  await expect(selected).toBeInViewport({ ratio: 0.95 });
  await selected.press('End');
  await expect(selected).toHaveText('Tab 97');
  const zoom = page.getByTestId('xs-zoom');
  await zoom.selectOption('firefox-pinned');
  await zoom.selectOption('');
  await expect(selected).toHaveText('Tab 97');
  await expect(selected).toBeInViewport({ ratio: 0.95 });
});
