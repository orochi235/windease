import { expect, type Page, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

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

/** The seam's place along the row: the right edge of the pane before it. A seam's own hit box
 *  can be sliced when it meets another, which would move its center. */
const seamX = async (page: Page, after: string) => {
  const box = await settledBox(page.locator(`[data-node="reach-${after}"]`));
  return box.x + box.w;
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

test.describe('strip seam reach', () => {
  for (const config of CONFIGS) {
    const name = Object.entries(config)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
    test(`Home and End land every seam on its limits (${name || 'defaults'})`, async ({ page }) => {
      await configure(page, config);
      for (const after of SEAMS) {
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
    });
  }

  test('a drag past a seam’s limit stops on it', async ({ page }) => {
    await configure(page, { justify: 'center' });
    const { now, max } = await aria(page, 'files');
    const from = await settledBox(seam(page, 'files'));
    const grip = centerOf(from);
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 500, grip.y, { steps: 20 });
    await page.mouse.up();
    await expect
      .poll(async () => (await seamX(page, 'files')) - grip.x)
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
