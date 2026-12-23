import { expect, type Page, test } from '@playwright/test';
import { PRESETS } from '../src/nuts/grid-scenarios/index.js';
import { presetTree } from '../src/nuts/preset.js';
import {
  type Box,
  boxOf,
  centerOf,
  dragMouse,
  expectStill,
  openStory,
  settledBox,
} from './fixtures.js';

/**
 * Grid presets reproduced from real software (`src/nuts/grid-scenarios/presets/`),
 * driven through the real React layer. The drop verdict is what the user sees
 * mid-gesture, so each drop asserts the frame's accept/reject class before
 * releasing — without it a "nothing moved" assertion also passes for a gesture
 * that never reached the target.
 */

const STORY = 'exotic--grid--presets';

// The presets keep their real viewports (Pixel 412×915, Launchpad 1440×900);
// at the suite's 1200×800 their lower rows sit off-screen or under Ladle's sidebar.
test.use({ viewport: { width: 1800, height: 1300 } });

const frame = (page: Page, id: string) => page.locator(`[data-testid="frame-${id}"]`);
const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const seam = (page: Page, id: string) => page.locator(`[data-affordance-hit="${id}"]`);

async function pick(page: Page, presetId: string, anyNode: string) {
  await openStory(page, STORY);
  await page.getByTestId('preset-picker').selectOption(presetId);
  await expect(node(page, anyNode)).toBeVisible();
}

async function order(page: Page, gridId: string): Promise<string[]> {
  const text = (await page.getByTestId(`order-${gridId}`).textContent()) ?? '';
  return text === '' ? [] : text.split(',');
}

for (const { preset, grid, prefix } of [
  { preset: 'ios-dock', grid: 'ios-dock', prefix: 'ios-dock-app' },
  { preset: 'launchpad-thirty', grid: 'mac-dock', prefix: 'dock-app' },
]) {
  test(`the ${grid} reorders by the horizontal gap`, async ({ page }) => {
    const ids = [1, 2, 3].map((index) => `${prefix}-${index}`);
    const [first, second, third] = ids as [string, string, string];
    await pick(page, preset, first);
    const icon = node(page, second).locator('.xg-tile');
    const paint = () => icon.evaluate((el) => getComputedStyle(el, '::before').backgroundImage);
    const before = await paint();
    const from = centerOf(await settledBox(node(page, first)));
    const middle = centerOf(await settledBox(node(page, second)));
    const right = centerOf(await settledBox(node(page, third)));
    await dragMouse(page, from, { x: (middle.x + right.x) / 2, y: middle.y });
    await expect.poll(() => order(page, grid)).toEqual([second, first, third]);
    expect(await paint()).toBe(before);
  });
}

const unplaced = (page: Page, gridId: string) => page.getByTestId(`unplaced-${gridId}`);
/** A paged grid's switcher dots. */
const dots = (page: Page, gridId: string) => frame(page, gridId).locator('[data-testid^="dot-"]');

/** The children a container renders, which for a paged one is the page shown. */
function shown(page: Page, containerId: string) {
  return page.evaluate(
    (id) =>
      [...document.querySelectorAll(`[data-node-container="${id}"] > [data-node]`)].map((el) =>
        el.getAttribute('data-node'),
      ),
    containerId,
  );
}

/** Drag `sourceId` onto the center of `target` (a tile or a group frame),
 *  asserting `zoneId`'s verdict before the release. */
async function dragOnto(
  page: Page,
  sourceId: string,
  target: { node?: string; frame?: string },
  zoneId: string,
  verdict: 'accept' | 'reject',
) {
  // The tile's own box: a preset that declares `reorder` has no drag handle.
  const from = centerOf(await settledBox(node(page, sourceId)));
  const over = target.node ? node(page, target.node) : frame(page, target.frame ?? zoneId);
  const to = centerOf(await settledBox(over));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 14 });
  await expect(frame(page, zoneId)).toHaveClass(new RegExp(`xg-frame--${verdict}`));
  await page.mouse.up();
}

test.describe('Android home screen (Pixel Launcher 4×5)', () => {
  test('an app dropped on a page full of 20 icons is refused', async ({ page }) => {
    await pick(page, 'android-full-by-count', 'app-1');
    const before = await order(page, 'page');

    await dragOnto(page, 'new-app', { frame: 'page' }, 'page', 'reject');

    await expectStill(page, () => order(page, 'page'), before);
    await expect.poll(() => order(page, 'picker')).toContain('new-app');
  });

  test('reordering icons moves them between cells on a full page', async ({ page }) => {
    await pick(page, 'android-full-by-count', 'app-1');
    const first = await settledBox(node(page, 'app-1'));
    const last = await settledBox(node(page, 'app-20'));
    await dragMouse(page, centerOf(first), { x: last.x + last.w / 2, y: last.y + last.h * 0.8 });
    await expect.poll(async () => (await order(page, 'page')).at(-1)).toBe('app-1');
    await expect.poll(async () => (await boxOf(node(page, 'app-1'))).y).toBeCloseTo(last.y);
  });

  test('an app removed from a full page can return to its vacant cell', async ({ page }) => {
    await pick(page, 'android-full-by-count', 'app-1');
    const original = await settledBox(node(page, 'app-1'));
    const following = await settledBox(node(page, 'app-2'));
    await dragOnto(page, 'app-1', { frame: 'picker' }, 'picker', 'accept');
    await expect.poll(() => order(page, 'picker')).toContain('app-1');
    // The drag passed over icons on its way out, whose reorder previews ease back.
    await settledBox(node(page, 'app-2'));
    await expectStill(page, () => boxOf(node(page, 'app-2')), following);
    await dragMouse(page, centerOf(await settledBox(node(page, 'app-1'))), centerOf(original));
    await expect.poll(() => order(page, 'page')).toContain('app-1');
    await settledBox(node(page, 'app-2'));
    await expectStill(page, () => boxOf(node(page, 'app-1')), original);
    await expectStill(page, () => boxOf(node(page, 'app-2')), following);
  });

  test('apps can reorder around fixed widgets on the page full by cells', async ({ page }) => {
    await pick(page, 'android-full-by-cells', 'app-1');
    const first = await settledBox(node(page, 'app-1'));
    const last = await settledBox(node(page, 'app-12'));
    const widget = await settledBox(node(page, 'weather-2x2'));
    await dragMouse(page, centerOf(first), { x: last.x + last.w / 2, y: last.y + last.h * 0.8 });
    await expect.poll(async () => (await boxOf(node(page, 'app-1'))).y).toBeCloseTo(last.y);
    await expectStill(page, () => boxOf(node(page, 'weather-2x2')), widget);
    await expect(unplaced(page, 'page')).toHaveText('(none)');
  });

  test('an app removed from the mixed page leaves its cell empty', async ({ page }) => {
    await pick(page, 'android-full-by-cells', 'app-1');
    const following = await settledBox(node(page, 'app-2'));
    await dragOnto(page, 'app-1', { frame: 'picker' }, 'picker', 'accept');
    await expect.poll(() => order(page, 'picker')).toContain('app-1');
    await settledBox(node(page, 'app-2'));
    await expectStill(page, () => boxOf(node(page, 'app-2')), following);
  });

  test('dropping a Pixel icon onto an empty cell preserves its chosen position', async ({
    page,
  }) => {
    await pick(page, 'android-fragmented', 'app-1');
    const icon = node(page, 'app-1');
    const first = await settledBox(icon);
    const from = centerOf(first);
    const lastRowY = from.y + 4 * (first.h + 8);
    await dragMouse(page, from, { x: from.x, y: lastRowY });
    await expect.poll(async () => centerOf(await boxOf(icon)).y).toBeCloseTo(lastRowY, 0);
    await expect(seam(page, 'resize-x-app-1')).toHaveCount(0);
  });

  test('a widget stays in the picker when a drop would clip its last row', async ({ page }) => {
    await pick(page, 'android-fragmented', 'app-1');
    const first = await settledBox(node(page, 'app-1'));
    const source = centerOf(await settledBox(node(page, 'widget-weather')));
    const point = { x: first.x + first.w / 2, y: first.y + first.h / 2 + 3 * (first.h + 8) };
    await page.mouse.move(source.x, source.y);
    await page.mouse.down();
    await page.mouse.move(point.x, point.y, { steps: 14 });
    await expect(frame(page, 'page')).toHaveClass(/xg-frame--reject/);
    await page.mouse.up();
    await expect.poll(() => order(page, 'picker')).toContain('widget-weather');
  });

  test('a placed Pixel widget can shrink by a row', async ({ page }) => {
    await pick(page, 'android-fragmented', 'clock-4x2');
    const clock = node(page, 'clock-4x2');
    const before = await settledBox(clock);
    const edge = centerOf(await settledBox(seam(page, 'resize-y-clock-4x2')));
    const rowPitch = (before.h + 8) / 2;
    await dragMouse(page, edge, { x: edge.x, y: edge.y - rowPitch });
    await expect.poll(async () => (await boxOf(clock)).h).toBeCloseTo(before.h - rowPitch, 0);
  });

  test('the picker keeps the Weather widget title separate from its span', async ({ page }) => {
    await pick(page, 'android-fragmented', 'widget-weather');
    const weather = node(page, 'widget-weather');
    await expect(weather.locator('.xg-tile__title')).toHaveText('Weather');
    await expect(weather.locator('.xg-tile__span')).toHaveText('Requested 3×3');
  });

  test('a 4×2 widget dropped on a page full by cells is refused', async ({ page }) => {
    await pick(page, 'android-full-by-cells', 'glance');

    await dragOnto(page, 'widget-weather', { frame: 'page' }, 'page', 'reject');

    await expect.poll(() => order(page, 'picker')).toContain('widget-weather');
    await expect(unplaced(page, 'page')).toHaveText('(none)');
  });

  test('an icon dropped on a page full by cells is refused', async ({ page }) => {
    await pick(page, 'android-full-by-cells', 'glance');

    await dragOnto(page, 'new-app', { frame: 'page' }, 'page', 'reject');

    await expect(unplaced(page, 'page')).toHaveText('(none)');
  });
});

test.describe('iPhone dock (fixed icon cells, spaced evenly)', () => {
  /** The docked icons left to right, and the space between each pair. */
  async function dock(page: Page, ids: string[], read = settledBox) {
    const boxes = await Promise.all(ids.map((id) => read(node(page, id))));
    boxes.sort((a, b) => a.x - b.x);
    const between = boxes.slice(1).map((b, i) => b.x - (boxes[i]!.x + boxes[i]!.w));
    const frameBox = await read(frame(page, 'ios-dock'));
    const left = boxes[0]!.x - frameBox.x;
    const right = frameBox.x + frameBox.w - (boxes.at(-1)!.x + boxes.at(-1)!.w);
    return { boxes, between, left, right };
  }

  test('reorders the home screen by the icon under the pointer in the same row', async ({
    page,
  }) => {
    await pick(page, 'ios-dock', 'ios-app-1');
    const photos = await settledBox(node(page, 'ios-app-4'));
    const mail = centerOf(await settledBox(node(page, 'ios-app-1')));
    await dragMouse(page, mail, { x: photos.x + 4, y: photos.y + photos.h / 2 });
    await expect
      .poll(async () => (await order(page, 'ios-page')).slice(0, 4))
      .toEqual(['ios-app-2', 'ios-app-3', 'ios-app-1', 'ios-app-4']);
  });

  test('shows all three docked apps', async ({ page }) => {
    await pick(page, 'ios-dock', 'ios-app-1');
    await expect(unplaced(page, 'ios-dock')).toHaveText('(none)');
    await expect(node(page, 'ios-dock-app-3')).toBeVisible();
  });

  test('spaces three apps evenly at a fixed 60pt size', async ({ page }) => {
    await pick(page, 'ios-dock', 'ios-app-1');
    const { boxes, between, left, right } = await dock(page, [
      'ios-dock-app-1',
      'ios-dock-app-2',
      'ios-dock-app-3',
    ]);
    for (const b of boxes) expect({ w: b.w, h: b.h }).toEqual({ w: 60, h: 60 });
    expect(between[0]).toBeGreaterThan(40);
    expect(between[1]).toBeCloseTo(between[0]!, 0);
    expect(left).toBeCloseTo(right, 0);
  });

  test('takes a fourth app dragged down from the home screen, at the same size', async ({
    page,
  }) => {
    await pick(page, 'ios-dock', 'ios-app-1');

    await dragOnto(page, 'ios-app-1', { frame: 'ios-dock' }, 'ios-dock', 'accept');

    await expect.poll(() => order(page, 'ios-dock')).toContain('ios-app-1');
    await expect(node(page, 'ios-app-1').getByText('Mail', { exact: true })).toBeVisible();
    await expect(node(page, 'ios-dock-app-1').getByText('Phone', { exact: true })).toBeVisible();
    const ids = ['ios-dock-app-1', 'ios-dock-app-2', 'ios-dock-app-3', 'ios-app-1'];
    await expect
      .poll(async () => {
        const { boxes, between, left, right } = await dock(page, ids, boxOf);
        return {
          widths: boxes.map((b) => b.w),
          evenGaps: between.every((gap) => Math.abs(gap - between[0]!) < 0.5),
          centered: Math.abs(left - right) < 0.5,
        };
      })
      .toEqual({ widths: [60, 60, 60, 60], evenGaps: true, centered: true });
  });
});

test.describe('macOS Launchpad (7×5 pages)', () => {
  test('a page of exactly 35 apps shows them all, on one page', async ({ page }) => {
    await pick(page, 'launchpad-full', 'lp-app-1');
    await expect.poll(() => shown(page, 'lp-page')).toHaveLength(35);
    await expect(dots(page, 'lp-page')).toHaveCount(1);
  });

  test('40 apps: the last five flow onto a second page, and a Dock app dropped in joins them', async ({
    page,
  }) => {
    await pick(page, 'launchpad-overflow', 'lp-app-1');
    await expect.poll(() => shown(page, 'lp-page')).toHaveLength(35);
    await expect(dots(page, 'lp-page')).toHaveCount(2);

    await page.getByRole('button', { name: 'Page 2 of 2' }).click();
    await expect
      .poll(() => shown(page, 'lp-page'))
      .toEqual(['lp-app-36', 'lp-app-37', 'lp-app-38', 'lp-app-39', 'lp-app-40']);

    await dragOnto(page, 'dock-app-1', { frame: 'lp-page' }, 'lp-page', 'accept');
    await expect.poll(() => order(page, 'mac-dock')).not.toContain('dock-app-1');
    await expect.poll(() => shown(page, 'lp-page')).toContain('dock-app-1');
  });

  test('reordering an app within a page moves it', async ({ page }) => {
    await pick(page, 'launchpad-thirty', 'lp-app-1');
    expect((await order(page, 'lp-page'))[0]).toBe('lp-app-1');

    await dragOnto(page, 'lp-app-1', { node: 'lp-app-10' }, 'lp-page', 'accept');

    await expect
      .poll(async () => (await order(page, 'lp-page')).indexOf('lp-app-1'))
      .toBeGreaterThan(0);
    await expect.poll(async () => (await order(page, 'lp-page')).length).toBe(30);
  });

  test('a page over capacity still reorders its own apps', async ({ page }) => {
    await pick(page, 'launchpad-overflow', 'lp-app-1');

    await dragOnto(page, 'lp-app-1', { node: 'lp-app-10' }, 'lp-page', 'accept');

    await expect
      .poll(async () => (await order(page, 'lp-page')).indexOf('lp-app-1'))
      .toBeGreaterThan(0);
    await expect.poll(async () => (await order(page, 'lp-page')).length).toBe(40);
  });

  test('a page holding 30 of 35 takes an app from the Dock', async ({ page }) => {
    await pick(page, 'launchpad-thirty', 'lp-app-1');

    await dragOnto(page, 'dock-app-1', { frame: 'lp-page' }, 'lp-page', 'accept');

    await expect.poll(() => order(page, 'lp-page')).toContain('dock-app-1');
    await expect(dots(page, 'lp-page')).toHaveCount(1);
  });
});

test.describe('the Properties map draws every tile where the live layout has it', () => {
  for (const { id, mechanics } of PRESETS) {
    if (!mechanics.children?.some((child) => child.strategy)) continue;
    test(id, async ({ page }) => {
      await openStory(page, STORY);
      await page.getByTestId('preset-picker').selectOption(id);
      const drawn = page.getByRole('img', { name: /Layout map/ }).locator('rect');
      await expect(drawn.first().locator('title')).toHaveText(new RegExp(`^${mechanics.id}:`));
      const worst = () =>
        page.evaluate((rootId) => {
          const root = document
            .querySelector(`[data-node-container="${rootId}"]`)!
            .getBoundingClientRect();
          let off = 0;
          let tiles = 0;
          for (const rect of document.querySelectorAll('.strategy-map__pane')) {
            const live = document.querySelector(`[data-node="${rect.textContent}"]`);
            if (!live) return `${rect.textContent} is not on the page`;
            const box = live.getBoundingClientRect();
            const at = (name: string) => Number(rect.getAttribute(name));
            off = Math.max(
              off,
              Math.abs(box.x - root.x - at('x')),
              Math.abs(box.y - root.y - at('y')),
              Math.abs(box.width - at('width')),
              Math.abs(box.height - at('height')),
            );
            tiles++;
          }
          return tiles > 0 && off < 1 ? 'aligned' : `${tiles} tiles, off by ${off}px`;
        }, mechanics.id);
      await expect.poll(worst).toBe('aligned');
    });
  }
});

test.describe('Windows 10 Start tiles', () => {
  test('dragging a small tile’s right seam widens it by a cell', async ({ page }) => {
    await pick(page, 'win10-start-6', 'calc');
    const before = await settledBox(node(page, 'calc'));
    const edge = centerOf(await settledBox(seam(page, 'resize-x-calc')));

    await dragMouse(page, edge, { x: edge.x + before.w + 4, y: edge.y });

    await expect
      .poll(async () => (await boxOf(node(page, 'calc'))).w)
      .toBeGreaterThan(before.w * 1.5);
  });

  test('keeps a shared tile height when one group gains a row', async ({ page }) => {
    await pick(page, 'win10-start-8', 'groove');
    const size = (id: string) => boxOf(node(page, id)).then(({ h }) => h);
    const before = await size('calc');
    expect(await size('groove')).toBeCloseTo(before);
    await dragOnto(page, 'groove', { frame: 'productivity' }, 'productivity', 'accept');
    await expect.poll(() => order(page, 'productivity')).toContain('groove');
    await expect.poll(() => size('calc')).toBeCloseTo(before);
    await expect.poll(() => size('groove')).toBeCloseTo(before);
  });

  test('scrolls a Start group to reach every incoming tile after it gains rows', async ({
    page,
  }) => {
    await pick(page, 'win10-start-6', 'groove');
    const incoming = ['groove', 'edge', 'photos', 'movies'];
    for (const id of incoming) {
      await dragOnto(page, id, { frame: 'productivity' }, 'productivity', 'accept');
      await expect.poll(() => order(page, 'productivity')).toContain(id);
    }
    const group = frame(page, 'productivity').locator('.xg-group__body');
    expect(await group.evaluate((body) => body.scrollHeight > body.clientHeight)).toBe(true);
    for (const id of incoming) {
      const tile = group.locator(`[data-node="${id}"]`);
      await tile.scrollIntoViewIfNeeded();
      await expect(tile).toBeInViewport();
    }
  });

  test('a tile dragged into another group lands there', async ({ page }) => {
    await pick(page, 'win10-start-6', 'groove');

    await dragOnto(page, 'groove', { frame: 'productivity' }, 'productivity', 'accept');

    await expect.poll(() => order(page, 'productivity')).toContain('groove');
    await expect.poll(() => order(page, 'explore')).not.toContain('groove');
  });
});

test.describe('Windows 8.1 Start screen (fixed rows)', () => {
  test('the Desktop tile can shrink from its resize seam', async ({ page }) => {
    await pick(page, 'win8-start-screen', 'desktop');
    const desktop = node(page, 'desktop');
    const before = await settledBox(desktop);
    const handle = seam(page, 'resize-x-desktop');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await boxOf(desktop)).w).toBeLessThan(before.w);
  });

  test('places every tile, growing sideways', async ({ page }) => {
    await pick(page, 'win8-start-screen', 'desktop');
    const desktop = await settledBox(node(page, 'desktop'));
    const ie = await settledBox(node(page, 'ie'));
    expect(ie.x).toBeCloseTo(desktop.x, 0);
    expect(ie.y).toBeGreaterThan(desktop.y + desktop.h);
    await expect(unplaced(page, 'start8')).toHaveText('(none)');
    const scrollsSideways = () =>
      page.getByTestId('xg-scroller').evaluate((el) => el.scrollWidth > el.clientWidth);
    await expect.poll(scrollsSideways).toBe(true);
  });

  test('keeps the designed grid inside a narrower scrollport', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 900 });
    await pick(page, 'win8-start-screen', 'desktop');
    const scroller = page.getByTestId('xg-scroller');
    const dimensions = await scroller.evaluate((el) => ({
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
      right: el.getBoundingClientRect().right,
    }));
    expect(dimensions.right).toBeLessThanOrEqual(900);
    expect(dimensions.scrollWidth).toBeGreaterThanOrEqual(1366);
    expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth);
    await scroller.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  test('a horizontal drag reaches the insertion seam of a later column', async ({ page }) => {
    await pick(page, 'win8-start-screen', 'desktop');
    const desktop = await settledBox(node(page, 'desktop'));
    const scroller = await settledBox(page.getByTestId('xg-scroller'));
    const target = (
      await frame(page, 'start8')
        .locator('[data-node]')
        .evaluateAll((nodes) =>
          nodes.map((tile) => tile.getBoundingClientRect().toJSON() as DOMRect),
        )
    ).find(
      (rect) =>
        rect.x > desktop.x + desktop.w &&
        rect.x + 8 < scroller.x + scroller.w &&
        rect.top <= desktop.y + 12 &&
        rect.bottom > desktop.y + 12,
    );
    expect(target).toBeDefined();
    const y = desktop.y + 12;
    await dragMouse(page, { x: desktop.x + 12, y }, { x: target!.x + 8, y });
    await expect
      .poll(async () => (await order(page, 'start8')).indexOf('desktop'))
      .toBeGreaterThan(0);
  });
});

test('Windows Snap keeps its tall-left zone and readable title', async ({ page }) => {
  await pick(page, 'win11-snap-left-tall', 'snap-left');
  const title = node(page, 'snap-left').getByText('Edge');
  await expect(title).toHaveCSS('color', 'rgb(27, 27, 27)');
  const left = await settledBox(node(page, 'snap-left'));
  const lowerRight = await settledBox(node(page, 'snap-br'));
  await dragMouse(page, centerOf(await settledBox(title)), centerOf(lowerRight));
  await expectStill(page, () => boxOf(node(page, 'snap-left')), left);
  await expectStill(page, () => boxOf(node(page, 'snap-br')), lowerRight);
  await expect(node(page, 'snap-tr')).toBeVisible();
});

test.describe('Grafana dashboard (24 columns)', () => {
  for (const [row, offset] of [
    ['first', 4],
    ['second', 42],
  ] as const) {
    test(`a title drag on the ${row} row of a spanning panel displaces it`, async ({ page }) => {
      await pick(page, 'grafana-node-exporter', 'cpu-busy');
      const title = node(page, 'cpu-busy').getByText('CPU Busy');
      const from = centerOf(await settledBox(title));
      const occupied = await settledBox(node(page, 'sys-load'));
      const to = { x: occupied.x + 4, y: occupied.y + offset };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 14 });
      await expect(frame(page, 'dashboard')).toHaveClass(/xg-frame--accept/);
      await page.mouse.up();
      await expect
        .poll(async () => (await boxOf(node(page, 'cpu-busy'))).x)
        .toBeCloseTo(occupied.x, 0);
      await expect
        .poll(async () => (await boxOf(node(page, 'cpu-busy'))).y)
        .toBeCloseTo(occupied.y, 0);
      await expect
        .poll(async () => (await boxOf(node(page, 'sys-load'))).y)
        .toBeGreaterThan(occupied.y);
    });
  }

  test('shows a readable row title with the span annotation hidden', async ({ page }) => {
    await pick(page, 'grafana-node-exporter', 'row-quick');
    const row = node(page, 'row-quick');
    const title = row.getByText('Quick CPU / Mem / Disk', { exact: true });
    expect((await settledBox(title)).h).toBeGreaterThanOrEqual(14);
    await expect(row.locator('.xg-tile__span')).toBeHidden();
    await expect(seam(page, 'resize-x-row-quick')).toHaveCount(0);
  });

  test('a title drop that would clip a panel at the right edge is refused', async ({ page }) => {
    await page.setViewportSize({ width: 2200, height: 1300 });
    await pick(page, 'grafana-node-exporter', 'cpu-busy');
    const source = node(page, 'cpu-busy');
    const before = await settledBox(source);
    const from = centerOf(await settledBox(source.getByText('CPU Busy')));
    const middle = await settledBox(node(page, 'sys-load'));
    const last = await settledBox(node(page, 'swap-total'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + 4, middle.y + 4, { steps: 8 });
    await expect(frame(page, 'dashboard')).toHaveClass(/xg-frame--accept/);
    const to = { x: last.x + last.w * 0.75, y: last.y + last.h * 0.5 };
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) =>
            Boolean(document.elementFromPoint(x, y)?.closest('[data-node-container="dashboard"]')),
          to,
        ),
      )
      .toBe(true);
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(frame(page, 'dashboard')).toHaveClass(/xg-frame--reject/);
    await page.mouse.up();
    await expect.poll(() => boxOf(source)).toEqual(before);
  });

  test('growing a panel a row pushes every panel under it down a row', async ({ page }) => {
    await pick(page, 'grafana-node-exporter', 'imported-w30');
    const cpu = await settledBox(node(page, 'cpu-basic'));
    const net = await settledBox(node(page, 'net-basic'));
    const wide = await settledBox(node(page, 'imported-w30'));
    const mem = await settledBox(node(page, 'mem-basic'));
    const edge = centerOf(await settledBox(seam(page, 'resize-y-cpu-basic')));

    // One 30px row and its 8px gap.
    await dragMouse(page, edge, { x: edge.x, y: edge.y + 38 });

    await expect
      .poll(async () => (await boxOf(node(page, 'cpu-basic'))).h)
      .toBeCloseTo(cpu.h + 38, 0);
    await expect
      .poll(async () => (await boxOf(node(page, 'net-basic'))).y)
      .toBeCloseTo(net.y + 38, 0);
    await expect
      .poll(async () => (await boxOf(node(page, 'imported-w30'))).y)
      .toBeCloseTo(wide.y + 38, 0);
    await expectStill(page, () => boxOf(node(page, 'mem-basic')), mem);
    const scrollsVertically = () =>
      page.getByTestId('xg-scroller').evaluate((el) => el.scrollHeight > el.clientHeight);
    await expect.poll(scrollsVertically).toBe(true);
  });

  test('a w:30 panel is clamped to the dashboard width, and the right-edge panel sits flush', async ({
    page,
  }) => {
    await pick(page, 'grafana-node-exporter', 'imported-w30');
    const header = await settledBox(node(page, 'row-quick'));
    const wide = await settledBox(node(page, 'imported-w30'));
    const edge = await settledBox(node(page, 'edge-panel'));
    expect(wide.w).toBeCloseTo(header.w, 0);
    expect(edge.x + edge.w).toBeCloseTo(header.x + header.w, 0);
  });
});

test.describe('periodic table and keyboard', () => {
  test('an element can be moved into the gap in the main table', async ({ page }) => {
    await pick(page, 'periodic-table', 'el-He');
    const helium = node(page, 'el-He');
    const hydrogen = await settledBox(node(page, 'el-H'));
    const from = centerOf(await settledBox(helium));
    const to = { x: hydrogen.x + hydrogen.w * 1.5 + 2, y: from.y };
    await dragMouse(page, from, to);
    await expect.poll(async () => centerOf(await boxOf(helium)).x).toBeCloseTo(to.x, 0);
  });

  test('the f-block lines up under group 3 of the main table', async ({ page }) => {
    await pick(page, 'periodic-table', 'el-La');
    const ref = await settledBox(node(page, 'lanthanides-ref'));
    const la = await settledBox(node(page, 'el-La'));
    const he = await settledBox(node(page, 'el-He'));
    const ne = await settledBox(node(page, 'el-Ne'));
    expect(la.x).toBeCloseTo(ref.x, 0);
    expect(he.x).toBeCloseTo(ne.x, 0);
  });

  test('modifier keys announce their side while retaining the printed legend', async ({ page }) => {
    await pick(page, 'keyboard-ansi-60', 'key-lshift');
    for (const side of ['left', 'right']) {
      const key = node(page, `key-${side[0]}shift`);
      await expect(key).toHaveAttribute(
        'aria-label',
        `${side[0]!.toUpperCase()}${side.slice(1)} Shift`,
      );
      await expect(key.locator('.xg-tile__title')).toHaveText('Shift');
    }
  });

  test('renders only elements, with no spacer nodes, each at its group and period', async ({
    page,
  }) => {
    await pick(page, 'periodic-table', 'el-H');
    const table = presetTree(PRESETS.find((p) => p.id === 'periodic-table')!).children!.find(
      (c) => c.id === 'main-table',
    )!;
    const want = new Map(
      table.children!.map((c) => [c.id, c.placement?.cell as { col: number; row: number }]),
    );
    const rendered = await frame(page, 'main-table')
      .locator('[data-node]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-node')));
    expect(rendered.sort()).toEqual([...want.keys()].sort());

    const h = await settledBox(node(page, 'el-H'));
    const he = await settledBox(node(page, 'el-He'));
    const fr = await settledBox(node(page, 'el-Fr'));
    const cellOf = (b: Box) => ({
      col: Math.round(((b.x - h.x) / (he.x - h.x)) * 17),
      row: Math.round(((b.y - h.y) / (fr.y - h.y)) * 6),
    });
    for (const [id, cell] of want) {
      expect({ id, ...cellOf(await settledBox(node(page, id))) }).toEqual({ id, ...cell });
    }
  });

  test('Backspace is two keys and a gap wide', async ({ page }) => {
    await pick(page, 'keyboard-ansi-60', 'key-backspace');
    const one = await settledBox(node(page, 'key-1'));
    const bksp = await settledBox(node(page, 'key-backspace'));
    expect(bksp.w).toBeCloseTo(2 * one.w + 2, 0);
  });
});

test.describe('Excel frozen panes', () => {
  test('scrolling the sheet leaves row 1 at the top and column A at the left', async ({ page }) => {
    await pick(page, 'excel-frozen-panes', 'cell-corner');
    await expect(unplaced(page, 'sheet')).toHaveText('(none)');
    const ids = [
      'cell-corner',
      'cell-C',
      'cell-row12',
      'cell-C12',
      'cell-A1',
      'cell-C1',
      'cell-A12',
    ];
    const before = new Map<string, Box>();
    for (const id of ids) before.set(id, await settledBox(node(page, id)));

    await page.getByTestId('xg-scroller').evaluate((el) => el.scrollTo(100, 120));

    // [id, how far it moves left, how far it moves up]
    const moves: Array<[string, number, number]> = [
      ['cell-corner', 0, 0],
      ['cell-C', 100, 0],
      ['cell-row12', 0, 120],
      ['cell-C12', 100, 120],
      ['cell-A1', 0, 0],
      ['cell-C1', 100, 0],
      ['cell-A12', 0, 120],
    ];
    for (const [id, dx, dy] of moves) {
      const was = before.get(id)!;
      await expect.poll(async () => (await boxOf(node(page, id))).x, id).toBeCloseTo(was.x - dx, 0);
      await expect.poll(async () => (await boxOf(node(page, id))).y, id).toBeCloseTo(was.y - dy, 0);
    }
  });

  test('a column seam scrolled under the row numbers cannot be grabbed through them', async ({
    page,
  }) => {
    await pick(page, 'excel-frozen-panes', 'cell-corner');
    const was = await settledBox(seam(page, 'track-x-1'));
    const row = await settledBox(node(page, 'cell-row12'));
    // Column A's right edge sits about 98px in; this carries it over the row numbers.
    await page.getByTestId('xg-scroller').evaluate((el) => el.scrollTo(80, 0));
    const at = { x: was.x + was.w / 2 - 80, y: row.y + row.h / 2 };
    expect(at.x).toBeGreaterThan(row.x);
    expect(at.x).toBeLessThan(row.x + row.w);
    await expect
      .poll(() =>
        page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-affordance-hit]') === null,
          at,
        ),
      )
      .toBe(true);
  });

  test('the row-number column is narrow, and dragging column A’s seam widens it alone', async ({
    page,
  }) => {
    await pick(page, 'excel-frozen-panes', 'cell-corner');
    expect((await settledBox(node(page, 'cell-corner'))).w).toBeCloseTo(32, 0);
    const a = await settledBox(node(page, 'cell-A'));
    const b = await settledBox(node(page, 'cell-B'));
    expect(a.w).toBeCloseTo(64, 0);
    expect(a.h).toBeCloseTo(20, 0);
    // In the header row, clear of the row seams that cross the column seam lower down.
    const seamBox = await settledBox(seam(page, 'track-x-1'));
    const edge = { x: seamBox.x + seamBox.w / 2, y: a.y + a.h * 0.4 };

    await dragMouse(page, edge, { x: edge.x + 16, y: edge.y });

    await expect.poll(async () => (await boxOf(node(page, 'cell-A'))).w).toBeCloseTo(a.w + 16, 0);
    await expect.poll(async () => (await boxOf(node(page, 'cell-B'))).x).toBeCloseTo(b.x + 16, 0);
    expect((await settledBox(node(page, 'cell-B'))).w).toBeCloseTo(b.w, 0);
  });
});
