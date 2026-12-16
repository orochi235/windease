import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'strip--steps';
const CELL = 12;
const ROW = 60 * CELL + 5;

const pane = (page: Page, name: string) => page.locator(`[data-node="step-${name}"]`);
const seam = (page: Page, after: string) =>
  page.locator(`[data-affordance-hit="resize-x-step-${after}"]`);

async function widths(page: Page): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const name of ['shell', 'editor', 'logs']) {
    out[name] = Math.round((await settledBox(pane(page, name))).w);
  }
  return out;
}

test.describe('strip step', () => {
  test('sizes panes in whole cells and gives the last fill pane the remainder', async ({
    page,
  }) => {
    await openStory(page, STORY);
    expect(await widths(page)).toEqual({ shell: 240, editor: 240, logs: 245 });
    await expect(pane(page, 'shell').locator('[data-cols]')).toHaveText('20 cols');
    await expect(pane(page, 'editor').locator('[data-cols]')).toHaveText('20 cols');
    await expect(pane(page, 'logs').locator('[data-cols]')).toHaveText('20 cols + 5px');
  });

  test('a seam drag lands on a whole cell near the pointer', async ({ page }) => {
    await openStory(page, STORY);
    const grip = centerOf(await settledBox(seam(page, 'shell')));
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 41, grip.y, { steps: 20 });
    await page.mouse.up();

    await expect
      .poll(async () => Math.abs(Math.round((await boxOf(pane(page, 'shell'))).w) - 281))
      .toBeLessThanOrEqual(CELL / 2);
    const w = await widths(page);
    expect(w.shell! % CELL).toBe(0);
    expect(w.shell! + w.editor!).toBe(480);
    expect(w.logs).toBe(245);
    expect(w.shell! + w.editor! + w.logs!).toBe(ROW);
  });

  test('an arrow press moves the seam one cell', async ({ page }) => {
    await openStory(page, STORY);
    await seam(page, 'shell').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await widths(page)).shell).toBe(252);
    await expect(seam(page, 'shell')).toHaveAttribute('aria-valuenow', '252');
    await expect(pane(page, 'shell').locator('[data-cols]')).toHaveAttribute('data-cols', '21');
  });

  test('reports the spare pixels separately from whole cells', async ({ page }) => {
    await openStory(page, STORY);
    await seam(page, 'editor').press('ArrowRight');
    await expect(pane(page, 'logs').locator('[data-cols]')).toHaveText('19 cols + 5px');
  });
});
