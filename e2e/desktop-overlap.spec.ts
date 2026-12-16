import { expect, type Page, test } from '@playwright/test';
import { boxOf, dragMouse, openStory, settledBox } from './fixtures.js';

const STORY = 'desktop-overlap--drop-on-top';

/** The middle of the area where Back's and Front's pane strips overlap. */
async function overlap(page: Page): Promise<{ x: number; y: number }> {
  const body = (id: string) => page.locator(`[data-node="${id}"] .fit-strip-body`);
  const a = await boxOf(body('back'));
  const b = await boxOf(body('front'));
  const x0 = Math.max(a.x, b.x);
  const x1 = Math.min(a.x + a.w, b.x + b.w);
  const y0 = Math.max(a.y, b.y);
  const y1 = Math.min(a.y + a.h, b.y + b.h);
  expect(x1 - x0).toBeGreaterThan(40);
  expect(y1 - y0).toBeGreaterThan(40);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

async function dropPane(page: Page, pane: string): Promise<void> {
  const from = await settledBox(page.locator(`[data-node="${pane}"]`));
  await dragMouse(page, { x: from.x + from.w / 2, y: from.y + from.h / 2 }, await overlap(page));
}

const windowOf = (page: Page, pane: string) =>
  page.evaluate(
    (id) =>
      document
        .querySelector(`[data-node="${id}"]`)
        ?.parentElement?.closest('[data-node]')
        ?.getAttribute('data-node'),
    pane,
  );

test('a pane dropped where two windows overlap joins the one drawn on top', async ({ page }) => {
  await openStory(page, STORY);
  // Front was registered after Back, so it starts on top.
  await dropPane(page, 'one');
  await expect.poll(() => windowOf(page, 'one')).toBe('front');

  // Raising Back puts it on top, and the same drop now goes to it.
  await page.locator('[data-node="back"] .desktop-window__bar').click();
  await dropPane(page, 'two');
  await expect.poll(() => windowOf(page, 'two')).toBe('back');
});
