import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const STORY = 'declarative--drop-intent';

/** Drag `grip-<id>` to a point and release, stepping the move: the hover
 *  hit-test runs on pointermove, and a single jump produces one. */
async function dropAt(
  page: import('@playwright/test').Page,
  gripId: string,
  target: { x: number; y: number },
): Promise<void> {
  const g = await settledBox(page.getByTestId(gripId));
  await page.mouse.move(g.x + g.w / 2, g.y + g.h / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 12 });
  await page.mouse.up();
}

test.describe('a drop on a preset resolves where the cursor is', () => {
  test('the pane body does not start a drag', async ({ page }) => {
    await openStory(page, STORY);
    const body = page.locator('[data-node="charlie"] .dd-pane__body');
    const from = centerOf(await settledBox(body));
    const to = centerOf(await settledBox(page.locator('[data-node="alpha"]')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await expect(page.getByTestId('windease-drag-overlay')).toHaveCount(0);
    await page.mouse.up();
    await expect(page.getByTestId('dd-readout')).toHaveText('shelf:alpha,bravo,charlie');
  });

  test('a drop near a pane’s leading seam inserts there, not at the end', async ({ page }) => {
    await openStory(page, STORY);
    const readout = page.getByTestId('dd-readout');
    await expect(readout).toHaveText('shelf:alpha,bravo,charlie');
    const alpha = await settledBox(page.locator('[data-node="alpha"]'));
    // The left edge of the leftmost pane: index 0. Appending — what a preset
    // did before it had a hit-test — would leave the order unchanged.
    await dropAt(page, 'grip-charlie', { x: alpha.x + 3, y: alpha.y + alpha.h / 2 });
    await expect(readout).toHaveText('shelf:charlie,alpha,bravo');
  });

  test('a drop in the middle of a pane stacks the two into tabs', async ({ page }) => {
    await openStory(page, STORY);
    const alpha = await settledBox(page.locator('[data-node="alpha"]'));
    await dropAt(page, 'grip-charlie', { x: alpha.x + alpha.w / 2, y: alpha.y + alpha.h / 2 });
    await expect(page.getByTestId('dd-readout')).toHaveText(
      /shelf:stack-\d+,bravo stack-\d+:alpha,charlie/,
    );
    // The tabs are the point: a stack whose children cannot be reached is a
    // pane that swallowed another one.
    await expect(page.getByTestId('tab-alpha')).toBeVisible();
    await expect(page.getByTestId('tab-charlie')).toBeVisible();
    const tabs = await settledBox(
      page.getByRole('tablist', { name: 'Stacked panes: Alpha, Charlie' }),
    );
    const body = await settledBox(page.locator('[data-node="charlie"]'));
    expect(body.y - tabs.y).toBeCloseTo(tabs.h, 0);
  });

  test('a stack inside a split renders its tabs and can select them by arrow key', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const alpha = await settledBox(page.locator('[data-node="alpha"]'));
    await dropAt(page, 'grip-charlie', { x: alpha.x + alpha.w / 2, y: alpha.y + 6 });
    await expect(page.getByTestId('dd-readout')).toContainText(/split-\d+:charlie,alpha/);
    // The readout is the store; the split's layout arrives frames later.
    await expect
      .poll(async () => (await boxOf(page.locator('[data-node="alpha"]'))).h)
      .toBeLessThan(alpha.h * 0.75);
    const nested = await settledBox(page.locator('[data-node="alpha"]'));
    await dropAt(page, 'grip-bravo', { x: nested.x + nested.w / 2, y: nested.y + nested.h / 2 });
    const bravo = page.getByTestId('tab-bravo');
    const previous = page.getByTestId('tab-alpha');
    await expect(bravo).toHaveAttribute('aria-selected', 'true');
    await expect(previous).toBeVisible();
    await bravo.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(previous).toBeFocused();
    await expect(previous).toHaveAttribute('aria-selected', 'true');
    const panel = page.getByRole('tabpanel', { name: 'Alpha' });
    await expect(previous).toHaveAttribute('aria-controls', (await panel.getAttribute('id')) ?? '');
    await expect(panel.getByTestId('grip-alpha')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(panel).toBeFocused();
  });

  test('both tabs stay clickable in a narrow stack', async ({ page }) => {
    await openStory(page, STORY);
    const alpha = await settledBox(page.locator('[data-node="alpha"]'));
    await dropAt(page, 'grip-charlie', centerOf(alpha));
    const tabs = page.getByRole('tablist');
    await expect(tabs.getByRole('tab')).toHaveCount(2);
    const seam = await settledBox(page.locator('[data-affordance-hit^="resize-x-stack-"]'));
    const shelf = await settledBox(page.locator('[data-node="shelf"]'));
    await dragMouse(page, centerOf(seam), { x: shelf.x + 56, y: seam.y + seam.h / 2 });
    await expect.poll(async () => (await settledBox(tabs)).w).toBeLessThan(70);

    const first = tabs.getByRole('tab', { name: 'Alpha' });
    await first.click();
    await expect(first).toHaveAttribute('aria-selected', 'true');
    const last = tabs.getByRole('tab', { name: 'Charlie' });
    await last.click();
    await expect(last).toHaveAttribute('aria-selected', 'true');
  });

  test('a drop on a pane’s cross-axis edge splits its slot', async ({ page }) => {
    await openStory(page, STORY);
    const alpha = await settledBox(page.locator('[data-node="alpha"]'));
    // The top band of a pane in a horizontal strip is the cross axis.
    await dropAt(page, 'grip-charlie', { x: alpha.x + alpha.w / 2, y: alpha.y + 6 });
    await expect(page.getByTestId('dd-readout')).toHaveText(
      /shelf:split-\d+,bravo split-\d+:charlie,alpha/,
    );
    // Dropped on the top edge, so it takes the top half.
    await expect
      .poll(async () => {
        const moved = await boxOf(page.locator('[data-node="charlie"]'));
        const target = await boxOf(page.locator('[data-node="alpha"]'));
        return { above: moved.y < target.y, inLine: Math.abs(moved.x - target.x) <= 1 };
      })
      .toEqual({ above: true, inLine: true });
  });
});

test.describe('a custom dropIntent replaces the hit-test', () => {
  const STORY = 'declarative--custom-drop-intent';

  test('a wide pane still stacks, as the shipped resolver would', async ({ page }) => {
    await openStory(page, STORY);
    const bravo = await settledBox(page.locator('[data-node="bravo"]'));
    await dropAt(page, 'grip-alpha', { x: bravo.x + bravo.w / 2, y: bravo.y + bravo.h / 2 });
    await expect(page.getByTestId('dd-readout')).toHaveText(
      /shelf:stack-\d+,charlie stack-\d+:bravo,alpha/,
    );
  });

  test('the sliver refuses the stack and takes an insert instead', async ({ page }) => {
    await openStory(page, STORY);
    const sliver = await settledBox(page.locator('[data-node="charlie"]'));
    expect(Math.round(sliver.w)).toBeLessThan(160);

    // The same gesture, on a pane the rule protects: dead centre, which is
    // nothing but the stack band.
    await dropAt(page, 'grip-alpha', { x: sliver.x + sliver.w / 2, y: sliver.y + sliver.h / 2 });

    await expect(page.getByTestId('dd-readout')).toHaveText(/^shelf:[a-z,]+$/);
    await expect(page.getByTestId('dd-readout')).toHaveText(/alpha/);
  });

  for (const [scale, target, stacks] of [
    [0.5, 'bravo', true],
    [2, 'charlie', false],
  ] as const) {
    test(`stacking uses layout widths at scale ${scale}`, async ({ page }) => {
      await page.setViewportSize({ width: 1600, height: 900 });
      await openStory(page, STORY);
      await page.locator('.dd-frame').evaluate((el, scale) => {
        el.style.transform = `scale(${scale})`;
        el.style.transformOrigin = 'top left';
      }, scale);
      const pane = await settledBox(page.locator(`[data-node="${target}"]`));
      await dropAt(page, 'grip-alpha', { x: pane.x + pane.w / 2, y: pane.y + pane.h / 2 });
      await expect(page.getByTestId('dd-readout')).toHaveText(
        stacks ? /stack-\d+:bravo,alpha/ : /^shelf:[a-z,]+$/,
      );
    });
  }

  test('the sliver uses its rendered neighbors after a reorder', async ({ page }) => {
    await openStory(page, STORY);
    const readout = page.getByTestId('dd-readout');
    const bravo = await settledBox(page.locator('[data-node="bravo"]'));
    await dropAt(page, 'grip-charlie', { x: bravo.x + 3, y: bravo.y + bravo.h / 2 });
    await expect(readout).toHaveText('shelf:alpha,charlie,bravo');

    const sliver = await settledBox(page.locator('[data-node="charlie"]'));
    await dropAt(page, 'grip-alpha', { x: sliver.x + sliver.w * 0.4, y: sliver.y + sliver.h / 2 });
    await expect(readout).toHaveText('shelf:alpha,charlie,bravo');
  });
});

/**
 * The shelf is a `<Zone>`, so its preview is the preset path: the same
 * `LayoutPreview` a `<Container>` builds, aimed by the preset that resolved the
 * intent. jsdom has no layout to displace, so the displacement only means
 * anything here.
 */
test.describe('a preset shows the drop before it commits', () => {
  const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;

  /** Press on a pane's header and hold the cursor inside `ontoId`, without
   *  releasing. */
  async function dragOver(
    page: Page,
    sourceId: string,
    ontoId: string,
    fx: number,
    fy: number,
  ): Promise<void> {
    const grip = await settledBox(page.getByTestId(`grip-${sourceId}`));
    const box = await settledBox(pane(page, ontoId));
    const to = { x: box.x + box.w * fx, y: box.y + box.h * fy };
    await page.mouse.move(grip.x + grip.w / 2, grip.y + grip.h / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.move(to.x, to.y, { steps: 2 });
  }

  test('the pane a split would take shrinks to the half it will get', async ({ page }) => {
    await openStory(page, STORY);
    const before = await settledBox(pane(page, 'alpha'));
    await dragOver(page, 'charlie', 'alpha', 0.5, 0.08);

    await expect(page.locator('.windease-split-preview')).toBeVisible();
    await expect
      .poll(async () => (await boxOf(pane(page, 'alpha'))).h)
      .toBeLessThan(before.h * 0.6);
    // Bottom half, because the drop lands on the start edge.
    await expect
      .poll(async () => (await boxOf(pane(page, 'alpha'))).y)
      .toBeGreaterThan(before.y + before.h * 0.4);
    await page.mouse.up();
  });

  test('what the preview showed is what the drop produces', async ({ page }) => {
    await openStory(page, STORY);
    const before = await settledBox(pane(page, 'alpha'));
    await dragOver(page, 'charlie', 'alpha', 0.5, 0.08);
    // The preview has to have arrived before a box that holds still is its box.
    await expect
      .poll(async () => (await boxOf(pane(page, 'alpha'))).h)
      .toBeLessThan(before.h * 0.6);
    const previewed = await settledBox(pane(page, 'alpha'));
    await page.mouse.up();
    await expect(page.getByTestId('dd-readout')).toContainText(/split-\d+:charlie,alpha/);

    const committed = await settledBox(pane(page, 'alpha'));
    expect(near(committed.x, previewed.x)).toBe(true);
    expect(near(committed.y, previewed.y)).toBe(true);
    expect(near(committed.w, previewed.w)).toBe(true);
    expect(near(committed.h, previewed.h)).toBe(true);
  });

  test('the row opens the gap an insert would leave', async ({ page }) => {
    await openStory(page, STORY);
    const before = await settledBox(pane(page, 'alpha'));
    // The leading seam of the leftmost pane: charlie would head the row.
    await dragOver(page, 'charlie', 'alpha', 0.03, 0.5);

    await expect
      .poll(async () => (await boxOf(pane(page, 'alpha'))).x)
      .toBeGreaterThan(before.x + 20);
    await page.mouse.up();
  });

  test("'element' shades the half without shrinking the pane", async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('mode-element').check();
    const before = await settledBox(pane(page, 'alpha'));
    await dragOver(page, 'charlie', 'alpha', 0.5, 0.08);

    await expect(page.locator('.windease-split-preview')).toBeVisible();
    expect(near((await settledBox(pane(page, 'alpha'))).h, before.h)).toBe(true);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });

  test("'none' draws nothing, and the drop still splits", async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('mode-none').check();
    const before = await settledBox(pane(page, 'alpha'));
    await dragOver(page, 'charlie', 'alpha', 0.5, 0.08);

    await expect(page.locator('.windease-split-preview')).toHaveCount(0);
    expect(near((await settledBox(pane(page, 'alpha'))).h, before.h)).toBe(true);
    // The mode suppresses the drawing, not the drop.
    await page.mouse.up();
    await expect(page.getByTestId('dd-readout')).toContainText(/split-\d+:charlie,alpha/);
  });
});

test('mixed children share their initial numeric order and keep a drop after a render', async ({
  page,
}) => {
  await openStory(page, 'declarative--mixed-provenance');
  const pane = (id: string) => page.locator(`[data-node="${id}"]`);
  const from = await settledBox(pane('jsx-b'));
  const next = await settledBox(pane('imp-2'));
  expect(next.y).toBeCloseTo(from.y, 0);
  expect(next.x).toBeGreaterThan(from.x);
  const bottom = await settledBox(pane('imp-1'));
  expect(bottom.y).toBeGreaterThan(from.y);
  await dragMouse(page, centerOf(from), {
    x: bottom.x + bottom.w / 2,
    y: bottom.y + bottom.h * 0.8,
  });
  await expect.poll(async () => (await boxOf(pane('jsx-b'))).y).toBeGreaterThan(from.y);
  await page.getByRole('button', { name: '+ imperative panel' }).click();
  await expect.poll(async () => (await boxOf(pane('jsx-b'))).y).toBeGreaterThan(from.y);
});

test('the mixed provenance control immediately restores the JSX title', async ({ page }) => {
  await openStory(page, 'declarative--mixed-provenance');
  const pane = page.locator('[data-node="jsx-b"]');
  await expect(pane).toHaveAccessibleName('jsx-b');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'setMeta(jsx-b) (should revert)' }).click();
  await expect(pane).toHaveAccessibleName('jsx-b');
});
