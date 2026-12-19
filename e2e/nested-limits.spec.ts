import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const pane = (page: Page, id: string) => page.locator(`[data-node="limits-${id}"]`).first();
const seam = (page: Page) => page.locator('[data-affordance-hit="resize-x-limits-group"]');

async function dragSeamLeft(page: Page, by: number): Promise<void> {
  const grip = centerOf(await settledBox(seam(page)));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x - by, grip.y, { steps: 15 });
  await page.mouse.up();
}
const width = async (page: Page, id: string) => Math.round((await boxOf(pane(page, id))).w);

test.describe('nested limits', () => {
  test('an outer seam stops where the panes inside the group do', async ({ page }) => {
    await openStory(page, 'strip--nested-limits');
    await expect(seam(page)).toHaveAttribute('aria-valuemin', '265');
    await dragSeamLeft(page, 380);
    await expect.poll(() => width(page, 'group')).toBe(265);
    expect(await width(page, 'code')).toBe(160);
    expect(await width(page, 'docs')).toBe(100);
  });

  test('lowering a minimum inside lets the outer seam go further', async ({ page }) => {
    await openStory(page, 'strip--nested-limits');
    await page.getByRole('slider').fill('40');
    await expect(seam(page)).toHaveAttribute('aria-valuemin', '145');
    await dragSeamLeft(page, 400);
    await expect.poll(() => width(page, 'group')).toBe(145);
  });

  test('Home takes the seam to the same stop', async ({ page }) => {
    await openStory(page, 'strip--nested-limits');
    await seam(page).focus();
    await page.keyboard.press('Home');
    await expect.poll(() => width(page, 'group')).toBe(265);
  });
});
