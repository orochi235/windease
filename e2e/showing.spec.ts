import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const focused = (page: Page) => page.getByTestId('focused');
const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`).first();
const title = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);
const dock = (page: Page) => page.getByTestId('group-dock');

async function focusPane(page: Page, id: string): Promise<void> {
  await pane(page, id).focus();
  await expect(focused(page)).toHaveText(id);
}

async function dropCardAfterTabTwo(page: Page) {
  const from = centerOf(await settledBox(title(page, 'card-a')));
  const tab = await settledBox(pane(page, 'tab-two'));
  await dragMouse(page, from, { x: tab.x + tab.w / 2, y: tab.y + tab.h * 0.75 });
  await expect(page.getByTestId('group-board').locator('[data-node="card-a"]')).toHaveCount(0);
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

  test('switching advances from the fallback after closing a tab', async ({ page }) => {
    await focusPane(page, 'tab-one');
    await page.getByRole('button', { name: 'Close focused pane' }).click();
    await dropCardAfterTabTwo(page);
    await expect(pane(page, 'tab-two')).toBeVisible();
    await page.getByRole('button', { name: 'Switch tab' }).click();
    await expect(page.getByTestId('group-tabs').locator('[data-node="card-a"]')).toBeVisible();
  });

  test('switching cycles through all tabs in order', async ({ page }) => {
    const next = page.getByRole('button', { name: 'Switch tab' });
    await next.click();
    await dropCardAfterTabTwo(page);
    const tabs = page.getByTestId('group-tabs');
    for (const id of ['card-a', 'tab-one', 'tab-two']) {
      await next.click();
      await expect(tabs.locator(`[data-node="${id}"]`)).toBeVisible();
    }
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
