import { expect, type Page, test } from '@playwright/test';
import { openStory } from './fixtures.js';

/**
 * The tab stop when a pane is hidden by something the DOM never reports. Each
 * case changes the page and presses Tab, with nothing in between.
 */

const pane = (page: Page, id: string) => page.locator(`[data-node="${id}"]`).first();

test.beforeEach(async ({ page }) => {
  await openStory(page, 'policies--navigation--wrapping-at-the-ends');
  await pane(page, 'alpha').click();
  // A control just ahead of the layout, for Tab to leave from. It goes inside Ladle's scrolling
  // `<main>`, which Firefox makes a tab stop of its own.
  await page.evaluate(() => {
    const before = document.createElement('input');
    before.type = 'checkbox';
    before.id = 'before';
    document.querySelector('.windease-focus-root')!.before(before);
  });
});

test('Tab enters the next pane when a checkbox outside hides the selected one', async ({
  page,
}) => {
  await page.addStyleTag({
    content: 'body:has(#before:checked) [data-node="alpha"] { visibility: hidden }',
  });
  await page.locator('#before').focus();
  await expect(pane(page, 'alpha')).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(pane(page, 'bravo')).toBeFocused();
});

test('Tab enters the next pane once a pane’s box gains a shadow root with no slot', async ({
  page,
}) => {
  await page.locator('#before').focus();
  await pane(page, 'alpha').evaluate((el) => {
    let host = el.parentElement!;
    if (host.querySelector('[data-node="bravo"]')) {
      // Every pane shares this box, so give the first one its own.
      host = document.createElement('div');
      el.replaceWith(host);
      host.append(el);
    }
    return new Promise<void>((done) =>
      setTimeout(() => {
        host.attachShadow({ mode: 'open' });
        done();
      }, 50),
    );
  });
  await page.keyboard.press('Tab');
  await expect(pane(page, 'bravo')).toBeFocused();
});

test('Tab enters the next pane while an effect holds the selected one hidden', async ({ page }) => {
  await page.locator('#before').focus();
  await page.addStyleTag({
    content: `@keyframes away { from, 49% { opacity: 1 } 50%, to { visibility: hidden } }
      [data-node="alpha"] { animation: away 0.6s linear both }`,
  });
  // Nothing marks the frame that hides the pane, halfway through.
  await expect(pane(page, 'alpha')).toHaveCSS('visibility', 'hidden');
  await page.keyboard.press('Tab');
  await expect(pane(page, 'bravo')).toBeFocused();
});

test('the tab stop leaves a pane as soon as a delayed effect hides it', async ({ page }) => {
  await page.addStyleTag({
    content: `@keyframes gone { from, to { visibility: hidden } }
      [data-node="alpha"] { animation: gone 60s linear 0.3s }`,
  });
  await expect(pane(page, 'bravo')).toHaveAttribute('tabindex', '0');
});
