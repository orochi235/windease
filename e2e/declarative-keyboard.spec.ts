import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { boxOf, openStory } from './fixtures.js';

const STORY = 'declarative--keyboard-nav';

function focusedNode(page: Page) {
  return page.evaluate(
    () => document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? null,
  );
}

/** Let a keypress and the focus effect it schedules land before asserting. */
function settleFrames(page: Page) {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

/**
 * Top-to-bottom order of the left column's panes, read off their rendered
 * positions rather than the store — or null while any of them has no box yet.
 *
 * The column is a `<Zone>` with no viewport prop, so it measures itself before
 * it can place anything, and until that lands its panes render in flow at full
 * height. `openStory` cannot wait that out: every preset stamps `data-node`, so
 * the zone above these panes satisfies it on the first paint. Null rather than
 * a throw so a caller can poll for the settled column.
 */
async function leftColumnOrder(page: Page): Promise<string[] | null> {
  const ids = ['kb-a', 'kb-b', 'kb-c'];
  const withTops: Array<{ id: string; top: number }> = [];
  for (const id of ids) {
    const box = await boxOf(page.locator(`[data-node="${id}"]`)).catch(() => null);
    if (!box) return null;
    withTops.push({ id, top: box.y });
  }
  return withTops.sort((a, b) => a.top - b.top).map((e) => e.id);
}

test.describe('preset-built tree', () => {
  // Nothing here uses <Container>: the geometry the resolver scores comes from
  // the Zone and Panel presets reporting their own children.
  test('an arrow key crosses from the Zone column to the Panel column', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="kb-a"]').click();
    await expect.poll(() => focusedNode(page)).toBe('kb-a');

    await page.keyboard.press('ArrowRight');

    // kb-a is the top of three; kb-d is the top of two, so it is the nearer of
    // the right column's panes.
    await expect.poll(() => focusedNode(page)).toBe('kb-d');
  });

  test('an arrow key moves the caret down a column', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="kb-a"]').click();
    await expect.poll(() => focusedNode(page)).toBe('kb-a');

    await page.keyboard.press('ArrowDown');

    await expect.poll(() => focusedNode(page)).toBe('kb-b');
  });

  test('shift+arrow moves the pane itself', async ({ page }) => {
    await openStory(page, STORY);
    await expect.poll(() => leftColumnOrder(page)).toEqual(['kb-a', 'kb-b', 'kb-c']);
    await page.locator('[data-node="kb-a"]').click();
    await expect.poll(() => focusedNode(page)).toBe('kb-a');

    await page.keyboard.press('Shift+ArrowDown');

    await expect.poll(() => leftColumnOrder(page)).toEqual(['kb-b', 'kb-a', 'kb-c']);
    await expect.poll(() => focusedNode(page)).toBe('kb-a');
    await expect(page.locator('.windease-live-region')).toHaveText(
      'Alpha moved to position 2 of 3',
    );
  });

  test('shift+arrow also preserves the order in the promoted Panel', async ({ page }) => {
    await openStory(page, STORY);
    const delta = page.locator('[data-node="kb-d"]');
    const echo = page.locator('[data-node="kb-e"]');
    await delta.click();
    await expect.poll(async () => (await boxOf(delta)).y - (await boxOf(echo)).y).toBeLessThan(0);
    await page.keyboard.press('Shift+ArrowDown');
    await expect
      .poll(async () => (await boxOf(delta)).y - (await boxOf(echo)).y)
      .toBeGreaterThan(0);
    await expect.poll(() => focusedNode(page)).toBe('kb-d');
  });

  test('shift+arrow leaves panes in the column that renders them', async ({ page }) => {
    await openStory(page, STORY);
    const alpha = page.locator('[data-node="kb-a"]');
    await alpha.click();
    await page.keyboard.press('Shift+ArrowRight');
    await settleFrames(page);
    await expect(alpha).toBeVisible();
    expect(await focusedNode(page)).toBe('kb-a');
    expect(await leftColumnOrder(page)).toEqual(['kb-a', 'kb-b', 'kb-c']);
  });

  test('an arrow key at the outer edge is inert', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await openStory(page, STORY);
    await page.locator('[data-node="kb-e"]').click();
    await expect.poll(() => focusedNode(page)).toBe('kb-e');

    await page.keyboard.press('ArrowRight');
    await settleFrames(page);

    expect(await focusedNode(page)).toBe('kb-e');
    expect(errors).toEqual([]);
  });
});
