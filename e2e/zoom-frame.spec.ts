import { expect, type Page, test } from '@playwright/test';
import { framesRendered, openStory } from './fixtures.js';

/** One zoomed box in its scroller, in the scroller's own pixels with the scroll taken out. */
interface Reading {
  /** The box's CSS size, which no transform changes. */
  css: { w: number; h: number };
  /** Where it is drawn, from the scroller's padding edge. */
  drawn: { left: number; right: number; top: number; bottom: number };
  next: { left: number; top: number };
  range: { w: number; h: number };
  client: { w: number; h: number };
  clips: boolean;
}

const read = (page: Page, id: string): Promise<Reading> =>
  page
    .locator(`[data-zoom-case="${id}"]`)
    .first()
    .evaluate((scroller: HTMLElement) => {
      const box = scroller.querySelector<HTMLElement>('[class*="zoom-case-"]')!;
      const next = scroller.querySelector<HTMLElement>('[data-zoom-next]')!;
      const s = scroller.getBoundingClientRect();
      const outer = s.width / scroller.offsetWidth;
      const x = (v: number) =>
        Math.round((v - s.left) / outer - scroller.clientLeft + scroller.scrollLeft);
      const y = (v: number) =>
        Math.round((v - s.top) / outer - scroller.clientTop + scroller.scrollTop);
      const b = box.getBoundingClientRect();
      const n = next.getBoundingClientRect();
      let clips = false;
      for (let el = box.parentElement; el && el !== scroller; el = el.parentElement) {
        const css = getComputedStyle(el);
        if (css.display !== 'contents' && css.overflowX !== 'visible') clips = true;
      }
      return {
        css: { w: box.offsetWidth, h: box.offsetHeight },
        drawn: { left: x(b.left), right: x(b.right), top: y(b.top), bottom: y(b.bottom) },
        next: { left: x(n.left), top: y(n.top) },
        range: { w: scroller.scrollWidth, h: scroller.scrollHeight },
        client: { w: scroller.clientWidth, h: scroller.clientHeight },
        clips,
      };
    });

async function zoomTo(page: Page, scale: number): Promise<void> {
  await page.getByRole('slider').fill(String(scale));
  await framesRendered(page, 4);
}

const BLOCK = [
  'fill',
  'wide-percent',
  'tall-percent',
  'centered',
  'fixed',
  'padded',
  'max-height',
  'shadow',
  'wrapped',
  'transition',
];
const ITEMS = ['flex', 'grid'];

for (const [mode, args] of [
  ['Container', ''],
  ['Zone', '&arg-preset=true'],
  ['Container in CSS flow', '&arg-flow=true'],
  ['Zone in CSS flow', '&arg-preset=true&arg-flow=true'],
  ['Container inside a scaled page', '&arg-outerPercent=50'],
] as const) {
  test.describe(`a zoomed box in a scroller: ${mode}`, () => {
    for (const id of [...BLOCK, ...ITEMS, 'rtl']) {
      test(`${id}: zooming out shrinks only what is drawn`, async ({ page }) => {
        await openStory(page, `zoom-frame--in-scrollers${args}`);
        const before = await read(page, id);
        // Two steps, so the second measures a box that already holds the first one's margins.
        await zoomTo(page, 0.75);
        await zoomTo(page, 0.5);
        const holds = async () => {
          const after = await read(page, id);
          expect(after.css, 'CSS size').toEqual(before.css);
          expect(after.drawn.top, 'top edge').toBe(before.drawn.top);
          // A line starts at the right there, and so does the scroll range.
          if (id === 'rtl') expect(after.drawn.right, 'right edge').toBe(before.drawn.right);
          else expect(after.drawn.left, 'left edge').toBe(before.drawn.left);
          expect(after.drawn.bottom - after.drawn.top).toBe(Math.round(before.css.h / 2));
          expect(after.clips, 'clips').toBe(false);
          if (id === 'flex') expect(after.next.left, 'next item').toBe(after.drawn.right);
          else expect(after.next.top, 'next sibling').toBe(after.drawn.bottom);
          const pad = id === 'padded' ? 10 : 0;
          const bottom = Math.max(after.drawn.bottom, after.next.top + 10) + pad;
          expect(after.range.h, 'scroll height').toBe(Math.max(after.client.h, bottom));
          if (id !== 'rtl') {
            const right = Math.max(after.drawn.right, after.next.left + 10) + pad;
            expect(after.range.w, 'scroll width').toBeLessThanOrEqual(
              Math.max(after.client.w, right),
            );
            expect(after.range.w, 'scroll width').toBeGreaterThanOrEqual(after.drawn.right);
          }
        };
        await expect(holds).toPass({ timeout: 3000 });
        // Firefox works the scroll range out another way when only something inside moves.
        await page
          .locator(`[data-zoom-case="${id}"] [class*="zoom-case-"] > *`)
          .first()
          .evaluate((el: HTMLElement) => {
            el.style.transition = 'none';
            el.style.top = '-20px';
          });
        await framesRendered(page);
        await expect(holds).toPass({ timeout: 3000 });
        await zoomTo(page, 1);
        await expect.poll(() => read(page, id)).toEqual(before);
      });
    }
  });
}

test('a zoomed flex item follows a sibling that takes more of the line', async ({ page }) => {
  await openStory(page, 'zoom-frame--in-scrollers');
  await zoomTo(page, 0.5);
  const narrow = async (w: number) => {
    await page
      .locator('[data-zoom-case="flex"] [data-zoom-next]')
      .evaluate((el: HTMLElement, width) => {
        el.style.width = `${width}px`;
      }, w);
    // Headless WebKit on Linux runs no rendering update for a style written
    // here until something asks for a frame, so no ResizeObserver reports it.
    await framesRendered(page);
    await expect
      .poll(async () => {
        const { css, drawn, next } = await read(page, 'flex');
        return [css.w, next.left - drawn.right];
      })
      .toEqual([400 - w, 0]);
  };
  await narrow(110);
  await narrow(10);
});

// React writes a changed `margin` style this way. jsdom keeps the old longhands, so it can't test this.
test('an authored margin that changes while zoomed is the one kept', async ({ page }) => {
  await openStory(page, 'zoom-frame--in-scrollers');
  const box = page.locator('.zoom-case-fixed');
  const author = (margin: string) =>
    box.evaluate((el: HTMLElement, value) => {
      el.style.margin = value;
    }, margin);
  await author('10px');
  await zoomTo(page, 0.5);
  const frame = box.locator('..');
  await expect(box).toHaveCSS('margin-bottom', '-400px');
  await expect(frame).toHaveCSS('margin', '10px 0px');
  await author('20px');
  await expect(frame).toHaveCSS('margin', '20px 0px');
  await expect(box).toHaveCSS('margin-bottom', '-400px');
  await zoomTo(page, 1);
  await expect(box).toHaveCSS('margin', '20px');
});

test('switches zoom rendering modes without losing tiles or the scale', async ({ page }) => {
  await openStory(page, 'zoom-frame--in-scrollers');
  await zoomTo(page, 0.75);
  await page.getByTestId('addon-control').click();
  const preset = page.locator('input#preset');
  const fixed = page.locator('[data-zoom-case="fixed"]');
  const tiles = ['a', 'b'].map((id) => fixed.locator(`[data-node="zoom-fixed-${id}"]`).first());
  for (const tile of tiles) await expect(tile).toBeVisible();
  await preset.check();
  await expect(fixed.locator('.windease-zone')).toHaveCount(1);
  for (const tile of tiles) await expect(tile).toBeVisible();
  await preset.uncheck();
  await expect(fixed.locator('.windease-zone')).toHaveCount(0);
  for (const tile of tiles) await expect(tile).toBeVisible();
  await expect(page.locator('input[type="range"]')).toHaveValue('0.75');
});

test('preset chrome matches across the zoom shadow boundary', async ({ page }) => {
  await openStory(page, 'zoom-frame--in-scrollers&arg-preset=true');
  const chrome = (id: string) =>
    page.locator(`[data-zoom-case="${id}"] .windease-zone`).evaluate((zone) => ({
      overflow: getComputedStyle(zone).overflow,
      panels: Array.from(zone.querySelectorAll<HTMLElement>('.windease-panel'), (pane) => ({
        width: pane.offsetWidth,
        height: pane.offsetHeight,
      })),
    }));
  const ordinary = await chrome('wide-percent');
  expect(ordinary.panels).toHaveLength(2);
  await expect.poll(() => chrome('shadow')).toEqual(ordinary);
});

for (const [mode, args] of [
  ['', ''],
  [' in CSS flow', '&arg-flow=true'],
] as const) {
  test(`a zoomed inline container${mode} keeps its neighbor beside the drawn edge`, async ({
    page,
  }) => {
    await openStory(page, `zoom-frame--in-scrollers${args}`);
    const before = await read(page, 'inline');
    expect(before.next.top).toBe(before.drawn.top);
    expect(before.next.left).toBe(before.drawn.right);
    await zoomTo(page, 0.5);
    await expect(async () => {
      const after = await read(page, 'inline');
      expect(after.css).toEqual(before.css);
      expect(after.drawn.top).toBe(before.drawn.top);
      expect(after.next.top).toBe(after.drawn.top);
      expect(after.next.left).toBe(after.drawn.right);
    }).toPass({ timeout: 3000 });
    await zoomTo(page, 1);
    await expect.poll(() => read(page, 'inline')).toEqual(before);
  });
}
