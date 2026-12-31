import { expect, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

/**
 * Browser coverage for the capability stories. Each of these is a gesture the
 * unit tests can only approximate: jsdom has no ResizeObserver, no scrolling
 * box and no real pointer, which is most of what these features are made of.
 */

const orders = (page: import('@playwright/test').Page) =>
  page.locator('.cap-readout').allInnerTexts();

test.describe('keyboard move', () => {
  const STORY = 'keyboard-move--move-with-shift-arrow';

  test('shift+arrow reorders within a group', async ({ page }) => {
    await openStory(page, STORY);
    const before = await orders(page);
    await page.locator('[data-node="alpha"]').click();
    await page.keyboard.press('Shift+ArrowDown');
    await expect.poll(async () => (await orders(page))[0]).not.toBe(before[0]);
  });

  test('shift+arrow reparents across groups', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="bravo"]').click();
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(async () => (await orders(page))[1]).toContain('bravo');
  });

  test('the keyboard move demo can reset an emptied destination group', async ({ page }) => {
    await openStory(page, STORY);
    for (const id of ['delta', 'echo']) {
      await page.locator(`[data-node="${id}"]`).click();
      await page.keyboard.press('Shift+ArrowLeft');
    }
    await expect.poll(async () => (await orders(page))[1]).toBe('right: []');
    const reset = page.getByRole('button', { name: 'Reset layout' });
    await reset.press('Enter');
    await expect(reset).toBeFocused();
    await expect.poll(async () => (await orders(page))[1]).toBe('right: [delta, echo]');
    await page.locator('[data-node="bravo"]').click();
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(async () => (await orders(page))[1]).toContain('bravo');
  });

  test('a move-locked pane refuses without throwing', async ({ page }) => {
    await openStory(page, STORY);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.locator('[data-node="charlie"]').click();
    const before = await orders(page);
    await page.keyboard.press('Shift+ArrowUp');
    await expectStill(page, () => orders(page), before);
    expect(errors).toEqual([]);
  });
});

test.describe('flow mode', () => {
  const STORY = 'flow-mode--flow-versus-placed';

  test('CSS arranges the panes, and the strategy takes back over when untoggled', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const pane = page.locator('[data-node="alpha"]');
    const inFlow = await settledBox(pane);
    await page.locator('[data-testid="flow-toggle"]').uncheck();
    await expect.poll(async () => Math.round((await boxOf(pane)).h)).not.toBe(Math.round(inFlow.h));
  });

  test('a flow pane carries no inline positioning', async ({ page }) => {
    await openStory(page, STORY);
    const style = await page.locator('[data-node="alpha"]').getAttribute('style');
    expect(style ?? '').not.toContain('position: absolute');
  });

  test('the mode toggle keeps keyboard focus across both modes', async ({ page }) => {
    await openStory(page, STORY);
    const toggle = page.getByTestId('flow-toggle');
    await toggle.press('Space');
    await expect(toggle).not.toBeChecked();
    await expect(toggle).toBeFocused();
    await toggle.press('Space');
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeFocused();
  });

  test('CSS panes wrap inside a narrowed stage', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await openStory(page, STORY);
    const stage = page.locator('.cap-stage--flow-demo');
    await expect.poll(async () => (await boxOf(stage)).w).toBeLessThanOrEqual(320);
    const first = await settledBox(page.locator('[data-node="alpha"]'));
    const last = await settledBox(page.locator('[data-node="echo"]'));
    expect(last.x).toBe(first.x);
    expect(last.y).toBeGreaterThan(first.y);
    const zone = await settledBox(page.locator('.cap-flow-grid'));
    expect(last.y + last.h).toBeLessThanOrEqual(zone.y + zone.h);
  });

  test('reorders by vertical position when CSS makes one column', async ({ page }) => {
    await page.setViewportSize({ width: 270, height: 900 });
    await openStory(page, `${STORY}&mode=preview`);
    const echo = await settledBox(page.locator('[data-node="echo"]'));
    const charlie = await settledBox(page.locator('[data-node="charlie"]'));
    expect(echo.x).toBe(charlie.x);
    expect(echo.y).toBeGreaterThan(charlie.y);
    await dragMouse(page, centerOf(echo), {
      x: charlie.x + charlie.w / 4,
      y: charlie.y + charlie.h * 0.8,
    });
    await expect
      .poll(() =>
        page
          .locator('.cap-flow-grid [data-node]')
          .evaluateAll((panes) => panes.map((pane) => pane.getAttribute('data-node'))),
      )
      .toEqual(['alpha', 'bravo', 'charlie', 'echo', 'delta']);
  });
});

test.describe('flow mode on a preset', () => {
  const STORY = 'flow-mode--preset-flow-column';

  const focused = (page: import('@playwright/test').Page) =>
    page.evaluate(
      () => document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? null,
    );

  // The column is a <Panel> that both hosts a container and renders in flow, so
  // it has no placements to publish and has to measure its children instead.
  // Without that they carry no geometry and the resolver cannot score them.
  test('an arrow key moves down a flow preset column', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="fp-a"]').click();
    await expect.poll(() => focused(page)).toBe('fp-a');

    await page.keyboard.press('ArrowDown');

    await expect.poll(() => focused(page)).toBe('fp-b');
  });

  test('an arrow key crosses from the flow column to the placed sibling', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="fp-a"]').click();
    await expect.poll(() => focused(page)).toBe('fp-a');

    await page.keyboard.press('ArrowRight');

    await expect.poll(() => focused(page)).toBe('fp-right');
  });

  test('JSX-owned flow order leaves sibling Shift-arrow rearrangement inactive', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const first = page.locator('[data-node="fp-a"]');
    await first.focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => focused(page)).toBe('fp-b');
    await first.focus();
    expect(
      await first.evaluate((el) =>
        el.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
          }),
        ),
      ),
    ).toBe(true);
  });
});

const flowZonePanes = (page: import('@playwright/test').Page) =>
  page.locator('[data-node-container="flow-reorder-zone"] [data-node]');

const flowZoneOrder = (page: import('@playwright/test').Page) =>
  flowZonePanes(page).evaluateAll((elements) =>
    elements
      .map(
        (element) =>
          [element.getBoundingClientRect().left, element.getAttribute('data-node')] as const,
      )
      .sort(([a], [b]) => a - b)
      .map(([, id]) => id),
  );

for (const story of ['reorder-flow-zone', 'reorder-declarative-container']) {
  test(`${story} reorders what CSS draws and can reorder it again`, async ({ page }) => {
    await openStory(page, `flow-mode--${story}`);
    const xyOrder = () => flowZoneOrder(page);
    const pane = (id: string) => page.locator(`[data-node="${id}"]`);
    await expect.poll(xyOrder).toEqual(['first', 'second', 'third']);

    const end = await settledBox(pane('third'));
    await dragMouse(page, centerOf(await settledBox(pane('first'))), {
      x: end.x + end.w * 0.75,
      y: end.y + end.h / 2,
    });
    await expect.poll(xyOrder).toEqual(['second', 'third', 'first']);

    const second = await settledBox(pane('second'));
    await dragMouse(page, centerOf(await settledBox(pane('third'))), {
      x: second.x + second.w * 0.75,
      y: second.y + second.h / 2,
    });
    await expect.poll(xyOrder).toEqual(['second', 'third', 'first']);

    await dragMouse(page, centerOf(await settledBox(pane('third'))), {
      x: second.x + second.w * 0.25,
      y: second.y + second.h / 2,
    });
    await expect.poll(xyOrder).toEqual(['third', 'second', 'first']);
    expect(
      await flowZonePanes(page).evaluateAll((elements) =>
        elements.map((el) => el.getAttribute('data-node')),
      ),
    ).toEqual(['first', 'second', 'third']);
  });
}

test('repeated focus raises preserve the CSS-grid slots of flow presets', async ({ page }) => {
  await openStory(page, 'flow-mode--reorder-flow-zone');
  await page.getByLabel('Raise focused panes').check();
  await expect.poll(() => flowZoneOrder(page)).toEqual(['first', 'second', 'third']);

  for (const id of ['first', 'second', 'first']) {
    const pane = page.locator(`[data-node="${id}"]`);
    await pane.focus();
    await expect(pane).toHaveCSS('z-index', '2');
    await expect(page.getByRole('status').filter({ hasText: id })).toHaveText(id);
    await expect.poll(() => flowZoneOrder(page)).toEqual(['first', 'second', 'third']);
  }
});

test('a flow Zone drop beside a raised pane reorders what CSS draws', async ({ page }) => {
  await openStory(page, 'flow-mode--reorder-flow-zone');
  await page.getByLabel('Raise focused panes').check();
  const pane = (id: string) => page.locator(`[data-node="${id}"]`);
  await expect.poll(() => flowZoneOrder(page)).toEqual(['first', 'second', 'third']);

  await pane('second').focus();
  await expect(pane('second')).toHaveCSS('z-index', '2');
  const second = await settledBox(pane('second'));
  await dragMouse(page, centerOf(await settledBox(pane('third'))), {
    x: second.x + second.w * 0.25,
    y: second.y + second.h / 2,
  });
  await expect.poll(() => flowZoneOrder(page)).toEqual(['first', 'third', 'second']);

  await pane('first').focus();
  await expect(pane('first')).toHaveCSS('z-index', '2');
  const last = await settledBox(pane('second'));
  await dragMouse(page, centerOf(await settledBox(pane('first'))), {
    x: last.x + last.w * 0.75,
    y: last.y + last.h / 2,
  });
  await expect.poll(() => flowZoneOrder(page)).toEqual(['third', 'second', 'first']);
});

test.describe('grid overflowMode', () => {
  const STORY = 'scrolling--grid-overflow-modes';
  const gridBox = (page: import('@playwright/test').Page) =>
    boxOf(page.locator('[data-node-container="grid"]'));

  test('scroll grows the box past its viewport', async ({ page }) => {
    await openStory(page, STORY);
    const squeezed = (await settledBox(page.locator('[data-node-container="grid"]'))).h;
    await page.locator('[data-testid="mode-scroll"]').check();
    await expect.poll(async () => (await gridBox(page)).h).toBeGreaterThan(squeezed);
  });

  test('unplaced drops the cells that do not fit', async ({ page }) => {
    await openStory(page, STORY);
    const all = await page.locator('.cap-pane').count();
    await page.locator('[data-testid="mode-unplaced"]').check();
    await expect.poll(() => page.locator('.cap-pane').count()).toBeLessThan(all);
  });
});

test.describe('scrolling containers', () => {
  const SCROLLER = '.cap-scroller';

  test('zoomed-out desktops stop scrolling at the rendered content edge', async ({ page }) => {
    await openStory(page, 'scrolling--zoomed-out-overflow');
    for (const [desktop, pane] of [
      ['store-desktop', 'store-window'],
      ['preset-desktop', 'preset-window'],
    ] as const) {
      const scroller = page.getByTestId(desktop);
      const windowPane = scroller.locator(`[data-node="${pane}"]`);
      await expect(windowPane).toBeVisible();
      await expect.poll(() => scroller.evaluate((el) => el.scrollWidth)).toBe(400);
      await scroller.evaluate((el) => {
        el.scrollLeft = el.scrollWidth;
      });
      await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(100);
      const frame = await settledBox(scroller);
      await expect
        .poll(async () => {
          const content = await boxOf(windowPane);
          return content.x + content.w;
        })
        .toBeCloseTo(frame.x + frame.w, 0);
    }
  });

  test('a window past the left edge of a zoomed-out desktop leaves the rest in place', async ({
    page,
  }) => {
    await openStory(page, 'scrolling--zoomed-out-overflow');
    for (const [index, id] of ['store-desktop', 'preset-desktop'].entries()) {
      const scroller = page.getByTestId(id);
      const read = () =>
        scroller.evaluate((el, desktop) => {
          const box = el.querySelector(`[data-node-container="${desktop}"]`)!;
          const origin = box.getBoundingClientRect().left - el.getBoundingClientRect().left;
          return { range: el.scrollWidth, scroll: el.scrollLeft, origin: Math.round(origin) };
        }, id);
      await expect.poll(read).toEqual({ range: 400, scroll: 0, origin: 0 });
      const button = page.getByRole('button').nth(index);
      await button.click();
      // 600 drawn at half size, and the 50 px drawn left of it.
      await expect.poll(read).toEqual({ range: 350, scroll: 50, origin: 0 });
      await button.click();
      await expect.poll(read).toEqual({ range: 400, scroll: 0, origin: 0 });
    }
  });

  test('zoomed scroll ranges follow an authored border and box width', async ({ page }) => {
    await openStory(page, 'scrolling--zoomed-out-overflow');
    const desktopBox = '.windease-zone[data-node-container$="-desktop"]';
    const border = await page.addStyleTag({
      content: `${desktopBox} { border-left: 10px solid; }`,
    });
    const scrollers = ['store-desktop', 'preset-desktop'].map((id) => page.getByTestId(id));
    for (const scroller of scrollers) {
      await expect.poll(() => scroller.evaluate((el) => el.scrollWidth)).toBe(405);
    }
    await border.evaluate((tag) => tag.parentNode?.removeChild(tag));
    for (const scroller of scrollers) {
      await scroller.locator(desktopBox).evaluate((el) => {
        (el as HTMLElement).style.width = '1000px';
      });
      await expect.poll(() => scroller.evaluate((el) => el.scrollWidth)).toBe(500);
    }
  });

  test('zoomed boxes keep their CSS margins, flex basis, and responsive order', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await openStory(page, 'scrolling--zoomed-out-overflow');
    const scroller = page.getByTestId('store-desktop');
    const box = scroller.locator('[data-node-container="store-desktop"]');
    await scroller.evaluate((element) => {
      element.style.display = 'flex';
    });
    await page.addStyleTag({
      content: `
        .responsive-scroll-probe {
          direction: rtl;
          margin-right: 24px;
          margin-bottom: 12px;
          flex: 0 0 600px;
          order: 1;
        }
        @media (max-width: 1000px) {
          .responsive-scroll-probe { order: -1; }
        }
      `,
    });
    await box.evaluate((element) => {
      element.classList.add('responsive-scroll-probe');
    });
    await expect(box).toHaveCSS('width', '600px');
    // Half of 600 × 200 is drawn, and the authored margins follow that.
    await expect(box).toHaveCSS('margin-right', '-276px');
    await expect(box).toHaveCSS('margin-bottom', '-88px');
    await expect(box).toHaveCSS('order', '1');
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(box).toHaveCSS('order', '-1');
  });

  /** Press a pane and hold the cursor `inset` px above the scroller's bottom
   *  edge, then wait for the overlay that proves the drag is live. */
  async function holdAbove(page: import('@playwright/test').Page, inset: number) {
    const box = await settledBox(page.locator(SCROLLER));
    const grip = await settledBox(page.locator('[data-node="pane-1"]'));
    await page.mouse.move(grip.x + grip.w / 2, grip.y + 12);
    await page.mouse.down();
    await page.mouse.move(grip.x + grip.w / 2, box.y + box.h - inset, { steps: 12 });
    // Without this a starved drag that never begins is indistinguishable from a
    // ramp that correctly declined to scroll.
    await expect(page.locator('[data-testid="windease-drag-overlay"]')).toBeVisible();
  }

  const scrollTop = (page: import('@playwright/test').Page) =>
    page.locator(SCROLLER).evaluate((el) => el.scrollTop);

  test('dragging to the edge scrolls the container', async ({ page }) => {
    await openStory(page, 'scrolling--drag-to-the-edge-to-scroll');
    // Inside the default 48px margin: the scroll has to continue without
    // further pointer input, which is the half a single dragMouse cannot
    // exercise.
    await holdAbove(page, 36);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(20);
    await page.mouse.up();
  });

  test('maxRate 0 refuses to scroll where the default ramp does', async ({ page }) => {
    await openStory(page, 'scrolling--drag-to-the-edge-to-scroll');
    await page.locator('[data-testid="ramp-off"]').check();

    await holdAbove(page, 3);
    await page.waitForTimeout(1000);

    expect(await scrollTop(page)).toBe(0);
    await page.mouse.up();
  });

  test('the vertical scroller lays out within a wide scrollbar gutter', async ({ page }) => {
    await openStory(page, 'scrolling--drag-to-the-edge-to-scroll');
    await page.addStyleTag({
      content:
        '.cap-scroller { scrollbar-gutter: stable; } .cap-scroller::-webkit-scrollbar { width: 32px; }',
    });
    const scroller = page.locator(SCROLLER);
    await expect.poll(() => scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  });

  test('a wide margin scrolls from a cursor the default ramp ignores', async ({ page }) => {
    await openStory(page, 'scrolling--drag-to-the-edge-to-scroll');
    // 144px above the edge, three times the default margin.
    await holdAbove(page, 144);
    await page.waitForTimeout(1000);
    expect(await scrollTop(page)).toBe(0);
    await page.keyboard.press('Escape');
    await page.mouse.up();

    await page.locator('[data-testid="ramp-eager"]').check();
    await holdAbove(page, 144);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(20);
    await page.mouse.up();
  });

  test('a preset zone scrolls at its edge on the same ramp', async ({ page }) => {
    await openStory(page, 'scrolling--preset-drag-to-the-edge-to-scroll');
    await holdAbove(page, 36);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(20);
    await page.mouse.up();
  });

  test('a preset zone honors maxRate 0', async ({ page }) => {
    await openStory(page, 'scrolling--preset-drag-to-the-edge-to-scroll');
    await page.locator('[data-testid="ramp-off"]').check();

    await holdAbove(page, 3);
    await page.waitForTimeout(1000);

    expect(await scrollTop(page)).toBe(0);
    await page.mouse.up();
  });

  test('keyboard navigation follows neighboring panes after scrolling', async ({ page }) => {
    await openStory(page, 'scrolling--scroll-aware-navigation');
    const pane = page.locator('[data-node="pane-1"]');
    const before = await settledBox(pane);
    await page.locator('.cap-scroller').evaluate((el) => {
      el.scrollTop = 200;
    });
    await expect
      .poll(async () => Math.round((await boxOf(pane)).y))
      .toBeLessThan(Math.round(before.y));
    const fourth = page.locator('[data-node="pane-4"]');
    await fourth.click();
    await fourth.press('ArrowDown');
    await expect(page.locator('[data-node="pane-5"]')).toBeFocused();
  });
});
