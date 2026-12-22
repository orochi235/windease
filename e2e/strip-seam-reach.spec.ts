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

const seamX = async (page: Page, after: string) => centerOf(await settledBox(seam(page, after))).x;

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

  test('the seams beside a locked pane advertise no travel that would resize it', async ({
    page,
  }) => {
    await configure(page, { resizeMode: 'neighbor' });
    await page.getByTestId('lock-docs').check();
    const docs = await width(page, 'docs').getAttribute('data-width');
    for (const after of ['editor', 'docs']) {
      await expect
        .poll(async () => {
          const { now, min, max } = await aria(page, after);
          return [min - now, max - now];
        })
        .toEqual([0, 0]);
      await seam(page, after).focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Home');
    }
    await expect(width(page, 'docs')).toHaveAttribute('data-width', docs!);
  });
});
