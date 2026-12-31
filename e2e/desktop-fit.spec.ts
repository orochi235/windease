import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

const FIT = 'desktop--fit';

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);

/** Rendered child order inside a container, left to right on screen. */
function orderOnScreen(page: Page, containerId: string) {
  return page.evaluate((id) => {
    const box = document.querySelector(`[data-node-container="${id}"]`);
    const kids = [...(box?.children ?? [])].filter((e) => e.hasAttribute('data-node'));
    return kids
      .map((e) => ({ id: e.getAttribute('data-node'), x: e.getBoundingClientRect().x }))
      .sort((a, b) => a.x - b.x)
      .map((e) => e.id);
  }, containerId);
}

test.describe('a desktop fitted into a smaller frame', () => {
  test('keeps a title bar reachable after dragging below the clipped frame', async ({ page }) => {
    await openStory(page, FIT);
    const notes = node(page, 'fit-notes');
    const frame = await settledBox(page.getByTestId('fit-frame'));
    const bar = notes.locator('.desktop-window__bar');
    const start = await settledBox(bar);
    const startPoint = { x: start.x + 30, y: start.y + start.h / 2 };
    await dragMouse(page, startPoint, { x: startPoint.x, y: frame.y + frame.h + 80 });
    const clamped = await settledBox(bar);
    expect(clamped.y + clamped.h).toBeLessThanOrEqual(frame.y + frame.h + 1);

    const recover = { x: clamped.x + 30, y: clamped.y + clamped.h / 2 };
    await dragMouse(page, recover, { x: recover.x, y: recover.y - 60 });
    await expect.poll(async () => (await boxOf(bar)).y).toBeLessThan(clamped.y - 40);
  });

  test('the 1024px design is drawn at the frame width', async ({ page }) => {
    await openStory(page, FIT);
    const desk = await settledBox(page.locator('[data-node-container="fit-desktop"]'));
    const frame = await settledBox(page.getByTestId('fit-frame'));
    // The frame's 1px border sits outside the fitted area.
    expect(desk.w).toBeCloseTo(frame.w - 2, 0);
    expect((await settledBox(node(page, 'fit-notes'))).w).toBeCloseTo(160, 0);
  });

  test('dragging a window 100 screen px moves it 100 screen px', async ({ page }) => {
    await openStory(page, FIT);
    const before = await settledBox(node(page, 'fit-notes'));
    const from = { x: before.x + 40, y: before.y + 6 };
    await dragMouse(page, from, { x: from.x + 100, y: from.y + 60 });
    const notes = () => boxOf(node(page, 'fit-notes'));
    await expect.poll(async () => (await notes()).x - before.x).toBeCloseTo(100, 0);
    await expect.poll(async () => (await notes()).y - before.y).toBeCloseTo(60, 0);
  });

  test('a strip seam inside the scaled desktop follows the pointer', async ({ page }) => {
    await openStory(page, FIT);
    const seam = page.locator('[data-affordance-hit="resize-x-pane-1"]');
    const before = centerOf(await settledBox(seam));
    const pane = await settledBox(node(page, 'pane-1'));
    await dragMouse(page, before, { x: before.x + 60, y: before.y });
    await expect.poll(async () => centerOf(await boxOf(seam)).x - before.x).toBeCloseTo(60, 0);
    await expect
      .poll(async () => (await boxOf(node(page, 'pane-1'))).w - pane.w)
      .toBeCloseTo(60, 0);
  });

  test('pan zoom keeps a scrolled anchor, stays usable, and waits for held resizes', async ({
    page,
  }) => {
    await openStory(page, `${FIT}&arg-fit=pan&arg-frameWidth=256`);
    const frame = page.getByTestId('fit-frame');
    const notes = node(page, 'fit-notes');
    const seam = page.locator('[data-affordance-hit="resize-x-pane-1"]');
    await seam.focus();
    const before = await settledBox(notes);
    const cursor = centerOf(await settledBox(seam));
    const scroll = await frame.evaluate((el) => el.scrollLeft);
    expect(scroll).toBeGreaterThan(0);

    const zoom = (deltaY: number) =>
      frame.dispatchEvent('wheel', {
        ctrlKey: true,
        deltaY,
        clientX: cursor.x,
        clientY: cursor.y,
      });
    await page.mouse.move(cursor.x, cursor.y);
    await page.mouse.down();
    await zoom(-200);
    await expectStill(page, () => boxOf(notes), before);
    await page.mouse.up();

    await zoom(1400);
    await expect.poll(async () => (await boxOf(notes)).w).toBeCloseTo(80, 0);
    const after = await settledBox(notes);
    const afterScroll = await frame.evaluate((el) => el.scrollLeft);
    expect(after.x + afterScroll).toBeCloseTo(cursor.x + scroll + (before.x - cursor.x) / 2, 0);
  });

  test('pan zoom follows the lifetime of a pane reorder and a captured seam', async ({ page }) => {
    await openStory(page, `${FIT}&arg-fit=pan`);
    const frame = page.getByTestId('fit-frame');
    const notes = node(page, 'fit-notes');
    const from = centerOf(await settledBox(node(page, 'pane-1')));
    const to = centerOf(await settledBox(node(page, 'pane-2')));
    const zoom = () =>
      frame.dispatchEvent('wheel', {
        ctrlKey: true,
        deltaY: -40,
        clientX: to.x,
        clientY: to.y,
      });
    const before = await settledBox(notes);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await expect(page.getByTestId('windease-drag-overlay')).toBeVisible();
    await zoom();
    await expectStill(page, () => boxOf(notes), before);
    await page.mouse.up();
    await zoom();
    await expect.poll(async () => (await boxOf(notes)).w).toBeGreaterThan(before.w);

    const seam = page.locator('[data-affordance-hit="resize-x-pane-1"]');
    await seam.evaluate((element) =>
      element.addEventListener(
        'gotpointercapture',
        (event) => {
          if (event instanceof PointerEvent) element.releasePointerCapture(event.pointerId);
        },
        { once: true },
      ),
    );
    const cursor = centerOf(await settledBox(seam));
    await page.mouse.move(cursor.x, cursor.y);
    await page.mouse.down();
    await page.mouse.move(cursor.x + 1, cursor.y);
    const width = (await settledBox(notes)).w;
    await zoom();
    await expect.poll(async () => (await boxOf(notes)).w).toBeGreaterThan(width);
    await page.mouse.up();
  });

  test('a strip seam follows the pointer inside a reflected desktop', async ({ page }) => {
    await openStory(page, FIT);
    await page.getByTestId('fit-frame').evaluate((frame) => {
      frame.style.transform = 'scaleX(-1)';
    });
    const seam = page.locator('[data-affordance-hit="resize-x-pane-1"]');
    const before = centerOf(await settledBox(seam));
    const pane = await settledBox(node(page, 'pane-1'));

    await dragMouse(page, before, { x: before.x + 30, y: before.y });

    await expect.poll(async () => centerOf(await boxOf(seam)).x - before.x).toBeCloseTo(30, 0);
    await expect
      .poll(async () => pane.w - (await boxOf(node(page, 'pane-1'))).w)
      .toBeCloseTo(30, 0);
  });

  test('a pane dropped past the last one lands last', async ({ page }) => {
    await openStory(page, FIT);
    await expect
      .poll(() => orderOnScreen(page, 'fit-strip'))
      .toEqual(['pane-1', 'pane-2', 'pane-3']);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="pane-1"]')));
    const last = await settledBox(node(page, 'pane-3'));
    // The right quarter of the last pane: past its midpoint on screen.
    const target = { x: last.x + last.w * 0.85, y: last.y + last.h / 2 };
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 15 });
    await page.mouse.up();
    await expect
      .poll(() => orderOnScreen(page, 'fit-strip'))
      .toEqual(['pane-2', 'pane-3', 'pane-1']);
  });

  test('a pane stays in its strip when dropped on the unrendered desktop space', async ({
    page,
  }) => {
    await openStory(page, FIT);
    const frame = await settledBox(page.getByTestId('fit-frame'));
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="pane-1"]')));
    await dragMouse(page, handle, { x: frame.x + frame.w - 10, y: frame.y + 15 });
    await expectStill(page, () => orderOnScreen(page, 'fit-strip'), ['pane-1', 'pane-2', 'pane-3']);
    await expect(node(page, 'pane-1')).toBeVisible();
  });

  test('a pane dropped short of the last midpoint lands before it', async ({ page }) => {
    await openStory(page, FIT);
    const handle = centerOf(await settledBox(page.locator('[data-windease-drag-handle="pane-1"]')));
    const last = await settledBox(node(page, 'pane-3'));
    const target = { x: last.x + last.w * 0.2, y: last.y + last.h / 2 };
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 15 });
    await page.mouse.up();
    await expect
      .poll(() => orderOnScreen(page, 'fit-strip'))
      .toEqual(['pane-2', 'pane-1', 'pane-3']);
  });
});

test('resolves moved and composed CSS in the authored box scope', async ({ page }) => {
  await page.goto('/?story=desktop--scoped-fit-styles');
  const box = (id: string) => page.locator(`[data-node-container="${id}"]`);
  const frame = (id: string) => box(id).locator('..');
  await expect(box('physical-margin')).toBeAttached({ timeout: 25_000 });
  await expect(frame('physical-margin')).toHaveCSS('margin', '8px 16px 8px 6px');
  await expect(frame('logical-margin')).toHaveCSS('margin-right', '16px');
  await expect(frame('logical-margin')).toHaveCSS('margin-left', '8px');
  await expect(frame('local-margin')).toHaveCSS('margin-left', '12px');
  await expect(frame('font-margin')).toHaveCSS('margin-left', '52px');
  await expect(box('origin')).toHaveCSS('transform-origin', '400px 100px');
  await expect(box('origin')).not.toHaveCSS('transform', 'none');
  const drawn = await box('no-transform').evaluate((el) => {
    const css = getComputedStyle(el);
    const [x = 0, y = 0] = css.transformOrigin.split(' ').map(Number.parseFloat);
    const matrix = new DOMMatrixReadOnly(css.transform);
    const topLeft = matrix.transformPoint(new DOMPoint(-x, -y));
    return { scale: matrix.a, left: topLeft.x + x, top: topLeft.y + y };
  });
  expect(drawn).toEqual({ scale: 2, left: 0, top: 0 });
});

test('resolves fitted font lengths and interaction state in the box scope', async ({ page }) => {
  await page.goto('/?story=desktop--scoped-fit-styles');
  const box = page.locator('.scoped-edges[data-node-container]');
  const frame = box.locator('..');
  const button = page.getByRole('button', { name: 'Focus scoped edges' });
  await expect(frame).toHaveCSS('left', '12px', { timeout: 25_000 });
  await expect(frame).toHaveCSS('margin-right', '16px');
  const fourGlyphs = await box.evaluate((el) => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;width:4ch';
    el.append(probe);
    const width = Number.parseFloat(getComputedStyle(probe).width);
    probe.remove();
    return width;
  });
  const margin = await frame.evaluate((el) => Number.parseFloat(getComputedStyle(el).marginLeft));
  expect(margin).toBeCloseTo(fourGlyphs, 1);
  await box.hover();
  await expect(frame).toHaveCSS('left', '24px');
  await page.mouse.down();
  await expect(frame).toHaveCSS('left', '40px');
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await expect(frame).toHaveCSS('left', '12px');
  await button.focus();
  await expect(frame).toHaveCSS('left', '32px');
  await button.blur();
  await expect(frame).toHaveCSS('left', '12px');
});

test('moves fitted font-relative spacing throughout a font transition', async ({ page }) => {
  await page.goto('/?story=desktop--scoped-fit-styles');
  const box = page.locator('[data-node-container="font-margin"]');
  await expect(box.locator('..')).toHaveCSS('margin-left', '52px', { timeout: 25_000 });
  const offsets = await box.evaluate(async (el) => {
    const box = el as HTMLElement;
    const frame = box.parentElement!;
    const rules = document.createElement('style');
    rules.textContent =
      '.font-transition { transition: font-size 500ms linear; } .font-transition.grow-font { font-size: 36px !important; }';
    document.head.append(rules);
    box.classList.add('font-transition');
    getComputedStyle(box).fontSize;
    box.classList.add('grow-font');
    const offsets: number[] = [];
    while (offsets.length < 5) {
      await new Promise((resolve) => setTimeout(resolve, 55));
      offsets.push(Number.parseFloat(getComputedStyle(frame).marginLeft));
    }
    return offsets;
  });
  expect(offsets.at(-1)!).toBeGreaterThan(offsets[0]! + 5);
  await expect(box.locator('..')).toHaveCSS('margin-left', '76px');
});

test('hides and restores a fitted frame across a display media query', async ({ page }) => {
  await page.goto('/?story=desktop--scoped-fit-styles');
  const box = page.locator('[data-node-container="font-margin"]');
  const frame = box.locator('..');
  await expect(frame).toBeVisible({ timeout: 25_000 });
  await page.addStyleTag({
    content: '@media (max-width: 700px) { [data-node-container="font-margin"] { display: none; } }',
  });
  await page.setViewportSize({ width: 600, height: 800 });
  await expect(frame).toHaveCSS('display', 'none');
  await page.setViewportSize({ width: 1200, height: 800 });
  await expect(frame).toBeVisible();
});

test('lets class margins override overflow compensation and beats a universal reset', async ({
  page,
}) => {
  await page.goto('/?story=desktop--overflow-cascade');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  await expect(box).toBeAttached({ timeout: 25_000 });
  await expect(box).toHaveCSS('margin-left', '80px');
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(80);
  await scroller.evaluate((el) => el.classList.add('cascade-flush'));
  await expect(box).toHaveCSS('margin-left', '0px');
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(0);
  await scroller.evaluate((el) => el.classList.remove('cascade-flush'));
  await expect(box).toHaveCSS('margin-left', '80px');
});

test('owns overflow margins before the baseline arrives in a shadow root', async ({ page }) => {
  await page.goto('/?story=desktop--overflow-cascade&shadow');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  const scroll = () => scroller.evaluate((el) => el.scrollLeft);
  await expect(box).toHaveCSS('margin-left', '80px', { timeout: 25_000 });
  await expect.poll(scroll).toBe(80);
  await scroller.evaluate((el) => el.classList.add('cascade-flush'));
  await expect(box).toHaveCSS('margin-left', '0px');
  await expect.poll(scroll).toBe(0);
  await scroller.evaluate((el) => el.classList.remove('cascade-flush'));
  await expect.poll(scroll).toBe(80);

  await box.evaluate((el) => {
    const baseline = document.createElement('style');
    baseline.textContent =
      'div:where([data-windease-overflow-left]) { --windease-overflow-rule: var(--windease-overflow-token); margin-left: var(--windease-overflow-left); }';
    (el.getRootNode() as ShadowRoot).append(baseline);
  });
  await expect(box).toHaveCSS('margin-left', '80px');
  await expect.poll(scroll).toBe(80);

  await box.evaluate((el) => el.classList.add('cascade-all'));
  await expect(box).toHaveCSS('transition-duration', '20s');
  await page.getByRole('button', { name: 'Shrink leading overflow' }).click();
  await expect(box).toHaveCSS('margin-left', '40px');
  await expect.poll(scroll).toBe(40);
});

test('reserves leading scroll room in the drawn box coordinates', async ({ page }) => {
  await page.goto('/?story=desktop--overflow-cascade');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  const scroll = () => scroller.evaluate((el) => el.scrollLeft);
  await expect(box).toHaveCSS('margin-left', '80px', { timeout: 25_000 });
  await page.addStyleTag({
    content: `.cascade-scale { scale: 2; transform-origin: 0 0; }
    .cascade-rotate { rotate: 90deg; transform-origin: 0 0; }
    .cascade-zoom { zoom: 2; }`,
  });
  await box.evaluate((el) => el.classList.add('cascade-scale'));
  await expect(box).toHaveCSS('margin-left', '160px');
  await expect.poll(scroll).toBe(160);
  await box.evaluate((el) => el.classList.replace('cascade-scale', 'cascade-rotate'));
  await expect(box).toHaveCSS('margin-left', '100px');
  await expect(box).toHaveCSS('margin-top', '80px');
  await box.evaluate((el) => el.classList.replace('cascade-rotate', 'cascade-zoom'));
  await expect(box).toHaveCSS('margin-left', '80px');
  await expect.poll(scroll).toBe(160);
  // The browser cuts the scroll short as the zoom goes, before the margin follows.
  await box.evaluate((el) => el.classList.remove('cascade-zoom'));
  await expect.poll(() => scroller.evaluate((el) => el.scrollWidth)).toBe(280);
  await box.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  await expect.poll(scroll).toBe(80);
});

test('compensates Panel overflow as a logical margin token is removed and restored', async ({
  page,
}) => {
  await page.goto('/?story=desktop--panel-overflow-scope');
  const box = page.locator('[data-node="panel-desktop"]');
  const scroller = page.getByTestId('panel-scroller');
  const toggle = page.getByRole('button', { name: 'Toggle margin token' });
  const scroll = () => scroller.evaluate((el) => el.scrollLeft);
  await expect(box).toHaveCSS('margin-left', '0px', { timeout: 25_000 });
  await toggle.click();
  await expect(box).toHaveCSS('margin-left', '80px');
  await expect.poll(scroll).toBe(80);
  await toggle.click();
  await expect(box).toHaveCSS('margin-left', '0px');
  await expect.poll(scroll).toBe(0);
});

test('keeps an authored margin equal to the overflow extent visible', async ({ page }) => {
  await page.goto('/?story=desktop--overflow-cascade');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  await expect(box).toHaveCSS('margin-left', '80px', { timeout: 25_000 });
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(80);
  await page.addStyleTag({ content: '.authored-overflow-margin { margin-left: 80px; }' });
  await box.evaluate((el) => el.classList.add('authored-overflow-margin'));
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(0);
  await expect(box).toHaveCSS('margin-left', '80px');
});

test('applies an animated overflow margin and its scroll correction together', async ({ page }) => {
  await page.goto('/?story=desktop--overflow-cascade');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  await expect(box).toHaveCSS('margin-left', '80px', { timeout: 25_000 });
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(80);
  await box.evaluate((el) => el.classList.add('animated-margin'));
  await expect(box).toHaveCSS('transition-duration', '0.2s, 20s');
  const drift = await box.evaluate(async (el) => {
    const origin = el.getBoundingClientRect().left;
    const button = Array.from(document.querySelectorAll('button')).find(
      (node) => node.textContent === 'Shrink leading overflow',
    )!;
    button.click();
    let drift = 0;
    const end = performance.now() + 250;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      drift = Math.max(drift, Math.abs(origin - el.getBoundingClientRect().left));
    }
    return drift;
  });
  expect(drift).toBeLessThan(1);
  await expect(box).toHaveCSS('margin-left', '40px');
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(40);
});

test('keeps an opacity transition running during overflow style refresh', async ({ page }) => {
  await page.goto('/?story=desktop--overflow-cascade');
  const scroller = page.getByTestId('cascade-scroller');
  const box = page.locator('[data-node-container="cascade-desktop"]');
  await expect(box).toBeAttached({ timeout: 25_000 });
  await expect(box).toHaveCSS('margin-left', '80px');
  await box.evaluate((el) => {
    (el as HTMLElement).style.opacity = '0.2';
  });
  const opacityRunning = () =>
    box.evaluate((el) =>
      el
        .getAnimations()
        .some(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'opacity' &&
            animation.playState === 'running',
        ),
    );
  await expect.poll(opacityRunning).toBe(true);
  await scroller.evaluate(async (el) => {
    el.setAttribute('data-refresh', '');
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  });
  expect(await opacityRunning()).toBe(true);
});

for (const preset of [false, true]) {
  for (const fitted of [false, true]) {
    test(`composes authored transforms with a ${fitted ? 'fitted' : 'viewed'} ${preset ? 'Zone' : 'Container'}`, async ({
      page,
    }) => {
      await page.goto('/?story=desktop--view-cascade');
      const box = (mode: string) =>
        page.locator(
          `[data-node-container="cascade-view-${mode}-${fitted ? 'fit' : 'view'}${preset ? '-zone' : ''}"]`,
        );
      const shape = (target: ReturnType<typeof box>) =>
        target.evaluate((el) => {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
          return {
            scale: Math.hypot(matrix.a, matrix.b),
            turn: Math.atan2(matrix.b, matrix.a),
            y: matrix.f,
          };
        });
      await expect(box('animation')).toBeAttached({ timeout: 25_000 });
      await expect.poll(async () => (await shape(box('animation'))).scale).toBeCloseTo(2);
      expect((await shape(box('animation'))).y).toBeGreaterThan(0);
      await expect.poll(async () => (await shape(box('important'))).scale).toBeCloseTo(2);
      expect((await shape(box('important'))).turn).toBeCloseTo(Math.PI / 18);
      await expect.poll(async () => (await shape(box('inherit'))).scale).toBeCloseTo(2);
      expect(
        (await shape(fitted ? box('inherit').locator('..') : box('inherit'))).turn,
      ).toBeCloseTo(Math.PI / 18);
      const transition = box('transition');
      await expect.poll(async () => (await shape(transition)).scale).toBeCloseTo(1.5);
      const intermediate = await transition.evaluate(async (el) => {
        Array.from(document.querySelectorAll('button'))
          .find((button) => button.textContent === 'Increase view scale')!
          .click();
        for (let i = 0; i < 16; i++) {
          await new Promise(requestAnimationFrame);
          const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
          const scale = Math.hypot(matrix.a, matrix.b);
          if (scale > 1.55 && scale < 1.95) return scale;
        }
        return null;
      });
      expect(intermediate).not.toBeNull();
      await expect.poll(async () => (await shape(transition)).scale).toBeCloseTo(2);
    });
  }
}
