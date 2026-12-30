import { expect, type Page, test } from '@playwright/test';
import { centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

/**
 * A seam drawn by a function-form `affordances` renderer, running its drag
 * through the exported `useGesture`, `trackBury` and
 * `startPointerSession` rather than the library's own handle.
 */

const STORY = 'custom-seam--bury-with-use-gesture';

const grip = (page: Page, after: string) => page.locator(`[data-grip="resize-x-cs-${after}"]`);
const armed = (page: Page) => page.locator('[data-grip-armed]');
const readout = (page: Page) => page.locator('[data-testid="cs-readout"]');

test('a held custom seam suspends pane settle animation until release', async ({ page }) => {
  await openStory(page, STORY);
  const seam = grip(page, 'editor');
  const start = centerOf(await settledBox(seam));
  const pane = page.locator('[data-node="cs-editor"]');
  await expect(pane).toHaveCSS('transition-duration', '0.15s, 0.15s, 0.15s, 0.15s');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 10, start.y);
  await expect(pane).toHaveCSS('transition-duration', '0s');
  await page.mouse.up();
  await expect(pane).toHaveCSS('transition-duration', '0.15s, 0.15s, 0.15s, 0.15s');
});

test('a custom seam releases after a press on selected text', async ({ page, browserName }) => {
  test.skip(browserName !== 'webkit');
  await openStory(page, STORY);
  const seam = grip(page, 'editor');
  const point = await seam.evaluate((element) => {
    const text = document.createElement('span');
    text.textContent = 'selected seam text';
    Object.assign(text.style, {
      position: 'absolute',
      inset: '0 auto auto 0',
      width: 'max-content',
      background: 'white',
      userSelect: 'text',
      pointerEvents: 'auto',
    });
    element.append(text);
    window.getSelection()!.selectAllChildren(text);
    const { x, y, width, height } = text.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await expect(seam).toHaveAttribute('data-grip-active', '');
  await page.mouse.move(point.x + 30, point.y, { steps: 6 });
  await page.mouse.up();
  await expect(seam).not.toHaveAttribute('data-grip-active', '');
});

async function attr(page: Page, after: string, name: string): Promise<number> {
  return Number(await grip(page, after).getAttribute(name));
}

/** Press the grip, push it to its clamp and `past` pixels further, button held. */
async function pushPast(page: Page, after: string, past: number) {
  const travel =
    (await attr(page, after, 'aria-valuemax')) - (await attr(page, after, 'aria-valuenow'));
  const from = centerOf(await settledBox(grip(page, after)));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + travel, from.y, { steps: 8 });
  const pointer = { x: from.x + travel + past, y: from.y };
  await page.mouse.move(pointer.x, pointer.y, { steps: 4 });
  return pointer;
}

test('overshooting arms the custom seam, and release closes the pane', async ({ page }) => {
  await openStory(page, STORY);
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
  await pushPast(page, 'files', 40);
  await expect(grip(page, 'files')).toHaveAttribute('data-grip-armed', '');
  await expect(page.locator('[data-grip-live]').first()).toHaveText('Editor will close');
  await expect(page.locator('[data-node="cs-editor"]')).toHaveAttribute('data-bury-armed', 'true');
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Terminal');
});

test('a single move that crosses the floor contributes its excess travel', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  const start = centerOf(await settledBox(handle));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 200, start.y);
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Terminal');
});

test('backing off an armed floor disarms before release', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  const at = await pushPast(page, 'files', 40);
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  const floor = await attr(page, 'files', 'aria-valuenow');

  await page.mouse.move(at.x - 8, at.y);
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(floor - 8);
  await expect(handle).not.toHaveAttribute('data-grip-armed', '');
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
});

test('samples the final pointer position from release', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  await handle.evaluate((element) => {
    element.addEventListener(
      'pointerdown',
      (event) => {
        element.setAttribute('data-tested-pointer', String((event as PointerEvent).pointerId));
      },
      { once: true },
    );
  });
  const start = centerOf(await settledBox(handle));
  const before = await attr(page, 'files', 'aria-valuenow');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y);
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(before + 20);

  const runningTransitions = await handle.evaluate(
    (element, { x, y }) => {
      const pointerId = Number(element.getAttribute('data-tested-pointer'));
      const pane = document.querySelector('[data-node="cs-files"]')!;
      const transitions = () =>
        pane.getAnimations().filter((animation) => animation instanceof CSSTransition).length;
      element.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerId, clientX: x, clientY: y }),
      );
      return new Promise<number>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(transitions())));
      });
    },
    { x: start.x + 45, y: start.y },
  );
  await page.mouse.up();

  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(before + 45);
  await expect(handle).not.toHaveAttribute('data-grip-active', '');
  expect(runningTransitions).toBe(0);
});

test('a held grip cannot close a pane that another grip grows again', async ({ page }) => {
  await openStory(page, STORY);
  await pushPast(page, 'files', 40);
  await expect(grip(page, 'files')).toHaveAttribute('data-grip-armed', '');

  const other = grip(page, 'editor');
  const before = await attr(page, 'editor', 'aria-valuenow');
  await other.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => attr(page, 'editor', 'aria-valuenow')).toBeGreaterThan(before);

  await expect(grip(page, 'files')).not.toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => attr(page, 'editor', 'aria-valuenow')).toBe(before);
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
});

test('a release in the same task as a move uses the updated clamp and closes the pane', async ({
  page,
}) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  const start = centerOf(await settledBox(handle));
  await handle.evaluate((element) => {
    element.addEventListener(
      'pointerdown',
      (event) => {
        element.setAttribute('data-pointer', String((event as PointerEvent).pointerId));
      },
      { once: true },
    );
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await handle.evaluate((element, { x, y }) => {
    const pointerId = Number(element.getAttribute('data-pointer'));
    const sample = (type: string, clientX: number) =>
      element.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId,
          pointerType: 'mouse',
          clientX,
          clientY: y,
          buttons: type === 'pointermove' ? 1 : 0,
        }),
      );
    sample('pointermove', x + 156);
    sample('pointerup', x + 186);
  }, start);
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Terminal');
});

test('releasing only the primary mouse button ends seam input', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  const start = centerOf(await settledBox(handle));
  const value = await attr(page, 'files', 'aria-valuenow');
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.down({ button: 'right' });
  await page.mouse.up();
  await page.mouse.move(start.x + 208, start.y);
  await page.mouse.up({ button: 'right' });
  await expect(handle).not.toHaveAttribute('data-grip-active', '');
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(value);
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
});

test('Home and End reach the endpoints, and removing the focused seam hands off focus', async ({
  page,
}) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  await handle.focus();
  const max = await attr(page, 'files', 'aria-valuemax');
  await page.keyboard.press('End');
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(max);
  const min = await attr(page, 'files', 'aria-valuemin');
  await page.keyboard.press('Home');
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(min);
  await expect(handle).not.toHaveAttribute('data-grip-armed', '');

  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Editor, Terminal');
  await expect(grip(page, 'editor')).toBeFocused();
  await page.keyboard.press('Home');
  for (let i = 0; i < 30 && (await armed(page).count()) === 0; i++) {
    await page.keyboard.press('ArrowLeft');
  }
  await expect(grip(page, 'editor')).toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Terminal');
  await expect(page.locator('[data-node="cs-terminal"]')).toBeFocused();
});

test('names both panes of each custom separator', async ({ page }) => {
  await openStory(page, STORY);
  await expect(grip(page, 'files')).toHaveAccessibleName('resize Files and Editor');
  await expect(grip(page, 'editor')).toHaveAccessibleName('resize Editor and Terminal');
});

test('Escape mid-drag cancels the pointer session and puts the panes back', async ({ page }) => {
  await openStory(page, STORY);
  const start = await attr(page, 'files', 'aria-valuenow');
  await pushPast(page, 'files', 40);
  await expect(grip(page, 'files')).toHaveAttribute('data-grip-armed', '');
  await grip(page, 'files').evaluate((element) => {
    element.addEventListener(
      'lostpointercapture',
      () => {
        element.setAttribute('data-capture-lost', 'true');
      },
      { once: true },
    );
  });
  expect(await attr(page, 'files', 'aria-valuenow')).not.toBe(start);
  await page.keyboard.press('Escape');
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBe(start);
  await expect(armed(page)).toHaveCount(0);
  await expect(page.locator('[data-node][data-bury-armed]')).toHaveCount(0);
  await page.mouse.move(20, 20);
  await expect(grip(page, 'files')).toHaveAttribute('data-capture-lost', 'true');
  await page.mouse.up();
  await expectStill(page, () => readout(page).textContent(), 'Files, Editor, Terminal');
});

test('Enter leaves the armed pointer gesture active until pointer release', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  await handle.focus();
  await pushPast(page, 'files', 40);
  await expect(handle).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Terminal');
});

test('losing pointer capture cancels an armed gesture', async ({ page }) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  await handle.evaluate((element) => {
    element.addEventListener(
      'gotpointercapture',
      (event) => {
        element.setAttribute('data-captured-pointer', String((event as PointerEvent).pointerId));
      },
      { once: true },
    );
  });
  await pushPast(page, 'files', 40);
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  const pointer = await handle.getAttribute('data-captured-pointer');
  expect(pointer).not.toBeNull();
  await handle.evaluate((element, id) => element.releasePointerCapture(Number(id)), pointer);
  await page.mouse.move(20, 20);
  await expect(armed(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(readout(page)).toHaveText('Files, Editor, Terminal');
});

test('a destroy-locked pane never arms the custom seam', async ({ page }) => {
  await openStory(page, STORY);
  await pushPast(page, 'editor', 200);
  await expectStill(page, () => armed(page).count(), 0);
  await page.mouse.up();
  await expectStill(page, () => readout(page).textContent(), 'Files, Editor, Terminal');
});

test('arrowing past the floor arms the custom seam, and Enter commits', async ({ page }) => {
  await openStory(page, STORY);
  await grip(page, 'files').focus();
  for (let i = 0; i < 30 && (await armed(page).count()) === 0; i++) {
    await page.keyboard.press('ArrowRight');
  }
  await expect(grip(page, 'files')).toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Files, Terminal');
  await expect(grip(page, 'files')).toBeFocused();
});

test('a primary drag replaces the keyboard gesture while a secondary press does nothing', async ({
  page,
}) => {
  await openStory(page, STORY);
  const handle = grip(page, 'files');
  await expect(handle).toHaveAttribute('aria-orientation', 'vertical');
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect(handle).toHaveAttribute('data-grip-active', '');

  const from = centerOf(await settledBox(handle));
  const before = await attr(page, 'files', 'aria-valuenow');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(from.x + 60, from.y, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  expect(await attr(page, 'files', 'aria-valuenow')).toBe(before);

  await dragMouse(page, from, { x: from.x + 30, y: from.y });
  await expect.poll(() => attr(page, 'files', 'aria-valuenow')).toBeGreaterThan(before);
  await expect(handle).not.toHaveAttribute('data-grip-active', '');
});

test('canceling a grip preserves the width another grip wrote', async ({ page }) => {
  await openStory(page, STORY);
  const files = page.locator('[data-node="cs-files"]');
  const editor = page.locator('[data-node="cs-editor"]');
  const before = (await settledBox(files)).w;
  const start = centerOf(await settledBox(grip(page, 'files')));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y);
  await expect.poll(async () => (await settledBox(files)).w).toBeCloseTo(before + 30, 0);
  await grip(page, 'editor').press('ArrowRight');
  const kept = (await settledBox(editor)).w;
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect.poll(async () => (await settledBox(files)).w).toBeCloseTo(before, 0);
  await expect.poll(async () => (await settledBox(editor)).w).toBeCloseTo(kept, 0);
});

test('custom seam reports release and keys, and stays silent on restored cancellation', async ({
  page,
}) => {
  await openStory(page, STORY);
  const report = page.getByTestId('cs-resize-report');
  const handle = grip(page, 'files');
  const start = centerOf(await settledBox(handle));
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 30, start.y);
  await expect(report).toHaveText('0');
  await page.mouse.up();
  await expect(report).toHaveText(/^1/);
  await handle.press('ArrowRight');
  await expect(report).toHaveText(/^2/);
  await handle.press('Home');
  await expect(report).toHaveText(/^3/);
  const next = centerOf(await settledBox(handle));
  await page.mouse.move(next.x, next.y);
  await page.mouse.down();
  await page.mouse.move(next.x + 20, next.y);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(report).toHaveText(/^3/);
});

test('a custom seam samples travel at half scale', async ({ page }) => {
  await openStory(page, STORY);
  await page.locator('.cs-seam-frame').evaluate((el) => {
    el.style.transform = 'scale(0.5)';
    el.style.transformOrigin = 'top left';
  });
  const handle = grip(page, 'files');
  const from = centerOf(await settledBox(handle));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y);
  await expect.poll(async () => centerOf(await settledBox(handle)).x).toBeCloseTo(from.x + 40, 0);
  await page.mouse.move(from.x + 95, from.y);
  await expect(handle).toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('Escape');
  await page.mouse.up();
});

test('a held custom seam tracks the pointer after a horizontal scroll', async ({ page }) => {
  await openStory(page, STORY);
  const frame = page.locator('.cs-seam-frame');
  await frame.evaluate((el) => {
    el.style.width = '550px';
    el.style.overflowX = 'auto';
  });
  const handle = grip(page, 'files');
  const from = centerOf(await settledBox(handle));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await frame.evaluate((el) => {
    el.scrollLeft = 70;
  });
  await page.mouse.move(from.x + 10, from.y);
  await expect.poll(async () => centerOf(await settledBox(handle)).x).toBeCloseTo(from.x + 10, 0);
  await page.mouse.up();
});

test('a held grip reports its surviving resize when another grip removes the seam', async ({
  page,
}) => {
  await openStory(page, STORY);
  const first = grip(page, 'files');
  const from = centerOf(await settledBox(first));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 30, from.y);
  const other = grip(page, 'editor');
  await other.focus();
  for (let step = 0; step < 24; step++) await page.keyboard.press('ArrowLeft');
  await expect(other).toHaveAttribute('data-grip-armed', '');
  await page.keyboard.press('Enter');
  await expect(readout(page)).toHaveText('Files, Terminal');
  await expect(page.getByTestId('cs-resize-report')).toContainText('Files');
  await page.mouse.up();
});
