import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'strip--fill-pane';
// gap 6 between three panes, padding 6 either side.
const CHROME = 2 * 6 + 2 * 6;

const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const seam = (page: Page, after: string) =>
  page.locator(`[data-affordance-hit="resize-x-${after}"]`);
const saves = (page: Page) => page.getByTestId('fill-saves');

/** A range input can't be `fill`ed; set it the way React hears it. */
async function setWidth(page: Page, w: number): Promise<void> {
  await page.getByTestId('fill-width').evaluate((el, value) => {
    const input = el as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    set?.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, w);
}

async function expectWidth(page: Page, id: string, w: number): Promise<void> {
  await expect
    .poll(async () => Math.abs((await boxOf(pane(page, id))).w - w), { message: `${id} is ${w}` })
    .toBeLessThan(1);
}

test.describe('strip placement.fill', () => {
  test('main fills the row at every width after drags on both sides', async ({ page }) => {
    await openStory(page, STORY);
    await expectWidth(page, 'main', 720 - CHROME - 180 - 160);

    let grip = centerOf(await settledBox(seam(page, 'files')));
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 20, grip.y);
    await page.mouse.move(grip.x + 40, grip.y);
    await expectWidth(page, 'files', 220);
    await expect(saves(page)).toHaveText('0');
    await page.mouse.up();
    await expect(saves(page)).toHaveText('1');
    await expect(page.getByTestId('fill-last')).toHaveText('files 220');

    grip = centerOf(await settledBox(seam(page, 'main')));
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 30, grip.y);
    await page.mouse.up();
    await expect(page.getByTestId('fill-last')).toHaveText('outline 130');

    for (const width of [1100, 600]) {
      await setWidth(page, width);
      await expectWidth(page, 'files', 220);
      await expectWidth(page, 'outline', 130);
      await expectWidth(page, 'main', width - CHROME - 220 - 130);
    }
  });

  test('saves once per key press, and puts a drag Escape cancels back', async ({ page }) => {
    await openStory(page, STORY);
    await seam(page, 'files').focus();
    await page.keyboard.press('ArrowRight');
    await expect(saves(page)).toHaveText('1');
    await expect(page.getByTestId('fill-last')).toHaveText('files 188');

    const grip = centerOf(await settledBox(seam(page, 'files')));
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 30, grip.y);
    await expectWidth(page, 'files', 218);
    await page.keyboard.press('Escape');
    await expectWidth(page, 'files', 188);
    await page.mouse.up();
    await expectWidth(page, 'files', 188);
    await expect(saves(page)).toHaveText('1');
  });
});
