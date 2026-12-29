import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { boxOf, openStory } from './fixtures.js';

const STORY = 'declarative-container--sibling-order';
const BOOKS = ['atlas', 'botany', 'chess'];

/** The panes left to right, as drawn. */
async function drawn(page: Page): Promise<string[]> {
  const panes = await Promise.all(
    BOOKS.map(async (id) => ({ id, x: (await boxOf(page.locator(`[data-node="${id}"]`))).x })),
  );
  return panes.sort((a, b) => a.x - b.x).map(({ id }) => id);
}

const button = (page: Page, name: string) => page.getByRole('button', { name });

test('the store follows the declared order', async ({ page }) => {
  await openStory(page, STORY);
  await button(page, 'Reverse JSX').click();
  await expect(page.getByText('store order: [chess, botany, atlas]')).toBeVisible();
  await expect.poll(() => drawn(page)).toEqual(['chess', 'botany', 'atlas']);
});

test('a user arrangement is drawn and survives a render', async ({ page }) => {
  await openStory(page, STORY);
  const atlas = page.locator('[data-node="atlas"]');
  await expect(atlas).toHaveAccessibleName('atlas');
  await page.getByLabel('User arranges').check();
  await button(page, 'Move first to end').click();
  await expect.poll(() => drawn(page)).toEqual(['botany', 'chess', 'atlas']);
  await button(page, 'Reverse JSX').click();
  await expect(page.getByText('store order: [botany, chess, atlas]')).toBeVisible();
  expect(await drawn(page)).toEqual(['botany', 'chess', 'atlas']);

  await page.locator('[data-node="botany"]').click();
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => drawn(page)).toEqual(['chess', 'botany', 'atlas']);
  await expect(atlas).toHaveAccessibleName('atlas');
});

test('arrow keys move between panes, and hiding the container hides them', async ({ page }) => {
  await openStory(page, STORY);
  await page.locator('[data-node="atlas"]').click();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-node="botany"]')).toBeFocused();
  await button(page, 'Hide shelf').click();
  await expect(page.locator('[data-node="botany"]')).toBeHidden();
  await button(page, 'Show shelf').click();
  await expect(page.locator('[data-node="botany"]')).toBeVisible();
});
