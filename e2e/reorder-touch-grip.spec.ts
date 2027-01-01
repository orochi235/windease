import { expect, type Page, test } from '@playwright/test';
import { centerOf, openStory, settledBox } from './fixtures.js';

// Real touch input, through the browser's own gesture handling, exists only
// as a Chromium DevTools command; Playwright's touchscreen can only tap.
test.skip(({ browserName }) => browserName !== 'chromium', 'touch input needs CDP');
test.use({ hasTouch: true });

/** Swipe down from `testId`, and report whether a drag was under way and how far anything scrolled. */
async function swipe(page: Page, testId: string) {
  await page.evaluate(() => {
    const seen = { canceled: false, scrolled: false };
    Object.assign(window, { seen });
    window.addEventListener('pointercancel', () => (seen.canceled = true), true);
    window.addEventListener('scroll', () => (seen.scrolled = true), true);
  });
  // An element with no box of its own is pressed on what it renders.
  const from = await page.getByTestId(testId).evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x: x + width / 2, y: y + Math.min(height / 2, 10) };
  });
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: y === undefined ? [] : [{ x: from.x, y, id: 1 }],
    });
  await send('touchStart', from.y);
  for (let i = 1; i <= 10; i++) {
    await send('touchMove', from.y - i * 6);
    await page.waitForTimeout(16);
  }
  const dragging = (await page.getByTestId('windease-drag-overlay').count()) > 0;
  await send('touchEnd');
  await cdp.detach();
  const seen = await page.evaluate(
    () => (window as unknown as { seen: { canceled: boolean; scrolled: boolean } }).seen,
  );
  return { dragging, ...seen };
}

/** Give the page something to scroll, so an unclaimed swipe has somewhere to go. */
async function open(page: Page, css = '') {
  await openStory(page, 'reorder--handle');
  await page.addStyleTag({
    content: `html, body { height: auto !important; overflow: visible !important; }
      body::after { content: ''; display: block; height: 3000px; } ${css}`,
  });
  await settledBox(page.getByTestId('row-sent'));
}

const DRAGS = { dragging: true, canceled: false, scrolled: false };
const SCROLLS = { dragging: false, canceled: true, scrolled: true };

for (const display of ['block', 'inline', 'contents'] as const) {
  test(`a swipe on a ${display} handle drags, and leaves its display alone`, async ({ page }) => {
    await open(page, `body [data-testid="grip-sent"] { display: ${display} !important; }`);
    expect(await swipe(page, 'grip-sent')).toEqual(DRAGS);
    await expect(page.getByTestId('grip-sent')).toHaveCSS('display', display);
  });
}

test('a swipe drags a handle made inline by a rule the DOM never announces', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('[data-testid="grip-sent"] { display: inline !important; }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
  expect(await swipe(page, 'grip-sent')).toEqual(DRAGS);
});

test('a swipe on the rest of the row scrolls the page', async ({ page }) => {
  await open(page);
  expect(await swipe(page, 'row-sent')).toEqual(SCROLLS);
});

test('a scroller inside an inline handle still scrolls', async ({ page }) => {
  await open(page, 'body [data-testid="grip-sent"] { display: inline !important; }');
  await page.getByTestId('grip-sent').evaluate((grip) => {
    grip.innerHTML =
      '<span data-testid="scroller" style="display:inline-block;width:60px;height:24px;overflow:auto">' +
      '<span style="display:block;height:400px">⋮</span></span>';
  });
  const at = centerOf(await settledBox(page.getByTestId('scroller')));
  expect(at.x).toBeGreaterThan(0);
  expect(await swipe(page, 'scroller')).toEqual(SCROLLS);
});

test('an inline handle that authors pan-y keeps its swipe for the page', async ({ page }) => {
  await open(
    page,
    'body [data-testid="grip-sent"] { display: inline !important; touch-action: pan-y !important; }',
  );
  expect(await swipe(page, 'grip-sent')).toEqual(SCROLLS);
});
