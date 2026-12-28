import { expect, type Page, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

/**
 * Tab-stacking is a drop *intent* gesture: where in a pane the cursor lands
 * decides whether the drop inserts or restructures. jsdom has no layout to
 * hit-test against, so the band geometry only means anything here.
 */

const STORY = 'tab-stack--stack-on-drop';

const readout = (page: Page) => page.locator('[data-testid="ts-readout"]');
const handle = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);
const pane = (page: Page, id: string) => page.locator(`[data-testid="pane-${id}"]`);

/** Drag `sourceId` to a point inside `ontoId`, at `frac` across its width. */
async function dragOnto(page: Page, sourceId: string, ontoId: string, frac: number) {
  const from = centerOf(await settledBox(handle(page, sourceId)));
  const box = await settledBox(pane(page, ontoId).locator('xpath=ancestor::*[@data-node][1]'));
  const to = { x: box.x + box.w * frac, y: box.y + box.h / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x, to.y, { steps: 2 });
  await page.mouse.up();
}

test.describe('tab stacking', () => {
  test('a drop in the middle of a pane stacks the two', async ({ page }) => {
    await openStory(page, STORY);
    await expect(readout(page)).toHaveText('editor preview console');

    await dragOnto(page, 'editor', 'preview', 0.5);

    await expect(readout(page)).toHaveText(/\[preview editor\] console/);
    await expect(page.locator('[data-testid^="stack-"]')).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Pane tabs' })).toBeVisible();
    await expect(page.locator('[data-testid="tab-preview"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-editor"]')).toBeVisible();
  });

  test('only the active tab renders a body', async ({ page }) => {
    await openStory(page, STORY);
    await dragOnto(page, 'editor', 'preview', 0.5);

    // The drop activates what was dropped.
    await expect(page.locator('[data-testid="tab-editor"]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(pane(page, 'editor')).toBeVisible();
    await expect(pane(page, 'preview')).toHaveCount(0);

    await page.locator('[data-testid="tab-preview"]').click();
    await expect(pane(page, 'preview')).toBeVisible();
    await expect(pane(page, 'editor')).toHaveCount(0);
  });

  test('arrow keys move between tabs', async ({ page }) => {
    await openStory(page, STORY);
    await dragOnto(page, 'editor', 'preview', 0.5);

    await page.locator('[data-testid="tab-editor"]').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('[data-testid="tab-preview"]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  test('dragging the last tab out dissolves the stack', async ({ page }) => {
    await openStory(page, STORY);
    await dragOnto(page, 'editor', 'preview', 0.5);
    await expect(readout(page)).toHaveText(/\[preview editor\] console/);

    // Out of the stack and onto the far edge of console.
    await dragOnto(page, 'editor', 'console', 0.95);

    await expect(page.locator('[data-testid^="stack-"]')).toHaveCount(0);
    await expect(readout(page)).toHaveText('preview console editor');
  });

  test('a drop near a pane edge still inserts, and stacks nothing', async ({ page }) => {
    await openStory(page, STORY);

    await dragOnto(page, 'console', 'editor', 0.05);

    await expect(page.locator('[data-testid^="stack-"]')).toHaveCount(0);
    await expect(readout(page)).toHaveText('console editor preview');
  });
});

test.describe('stack config show and fallback', () => {
  const SHOW = 'tab-stack--show-and-fallback';
  const active = (page: Page) => page.locator('[data-testid="ts-active"]');

  /** Drag `sourceId` by its header into the middle of the stack's body. */
  async function dragIntoStack(page: Page, sourceId: string) {
    const from = centerOf(await settledBox(handle(page, sourceId)));
    const to = centerOf(await settledBox(page.locator('[data-testid="stack-docs"]')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.move(to.x, to.y, { steps: 2 });
    await page.mouse.up();
  }

  test('a pane dropped into the stack becomes the tab on show', async ({ page }) => {
    await openStory(page, SHOW);
    await expect(active(page)).toHaveText('license');

    await dragIntoStack(page, 'notes');

    await expect(page.locator('[data-testid="tab-notes"]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(active(page)).toHaveText('notes');
    await expect(pane(page, 'notes')).toBeVisible();
    await expect(pane(page, 'license')).toHaveCount(0);
  });

  test('pictures the incoming Notes tab and keeps the real tabs operable during preview', async ({
    page,
  }) => {
    await openStory(page, SHOW);
    const from = centerOf(await settledBox(handle(page, 'notes')));
    const to = centerOf(await settledBox(page.getByTestId('stack-docs')));
    const tabs = page.getByRole('tablist', { name: 'Docs tabs' });
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(tabs.getByTestId('tab-incoming')).toHaveText('Notes');
    await expect(active(page)).toHaveText('notes');
    await expect(page.getByTestId('ts-configured')).toHaveText('license');
    await expect(tabs.getByRole('tab')).toHaveCount(3);
    await expect(tabs.getByRole('tab', { name: 'LICENSE', selected: true })).toHaveAttribute(
      'tabindex',
      '0',
    );
    await page.mouse.up();
    await expect(tabs.getByTestId('tab-incoming')).toHaveCount(0);
    await expect(tabs.getByRole('tab', { name: 'Notes', selected: true })).toBeVisible();
  });

  test('moves keyboard focus to the empty status when the final tab is hidden', async ({
    page,
  }) => {
    await openStory(page, SHOW);
    const hide = page.getByTestId('hide-active');
    for (let i = 0; i < 3; i++) await hide.press('Enter');
    await expect(page.getByText('No visible tabs')).toBeFocused();
    await expect(active(page)).toHaveText('none');
  });

  test('moves focus off Hide when a click on Close removes the final tab', async ({ page }) => {
    await openStory(page, SHOW);
    const hide = page.getByTestId('hide-active');
    for (let i = 0; i < 2; i++) await hide.press('Enter');
    await expect(hide).toBeFocused();
    // Safari's click on a button selects it without focusing it.
    await page.getByTestId('close-active').dispatchEvent('click');
    await expect(page.getByText('No visible tabs')).toBeFocused();
  });

  // license is active, between readme and changelog.
  for (const [fallback, next] of [
    ['next', 'changelog'],
    ['prev', 'readme'],
    ['first', 'readme'],
  ] as const) {
    test(`fallback: '${fallback}' shows ${next} when the active tab closes`, async ({ page }) => {
      await openStory(page, `${SHOW}&arg-fallback=${fallback}`);
      await expect(active(page)).toHaveText('license');

      await page.getByTestId('close-active').click();

      await expect(page.locator(`[data-testid="tab-${next}"]`)).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(pane(page, next)).toBeVisible();
      await expect(page.getByTestId('ts-configured')).toHaveText(
        fallback === 'first' ? 'unset' : next,
      );
    });
  }

  test("fallback: 'recent' goes back through the tabs you were on", async ({ page }) => {
    await openStory(page, `${SHOW}&arg-fallback=recent`);
    await page.getByTestId('tab-readme').click();
    await page.getByTestId('tab-changelog').click();
    await expect(active(page)).toHaveText('changelog');
    await page.getByTestId('close-active').click();
    await expect(active(page)).toHaveText('readme');
    await page.getByTestId('close-active').click();
    await expect(active(page)).toHaveText('license');
  });

  test("fallback: 'next' moves off a hidden tab too", async ({ page }) => {
    await openStory(page, `${SHOW}&arg-fallback=next`);
    await page.getByTestId('hide-active').click();
    await expect(active(page)).toHaveText('changelog');
    await expect(pane(page, 'changelog')).toBeVisible();
    await expect(page.getByTestId('tab-license')).toHaveCount(0);
    await page.getByTestId('tab-changelog').press('ArrowLeft');
    await expect(active(page)).toHaveText('readme');
    await expect(page.getByTestId('close-active')).toHaveText('Close readme');
    await expect(
      page.getByRole('tabpanel', { name: 'README' }).getByTestId('pane-readme'),
    ).toBeVisible();
  });
});

test('changing the fallback control steers the next departure and keeps the tabs', async ({
  page,
}) => {
  await openStory(page, 'tab-stack--show-and-fallback');
  const active = page.getByTestId('ts-active');
  await expect(active).toHaveText('license');
  await page.getByTestId('tab-changelog').click();
  await page.getByTestId('addon-control').click();
  await page.locator('input[name="fallback"][value="prev"]').check();
  await page.getByRole('button', { name: 'Close modal' }).click();
  await expect(page.getByText("fallback: 'prev'")).toBeVisible();
  await expect(active).toHaveText('changelog');
  await page.getByTestId('tab-license').click();
  await page.getByTestId('close-active').click();
  await expect(active).toHaveText('readme');
});

test.describe('tabs and side', () => {
  const SIDED = 'tab-stack--tabs-and-side';
  for (const [side, key] of [
    ['top', 'ArrowRight'],
    ['left', 'ArrowDown'],
  ] as const) {
    test(`moves tab focus on the ${side} side`, async ({ page }) => {
      await openStory(page, `${SIDED}&arg-tabs=strip&arg-side=${side}`);
      const editor = page.getByTestId('tab-editor');
      const preview = page.getByTestId('tab-preview');
      await expect(page.getByRole('tablist', { name: 'Stack panes' })).toBeVisible();
      await expect(preview).not.toHaveAttribute('aria-controls');
      await expect(preview).toHaveAttribute('tabindex', '-1');
      await editor.press(key);
      await expect(preview).toBeFocused();
      await expect(preview).toHaveAttribute('tabindex', '0');
      const panel = page.getByRole('tabpanel', { name: 'Preview' });
      await expect(panel).toBeVisible();
      const panelId = await panel.getAttribute('id');
      expect(panelId).toBeTruthy();
      await expect(preview).toHaveAttribute('aria-controls', panelId!);
    });
  }

  test('arrows move from the focused tab after a click that moved no focus', async ({ page }) => {
    await openStory(page, `${SIDED}&arg-tabs=strip`);
    const preview = page.getByTestId('tab-preview');
    await page.getByTestId('tab-editor').focus();
    // Safari's click on a button selects it without focusing it.
    await page.getByTestId('tab-console').dispatchEvent('click');
    await expect(page.getByTestId('tab-console')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(preview).toBeFocused();
    await expect(preview).toHaveAttribute('aria-selected', 'true');
  });

  for (const side of ['top', 'bottom']) {
    test(`preserves usable pane space when the ${side} stack reaches capacity`, async ({
      page,
    }) => {
      await openStory(page, `${SIDED}&arg-side=${side}`);
      const add = page.getByTestId('add-pane');
      for (let i = 0; i < 4; i++) await add.press('Enter');
      const tabs = page.getByTestId('ts-band').getByRole('tab');
      await expect(tabs).toHaveCount(7);
      await expect(add).toBeDisabled();
      // A natively disabled button loses the keyboard's place.
      await expect(add).not.toHaveAttribute('disabled');
      await expect(add).toBeFocused();
      await tabs.last().click();
      const panel = await settledBox(page.getByRole('tabpanel'));
      const text = await settledBox(page.getByText('The body sits beside the band'));
      expect(text.y + text.h).toBeLessThanOrEqual(panel.y + panel.h);
    });
  }
  test('reserves title and body width in a full side-docked stack', async ({ page }) => {
    await openStory(page, `${SIDED}&arg-side=left`);
    const add = page.getByTestId('add-pane');
    for (let i = 0; i < 18; i++) await add.click();
    await expect(add).toBeDisabled();
    const panel = await settledBox(page.getByRole('tabpanel'));
    expect(panel.w).toBeGreaterThan(110);
  });
});
