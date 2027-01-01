import { expect, type Page, test } from '@playwright/test';
import { centerOf, holdKey, openStory, settledBox } from './fixtures.js';

const STORY = 'strip--seam-reach';
const SEAMS = ['files', 'editor', 'docs'] as const;
const seam = (page: Page, after: string) =>
  page.locator(`[data-affordance-hit="resize-x-reach-${after}"]`);
const width = (page: Page, name: string) =>
  page.locator(`[data-node="reach-${name}"] [data-width]`);

async function aria(page: Page, after: string) {
  const handle = seam(page, after);
  const read = async (name: string) => Number(await handle.getAttribute(`aria-value${name}`));
  return { now: await read('now'), min: await read('min'), max: await read('max') };
}

const zone = (page: Page) => page.locator('[data-node-container="strip-reach"]');
const scroller = (page: Page) => page.getByRole('region', { name: 'Row of panes' });

/** The seam's place along the row: the right edge of the pane before it. A seam's own hit box
 *  can be sliced when it meets another, which would move its center. Measured from the zone,
 *  since focusing a seam can scroll the row. */
const seamX = async (page: Page, after: string) => {
  const box = await settledBox(page.locator(`[data-node="reach-${after}"]`));
  return box.x + box.w - (await settledBox(zone(page))).x;
};

async function configure(page: Page, config: Record<string, string>) {
  await openStory(page, STORY);
  for (const [key, value] of Object.entries(config)) {
    await page.getByTestId(key).selectOption(value);
  }
}

const CONFIGS: Record<string, string>[] = [
  {},
  { resizeMode: 'neighbor' },
  { justify: 'center' },
  { justify: 'end' },
  { justify: 'between', step: '10' },
  { overflowMode: 'unplaced', step: '10' },
  { overflowMode: 'overlap' },
  { resizeMode: 'neighbor', justify: 'end', overflowMode: 'scroll' },
];

/** Presses Home and End on each seam in `seams`, checking the seam lands on the limit it reported. */
async function homeAndEnd(page: Page, seams: readonly string[]) {
  for (const after of seams) {
    for (const [key, end] of [
      ['End', 'max'],
      ['Home', 'min'],
    ] as const) {
      const before = await aria(page, after);
      const from = await seamX(page, after);
      await seam(page, after).focus();
      await page.keyboard.press(key);
      // The seam travels exactly to the limit it advertised.
      await expect
        .poll(async () => (await seamX(page, after)) - from)
        .toBeCloseTo(before[end] - before.now, -0.5);
      // And from there it has nowhere further to go that way.
      const at = await aria(page, after);
      expect(Math.abs(at[end] - at.now)).toBeLessThanOrEqual(1);
    }
  }
}

test.describe('strip seam reach', () => {
  for (const config of CONFIGS) {
    const name = Object.entries(config)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
    test(`Home and End land every seam on its limits (${name || 'defaults'})`, async ({ page }) => {
      await configure(page, config);
      await homeAndEnd(page, SEAMS);
    });
  }

  // Rows where a limit worked out apart from the drag put End past where the seam could go.
  for (const row of ['crowded', 'stepped overlap']) {
    test(`Home and End land every seam on its limits in the ${row} row`, async ({ page }) => {
      await configure(page, { row });
      await homeAndEnd(page, ['files', 'editor', 'docs', 'logs']);
    });
  }

  test('a stepped row’s rounding leaves a locked pane its width', async ({ page }) => {
    await configure(page, { row: 'locked scroll' });
    await expect(page.locator('[data-node="reach-logs"]')).toContainText('(locked)');
    const logs = await width(page, 'logs').getAttribute('data-width');
    for (const after of ['files', 'docs']) {
      await seam(page, after).focus();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowRight');
      await expect(width(page, 'logs')).toHaveAttribute('data-width', logs!);
    }
  });

  test('a crowded scrolling row stays inside its viewport and scrolls', async ({ page }) => {
    await configure(page, { row: 'crowded' });
    const row = scroller(page);
    const hiddenWidth = () => row.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(await hiddenWidth()).toBe(0);
    await expect(row).not.toHaveAttribute('tabindex');

    await page.getByTestId('overflowMode').selectOption('scroll');
    await expect.poll(hiddenWidth).toBeGreaterThan(0);
    expect((await settledBox(row)).w).toBe(510);
    await holdKey(row, 'ArrowRight');
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  test('End leaves a seam with no upper limit in place', async ({ page }) => {
    await configure(page, { overflowMode: 'scroll' });
    const files = seam(page, 'files');
    await expect(files).toHaveAttribute('aria-valuemax', '10000000');
    await expect(files).toHaveAttribute('aria-valuetext', /^\d+ pixels$/);
    const from = await seamX(page, 'files');
    await files.focus();
    await page.keyboard.press('End');
    expect(await seamX(page, 'files')).toBeCloseTo(from, 0);
    // The keys do reach the seam: Home still takes it to its lower limit.
    await page.keyboard.press('Home');
    await expect.poll(() => seamX(page, 'files')).toBeLessThan(from - 10);
  });

  test('a row with no gap draws a grip on each seam', async ({ page }) => {
    await configure(page, { row: 'crowded' });
    const grip = page.locator('[data-affordance-kind="resize-x"]').first();
    await expect(grip).toHaveCSS('background-color', 'rgb(148, 163, 184)');
    expect((await settledBox(grip)).w).toBeGreaterThanOrEqual(2);
  });

  test('a drag past a seam’s limit stops on it', async ({ page }) => {
    await configure(page, { justify: 'center' });
    const { now, max } = await aria(page, 'files');
    const from = await settledBox(seam(page, 'files'));
    const grip = centerOf(from);
    const start = grip.x - (await settledBox(zone(page))).x;
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 500, grip.y, { steps: 20 });
    await page.mouse.up();
    await expect
      .poll(async () => (await seamX(page, 'files')) - start)
      .toBeCloseTo(max - now, -0.5);
  });

  test('a locked pane keeps its width, and the seam that resizes it is not offered', async ({
    page,
  }) => {
    await configure(page, {});
    await page.getByTestId('lock-docs').check();
    await expect(page.locator('[data-node="reach-docs"]')).toContainText('(locked)');
    // The seam after docs resizes docs; the others give and take around it.
    await expect(seam(page, 'docs')).toHaveCount(0);
    const docs = await width(page, 'docs').getAttribute('data-width');
    for (const after of ['files', 'editor']) {
      for (const [key, end] of [
        ['End', 'max'],
        ['Home', 'min'],
      ] as const) {
        const before = await aria(page, after);
        const from = await seamX(page, after);
        await seam(page, after).focus();
        await page.keyboard.press(key);
        await expect
          .poll(async () => (await seamX(page, after)) - from)
          .toBeCloseTo(before[end] - before.now, -0.5);
        await expect(width(page, 'docs')).toHaveAttribute('data-width', docs!);
      }
    }
  });
});
