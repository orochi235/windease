import { expect, type Locator, type Page, test } from '@playwright/test';
import { type Box, boxOf, centerOf, dragMouse, dropAt, openStory, settledBox } from './fixtures.js';

const STORY = 'exotic--desktop--presets';

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const root = (page: Page, id: string) => page.locator(`[data-node-container="${id}"]`);
const hit = (page: Page, id: string) => page.locator(`[data-affordance-hit="${id}"]`);
const handle = (page: Page, id: string) => hit(page, `floating:drag:${id}`);
/** The desktop's own minimize box over a window's title bar, or over its icon. */
const toggle = (page: Page, id: string) => hit(page, `desktop:minimize:${id}`);

/** Opens `presetId` and returns the scale its desktop is drawn at: screen px per layout px. */
async function pick(page: Page, presetId: string, rootId: string): Promise<number> {
  await openStory(page, STORY);
  await page.getByTestId('xd-preset').selectOption(presetId);
  await expect(root(page, rootId)).toBeVisible();
  await expect(root(page, rootId).locator('[data-node]').first()).toBeVisible();
  return root(page, rootId).evaluate(
    (el) => el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth,
  );
}

/** The node a real pointer would land on at this point, counting a window's title band as the window. */
function hitAt(page: Page, p: { x: number; y: number }) {
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    const band = el?.closest('[data-affordance-hit]')?.getAttribute('data-affordance-hit');
    if (band) return band.replace(/^\w+:\w+:(\w+:)?/, '');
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

function expectBox(actual: Box, want: Partial<Box>) {
  for (const [k, v] of Object.entries(want)) expect(actual[k as keyof Box], k).toBeCloseTo(v, 0);
}

/** `expectBox` for where a gesture leaves a pane: polled, the whole box at once. */
async function expectBoxSoon(locator: Locator, want: Partial<Box>) {
  await expect
    .poll(async () => {
      const actual = await boxOf(locator);
      return Object.entries(want)
        .filter(([k, v]) => Math.abs(v - actual[k as keyof Box]) >= 0.5)
        .map(([k, v]) => `${k}: ${actual[k as keyof Box]}, want ${v}`);
    })
    .toEqual([]);
}

test.describe('a desktop fitted to the story frame', () => {
  test('scales the 1024px twm screen to the frame width', async ({ page }) => {
    const scale = await pick(page, 'twm-icon-manager', 'twm-root');
    const frame = await settledBox(page.getByTestId('xd-frame'));
    const screen = await settledBox(root(page, 'twm-root'));
    expect(scale).not.toBeCloseTo(1, 2);
    // The frame's 1px border sits outside the fitted area.
    expect(screen.w).toBeCloseTo(frame.w - 2, 0);
    expect(screen.h).toBeCloseTo(768 * scale, 0);
  });

  test('a window dragged 100 screen px moves 100 screen px', async ({ page }) => {
    await pick(page, 'twm-icon-manager', 'twm-root');
    const before = await settledBox(node(page, 'twm-xterm-10'));
    const bar = await settledBox(page.getByTestId('bar-twm-xterm-10'));
    const from = { x: bar.x + 60, y: bar.y + bar.h / 2 };
    await dragMouse(page, from, { x: from.x + 100, y: from.y + 60 });
    await expectBoxSoon(node(page, 'twm-xterm-10'), { x: before.x + 100, y: before.y + 60 });
  });
});

test.describe('Mac OS 9 WindowShade', () => {
  test('double-clicking the title shades and restores the window', async ({ page }) => {
    const scale = await pick(page, 'macos9-windowshade', 'mac-desktop');
    const finder = node(page, 'mac-finder');
    const original = await settledBox(finder);
    const title = hit(page, 'desktop:drag:mac-finder');
    await title.dblclick({ position: { x: 70, y: 8 } });
    await expectBoxSoon(finder, { h: 20 * scale });
    await title.dblclick({ position: { x: 70, y: 8 } });
    await expectBoxSoon(finder, { h: original.h });
  });
  test('shading rolls the Finder window up to its 20px bar in place', async ({ page }) => {
    const scale = await pick(page, 'macos9-windowshade', 'mac-desktop');
    const before = await settledBox(node(page, 'mac-finder'));
    await toggle(page, 'mac-finder').click();
    await expectBoxSoon(node(page, 'mac-finder'), {
      x: before.x,
      y: before.y,
      w: before.w,
      h: 20 * scale,
    });
    await toggle(page, 'mac-finder').click();
    await expectBoxSoon(node(page, 'mac-finder'), before);
  });

  test('dragging the title bar moves the window', async ({ page }) => {
    await pick(page, 'macos9-windowshade', 'mac-desktop');
    const before = await settledBox(node(page, 'mac-finder'));
    const bar = await settledBox(page.getByTestId('bar-mac-finder'));
    const from = { x: bar.x + 40, y: bar.y + bar.h / 2 };
    await dragMouse(page, from, { x: from.x + 60, y: from.y + 30 });
    await expectBoxSoon(node(page, 'mac-finder'), { x: before.x + 60, y: before.y + 30 });
  });

  test('dragging the bottom-right corner resizes the window, its top-left staying put', async ({
    page,
  }) => {
    await pick(page, 'macos9-windowshade', 'mac-desktop');
    const before = await settledBox(node(page, 'mac-finder'));
    const corner = centerOf(await settledBox(hit(page, 'desktop:resize:se:mac-finder')));
    await dragMouse(page, corner, { x: corner.x + 50, y: corner.y + 40 });
    await expectBoxSoon(node(page, 'mac-finder'), {
      x: before.x,
      y: before.y,
      w: before.w + 50,
      h: before.h + 40,
    });
  });

  test('the disk and Trash icons line up down the right edge', async ({ page }) => {
    await pick(page, 'macos9-windowshade', 'mac-desktop');
    const desk = await settledBox(root(page, 'mac-desktop'));
    const hd = await settledBox(node(page, 'mac-hd'));
    const trash = await settledBox(node(page, 'mac-trash'));
    expect(hd.x).toBeCloseTo(trash.x, 0);
    expect(trash.y).toBeGreaterThan(hd.y + hd.h);
    expect(desk.x + desk.w - (hd.x + hd.w)).toBeLessThan(hd.w);
  });

  test('clicking a window under another brings it to the front', async ({ page }) => {
    await pick(page, 'macos9-windowshade', 'mac-desktop');
    const finder = await settledBox(node(page, 'mac-finder'));
    const p = overlapCenter(finder, await settledBox(node(page, 'mac-notepad')));
    expect(await hitAt(page, p)).toBe('mac-notepad');
    // Its body's left edge, clear of Note Pad.
    await page.mouse.click(finder.x + 20, finder.y + 60);
    await expect(page.getByTestId('xd-top')).toHaveText('mac-finder');
    await expect.poll(() => hitAt(page, p)).toBe('mac-finder');
  });
});

test.describe('Windows 3.1 minimized icons', () => {
  test('icons line up along the bottom of the screen', async ({ page }) => {
    const scale = await pick(page, 'win31-minimized-icons', 'win31-desktop');
    const screen = await settledBox(root(page, 'win31-desktop'));
    const first = await settledBox(node(page, 'win31-recycle'));
    expect(first.x).toBeCloseTo(screen.x + 4 * scale, 0);
    expect(first.y + first.h).toBeCloseTo(screen.y + screen.h - 4 * scale, 0);
  });

  test('restoring an icon brings the window back at its saved size, on top', async ({ page }) => {
    const scale = await pick(page, 'win31-minimized-icons', 'win31-desktop');
    const icon = await settledBox(node(page, 'win31-app-7'));
    expectBox(icon, { w: 72 * scale, h: 56 * scale });
    await page.mouse.click(icon.x + icon.w / 2, icon.y + icon.h / 2);
    await expectBoxSoon(node(page, 'win31-app-7'), { w: 300 * scale, h: 200 * scale });
    const restored = await settledBox(node(page, 'win31-app-7'));
    const progman = await settledBox(node(page, 'win31-progman'));
    expect(await hitAt(page, overlapCenter(restored, progman))).toBe('win31-app-7');
  });

  test('no top window is reported once every window is an icon', async ({ page }) => {
    await pick(page, 'win31-minimized-icons', 'win31-desktop');
    const top = page.getByTestId('xd-top');
    await expect(top).toHaveText('win31-filemgr');
    await toggle(page, 'win31-filemgr').click();
    await expect(top).toHaveText('win31-progman');
    await toggle(page, 'win31-progman').click();
    await expect(top).toHaveText('');
  });
});

test.describe('GIMP multi-window', () => {
  test('clicking an image window raises it over the other images but not over the Layers dock', async ({
    page,
  }) => {
    await pick(page, 'gimp-2.8-multi-window', 'gimp-desktop');
    const photo = await settledBox(node(page, 'gimp-img-2'));
    const underDock = overlapCenter(photo, await settledBox(node(page, 'gimp-layers')));
    const underImage = overlapCenter(photo, await settledBox(node(page, 'gimp-img-3')));
    expect(await hitAt(page, underDock)).toBe('gimp-layers');
    expect(await hitAt(page, underImage)).toBe('gimp-img-3');

    // Its body, clear of every window above it: a press on the title bar does not raise.
    await page.mouse.click(photo.x + 10, photo.y + 60);
    await expect(page.getByTestId('xd-top')).toHaveText('gimp-img-2');
    await expect(page.getByTestId('xd-top-layer')).toHaveText('gimp-layers');
    await expect.poll(() => hitAt(page, underImage)).toBe('gimp-img-2');
    expect(await hitAt(page, underDock)).toBe('gimp-layers');
  });
});

test.describe('Amiga screens', () => {
  test('the Properties map clips screens to the display edge', async ({ page }) => {
    await pick(page, 'amiga-workbench-screens', 'amiga-display');
    const map = page.getByRole('img', { name: /Layout map/ });
    const screen = map.locator('rect').filter({ hasText: /^amiga-term$/ });
    await expect(screen).toHaveAttribute('y', '180');
    await expect(screen).toHaveAttribute('height', '76');
  });

  test('dragging the front screen down reveals the one behind it', async ({ page }) => {
    await pick(page, 'amiga-workbench-screens', 'amiga-display');
    const term = await settledBox(node(page, 'amiga-term'));
    const probe = { x: term.x + term.w / 2, y: term.y + 20 };
    expect(await hitAt(page, probe)).toBe('amiga-term');

    const bar = await settledBox(page.getByTestId('bar-amiga-term'));
    await dragMouse(
      page,
      { x: bar.x + 40, y: bar.y + bar.h / 2 },
      { x: bar.x + 40, y: bar.y + bar.h / 2 + 50 },
    );

    await expectBoxSoon(node(page, 'amiga-term'), { y: term.y + 50 });
    expect(await hitAt(page, probe)).toBe('amiga-dpaint');
  });

  test('a screen slides only vertically, and stops with its title bar at the bottom', async ({
    page,
  }) => {
    const scale = await pick(page, 'amiga-workbench-screens', 'amiga-display');
    const display = await settledBox(root(page, 'amiga-display'));
    const term = await settledBox(node(page, 'amiga-term'));
    const bar = await settledBox(page.getByTestId('bar-amiga-term'));
    const from = { x: bar.x + 40, y: bar.y + bar.h / 2 };
    // Far enough past the clamp to prove it holds, but inside the viewport:
    // a target below it leaves the window, and Firefox then reports the
    // pointer somewhere else entirely rather than at the point asked for.
    await dragMouse(page, from, { x: from.x + 120, y: from.y + 250 });

    await expectBoxSoon(node(page, 'amiga-term'), {
      x: term.x,
      y: display.y + display.h - 20 * scale,
    });
  });

  test('what hangs below the display is clipped, with nothing to scroll to', async ({ page }) => {
    await pick(page, 'amiga-workbench-screens', 'amiga-display');
    const frame = page.getByTestId('xd-frame');
    const extent = await frame.evaluate((el) => ({
      w: el.scrollWidth - el.clientWidth,
      h: el.scrollHeight - el.clientHeight,
    }));
    expect(extent).toEqual({ w: 0, h: 0 });
    const display = await settledBox(root(page, 'amiga-display'));
    const term = await settledBox(node(page, 'amiga-term'));
    expect(term.y + term.h).toBeGreaterThan(display.y + display.h);
    expect(await hitAt(page, { x: term.x + 40, y: display.y + display.h + 10 })).toBeNull();
  });
});

test.describe('cascade after 200 windows', () => {
  test('renders all 200 on the screen, the cascade starting again at the top left', async ({
    page,
  }) => {
    await pick(page, 'cascade-200-windows', 'cascade-desktop');
    await expect(root(page, 'cascade-desktop').locator('[data-node^="cascade-"]')).toHaveCount(200);
    const screen = await settledBox(root(page, 'cascade-desktop'));
    const first = await settledBox(node(page, 'cascade-1'));
    expectBox(await settledBox(node(page, 'cascade-19')), { x: first.x, y: first.y });
    const last = await settledBox(node(page, 'cascade-200'));
    expect(last.x + last.w).toBeLessThanOrEqual(screen.x + screen.w + 1);
    expect(last.y + last.h).toBeLessThanOrEqual(screen.y + screen.h + 1);
    expect(await hitAt(page, { x: last.x + 10, y: last.y + 10 })).toBe('cascade-200');
  });
});

test.describe('unplugged second monitor', () => {
  test('windows saved on the lost displays are pulled back onto the laptop screen', async ({
    page,
  }) => {
    const scale = await pick(page, 'unplugged-second-monitor', 'laptop-display');
    const screen = await settledBox(root(page, 'laptop-display'));
    const xcode = await settledBox(node(page, 'mon-xcode'));
    expect(xcode.x).toBeCloseTo(screen.x, 0);
    expect(xcode.y).toBeCloseTo(screen.y, 0);
    const slack = await settledBox(node(page, 'mon-slack'));
    expect(slack.x + slack.w).toBeCloseTo(screen.x + 1280 * scale, 0);
  });

  test('a window dragged past the edge stops there', async ({ page }) => {
    await pick(page, 'unplugged-second-monitor', 'laptop-display');
    const grip = hit(page, 'desktop:drag:mon-terminal');
    const screen = await settledBox(root(page, 'laptop-display'));
    // Terminal is the front window, pulled back to the bottom-right corner.
    const bar = await settledBox(grip);
    // Start below the padded north resize handle.
    const from = { x: bar.x + 40, y: bar.y + bar.h * 0.8 };
    // Move past the layout edge without leaving the browser's pointer viewport.
    await dragMouse(page, from, { x: Math.max(1, screen.x - 15), y: Math.max(1, screen.y - 15) });
    await expect(node(page, 'mon-terminal')).toHaveCSS('left', '0px');
    await expect(node(page, 'mon-terminal')).toHaveCSS('top', '0px');
  });
});

for (const [preset, desktop, window] of [
  ['twm-icon-manager', 'twm-root', 'twm-xclock'],
  ['win31-minimized-icons', 'win31-desktop', 'win31-filemgr'],
  ['macos9-windowshade', 'mac-desktop', 'mac-finder'],
] as const) {
  test(`the painted right edge of the minimize box works in ${preset}`, async ({ page }) => {
    await pick(page, preset, desktop);
    const control = toggle(page, window);
    await expect
      .poll(() => control.evaluate((el) => getComputedStyle(el, '::before').content))
      .toBe('"–"');
    const box = await settledBox(control);
    await page.mouse.click(box.x + box.w - 1, box.y + box.h / 2);
    await expect(control).toHaveAttribute('aria-label', /^restore /);
  });
}

test.describe('Figma canvas', () => {
  test('keeps the canvas point under the pointer when wheel zooming', async ({ page }) => {
    await pick(page, 'figma-canvas', 'figma-canvas');
    const mobile = node(page, 'figma-mobile');
    const before = await settledBox(mobile);
    const at = { x: before.x + 40, y: before.y + 40 };
    await page.mouse.move(at.x, at.y);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, 200 * Math.log(2));
    await page.keyboard.up('Control');
    await expect(page.getByLabel('Zoom level')).toHaveText('50%');
    await expectBoxSoon(mobile, { x: at.x - 20, y: at.y - 20 });
  });

  test('zooms out and drags User flows in scaled coordinates', async ({ page }) => {
    await pick(page, 'figma-canvas', 'figma-canvas');
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('button', { name: 'Zoom out' }).press('Enter');
    await expect(page.getByLabel('Zoom level')).toHaveText('25%');
    const flow = node(page, 'figma-flows');
    await flow.scrollIntoViewIfNeeded();
    await expect(flow).toBeInViewport();
    const before = await settledBox(flow);
    expect(before.w).toBeCloseTo(800, 0);
    const band = await settledBox(hit(page, 'desktop:drag:figma-flows'));
    const from = { x: band.x + 25, y: band.y + band.h / 2 };
    await dragMouse(page, from, { x: from.x + 45, y: from.y + 30 });
    await expectBoxSoon(flow, { x: before.x + 45, y: before.y + 30 });
  });
  test('opens at the origin, and scrolls to the frames above and left of it', async ({ page }) => {
    await pick(page, 'figma-canvas', 'figma-canvas');
    const frame = page.getByTestId('xd-frame');
    const view = await settledBox(frame);
    const mobile = await settledBox(node(page, 'figma-mobile'));
    expect(mobile.x).toBeCloseTo(view.x + 1 + 120, 0);
    expect((await settledBox(node(page, 'figma-cover'))).x).toBeLessThan(view.x);

    await frame.evaluate((el) => {
      el.scrollLeft = 0;
      el.scrollTop = 0;
    });
    await expectBoxSoon(node(page, 'figma-cover'), { x: view.x + 1, y: view.y + 1 });
    await expect.poll(() => hitAt(page, { x: view.x + 32, y: view.y + 32 })).toBe('figma-cover');
  });
});

test.describe('Chrome with 150 tabs', () => {
  test('shows the active last tab and selects its neighbor when it closes', async ({ page }) => {
    await pick(page, 'chrome-150-tabs', 'chrome-window');
    await expect(page.getByTestId('tab-chrome-tab-150')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('page-chrome-tab-150')).toBeVisible();
    await expect(page.getByTestId('close-chrome-tab-150')).toBeInViewport();

    const label = page.getByTestId('tab-chrome-tab-150');
    await expect.poll(() => label.evaluate((el) => el.clientWidth - el.scrollWidth)).toBe(0);
    await label.focus();
    // A browser that leaves pointer-clicked buttons unfocused still has the
    // label focused as the adjacent close button handles its click.
    await page.getByTestId('close-chrome-tab-150').dispatchEvent('click');
    await expect(page.getByTestId('tab-chrome-tab-149')).toBeFocused();

    await expect(page.getByTestId('tab-chrome-tab-150')).toHaveCount(0);
    await expect(page.getByTestId('tab-chrome-tab-149')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('page-chrome-tab-149')).toBeVisible();
    await expect(page.locator('[data-testid^="page-"]')).toHaveCount(1);
  });

  test('keeps the active tab in view as the window narrows', async ({ page }) => {
    await pick(page, 'chrome-150-tabs', 'chrome-window');
    const close = page.getByTestId('close-chrome-tab-150');
    await expect(close).toBeInViewport({ ratio: 0.9 });
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(close).toBeInViewport({ ratio: 0.9 });
  });

  test('moves keyboard focus and selection together', async ({ page }) => {
    await pick(page, 'chrome-150-tabs', 'chrome-window');
    await page.getByTestId('tab-chrome-tab-150').press('ArrowLeft');
    const previous = page.getByTestId('tab-chrome-tab-149');
    await expect(previous).toBeFocused();
    await expect(previous).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('page-chrome-tab-149')).toBeVisible();
    await previous.press('Home');
    await expect(page.getByTestId('tab-chrome-tab-1')).toBeFocused();
  });

  test('hands keyboard focus to the newly selected tab after closing', async ({ page }) => {
    await pick(page, 'chrome-150-tabs', 'chrome-window');
    const active = page.getByTestId('tab-chrome-tab-150');
    const strip = page.getByRole('tablist').filter({ has: active });
    await expect(strip.locator('button:not([tabindex="-1"])')).toHaveCount(1);
    await active.press('Tab');
    await expect(strip.locator(':focus')).toHaveCount(0);
    const panel = page.getByRole('tabpanel', { name: 'Tab 150', exact: true });
    await expect(panel).toBeFocused();
    await expect(active).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!);
    await expect(page.getByTestId('tab-chrome-tab-149')).not.toHaveAttribute('aria-controls');
    await expect(page.getByTestId('xd-top')).toHaveText('chrome-tab-150');
    await active.press('Delete');
    const previous = page.getByTestId('tab-chrome-tab-149');
    await expect(active).toHaveCount(0);
    await expect(previous).toBeFocused();
    await expect(previous).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('tab-chrome-tab-148')).toBeFocused();
  });
});

test.describe('Photoshop panel groups', () => {
  /** Drag `id`'s tab out of its group and let go over the canvas, at `frac` of its box. */
  async function tearOut(page: Page, id: string, frac = { x: 0.2, y: 0.1 }) {
    const canvas = await settledBox(node(page, 'ps-canvas'));
    const to = dropAt({ x: canvas.x + canvas.w * frac.x, y: canvas.y + canvas.h * frac.y });
    await dragMouse(page, centerOf(await settledBox(page.getByTestId(`tab-${id}`))), to, 16);
    return to;
  }

  test('a tab dragged onto the canvas floats there at the group tearSize', async ({ page }) => {
    const scale = await pick(page, 'photoshop-panel-dock', 'ps-workspace');
    const to = await tearOut(page, 'ps-layers');

    await expect(page.getByTestId('xd-floating')).toHaveText(/ps-layers/);
    await expect(page.getByTestId('tab-ps-layers')).toHaveCount(0);
    await expect(page.getByTestId('tab-ps-channels')).toHaveAttribute('aria-selected', 'true');
    await expectBoxSoon(node(page, 'ps-layers'), {
      x: to.x,
      y: to.y,
      w: 240 * scale,
      h: 260 * scale,
    });
  });

  test('a floating panel dragged by its tab onto a group docks there', async ({ page }) => {
    await pick(page, 'photoshop-panel-dock', 'ps-workspace');
    await tearOut(page, 'ps-layers');
    await expect(page.getByTestId('xd-floating')).toHaveText(/ps-layers/);

    const props = page.getByTestId('stack-ps-group-props');
    const strip = await settledBox(page.getByTestId('tab-ps-properties'));
    await dragMouse(
      page,
      centerOf(await settledBox(page.getByTestId('chip-ps-layers'))),
      { x: strip.x + strip.w / 2, y: strip.y + strip.h / 2 },
      16,
    );

    await expect(page.getByTestId('xd-floating')).not.toHaveText(/ps-layers/);
    await expect(props.getByTestId('tab-ps-layers')).toHaveCount(1);
    await expect(props.getByTestId('tab-ps-layers')).toHaveAttribute('aria-selected', 'true');
  });

  test('no tab is selected while the group previews a panel it has no tab for', async ({
    page,
  }) => {
    await pick(page, 'photoshop-panel-dock', 'ps-workspace');
    const layers = page.getByTestId('tab-ps-layers');
    const strip = page.getByRole('tablist').filter({ has: layers });
    await expect(layers).toHaveAttribute('aria-selected', 'true');
    const from = centerOf(await settledBox(page.getByTestId('chip-ps-color')));
    const to = centerOf(await settledBox(page.getByTestId('stack-ps-group-layers')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(page.getByTestId('page-ps-layers')).toHaveCount(0);
    await expect(layers).toHaveAttribute('aria-selected', 'false');
    await expect(strip.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.getByTestId('tab-ps-color')).toHaveAttribute('aria-selected', 'true');
  });

  test('a torn-out panel snaps to the bottom-left corner of the workspace', async ({ page }) => {
    const scale = await pick(page, 'photoshop-panel-dock', 'ps-workspace');
    await tearOut(page, 'ps-layers');
    const workspace = await settledBox(root(page, 'ps-workspace'));
    const from = centerOf(await settledBox(handle(page, 'ps-layers')));

    // Aim just inside the corner: the clamp stops the palette at the edges and the threshold captures it.
    await dragMouse(page, from, { x: workspace.x + 2, y: workspace.y + workspace.h - 2 });

    const palette = () => boxOf(node(page, 'ps-layers'));
    await expect.poll(async () => (await palette()).x - workspace.x).toBeCloseTo(12 * scale, 0);
    await expect
      .poll(async () => {
        const p = await palette();
        return workspace.y + workspace.h - (p.y + p.h);
      })
      .toBeCloseTo(12 * scale, 0);
  });
});

test.describe('FancyZones', () => {
  test('a window released over a zone fills it', async ({ page }) => {
    await pick(page, 'fancyzones-priority-grid', 'fz-desktop');
    const zone = await settledBox(node(page, 'fz-zone-center'));
    const from = centerOf(await settledBox(handle(page, 'fz-edge')));

    await dragMouse(page, from, centerOf(zone));

    await expectBoxSoon(node(page, 'fz-edge'), { x: zone.x, y: zone.y, w: zone.w, h: zone.h });
  });
});

test('closing a background Chrome tab keeps the view and focuses its neighbor', async ({
  page,
}) => {
  await pick(page, 'chrome-150-tabs', 'chrome-window');
  const close = page.getByTestId('close-chrome-tab-1');
  await expect(page.getByTestId('tab-chrome-tab-1')).toHaveAttribute(
    'data-windease-touch-scroll',
    'hold',
  );
  await close.scrollIntoViewIfNeeded();
  await close.focus();
  await close.click();
  await expect(page.getByTestId('tab-chrome-tab-2')).toBeFocused();
  await expect(page.getByTestId('tab-chrome-tab-2')).toBeInViewport();
  await expect(page.getByTestId('tab-chrome-tab-150')).toHaveAttribute('aria-selected', 'true');
});

test('Photoshop focuses the floating drag grip after tearing a focused tab', async ({ page }) => {
  await pick(page, 'photoshop-panel-dock', 'ps-workspace');
  const layers = page.getByTestId('tab-ps-layers');
  await layers.focus();
  const from = centerOf(await settledBox(layers));
  const canvas = await settledBox(node(page, 'ps-canvas'));
  const to = { x: canvas.x + canvas.w * 0.2, y: canvas.y + canvas.h * 0.2 };

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(layers).toBeFocused();

  await dragMouse(page, from, to, 16);
  await expect(handle(page, 'ps-layers')).toBeFocused();
});

test('Photoshop leaves focus in place when a drag moves an unfocused tab', async ({ page }) => {
  await pick(page, 'photoshop-panel-dock', 'ps-workspace');
  const layers = page.getByTestId('tab-ps-layers');
  const channels = page.getByTestId('tab-ps-channels');
  await channels.focus();
  await layers.evaluate((el) =>
    el.addEventListener('mousedown', (event) => event.preventDefault(), { once: true }),
  );
  const canvas = await settledBox(node(page, 'ps-canvas'));
  await dragMouse(page, centerOf(await settledBox(layers)), {
    x: canvas.x + canvas.w * 0.2,
    y: canvas.y + canvas.h * 0.2,
  });
  await expect(page.getByTestId('chip-ps-layers')).toBeVisible();
  await expect(channels).toBeFocused();
});

test('Photoshop dock gaps cannot acquire a tab as a direct child', async ({ page }) => {
  await pick(page, 'photoshop-panel-dock', 'ps-workspace');
  const layers = await settledBox(node(page, 'ps-group-layers'));
  const properties = await settledBox(node(page, 'ps-group-props'));
  const gap = { x: layers.x + layers.w / 2, y: (layers.y + layers.h + properties.y) / 2 };
  const dock = root(page, 'ps-dock');
  for (const source of [page.getByTestId('tab-ps-layers'), page.getByTestId('chip-ps-color')]) {
    await dragMouse(page, centerOf(await settledBox(source)), gap, 16);
    await expect(dock.locator(':scope > [data-node]')).toHaveCount(2);
  }
});

test('Photoshop clears the top window after docking its last floating panel', async ({ page }) => {
  await pick(page, 'photoshop-panel-dock', 'ps-workspace');
  await expect(page.getByRole('tablist', { name: 'Layers, Channels, Paths' })).toBeVisible();
  await expect(page.getByRole('tablist', { name: 'Properties, Adjustments' })).toBeVisible();
  const top = page.getByTestId('xd-top');
  await expect(top).toHaveText('ps-color');
  const from = centerOf(await settledBox(page.getByTestId('chip-ps-color')));
  const to = centerOf(await settledBox(page.getByTestId('tab-ps-properties')));
  await dragMouse(page, from, to, 16);
  await expect(page.getByTestId('tab-ps-color')).toHaveAttribute('aria-selected', 'true');
  await expect(top).toBeEmpty();
});
