import { expect, test } from '@playwright/test';
import { openStory } from './fixtures.js';

test('workspace measurement for a skewed square with one seam extent', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openStory(page, 'workspace--roots-in-the-hosts-layout');
  const seam = page.locator('[data-affordance-hit="workspace-seam-ws%2Dside-ws%2Dmain"]');
  const readout = page.getByTestId('ws-size-ws-side');
  await seam.focus();
  await page.keyboard.press('ArrowRight');
  await expect(readout).toHaveText('w 208');
  await page.addStyleTag({
    content: `
    .ws-side {
      transform: skewX(45deg);
      align-self: start;
      height: auto;
      min-height: 0;
      min-width: 0;
      padding: 0;
      border: 0;
      aspect-ratio: 1;
    }
    .ws-side > * { display: none !important; }
  `,
  });
  await expect
    .poll(
      async () => {
        if (errors.length) return errors[0];
        return page.locator('.ws-side').evaluate((el) => getComputedStyle(el).width);
      },
      { timeout: 4000 },
    )
    .toBe('104px');
  await expect(readout).toHaveText('w 208');
});

test('skewed workspace wrapping settles below the stored extent after a cap changes', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openStory(page, 'workspace--roots-in-the-hosts-layout');
  const seam = page.locator('[data-affordance-hit="workspace-seam-ws%2Dside-ws%2Dmain"]');
  const sidebar = page.locator('.ws-side');
  const readout = page.getByTestId('ws-size-ws-side');
  await seam.focus();
  await page.keyboard.press('ArrowRight');
  await expect(readout).toHaveText('w 208');
  await page.addStyleTag({
    content: `
    .ws-side { transform: skewX(45deg); align-self: start; height: auto; min-width: 0; }
    .ws-side > * { display: none !important; }
    .ws-side::before {
      display: block;
      font: 12px/14px monospace;
      overflow-wrap: anywhere;
      content: 'One line can become three lines as the measured pane shrinks.';
    }
  `,
  });
  const projected = () => sidebar.evaluate((el) => el.getBoundingClientRect().width);
  await expect.poll(projected).toBeLessThanOrEqual(208.02);
  const settled = await projected();
  expect(settled).toBeGreaterThan(150);
  const cap = await page.addStyleTag({ content: '.ws-side { max-width: 110px; }' });
  await expect.poll(projected).toBeLessThan(settled);
  await cap.evaluate((el) => el.parentNode?.removeChild(el));
  await expect.poll(projected).toBeCloseTo(settled);
  await expect(readout).toHaveText('w 208');
  expect(errors).toEqual([]);
});

test('a skewed workspace root settles even if its cross extent exceeds the request', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openStory(page, 'workspace--roots-in-the-hosts-layout');
  const seam = page.locator('[data-affordance-hit="workspace-seam-ws%2Dside-ws%2Dmain"]');
  const readout = page.getByTestId('ws-size-ws-side');
  await seam.focus();
  await page.keyboard.press('ArrowRight');
  await expect(readout).toHaveText('w 208');
  await page.addStyleTag({
    content: `
    .ws-side { transform: skewX(45deg); align-self: start; height: auto; min-height: 240px; min-width: 0; }
    .ws-side > * { display: none !important; }
  `,
  });
  await expect
    .poll(() => page.locator('.ws-side').evaluate((el) => getComputedStyle(el).width))
    .toBe('0px');
  await page.addStyleTag({
    content: `
      .ws-side::before {
        display: block;
        font: 12px/14px monospace;
        overflow-wrap: anywhere;
        content: '${'Wrapping can keep the requested footprint out of reach. '.repeat(30)}';
      }
    `,
  });
  await expect
    .poll(() => page.locator('.ws-side').evaluate((el) => el.getBoundingClientRect().height))
    .toBeGreaterThan(500);
  await expect(readout).toHaveText('w 208');
  expect(errors).toEqual([]);
});
