import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, expectStill, openStory, settledBox } from './fixtures.js';

/**
 * `acceptPolicy` overrides the strategy's own answer, and the only place that
 * decision is observable end to end is a real pointer drag: it runs on every
 * `pointermove`, and what it returns decides whether the release commits.
 */

const STORY = 'policies--accept--widening-the-cap';

const handle = (page: Page, id: string) => page.locator(`[data-windease-drag-handle="${id}"]`);
const frame = (page: Page, zone: string) => page.locator(`[data-testid="frame-${zone}"]`);

/** A zone's `childOrder`, from the story's readout, order-insensitive: this
 *  spec is about whether the drop landed, not which seam it chose. */
async function childIds(page: Page, zone: string): Promise<string[]> {
  const text = (await page.locator(`[data-testid="order-${zone}"]`).textContent()) ?? '';
  return text === '(empty)' ? [] : text.split(',').sort();
}

/**
 * Drag `sourceId` onto the middle of `zoneId`, asserting the hover verdict
 * before the release — without it a "nothing moved" assertion would also pass
 * for a gesture that never reached the target.
 */
async function dragInto(
  page: Page,
  sourceId: string,
  zoneId: string,
  verdict: string,
  whileHovering?: () => Promise<void>,
) {
  const from = centerOf(await settledBox(handle(page, sourceId)));
  const to = centerOf(await settledBox(page.locator(`[data-testid="${zoneId}"]`)));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 14 });
  await expect(frame(page, zoneId)).toHaveClass(new RegExp(`ap-frame--${verdict}`));
  await expect(
    frame(page, zoneId).getByText(verdict === 'accept' ? 'Accepts' : 'Refuses', { exact: true }),
  ).toBeVisible();
  await whileHovering?.();
  await page.mouse.up();
}

test.describe('acceptPolicy', () => {
  test('a lenient zone takes a drop its strategy would refuse', async ({ page }) => {
    await openStory(page, STORY);
    expect(await childIds(page, 'zone-lenient')).toEqual(['lenient-1']);

    // First drop: the zone has room, so it lands and both panes re-lay out.
    await dragInto(page, 'strict-1', 'zone-lenient', 'accept');
    await expect.poll(() => childIds(page, 'zone-lenient')).toEqual(['lenient-1', 'strict-1']);
    await expect.poll(() => childIds(page, 'zone-strict')).toEqual(['strict-2']);
    await expect(page.locator('[data-testid="withheld-zone-lenient"]')).toBeHidden();

    // Second drop: past the cap, so only `acceptPolicy` lets it in — and strip
    // still places `maxItems` and reports the rest, which the story names.
    await dragInto(page, 'strict-2', 'zone-lenient', 'accept', async () => {
      await expect(page.getByTestId('withheld-zone-lenient')).toContainText('Drop preview');
      expect(await childIds(page, 'zone-lenient')).toHaveLength(2);
    });
    await expect
      .poll(() => childIds(page, 'zone-lenient'))
      .toEqual(['lenient-1', 'strict-1', 'strict-2']);
    await expect(page.locator('[data-testid="withheld-zone-lenient"]')).toBeVisible();
    await expect(page.getByTestId('withheld-zone-lenient')).not.toContainText('Drop preview');
  });

  test('the banner names an incoming pane that would itself be withheld', async ({ page }) => {
    await openStory(page, STORY);
    await dragInto(page, 'strict-1', 'zone-lenient', 'accept');
    await expect.poll(() => childIds(page, 'zone-lenient')).toHaveLength(2);

    const from = centerOf(await settledBox(handle(page, 'strict-2')));
    const zone = await settledBox(page.getByTestId('zone-lenient'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(zone.x + zone.w / 2, zone.y + zone.h - 4, { steps: 14 });
    await expect(page.getByTestId('withheld-zone-lenient')).toHaveText(
      'Drop preview: withheld by maxItems: Bravo',
    );
    await page.mouse.up();
    await expect(page.getByTestId('withheld-zone-lenient')).toHaveText(
      'withheld by maxItems: Bravo',
    );
  });

  test('keeps the cross-zone targets on screen at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 740 });
    await openStory(page, `${STORY}&mode=preview`);
    for (const id of ['zone-strict', 'zone-lenient', 'zone-refusing']) {
      await expect(frame(page, id)).toBeInViewport({ ratio: 1 });
    }
    await dragInto(page, 'strict-1', 'zone-lenient', 'accept');
    await expect.poll(() => childIds(page, 'zone-lenient')).toEqual(['lenient-1', 'strict-1']);
  });

  test('a strict zone still refuses at its cap', async ({ page }) => {
    await openStory(page, STORY);
    const before = await settledBox(page.locator('[data-node="lenient-1"]'));

    await dragInto(page, 'lenient-1', 'zone-strict', 'reject');

    await expect.poll(() => childIds(page, 'zone-strict')).toEqual(['strict-1', 'strict-2']);
    await expect.poll(() => childIds(page, 'zone-lenient')).toEqual(['lenient-1']);
    await expectStill(page, () => boxOf(page.locator('[data-node="lenient-1"]')), before);
  });

  test('a fourth item hands the answer back to the strategy', async ({ page }) => {
    await openStory(page, STORY);

    // Fill Lenient to the three `acceptPolicy` allows: one seeded, two dropped.
    await dragInto(page, 'strict-1', 'zone-lenient', 'accept');
    await expect.poll(() => childIds(page, 'zone-lenient')).toHaveLength(2);
    await dragInto(page, 'strict-2', 'zone-lenient', 'accept');
    await expect.poll(() => childIds(page, 'zone-lenient')).toHaveLength(3);

    // `acceptPolicy` returns undefined past three, so `maxItems: 2` decides again.
    await dragInto(page, 'refusing-1', 'zone-lenient', 'reject');

    await expect
      .poll(() => childIds(page, 'zone-lenient'))
      .toEqual(['lenient-1', 'strict-1', 'strict-2']);
    await expect.poll(() => childIds(page, 'zone-refusing')).toEqual(['refusing-1']);
  });

  test('a false answer refuses a drop the strategy has room for', async ({ page }) => {
    await openStory(page, STORY);
    // One pane under a cap of two: `strip.canAccept` would take this drop.
    expect(await childIds(page, 'zone-refusing')).toEqual(['refusing-1']);

    await dragInto(page, 'strict-1', 'zone-refusing', 'reject');

    await expect.poll(() => childIds(page, 'zone-refusing')).toEqual(['refusing-1']);
    await expect.poll(() => childIds(page, 'zone-strict')).toEqual(['strict-1', 'strict-2']);
  });
});

test.describe('config.accepts', () => {
  const RULES = 'policies--accept--rules-in-config';

  test('kinds takes a listed kind and refuses another', async ({ page }) => {
    await openStory(page, RULES);

    await dragInto(page, 'source-2', 'zone-kinds', 'reject');
    await expect.poll(() => childIds(page, 'zone-kinds')).toEqual(['kinds-1']);

    await dragInto(page, 'source-1', 'zone-kinds', 'accept');
    await expect.poll(() => childIds(page, 'zone-kinds')).toEqual(['kinds-1', 'source-1']);
    await expect.poll(() => childIds(page, 'zone-source')).toEqual(['source-2']);
  });

  test('max refuses a drop from outside but lets the zone reorder', async ({ page }) => {
    await openStory(page, RULES);

    await dragInto(page, 'source-1', 'zone-capped', 'reject');
    await expect.poll(() => childIds(page, 'zone-capped')).toEqual(['capped-1', 'capped-2']);
    await expect.poll(() => childIds(page, 'zone-source')).toEqual(['source-1', 'source-2']);

    await dragInto(page, 'capped-1', 'zone-capped', 'accept');
    await expect.poll(() => childIds(page, 'zone-capped')).toEqual(['capped-1', 'capped-2']);
  });

  test('false refuses every drop', async ({ page }) => {
    await openStory(page, RULES);

    await dragInto(page, 'source-1', 'zone-closed', 'reject');
    await expect.poll(() => childIds(page, 'zone-closed')).toEqual(['closed-1']);
    await expect.poll(() => childIds(page, 'zone-source')).toEqual(['source-1', 'source-2']);
  });
});
