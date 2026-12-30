import { expect, type Page, test } from '@playwright/test';
import {
  boxOf,
  centerOf,
  dragMouse,
  dropAt,
  expectStill,
  openStory,
  settledBox,
} from './fixtures.js';

const STORY = 'workspace--roots-in-the-hosts-layout';

const root = (page: Page, id: string) => page.locator(`[data-workspace-root="ws-${id}"]`);
const seam = (page: Page, before: string, after: string) =>
  page.locator(`[data-affordance-hit="workspace-seam-ws%2D${before}-ws%2D${after}"]`);
const reveal = (page: Page, id: string) =>
  page.locator(`[data-affordance-hit="workspace-reveal-ws-${id}"]`);
const size = (page: Page, id: string) => page.getByTestId(`ws-size-ws-${id}`);
const shell = (page: Page) => page.locator('.ws-shell');

const widthOf = (page: Page, id: string) => async () => Math.round((await boxOf(root(page, id))).w);
const heightOf = (page: Page, id: string) => async () =>
  Math.round((await boxOf(root(page, id))).h);

function focusedNode(page: Page) {
  return page.evaluate(
    () => document.activeElement?.closest('[data-node]')?.getAttribute('data-node') ?? null,
  );
}

/** Press on a seam and travel `dx`, `dy` from its center, leaving the button
 *  down. Returns where the pointer ended up. */
async function pressAndMove(page: Page, handle: ReturnType<typeof seam>, dx: number, dy: number) {
  const from = centerOf(await settledBox(handle));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 10 });
  return { x: from.x + dx, y: from.y + dy };
}

test.describe('workspace: stacked resize seams', () => {
  const open = async (page: Page) => {
    await page.goto('/?story=workspace--stacked-resize-seams');
    await expect(root(page, 'main')).toBeVisible({ timeout: 30_000 });
  };

  test('a capped after-side seam exposes its actual keyboard range', async ({ page }) => {
    await open(page);
    const handle = seam(page, 'main', 'side');
    await expect(handle).not.toHaveAttribute('aria-disabled', 'true');
    await expect(handle).toHaveAttribute('aria-valuemin', '340');
    await expect(handle).toHaveAttribute('aria-valuenow', '400');
    await expect(handle).toHaveAttribute('aria-valuemax', '500');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuenow', '392');
    await expect(size(page, 'side')).toHaveText('w 108');
    await expect.poll(widthOf(page, 'main')).toBe(300);
  });

  test('a narrow seam follows the pointer before and after overtaking its neighbor', async ({
    page,
  }) => {
    await open(page);
    await page
      .getByRole('button', { name: 'Allow the upper sidebar to overtake the lower one' })
      .click();
    const handle = seam(page, 'main', 'side');
    const pointer = await pressAndMove(page, handle, -20, 0);
    await expect.poll(widthOf(page, 'side')).toBe(120);
    await expect
      .poll(async () => Math.abs(centerOf(await boxOf(handle)).x - pointer.x))
      .toBeLessThan(1);
    await page.mouse.move(pointer.x - 100, pointer.y, { steps: 10 });
    await expect.poll(widthOf(page, 'side')).toBe(220);
    await expect
      .poll(async () => Math.abs(centerOf(await boxOf(handle)).x - (pointer.x - 100)))
      .toBeLessThan(1);
    await page.mouse.up();
  });

  for (const input of ['pointer', 'keyboard'] as const) {
    test(`a fixed-width sidebar can be hidden by ${input}`, async ({ page }) => {
      await open(page);
      await page
        .getByRole('button', { name: 'Allow the upper sidebar to overtake the lower one' })
        .click();
      const handle = seam(page, 'main', 'dock');
      await expect(handle).not.toHaveAttribute('aria-disabled', 'true');
      if (input === 'pointer') {
        await pressAndMove(page, handle, 40, 0);
      } else {
        await handle.focus();
        for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight');
      }
      await expect(root(page, 'dock')).toHaveAttribute('data-bury-armed', 'true');
      if (input === 'pointer') await page.mouse.up();
      else await page.keyboard.press('Enter');
      await expect(root(page, 'dock')).toBeHidden();
    });
  }
});

test.describe('workspace: roots the host lays out', () => {
  test('dragging the sidebar seam sizes the sidebar and main takes the rest', async ({ page }) => {
    await openStory(page, STORY);
    expect(Math.round((await settledBox(root(page, 'side'))).w)).toBe(200);
    await expect(size(page, 'side')).toHaveText('as the CSS has it');

    const from = centerOf(await settledBox(seam(page, 'side', 'main')));
    await dragMouse(page, from, dropAt({ x: from.x + 60, y: from.y }));

    await expect.poll(widthOf(page, 'side')).toBe(260);
    // 800 across, less the 8px gap and the sidebar.
    await expect.poll(widthOf(page, 'main')).toBe(532);
    await expect(size(page, 'side')).toHaveText('w 260');
  });

  test('dragging the sidebar seam keeps the height of a padded content-box sidebar', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content:
        '[data-workspace-root].ws-side { box-sizing: content-box; height: 100px; padding: 10px; }',
    });
    await expect.poll(heightOf(page, 'side')).toBe(120);
    const before = Math.round((await settledBox(root(page, 'side'))).w);
    await pressAndMove(page, seam(page, 'side', 'main'), 60, 0);
    await page.mouse.up();
    await expect.poll(widthOf(page, 'side')).toBe(before + 60);
    expect(await heightOf(page, 'side')()).toBe(120);
  });

  test('locking the sidebar size takes its seam away, and unlocking brings it back', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await expect(seam(page, 'side', 'main')).toHaveCount(1);
    await page.getByTestId('ws-lock-ws-side').click();
    await expect(
      page.getByRole('button', { name: 'Lock sidebar size', pressed: true, exact: true }),
    ).toBeVisible();
    await expect(seam(page, 'side', 'main')).toHaveCount(0);
    // The dock's seam names neither locked root.
    await expect(seam(page, 'main', 'dock')).toHaveCount(1);
    await page.getByTestId('ws-lock-ws-side').click();
    await expect(seam(page, 'side', 'main')).toHaveCount(1);
  });

  test('the seam stops at the sidebar ceiling and at the main floor', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(seam(page, 'side', 'main')));
    await dragMouse(page, from, dropAt({ x: from.x + 500, y: from.y }));
    await expect.poll(widthOf(page, 'side')).toBe(360);
    await expect(seam(page, 'side', 'main')).toHaveAttribute('aria-valuenow', '360');
    await expect(seam(page, 'side', 'main')).toHaveAttribute('aria-valuemax', '360');
  });

  test('the seam above the dock sizes the dock, which sits after it', async ({ page }) => {
    await openStory(page, STORY);
    expect(Math.round((await settledBox(root(page, 'dock'))).h)).toBe(120);
    const from = centerOf(await settledBox(seam(page, 'main', 'dock')));
    await dragMouse(page, from, dropAt({ x: from.x, y: from.y - 40 }));
    await expect.poll(heightOf(page, 'dock')).toBe(160);
    // The sidebar shares the row above the dock, so it gives up the same 40.
    await expect.poll(heightOf(page, 'side')).toBe(312);
    await expect(size(page, 'dock')).toHaveText('h 160');
  });

  test('arrow keys move a focused seam', async ({ page }) => {
    await openStory(page, STORY);
    await seam(page, 'side', 'main').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(widthOf(page, 'side')).toBe(216);
    await page.keyboard.press('Home');
    await expect.poll(widthOf(page, 'side')).toBe(120);
  });

  test('a seam pushed past the floor hides the root, and its handle brings it back', async ({
    page,
  }) => {
    await openStory(page, STORY);
    // 80 to the 120px floor, then past the 24px threshold.
    const floor = await pressAndMove(page, seam(page, 'side', 'main'), -80, 0);
    await page.mouse.move(floor.x - 40, floor.y, { steps: 6 });
    await expect(root(page, 'side')).toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();

    await expect(root(page, 'side')).toBeHidden();
    await expect(size(page, 'side')).toHaveText('hidden');
    await expect.poll(widthOf(page, 'main')).toBe(800);
    await expect(seam(page, 'side', 'main')).toHaveCount(0);

    await pressAndMove(page, reveal(page, 'side'), 40, 0);
    await expect(reveal(page, 'side')).toHaveAttribute('data-reveal-armed', 'true');
    await page.mouse.up();

    // Back at the width the drag found it with, not the floor it was pushed to.
    await expect.poll(widthOf(page, 'side')).toBe(200);
    await expect(size(page, 'side')).toHaveText('as the CSS has it');
  });

  test('main cannot be hidden by its seams', async ({ page }) => {
    await openStory(page, STORY);
    await pressAndMove(page, seam(page, 'side', 'main'), 700, 0);
    await expect.poll(widthOf(page, 'side')).toBe(360);
    await expect(root(page, 'main')).not.toHaveAttribute('data-bury-armed', 'true');
    await page.mouse.up();
    await expect(root(page, 'main')).toBeVisible();
  });

  test('hiding a root from the host leaves a handle that shows it', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('ws-toggle-ws-dock').click();
    await expect(root(page, 'dock')).toBeHidden();
    await expect.poll(heightOf(page, 'main')).toBe(480);

    await reveal(page, 'dock').focus();
    await page.keyboard.press('Enter');
    await expect.poll(heightOf(page, 'dock')).toBe(120);
    await expect.poll(heightOf(page, 'main')).toBe(352);
  });

  test('a new press replaces a reveal whose release was missed', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByTestId('ws-toggle-ws-side').click();
    const handle = reveal(page, 'side');
    const from = centerOf(await settledBox(handle));
    await pressAndMove(page, handle, 40, 0);
    await expect(handle).toHaveAttribute('data-reveal-armed', 'true');

    // Report a second press without giving the first gesture a window release.
    await handle.evaluate((el, point) => {
      el.dispatchEvent(
        new PointerEvent('pointerdown', {
          clientX: point.x,
          clientY: point.y,
          isPrimary: true,
          pointerType: 'mouse',
          bubbles: true,
        }),
      );
    }, from);
    await expect(handle).not.toHaveAttribute('data-reveal-armed', 'true');
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(root(page, 'side')).toBeHidden();

    await pressAndMove(page, handle, 40, 0);
    await page.mouse.up();
    await expect.poll(widthOf(page, 'side')).toBe(200);
  });

  test('a zoomed root covers the workspace and the others keep their place', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(seam(page, 'side', 'main')));
    await dragMouse(page, from, dropAt({ x: from.x + 60, y: from.y }));
    await expect.poll(widthOf(page, 'side')).toBe(260);

    await page.getByTestId('ws-zoom').click();
    await expect(
      page.getByRole('button', { name: 'Zoom main', pressed: true, exact: true }),
    ).toBeVisible();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    await expect
      .poll(async () => {
        const b = await boxOf(root(page, 'main'));
        const s = await boxOf(shell(page));
        return [b.x - s.x, b.y - s.y, b.w, b.h].map(Math.round);
      })
      .toEqual([0, 0, 800, 480]);
    await expect(root(page, 'side')).toBeHidden();
    await expect(root(page, 'dock')).toBeHidden();
    await expect(page.locator('.ws-shell [data-affordance-hit]')).toHaveCount(0);

    await page.getByTestId('ws-zoom').click();
    await expect.poll(widthOf(page, 'side')).toBe(260);
    await expect.poll(heightOf(page, 'dock')).toBe(120);
  });

  test('zoom fills the workspace when its root has a named grid area and margins', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: `
        .ws-shell { display: grid; grid-template: "side main" 360px "dock dock" 120px / 240px 560px; }
        .ws-shell [data-workspace-root="ws-main"] { grid-area: main; margin: 24px; }
      `,
    });
    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    await expect(root(page, 'main')).toHaveCSS('grid-column-start', 'auto');
    await expect
      .poll(async () => {
        const b = await boxOf(root(page, 'main'));
        const s = await boxOf(shell(page));
        return [b.x - s.x, b.y - s.y, b.w, b.h].map(Math.round);
      })
      .toEqual([0, 0, 800, 480]);
  });

  test('zoom covers a workspace under a quarter-turn transform', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({ content: '.ws-shell { transform: rotate(90deg); }' });
    await page.getByTestId('ws-zoom').press('Enter');
    const main = root(page, 'main');
    await expect(main).toHaveAttribute('data-workspace-state', 'zoomed');
    await expect
      .poll(async () => {
        const pane = await boxOf(main);
        const workspace = await boxOf(shell(page));
        return [
          pane.x - workspace.x,
          pane.y - workspace.y,
          pane.w - workspace.w,
          pane.h - workspace.h,
        ].map(Math.round);
      })
      .toEqual([0, 0, 0, 0]);
  });

  test('zoom covers the workspace corner to corner through a tilted row', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: '.ws-top { position: relative; transform: rotate(30deg); }',
    });
    await page.getByTestId('ws-zoom').press('Enter');
    const main = root(page, 'main');
    await expect(main).toHaveAttribute('data-workspace-state', 'zoomed');
    // The root's own size and its screen bounds agree only when it stands upright.
    await expect
      .poll(async () => {
        const pane = await boxOf(main);
        const workspace = await boxOf(shell(page));
        const own = await main.evaluate((el) => [
          (el as HTMLElement).offsetWidth,
          (el as HTMLElement).offsetHeight,
        ]);
        return [pane.x - workspace.x, pane.y - workspace.y, pane.w, pane.h, ...own].map(
          (value) => Math.round(value) + 0, // turns -0 into 0
        );
      })
      .toEqual([0, 0, 800, 480, 800, 480]);
  });

  test('zoom fills the workspace through an offset positioned row and follows its resize', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1100, height: 1000 });
    await openStory(page, STORY);
    await page.addStyleTag({
      content: '.ws-shell { height: 50vh; } .ws-top { position: relative; left: 28px; top: 18px; }',
    });

    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    const relativeBox = () =>
      root(page, 'main').evaluate((element) => {
        const main = element.getBoundingClientRect();
        const workspace = element.closest('.ws-shell')?.getBoundingClientRect();
        if (!workspace) throw new Error('Workspace parent is missing');
        return [main.x - workspace.x, main.y - workspace.y, main.width, main.height].map(
          Math.round,
        );
      });
    await expect.poll(relativeBox).toEqual([0, 0, 800, 500]);

    await page.setViewportSize({ width: 1100, height: 720 });
    await expect.poll(relativeBox).toEqual([0, 0, 800, 360]);
  });

  test('a zoomed root fits the workspace despite stylesheet minimum sizes', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({ content: '.min-root-probe { min-width: 900px; min-height: 600px; }' });
    await root(page, 'main').evaluate((el) => el.classList.add('min-root-probe'));
    await expect(root(page, 'main')).toHaveCSS('min-width', '900px');
    await expect(root(page, 'main')).toHaveCSS('min-height', '600px');
    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    await expect.poll(widthOf(page, 'main')).toBe(800);
    await expect.poll(heightOf(page, 'main')).toBe(480);
  });

  test('a zoomed root neutralizes its class transform until it is restored', async ({ page }) => {
    await openStory(page, STORY);
    const main = root(page, 'main');
    await page.addStyleTag({
      content: '.class-transform-probe { transform: translateX(24px); scale: 0.9; }',
    });
    await main.evaluate((element) => element.classList.add('class-transform-probe'));
    await expect(main).toHaveCSS('scale', '0.9');
    await page.getByTestId('ws-zoom').click();
    await expect(main).toHaveAttribute('data-workspace-state', 'zoomed');
    await expect(main).toHaveCSS('transform', 'none');
    await expect(main).toHaveCSS('scale', 'none');
    await expect.poll(widthOf(page, 'main')).toBe(800);
    await page.getByTestId('ws-zoom').click();
    await expect(main).toHaveCSS('scale', '0.9');
  });

  test('a zoomed root follows a responsive stylesheet height as the viewport shrinks', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1100, height: 1000 });
    await openStory(page, STORY);
    await page.addStyleTag({ content: '.ws-shell { height: 50vh; }' });
    await expect.poll(async () => Math.round((await boxOf(shell(page))).h)).toBe(500);

    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    await page.setViewportSize({ width: 1100, height: 720 });

    await expect.poll(async () => Math.round((await boxOf(shell(page))).h)).toBe(360);
    await expect.poll(heightOf(page, 'main')).toBe(360);
  });

  test('a zoomed workspace can shrink in a flex row', async ({ page }) => {
    await openStory(page, STORY);
    await shell(page).evaluate((el) => {
      const frame = el.ownerDocument.createElement('div');
      frame.style.cssText = 'display: flex; width: 800px';
      frame.dataset.testid = 'zoom-flex-frame';
      el.before(frame);
      frame.append(el);
    });
    await page.addStyleTag({ content: '.ws-shell { flex: 1 1 auto; width: auto; }' });
    await expect.poll(async () => Math.round((await boxOf(shell(page))).w)).toBe(800);
    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');

    await page.getByTestId('zoom-flex-frame').evaluate((el) => {
      el.style.width = '360px';
    });
    await expect.poll(async () => Math.round((await boxOf(shell(page))).w)).toBe(360);
    await expect.poll(widthOf(page, 'main')).toBe(360);
  });

  test('zoom ignores a root CSS zoom and follows padding added by an ancestor class', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: `
      .ws-shell { box-sizing: content-box; width: 800px; height: 480px; }
      .workspace-padded .ws-shell { padding: 16px; }
      .ws-main { zoom: 1.25; }
    `,
    });
    const main = root(page, 'main');
    await expect(main).toHaveCSS('zoom', '1.25');
    await page.getByTestId('ws-zoom').click();
    await expect(main).toHaveCSS('zoom', '1');
    await expect.poll(widthOf(page, 'main')).toBe(800);
    await shell(page).evaluate((element) =>
      element.parentElement?.classList.add('workspace-padded'),
    );
    await expect.poll(widthOf(page, 'main')).toBe(832);
    await expect.poll(heightOf(page, 'main')).toBe(512);
  });

  test('remeasures a workspace seam after its frame starts clipping', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: `
      .ws-top { flex: none; height: 110px; }
      .ws-side, .ws-main { min-height: 300px; }
      .ws-top.frame-clips { overflow: clip; }
    `,
    });
    const gutter = seam(page, 'side', 'main');
    await expect.poll(async () => Math.round((await boxOf(gutter)).h)).toBe(300);
    await page.locator('.ws-top').evaluate((el) => el.classList.add('frame-clips'));
    await expect.poll(async () => Math.round((await boxOf(gutter)).h)).toBe(110);
  });

  for (const [name, css, height] of [
    ['a CSS path', 'clip-path: path("M 0 0 H 2000 V 90 H 0 Z")', 90],
    ['an overflow-clip-margin', 'overflow: clip; overflow-clip-margin: content-box 12px', 122],
  ] as const) {
    test(`ends a workspace seam where ${name} clips its frame`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium' && name !== 'a CSS path', 'No overflow-clip-margin');
      await openStory(page, STORY);
      const gutter = seam(page, 'side', 'main');
      await page.addStyleTag({
        content: `.ws-top { flex: none; height: 110px; } .ws-side, .ws-main { min-height: 300px; }`,
      });
      await expect.poll(async () => Math.round((await boxOf(gutter)).h)).toBe(300);
      await page.addStyleTag({ content: `.ws-top { ${css} }` });
      await expect.poll(async () => Math.round((await boxOf(gutter)).h)).toBe(height);
    });
  }

  test('a zoomed root retains the intrinsic height of an auto-height workspace', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: '.ws-shell { height: auto; } .ws-top { flex: none; height: 300px; }',
    });
    const before = Math.round((await settledBox(shell(page))).h);

    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');

    await expectStill(page, async () => Math.round((await boxOf(shell(page))).h), before);
    await expect.poll(heightOf(page, 'main')).toBe(before);
  });

  test('a border-only change on a root moves its workspace seam', async ({ page }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: '.ws-side { box-sizing: content-box; } .ws-main { flex: none; width: 592px; }',
    });
    const gutter = seam(page, 'side', 'main');
    const prior = Math.round((await settledBox(gutter)).x);

    await page.addStyleTag({ content: '.ws-side { border-right: 40px solid transparent; }' });

    await expect.poll(async () => Math.round((await boxOf(gutter)).x)).toBe(prior + 40);
  });

  test('zoom keeps the height of a content-box workspace with padding and borders', async ({
    page,
  }) => {
    await openStory(page, STORY);
    await page.addStyleTag({
      content: '.ws-shell { box-sizing: content-box; padding: 10px 0; border: 2px solid; }',
    });
    await page.getByTestId('ws-lock-ws-side').click();
    await expect(seam(page, 'side', 'main')).toHaveCount(0);
    const before = Math.round((await settledBox(shell(page))).h);
    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'main')).toHaveAttribute('data-workspace-state', 'zoomed');
    await expectStill(page, async () => Math.round((await boxOf(shell(page))).h), before);
  });

  test('arrow keys cross between roots, and not into a withheld one', async ({ page }) => {
    await openStory(page, STORY);
    await page.locator('[data-node="ws-editor"]').click();
    await expect.poll(() => focusedNode(page)).toBe('ws-editor');
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => focusedNode(page)).toBe('ws-terminal');

    await page.getByTestId('ws-zoom').click();
    await expect(root(page, 'dock')).toBeHidden();
    await page.locator('[data-node="ws-editor"]').click();
    await expect.poll(() => focusedNode(page)).toBe('ws-editor');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    // Give a wrong move the frames it would need to land.
    await page.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
    expect(await focusedNode(page)).toBe('ws-editor');
  });

  test('a panel drags from one root into another', async ({ page }) => {
    await openStory(page, STORY);
    const from = centerOf(await settledBox(page.locator('[data-node="ws-files"]')));
    const to = centerOf(await settledBox(root(page, 'dock')));
    await dragMouse(page, from, dropAt(to));
    await expect(root(page, 'dock').locator('[data-node="ws-files"]')).toHaveCount(1);
  });
});

test('two roots hidden on one edge each keep a handle of their own', async ({ page }) => {
  await openStory(page, 'workspace--two-hidden-roots-on-one-edge');
  await page.getByTestId('ws-toggle-ws-side').click();
  await page.getByTestId('ws-toggle-ws-dock').click();
  const upper = await settledBox(reveal(page, 'side'));
  const lower = await settledBox(reveal(page, 'dock'));
  expect(upper.y + upper.h).toBeLessThanOrEqual(lower.y + 0.5);

  await pressAndMove(page, reveal(page, 'side'), 60, 0);
  await page.mouse.up();
  await expect(root(page, 'side')).toBeVisible();
  await expect(root(page, 'dock')).toBeHidden();

  await pressAndMove(page, reveal(page, 'dock'), 60, 0);
  await page.mouse.up();
  await expect(root(page, 'dock')).toBeVisible();
});

test.describe('workspace: a sized root whose neighbor is hidden', () => {
  test('holds the saved sidebar width to the room and restores it when the row grows', async ({
    page,
  }) => {
    await openStory(page, 'workspace--a-sized-root-left-alone');
    const from = centerOf(await settledBox(seam(page, 'side', 'main')));
    await dragMouse(page, from, dropAt({ x: from.x + 120, y: from.y }));
    await expect.poll(widthOf(page, 'side')).toBe(320);
    // The narrower row cannot fit both floors. Keep the sidebar at its own floor.
    const style = await page.addStyleTag({ content: '.ws-row { width: 250px }' });
    await expect.poll(widthOf(page, 'side')).toBe(120);
    await style.evaluate((el) => el.parentNode?.removeChild(el));
    await expect.poll(widthOf(page, 'side')).toBe(320);
  });

  test('takes the row while main is hidden and its dragged width when main is back', async ({
    page,
  }) => {
    await openStory(page, 'workspace--a-sized-root-left-alone');
    const from = centerOf(await settledBox(seam(page, 'side', 'main')));
    await dragMouse(page, from, dropAt({ x: from.x + 60, y: from.y }));
    await expect.poll(widthOf(page, 'side')).toBe(260);

    await page.getByTestId('ws-toggle-ws-main').click();
    await expect(root(page, 'side')).toHaveAttribute('data-workspace-fill', 'w');
    await expect.poll(widthOf(page, 'side')).toBe(800);
    await expect(page.getByText('Sidebar saved size', { exact: false })).toBeVisible();
    await expect(size(page, 'side')).toHaveText('w 260');

    await page.getByTestId('ws-toggle-ws-main').click();
    await expect(root(page, 'side')).not.toHaveAttribute('data-workspace-fill');
    await expect.poll(widthOf(page, 'side')).toBe(260);
  });
});

test.describe('Workspace: which root a node is in', () => {
  test('sends the latest focused panel even when focus stayed in the same root', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const files = page.locator('[data-node="ws-files"]');
    const outline = page.locator('[data-node="ws-outline"]');
    await files.click();
    await expect(page.getByTestId('ws-focused-root')).toHaveText('Sidebar');
    await outline.click();
    await expect.poll(() => focusedNode(page)).toBe('ws-outline');
    await page.getByTestId('ws-send-to-main').click();
    await expect(root(page, 'main').locator('[data-node="ws-outline"]')).toHaveCount(1);
    await expect(root(page, 'side').locator('[data-node="ws-files"]')).toHaveCount(1);
    await expect(page.getByTestId('ws-focused-root')).toHaveText('Main');
    await expect(page.getByTestId('ws-send-to-main')).toBeDisabled();
  });

  test('keeps keyboard focus on a panel sent to main', async ({ page }) => {
    await openStory(page, STORY);
    const outline = page.locator('[data-node="ws-outline"]');
    await outline.click();
    await page.getByTestId('ws-send-to-main').focus();
    await page.keyboard.press('Enter');
    await expect(root(page, 'main').locator('[data-node="ws-outline"]')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('[data-node="ws-preview"]')).toBeFocused();
  });
});

test.describe('Workspace: zones that come and go', () => {
  const ZONES = 'workspace--worktree-zones';
  const panelsIn = (page: Page, zone: string) =>
    page.getByTestId(`wz-column-${zone}`).locator('[data-node^="wz-"]');

  test('a clipped worktree column cannot take a panel outside the scroller', async ({ page }) => {
    await openStory(page, `${ZONES}&mode=preview`);
    for (let i = 0; i < 6; i++) await page.getByTestId('wz-add').click();
    const row = await settledBox(page.locator('.wz-row'));
    const editor = page.locator('[data-node="wz-editor"]');
    const from = centerOf(await settledBox(editor));
    await dragMouse(page, from, dropAt({ x: row.x + row.w + 24, y: from.y }));
    await expect(panelsIn(page, 'wz-main')).toContainText('Editor');
  });

  test('removing a worktree with rehome moves its panels to main', async ({ page }) => {
    await openStory(page, ZONES);
    await page.getByTestId('wz-add').click();
    await expect(panelsIn(page, 'wz-wt1')).toHaveCount(1);
    await page.getByTestId('wz-remove-wz-wt1').click();
    await expect(page.getByTestId('wz-column-wz-wt1')).toHaveCount(0);
    await expect(
      page.getByTestId('wz-column-wz-main').locator('[data-node="wz-wt1-notes"]'),
    ).toHaveCount(1);
  });

  test('tabs into the worktree panels and moves across columns with arrows', async ({ page }) => {
    await openStory(page, ZONES);
    await page.getByTestId('wz-add').click();
    const editor = page.locator('[data-node="wz-editor"]');
    const notes = page.locator('[data-node="wz-wt1-notes"]');
    const [editorBox, notesBox] = await Promise.all([settledBox(editor), settledBox(notes)]);
    expect(notesBox.x).toBeGreaterThanOrEqual(editorBox.x + editorBox.w);
    await expect(editor).toHaveAttribute('tabindex', '0');
    await page.getByTestId('wz-rehome').focus();
    await page.keyboard.press('Tab');
    await expect(editor).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(notes).toBeFocused();
  });

  test('keeps a crowded rehomed column scrollable with full-height panel controls', async ({
    page,
  }) => {
    await openStory(page, ZONES);
    for (let i = 1; i <= 11; i++) {
      await page.getByTestId('wz-add').click();
      await page.getByTestId(`wz-remove-wz-wt${i}`).click();
    }
    await expect(panelsIn(page, 'wz-main')).toHaveCount(12);
    const last = panelsIn(page, 'wz-main').filter({ hasText: /^Notes 11$/ });
    expect((await settledBox(last)).h).toBeGreaterThanOrEqual(28);
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
    const scroller = page.getByTestId('wz-column-wz-main').locator('.wz-column__body');
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  });

  test('a touch swipe on a panel scrolls the worktree row', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Touch swipes use the Chromium DevTools protocol.');
    await openStory(page, ZONES);
    for (let i = 0; i < 6; i++) await page.getByTestId('wz-add').click();
    const editor = await settledBox(page.locator('[data-node="wz-editor"]'));
    const x = editor.x + editor.w * 0.8;
    const y = editor.y + editor.h / 2;
    const touch = await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 10; step++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x - step * 12, y }],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect
        .poll(() => page.locator('.wz-row').evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(40);
      await expect(panelsIn(page, 'wz-main')).toHaveText('Editor');
    } finally {
      await touch.detach();
    }
  });

  test('removing a worktree with the keyboard returns focus to a surviving control', async ({
    page,
  }) => {
    await openStory(page, ZONES);
    const add = page.getByTestId('wz-add');
    await add.click();
    await add.click();
    await page.getByRole('button', { name: 'Remove worktree 1', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('wz-column-wz-wt1')).toHaveCount(0);
    await expect(add).toBeFocused();
  });

  test('worktree headers remain independently operable in a crowded row', async ({ page }) => {
    await openStory(page, ZONES);
    const add = page.getByTestId('wz-add');
    for (let i = 0; i < 12; i++) await add.click();
    await page.getByRole('button', { name: 'Remove worktree 12', exact: true }).click();
    await page.getByRole('button', { name: 'Remove worktree 1', exact: true }).click();
    await expect(page.getByTestId('wz-column-wz-wt12')).toHaveCount(0);
    await expect(page.getByTestId('wz-column-wz-wt1')).toHaveCount(0);
    await expect(page.getByTestId('wz-column-wz-wt2')).toBeVisible();
  });

  test('removing one without rehome destroys its panels', async ({ page }) => {
    await openStory(page, ZONES);
    await page.getByTestId('wz-add').click();
    await page.getByTestId('wz-rehome').uncheck();
    await page.getByTestId('wz-remove-wz-wt1').click();
    await expect(page.locator('[data-node="wz-wt1-notes"]')).toHaveCount(0);
    await expect(panelsIn(page, 'wz-main')).toHaveCount(1);
  });

  test('a panel dragged into a worktree comes back to main when it goes', async ({ page }) => {
    await openStory(page, ZONES);
    await page.getByTestId('wz-add').click();
    const from = centerOf(await settledBox(page.locator('[data-node="wz-editor"]')));
    const notes = await settledBox(page.locator('[data-node="wz-wt1-notes"]'));
    await dragMouse(page, from, dropAt({ x: notes.x + notes.w / 2, y: notes.y + notes.h * 0.8 }));
    await expect(
      page.getByTestId('wz-column-wz-wt1').locator('[data-node="wz-editor"]'),
    ).toHaveCount(1);
    await page.getByTestId('wz-remove-wz-wt1').click();
    await expect(
      page.getByTestId('wz-column-wz-main').locator('[data-node="wz-editor"]'),
    ).toHaveCount(1);
  });
});
