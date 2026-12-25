import { expect, type Page, test } from '@playwright/test';
import { centerOf, expectStill, openStory, settledBox } from './fixtures.js';

const STORY = 'resting-pointer--moving-targets';

const over = (page: Page) => page.getByTestId('rp-over');
const parcel = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);

/** Slide the belt from a stylesheet, which no DOM observer on the bins reports. */
const slideBelt = (page: Page, x: number) =>
  page.evaluate((px) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`.rp-belt { transform: translateX(${px}px) !important; }`);
    document.adoptedStyleSheets = [sheet];
  }, x);

/** Drag Alpha off its tray and rest where the gap after the red bin is. */
async function restInGap(page: Page) {
  await page.getByLabel('Run the belt').uncheck();
  const red = await settledBox(page.locator('.rp-bin--red'));
  const from = centerOf(await settledBox(parcel(page, 'alpha')));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(red.x + red.w + 20, red.y + red.h - 40, { steps: 8 });
  await expect(over(page)).toHaveText('nothing');
}

test.describe('a resting pointer', () => {
  test('takes the bin that slides under it, and drops there', async ({ page }) => {
    await openStory(page, STORY);
    await restInGap(page);
    await slideBelt(page, -120);
    await expect(over(page)).toHaveText('green');
    await slideBelt(page, 120);
    await expect(over(page)).toHaveText('red');
    await slideBelt(page, -120);
    await expect(over(page)).toHaveText('green');
    await page.mouse.up();
    await expect(page.locator('.rp-bin--green [data-node="alpha"]')).toBeVisible();
    await expect(over(page)).toHaveText('no drag');
  });

  test('follows bins carried by a CSS animation', async ({ page }) => {
    await openStory(page, STORY);
    await restInGap(page);
    await page.evaluate(() => {
      document.querySelector('.rp-belt')?.classList.add('rp-belt--running');
    });
    await expect(over(page)).toHaveText('green', { timeout: 10_000 });
    await expect(over(page)).toHaveText('nothing', { timeout: 10_000 });
    await page.keyboard.press('Escape');
    await expect(over(page)).toHaveText('no drag');
    await page.mouse.up();
  });

  test('keeps one answer while nothing moves', async ({ page }) => {
    await openStory(page, STORY);
    await restInGap(page);
    await slideBelt(page, -120);
    await expect(over(page)).toHaveText('green');
    await page.evaluate(() => {
      const changes = { count: 0 };
      Object.assign(window, { rpChanges: changes });
      const watch = new MutationObserver((records) => {
        changes.count += records.length;
      });
      watch.observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    await expectStill(
      page,
      () =>
        page.evaluate(
          () => (window as unknown as { rpChanges: { count: number } }).rpChanges.count,
        ),
      0,
    );
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });
});
