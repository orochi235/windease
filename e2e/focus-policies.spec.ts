import { expect, type Page, test } from '@playwright/test';
import { boxOf, openStory, settledBox } from './fixtures.js';

/**
 * `successorPolicy` and `navigationPolicy` both decide where the caret goes,
 * and both are only observable once a real focus move has happened — the store
 * consults them on destroy and on a key, not on render.
 */

const SUCCESSOR = 'policies--focus-successor--sending-focus-home';
const NAVIGATION = 'policies--navigation--wrapping-at-the-ends';

/** Each story pairs a built-in board with a policy-carrying one, so every
 *  assertion is a contrast rather than a bare value. */
const board = (page: Page, which: 'builtin' | 'custom') =>
  page.locator(`.pol-row > div:nth-child(${which === 'builtin' ? 1 : 2})`);

const focused = (page: Page, which: 'builtin' | 'custom') =>
  board(page, which).locator('.pol-readout code');

test.describe('successorPolicy', () => {
  test('keeps the whole comparison visible at a 768 pixel viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 780 });
    await openStory(page, `${SUCCESSOR}&mode=preview`);
    const custom = await settledBox(board(page, 'custom').locator('.pol-column'));
    expect(custom.x + custom.w).toBeLessThanOrEqual(768);
  });

  test('keyboard focus enters the built-in board first', async ({ page }) => {
    await openStory(page, `${SUCCESSOR}&mode=preview`);
    await expect(focused(page, 'builtin')).toHaveText('(nobody)');
    await expect(focused(page, 'custom')).toHaveText('(nobody)');
    await page.keyboard.press('Tab');
    await expect(board(page, 'builtin').getByRole('group', { name: 'Home' })).toBeFocused();
  });

  test('a policy claims the destroy the built-in would answer differently', async ({ page }) => {
    await openStory(page, SUCCESSOR);
    await board(page, 'builtin').getByRole('button', { name: 'Close Bravo' }).click();
    await board(page, 'custom').getByRole('button', { name: 'Close Bravo' }).click();

    // Built-in walks to the next visible sibling; the policy returns Home.
    await expect(focused(page, 'builtin')).toHaveText('Charlie');
    await expect(focused(page, 'custom')).toHaveText('Home');
  });

  test('a policy that defers on this reason leaves the built-in in charge', async ({ page }) => {
    await openStory(page, SUCCESSOR);

    // The same pane, hidden rather than destroyed: the policy returns
    // `undefined` for that reason, so both boards must agree.
    await board(page, 'builtin').getByTestId('hide-bravo').click();
    await board(page, 'custom').getByTestId('hide-bravo').click();

    await expect(focused(page, 'builtin')).toHaveText('Charlie');
    await expect(focused(page, 'custom')).toHaveText('Charlie');
  });

  test('closing Home hands focus to Alpha', async ({ page }) => {
    await openStory(page, SUCCESSOR);
    await board(page, 'custom').getByTestId('close-home').click();
    await expect(focused(page, 'custom')).toHaveText('Alpha');
    await expect(board(page, 'custom').locator('[data-node="alpha"] .pol-pane')).toHaveCSS(
      'outline-style',
      'solid',
    );
  });

  test('a hidden Home leaves the next visible sibling in charge', async ({ page }) => {
    await openStory(page, SUCCESSOR);
    // Dispatch a click without focusing the button, as pointer activation can do.
    await board(page, 'custom').getByTestId('hide-home').dispatchEvent('click');
    await expect(focused(page, 'custom')).toHaveText('Alpha');
    await board(page, 'custom').getByTestId('close-bravo').click();
    await expect(focused(page, 'custom')).toHaveText('Charlie');
  });

  test('removing the last pane moves keyboard focus to the empty status', async ({ page }) => {
    await openStory(page, SUCCESSOR);
    const custom = board(page, 'custom');
    await custom.getByTestId('hide-home').press('Enter');
    for (const id of ['alpha', 'bravo', 'charlie'])
      await custom.getByTestId(`close-${id}`).press('Enter');
    await expect(focused(page, 'custom')).toHaveText('(nobody)');
    await expect(custom.locator('.pol-readout')).toBeFocused();
  });
});

/**
 * Firefox's own F6 takes focus off the page, with or without the library. Hold it off after the
 * library has had the key, noting on `<html>` whether the library claimed it.
 */
const holdBrowserF6 = (page: Page) =>
  page.evaluate(() => {
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'F6') return;
      document.documentElement.dataset.f6Claimed = String(e.defaultPrevented);
      e.preventDefault();
    });
  });

test.describe('navigationPolicy', () => {
  test('keeps model focus inside an open native modal on F6', async ({ page }) => {
    await openStory(page, NAVIGATION);
    const alpha = board(page, 'builtin').getByRole('group', { name: 'Alpha' });
    await alpha.click();
    await alpha.evaluate((pane) => {
      const dialog = document.createElement('dialog');
      const button = document.createElement('button');
      button.textContent = 'Keep focus here';
      dialog.append(button);
      pane.append(dialog);
      dialog.showModal();
    });
    await holdBrowserF6(page);
    await page.keyboard.press('F6');
    await expect(page.locator('html')).toHaveAttribute('data-f6-claimed', 'false');
    await expect(focused(page, 'builtin')).toHaveText('Alpha');
    await expect(page.getByRole('button', { name: 'Keep focus here' })).toBeFocused();
  });

  for (const modal of [true, false]) {
    test(`cycles out of a closed shadow widget only when its background is reachable (modal: ${modal})`, async ({
      page,
    }) => {
      await openStory(page, NAVIGATION);
      const alpha = board(page, 'builtin').getByRole('group', { name: 'Alpha' });
      await alpha.click();
      await alpha.evaluate((pane, showModal) => {
        const host = pane.appendChild(document.createElement('div'));
        host.id = 'closed-widget';
        const shadow = host.attachShadow({ mode: 'closed' });
        const editor = document.createElement('input');
        if (showModal) {
          const dialog = shadow.appendChild(document.createElement('dialog'));
          dialog.append(editor);
          dialog.showModal();
        } else {
          shadow.append(editor);
        }
        editor.focus();
      }, modal);
      await expect(page.locator('#closed-widget')).toBeFocused();
      await holdBrowserF6(page);
      await page.keyboard.press('F6');
      await expect(page.locator('html')).toHaveAttribute('data-f6-claimed', String(!modal));
      await expect(focused(page, 'builtin')).toHaveText(modal ? 'Alpha' : 'Bravo');
      await expect(
        modal
          ? page.locator('#closed-widget')
          : board(page, 'builtin').getByRole('group', { name: 'Bravo' }),
      ).toBeFocused();
    });
  }

  test('moves the pane entry when a viewport breakpoint hides its selected pane', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await openStory(page, NAVIGATION);
    const layout = board(page, 'builtin');
    const alpha = layout.getByRole('group', { name: 'Alpha' });
    await alpha.click();
    await page.addStyleTag({
      content: '@media (max-width: 900px) { [data-node="alpha"] { visibility: hidden; } }',
    });
    await page.setViewportSize({ width: 850, height: 800 });
    await expect(layout.getByRole('group', { name: 'Bravo' })).toHaveAttribute('tabindex', '0');
  });

  test('keeps the whole comparison visible at a 768 pixel viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 780 });
    await openStory(page, `${NAVIGATION}&mode=preview`);
    const builtIn = await settledBox(board(page, 'builtin').locator('.pol-column'));
    const custom = board(page, 'custom');
    const customBox = await settledBox(custom.locator('.pol-column'));
    expect(customBox.y).toBeGreaterThan(builtIn.y);
    expect(customBox.x + customBox.w).toBeLessThanOrEqual(768);
    await custom.getByLabel('Alpha', { exact: true }).click();
    await page.keyboard.press('ArrowLeft');
    await expect(focused(page, 'custom')).toHaveText('Delta');
  });

  test('leaves focus at the start of the page so Tab enters the built-in board first', async ({
    page,
  }) => {
    await openStory(page, `${NAVIGATION}&mode=preview`);
    await expect(focused(page, 'builtin')).toHaveText('(nobody)');
    await expect(focused(page, 'custom')).toHaveText('(nobody)');
    await page.keyboard.press('Tab');
    await expect(board(page, 'builtin').getByRole('group', { name: 'Alpha' })).toBeFocused();
  });

  test('a policy reaches where geometry finds nothing', async ({ page }) => {
    await openStory(page, NAVIGATION);

    await board(page, 'builtin').getByLabel('Alpha').click();
    await page.keyboard.press('ArrowLeft');
    // Nothing is to the left of the first pane, and the built-in stops there.
    await expect(focused(page, 'builtin')).toHaveText('Alpha');

    await board(page, 'custom').getByLabel('Alpha').click();
    await page.keyboard.press('ArrowLeft');
    await expect(focused(page, 'custom')).toHaveText('Delta');
  });

  test('wraps to the first drawn pane when a sibling is hidden', async ({ page }) => {
    await openStory(page, NAVIGATION);
    await page.addStyleTag({ content: '[data-node="alpha"] { display: none }' });
    await board(page, 'custom').getByLabel('Delta').click();
    await page.keyboard.press('ArrowRight');
    await expect(focused(page, 'custom')).toHaveText('Bravo');
  });

  test('a policy follows the sibling order after a keyboard reorder', async ({ page }) => {
    await openStory(page, NAVIGATION);
    const custom = board(page, 'custom');
    const alpha = custom.getByLabel('Alpha', { exact: true });
    const bravo = custom.getByLabel('Bravo', { exact: true });
    await alpha.click();
    await page.keyboard.press('Shift+ArrowRight');
    await expect
      .poll(async () => (await boxOf(alpha)).x - (await boxOf(bravo)).x)
      .toBeGreaterThan(0);
    await page.keyboard.press('ArrowRight');
    await expect(focused(page, 'custom')).toHaveText('Charlie');
  });

  test('returning null refuses the move outright', async ({ page }) => {
    await openStory(page, NAVIGATION);

    await board(page, 'custom').getByLabel('Bravo').click();
    await expect(focused(page, 'custom')).toHaveText('Bravo');

    await page.keyboard.press('ArrowUp');
    await expect(focused(page, 'custom')).toHaveText('Bravo');
  });
});
