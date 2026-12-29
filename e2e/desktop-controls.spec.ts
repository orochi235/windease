import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const STORY = 'desktop-controls--window-controls&mode=preview';

const node = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);
const surface = (page: Page) => page.locator('.desktop-surface');

async function dragWindowTo(page: Page, id: string, to: { x: number; y: number }) {
  const window = node(page, id);
  const before = await settledBox(window);
  const title = page.locator(`[data-affordance-hit="desktop:drag:${id}"]`);
  const from = centerOf(await settledBox(title));
  await dragMouse(page, from, { x: from.x + to.x - before.x, y: from.y + to.y - before.y });
  await expect.poll(async () => (await boxOf(window)).x).toBeCloseTo(to.x, 0);
  await expect.poll(async () => (await boxOf(window)).y).toBeCloseTo(to.y, 0);
}

test.describe('desktop window controls', () => {
  test('close asks the host, which hides the window here; reopening shows it', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: 'close notes' }).click();
    await expect(node(page, 'notes')).toBeHidden();
    await page.getByTestId('reopen-notes').click();
    await expect(node(page, 'notes')).toBeVisible();
  });

  test('close answered by a confirm leaves the window until the user agrees', async ({ page }) => {
    await openStory(page, `${STORY}&arg-onClose=confirm`);
    await page.getByRole('button', { name: 'close mail' }).click();
    await expect(page.getByTestId('confirm-mail')).toBeVisible();
    await expect(node(page, 'mail')).toBeVisible();
    await page.getByTestId('confirm-mail').getByRole('button', { name: 'Close' }).click();
    await expect(node(page, 'mail')).toBeHidden();
  });

  test('a window locked against hiding offers no close light', async ({ page }) => {
    await openStory(page, `${STORY}&arg-lockMail=true`);
    await expect(page.getByRole('button', { name: 'zoom mail' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'close notes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'close mail' })).toHaveCount(0);
  });

  test('a shaded window can be closed without restoring its body', async ({ page }) => {
    await openStory(page, `${STORY}&arg-onClose=confirm`);
    await page.getByRole('button', { name: 'minimize mail' }).click();
    await page.getByRole('button', { name: 'close mail' }).click();
    await page.getByTestId('confirm-mail').getByRole('button', { name: 'Close' }).click();
    await expect(node(page, 'mail')).toBeHidden();
  });

  test('close works from the keyboard', async ({ page }) => {
    await openStory(page, STORY);
    await page.getByRole('button', { name: 'close notes' }).focus();
    await page.keyboard.press('Enter');
    await expect(node(page, 'notes')).toBeHidden();
    await expect(page.getByTestId('reopen-notes')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'close notes' })).toBeFocused();
  });

  test('reopening with Close disabled focuses the restored title bar', async ({ page }) => {
    await openStory(page, STORY.replace('&mode=preview', ''));
    await page.getByRole('button', { name: 'close notes' }).click();
    await page.getByTestId('addon-control').click();
    await page.locator('input#close').uncheck();
    await page.getByRole('button', { name: 'Close modal' }).click();
    await page.getByTestId('reopen-notes').press('Enter');
    await expect(page.locator('[data-affordance-hit="desktop:drag:notes"]')).toBeFocused();
  });

  test('a dismissed confirmation does not reclaim focus when Close returns', async ({ page }) => {
    await openStory(page, STORY.replace('&mode=preview', '&arg-onClose=confirm'));
    await page.getByTestId('addon-control').click();
    const closeSetting = page.locator('input#close');
    const close = page.locator('[data-affordance-hit="desktop:close:notes"]');
    await close.evaluate((el) => (el as HTMLButtonElement).click());
    await expect(page.getByTestId('confirm-notes')).toBeVisible();
    await closeSetting.evaluate((el) => (el as HTMLInputElement).click());
    await expect(close).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('confirm-notes')).toHaveCount(0);
    await closeSetting.focus();
    await closeSetting.evaluate((el) => (el as HTMLInputElement).click());
    await expect(close).toHaveCount(1);
    await expect(closeSetting).toBeFocused();
  });

  for (const onClose of ['hide', 'unregister']) {
    test(`closing with focus on the move control hands off after ${onClose}`, async ({ page }) => {
      await openStory(page, `${STORY}&arg-onClose=${onClose}`);
      const move = page.locator('[data-affordance-hit="desktop:drag:notes"]');
      const close = page.getByRole('button', { name: 'close notes' });
      await move.focus();
      await expect(move).toBeFocused();
      await close.evaluate((el: HTMLButtonElement) => el.click());
      await expect(page.getByTestId('reopen-notes')).toBeFocused();
    });

    test(`reopening after ${onClose} brings the window in front of a zoomed sibling`, async ({
      page,
    }) => {
      await openStory(page, `${STORY}&arg-onClose=${onClose}`);
      await page.getByRole('button', { name: 'close notes' }).click();
      await page.getByRole('button', { name: 'zoom mail' }).click();
      await page.getByTestId('reopen-notes').click();
      const notes = await settledBox(node(page, 'notes'));
      const spot = centerOf(notes);
      await expect
        .poll(() =>
          page.evaluate(
            ({ x, y }) =>
              document.elementFromPoint(x, y)?.closest('[data-node]')?.getAttribute('data-node'),
            spot,
          ),
        )
        .toBe('notes');
    });
  }

  test('the minimize control is painted as the yellow light', async ({ page }) => {
    await openStory(page, STORY);
    const paint = await page.getByRole('button', { name: 'minimize notes' }).evaluate((el) => {
      const { content, width, backgroundColor } = getComputedStyle(el, '::before');
      return { content, width, backgroundColor };
    });
    expect(paint).toEqual({ content: '""', width: '12px', backgroundColor: 'rgb(245, 158, 11)' });
  });

  test('the painted zoom light uses the actual clickable square', async ({ page }) => {
    await openStory(page, STORY);
    const zoom = page.getByRole('button', { name: 'zoom notes' });
    expect(await zoom.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)).toBe(
      'rgb(34, 197, 94)',
    );
    const center = centerOf(await settledBox(zoom));
    await page.mouse.click(center.x, center.y);
    await expect(page.getByRole('button', { name: 'restore size notes' })).toBeVisible();
  });

  test('controls covered by a zoomed window leave the tab order until it is restored', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const notesClose = page.getByRole('button', { name: 'close notes' });
    const notesMove = page.locator('[data-affordance-hit="desktop:drag:notes"]');
    const notesResize = page.locator(
      '[data-affordance-hit^="desktop:resize:"][data-affordance-hit$=":notes"]',
    );
    await expect(notesClose).toBeVisible();
    await expect(notesMove).toBeVisible();
    await expect.poll(() => notesResize.count()).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'zoom mail' }).click();
    await expect(notesClose).toHaveCount(0);
    await expect(notesMove).toHaveCount(0);
    await expect(notesResize).toHaveCount(0);
    const restoreMail = page.getByRole('button', { name: 'restore size mail' });
    await restoreMail.focus();
    await page.keyboard.press('Enter');
    await expect(notesClose).toBeVisible();
  });

  test('two higher windows can jointly cover a stoplight', async ({ page }) => {
    await openStory(page, `${STORY}&arg-side=end`);
    const close = page.getByRole('button', { name: 'close notes' });
    const light = await settledBox(close);
    const seam = light.x + light.w / 2;
    const y = light.y - 6;
    const palette = await settledBox(node(page, 'palette'));
    await dragWindowTo(page, 'palette', { x: seam + 1 - palette.w, y });
    await expect(close).toHaveCount(1);
    await dragWindowTo(page, 'mail', { x: seam - 1, y });
    await expect(close).toHaveCount(0);
  });

  test('a stoplight whose painted light is covered leaves the tab order', async ({ page }) => {
    await openStory(page, STORY);
    const close = page.getByRole('button', { name: 'close notes' });
    const square = await settledBox(close);
    const y = square.y - 6;
    await dragWindowTo(page, 'mail', { x: square.x + square.w / 2, y });
    await expect(close).toHaveCount(1);
    // One pixel of the clickable square is still bare, and none of the light.
    await dragWindowTo(page, 'mail', { x: square.x + 1, y });
    await expect(close).toHaveCount(0);
  });

  test('close confirmation takes focus and keeps the original request', async ({ page }) => {
    await openStory(page, `${STORY}&arg-onClose=confirm`);
    const mailWindow = await settledBox(node(page, 'mail'));
    const notesWindow = await settledBox(node(page, 'notes'));
    const title = { x: mailWindow.x + mailWindow.w / 2, y: mailWindow.y + 13 };
    await dragMouse(page, title, { x: title.x, y: title.y + 76 });
    await expect
      .poll(async () => (await boxOf(node(page, 'mail'))).y)
      .toBeGreaterThan(notesWindow.y + notesWindow.h);
    const mail = page.getByRole('button', { name: 'close mail' });
    await mail.focus();
    await page.keyboard.press('Enter');
    const prompt = page.getByRole('dialog', { name: 'Close mail?' });
    await expect(prompt.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect
      .poll(() =>
        prompt.evaluate((element) => element.contains(element.ownerDocument.activeElement)),
      )
      .toBe(true);
    // A programmatic click can issue another request even while the modal blocks input.
    await page.locator('[data-affordance-hit="desktop:close:notes"]').evaluate((el) => {
      (el as HTMLButtonElement).click();
    });
    await expect(prompt).toBeVisible();
    await expect(page.getByTestId('confirm-notes')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(prompt).toBeHidden();
    await expect(mail).toBeFocused();

    await page.keyboard.press('Enter');
    await prompt.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('reopen-mail')).toBeFocused();
  });

  test('resize handles outside the clipped desktop leave the tab sequence', async ({ page }) => {
    await openStory(page, STORY);
    const win = await settledBox(node(page, 'mail'));
    const rect = await settledBox(surface(page));
    const from = { x: win.x + win.w / 2, y: win.y + 12 };
    await dragMouse(page, from, { x: from.x, y: rect.y + rect.h - 14 });
    await expect
      .poll(async () => (await boxOf(node(page, 'mail'))).y + win.h)
      .toBeGreaterThan(rect.y + rect.h);
    await expect(page.locator('[data-affordance-hit="desktop:resize:s:mail"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'close mail' })).toBeVisible();
    expect(await page.locator('.stoplights-viewport').evaluate((el) => el.scrollTop)).toBe(0);
  });

  test('zoom fills the desktop, and a second press restores the window', async ({ page }) => {
    await openStory(page, STORY);
    const before = await settledBox(node(page, 'mail'));
    const desk = await settledBox(surface(page));
    await page.getByRole('button', { name: 'zoom mail' }).click();
    await expect
      .poll(() => boxOf(node(page, 'mail')))
      .toMatchObject({ x: desk.x, y: desk.y, w: desk.w, h: desk.h });
    await page.getByRole('button', { name: 'restore size mail' }).click();
    await expect.poll(() => boxOf(node(page, 'mail'))).toMatchObject({ ...before });
  });

  test('dragging a zoomed window by its title bar restores its size under the pointer', async ({
    page,
  }) => {
    await openStory(page, STORY);
    const before = await settledBox(node(page, 'mail'));
    await page.getByRole('button', { name: 'zoom mail' }).click();
    await expect
      .poll(async () => (await boxOf(node(page, 'mail'))).w)
      .toBeGreaterThan(before.w + 20);
    const zoomed = await settledBox(node(page, 'mail'));
    const from = { x: zoomed.x + zoomed.w / 2, y: zoomed.y + 13 };
    const to = { x: from.x, y: from.y + 80 };
    await dragMouse(page, from, to);
    await expect
      .poll(async () => Math.round((await boxOf(node(page, 'mail'))).w))
      .toBe(Math.round(before.w));
    const after = await settledBox(node(page, 'mail'));
    expect(after.w).toBeCloseTo(before.w, 0);
    expect(after.h).toBeCloseTo(before.h, 0);
    expect(to.x).toBeGreaterThan(after.x);
    expect(to.x).toBeLessThan(after.x + after.w);
    expect(to.y).toBeGreaterThan(after.y);
    expect(to.y).toBeLessThan(after.y + 26);
  });

  test('a window with placement.controls: [] carries no buttons', async ({ page }) => {
    await openStory(page, STORY);
    await expect(page.getByRole('button', { name: 'close notes' })).toHaveCount(1);
    await expect(
      page.locator('[data-affordance-hit$=":palette"][data-affordance-kind="click"]'),
    ).toHaveCount(0);
  });

  test('end-side title controls leave the northeast corner usable', async ({ page }) => {
    await openStory(page, `${STORY}&arg-side=end`);
    const win = await settledBox(node(page, 'notes'));
    const corner = await settledBox(
      page.locator('[data-affordance-hit="desktop:resize:ne:notes"]'),
    );
    const button = await settledBox(page.getByRole('button', { name: 'zoom notes' }));
    expect(button.x + button.w).toBeLessThan(win.x + win.w);
    const from = centerOf(corner);
    await dragMouse(page, from, { x: from.x + 25, y: from.y - 10 });
    await expect.poll(async () => (await boxOf(node(page, 'notes'))).w).toBeGreaterThan(win.w);
    await expect(page.getByRole('button', { name: 'zoom notes' })).toBeVisible();
  });

  test('turning every control off leaves no buttons', async ({ page }) => {
    await openStory(page, `${STORY}&arg-close=false&arg-minimize=false&arg-zoom=false`);
    await expect(page.locator('[data-affordance-kind="click"]')).toHaveCount(0);
  });
});
