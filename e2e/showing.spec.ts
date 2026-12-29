import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const focused = (page: Page) => page.getByTestId('focused');
const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`).first();
const title = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);
const dock = (page: Page) => page.getByTestId('group-dock');

async function focusPane(page: Page, id: string): Promise<void> {
  await pane(page, id).focus();
  await expect(focused(page)).toHaveText(id);
}

test.describe('one answer to what is showing', () => {
  test.beforeEach(({ page }) => openStory(page, 'showing--stack-pages-and-dock'));

  test('the keys, a close, and a drag agree across a stack, pages, and a dock', async ({
    page,
  }) => {
    await focusPane(page, 'tab-one');
    await page.keyboard.press('ArrowRight');
    await expect(focused(page)).toHaveText(/^card-[ab]$/);
    await focusPane(page, 'card-a');
    await page.keyboard.press('ArrowRight');
    await expect(focused(page)).toHaveText('card-a');

    // The dock is too narrow to enter, and still takes a drop.
    await expect.poll(async () => (await boxOf(dock(page))).w).toBeLessThan(40);
    const from = centerOf(await settledBox(title(page, 'card-b')));
    const to = centerOf(await settledBox(dock(page)));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 15 });
    await page.mouse.up();
    await expect(dock(page).locator('[data-node="card-b"]')).toBeVisible();

    // Opened, it can be entered.
    await focusPane(page, 'card-a');
    await page.keyboard.press('ArrowRight');
    await expect(focused(page)).toHaveText('card-b');

    // Its last pane closes it, and one on screen takes over.
    await page.getByRole('button', { name: 'Close focused pane' }).click();
    await expect(focused(page)).toHaveText(/^(tab-one|card-a)$/);
    await expect.poll(async () => (await boxOf(dock(page))).w).toBeLessThan(40);
  });

  test('panes with different titles have distinct accessible names', async ({ page }) => {
    await expect(pane(page, 'tab-one')).toHaveAccessibleName('tab-one');
    await expect(pane(page, 'card-a')).toHaveAccessibleName('card-a');
  });

  test('switching the tab or the page switches what the keys reach', async ({ page }) => {
    await page.getByRole('button', { name: 'Switch tab' }).click();
    await focusPane(page, 'card-a');
    await page.keyboard.press('ArrowLeft');
    await expect(focused(page)).toHaveText('tab-two');

    const dot = centerOf(await settledBox(page.getByTestId('dot-1')));
    await page.mouse.click(dot.x, dot.y);
    await expect(pane(page, 'card-c')).toBeVisible();
    await focusPane(page, 'tab-two');
    await page.keyboard.press('ArrowRight');
    await expect(focused(page)).toHaveText('card-c');
  });
});

test('the tab stop leaves a pane a container query hides', async ({ page }) => {
  await openStory(page, 'showing--hidden-by-container-query');
  await expect(pane(page, 'roomy')).toHaveAttribute('tabindex', '0');
  await page.getByTestId('neighbour').hover();
  await expect(pane(page, 'roomy')).toBeHidden();
  await expect(pane(page, 'always')).toHaveAttribute('tabindex', '0');
  await page.mouse.move(5, 700);
  await expect(pane(page, 'roomy')).toHaveAttribute('tabindex', '0');
});
