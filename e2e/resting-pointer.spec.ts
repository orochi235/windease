import { expect, type Page, test } from '@playwright/test';
import { centerOf, expectStill, openStory, pageQuiet, settledBox } from './fixtures.js';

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

/** Let the last gesture finish drawing, then watch the whole page and expect no change to it. */
async function expectNothingChanges(page: Page) {
  await pageQuiet(page);
  await page.evaluate(() => {
    const changes = { count: 0 };
    Object.assign(window, { rpChanges: changes });
    const watch = new MutationObserver((records) => {
      changes.count += records.length;
    });
    watch.observe(document.body, { subtree: true, attributes: true, childList: true });
  });
  const count = () =>
    page.evaluate(() => (window as unknown as { rpChanges: { count: number } }).rpChanges.count);
  await expectStill(page, count, 0);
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
    // Each gap takes under a second to pass, less than a poll's default wait.
    const often = { intervals: [100], timeout: 10_000 };
    await expect.poll(() => over(page).textContent(), often).toBe('green');
    await expect.poll(() => over(page).textContent(), often).toBe('nothing');
    await page.keyboard.press('Escape');
    await expect(over(page)).toHaveText('no drag');
    await page.mouse.up();
  });

  test('keeps one answer while nothing moves', async ({ page }) => {
    await openStory(page, STORY);
    await restInGap(page);
    await slideBelt(page, -120);
    await expect(over(page)).toHaveText('green');
    await expectNothingChanges(page);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test('settles on one answer as the preview it left slides back', async ({ page }) => {
    await openStory(page, 'tab-stack--stack-on-drop');
    const from = centerOf(await settledBox(parcel(page, 'editor')));
    const middle = await settledBox(page.locator('[data-node="preview"]'));
    const last = await settledBox(page.locator('[data-node="console"]'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    // Past the last pane's middle previews an insertion, which displaces the
    // middle pane. The next point is in its middle, where a drop stacks.
    await page.mouse.move(last.x + last.w * 0.775, last.y + last.h * 0.3, { steps: 6 });
    await page.waitForTimeout(400);
    await page.mouse.move(middle.x + middle.w * 0.685, middle.y + middle.h * 0.34, { steps: 2 });
    await page.waitForTimeout(400);
    await expectNothingChanges(page);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  // Each view is drawn by a transform on the shelf, and `at` is where Yankee's
  // lower right falls on screen in it, as fractions of its box.
  for (const { view, transform, at } of [
    { view: 'plain', transform: 'none', at: { x: 0.8, y: 0.85 } },
    { view: 'scaled', transform: 'scale(0.8)', at: { x: 0.8, y: 0.85 } },
    { view: 'flipped', transform: 'rotate(180deg)', at: { x: 0.2, y: 0.15 } },
  ]) {
    test(`keeps a ${view} shelf's offer when its preview slides a crate under the pointer`, async ({
      page,
    }) => {
      await openStory(page, 'resting-pointer--displaced-crate');
      await page.addStyleTag({ content: `.rp-shelf { transform: ${transform}; }` });
      const crate = page.locator('[data-node="crate"]').first();
      const yankee = await settledBox(page.locator('[data-node="yankee"]'));
      const home = await settledBox(crate);
      const from = centerOf(await settledBox(parcel(page, 'alpha')));
      const rest = { x: yankee.x + yankee.w * at.x, y: yankee.y + yankee.h * at.y };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(rest.x, rest.y, { steps: 6 });
      await page.waitForTimeout(400);
      await expect(over(page)).toHaveText('shelf');
      // The third row has put the crate under the pointer.
      const moved = await settledBox(crate);
      expect(rest.x).toBeGreaterThan(moved.x);
      expect(rest.x).toBeLessThan(moved.x + moved.w);
      expect(rest.y).toBeGreaterThan(moved.y);
      expect(rest.y).toBeLessThan(moved.y + moved.h);
      await expectNothingChanges(page);

      // Where the crate belongs is still the crate, though the preview draws the parcel there.
      const belongs = centerOf(home);
      await page.mouse.move(belongs.x, belongs.y, { steps: 2 });
      await expect(over(page)).toHaveText('crate');
      await page.waitForTimeout(400);
      await expectNothingChanges(page);

      await page.mouse.move(rest.x, rest.y, { steps: 2 });
      await expect(over(page)).toHaveText('shelf');
      await page.mouse.up();
      await expect(over(page)).toHaveText('no drag');
      await expect(crate.locator('[data-node="alpha"]')).toHaveCount(0);
      await expect(page.locator('.rp-shelf [data-node="alpha"]')).toBeVisible();
    });
  }
});

test('the blue bin enters a narrow track at the end of the swing', async ({ page }) => {
  await page.setViewportSize({ width: 250, height: 800 });
  await openStory(page, STORY);
  const track = page.locator('.rp-track');
  await track.locator('.rp-belt').evaluate((belt) => {
    for (const animation of belt.getAnimations()) {
      animation.pause();
      animation.currentTime = 7000;
    }
  });
  const { x, w } = await settledBox(track);
  const blue = await settledBox(track.locator('.rp-bin--blue'));
  expect(blue.x).toBeLessThan(x + w);
  expect(blue.x + blue.w).toBeGreaterThan(x);
});
