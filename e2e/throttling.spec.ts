import { expect, test } from '@playwright/test';
import { openStory } from './fixtures.js';

const BOUNCE = 'throttling--bounce';
const FLOOD = 'throttling--cold-start-flood';
const TRUTH = 'throttling--truth-vs-published';

for (const [label, args] of [
  ['passthrough', 'arg-throttled=false'],
  ['zero dwell', 'arg-dwellMs=0'],
] as const) {
  test(`replay publishes its initial hide and every bounce phase in ${label}`, async ({ page }) => {
    await page.goto(`/?story=${BOUNCE}&${args}`);
    const bounce = page.getByRole('button', { name: /^Bounce/ });
    await bounce.click();
    await expect(page.locator('.throttling-table tbody .is-published')).toHaveCount(3);
    await expect(bounce).toBeEnabled();

    const states = page.locator('.throttling-state strong');
    await states.evaluate((el) => {
      const observed: string[] = [];
      const observer = new MutationObserver(() => {
        const state = el.textContent ?? '';
        if (state !== observed.at(-1)) observed.push(state);
        el.setAttribute('data-observed', observed.join(' '));
      });
      observer.observe(el, { childList: true, characterData: true, subtree: true });
    });

    await bounce.click();
    await expect(page.locator('.throttling-table tbody .is-published')).toHaveCount(7);
    await expect(states).toHaveAttribute('data-observed', 'hidden visible hidden visible');
  });
}

test('the first withheld countdown ignores a corrected wall clock', async ({ page }) => {
  await page.addInitScript(() => {
    const now = Date.now;
    Date.now = () => now() - 3_600_000;
  });
  await page.goto(`/?story=${BOUNCE}&arg-dwellMs=400`);
  const demo = page.locator('.throttling-demo');
  await demo.evaluate((el) => {
    const observer = new MutationObserver(() => {
      const first = el.querySelector('.throttling-pending strong')?.textContent;
      if (!first) return;
      el.setAttribute('data-first-deadline', first);
      observer.disconnect();
    });
    observer.observe(el, { childList: true, subtree: true });
  });
  await page.getByRole('button', { name: /^Bounce/ }).click();
  await expect(demo).toHaveAttribute('data-first-deadline', /^[1-9]\d{0,2}ms$/);
});

test('Bounce reports the dwell of the published transition', async ({ page }) => {
  await page.goto(`/?story=${BOUNCE}`);
  const bounce = page.getByRole('button', { name: /^Bounce/ });
  await expect(bounce).toBeEnabled();
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await bounce.dispatchEvent('click');
  await page.clock.runFor(260);
  const row = page.locator('.throttling-table tbody .is-published');
  await expect(row).toContainText('2 suppressed');
  const held = Number((await row.textContent())?.match(/held (\d+)ms/)?.[1]);
  expect(held).toBeGreaterThanOrEqual(150);
  expect(held).toBeLessThan(190);
});

test('Bounce keeps keyboard focus and blocks replay until the final dwell publishes', async ({
  page,
}) => {
  await page.goto(`/?story=${BOUNCE}`);
  const bounce = page.getByRole('button', { name: /^Bounce/ });
  await expect(bounce).toBeEnabled();
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await bounce.focus();
  await page.keyboard.press('Enter');
  await expect(bounce).toBeDisabled();
  await expect(bounce).toBeFocused();
  await page.clock.runFor(120);
  const rows = page.locator('.throttling-table tbody tr');
  await expect(rows).toHaveCount(3);
  await page.keyboard.press('Enter');
  await page.clock.runFor(150);
  await expect(rows).toHaveCount(3);
  await expect(bounce).toBeEnabled();
  await expect(bounce).toBeFocused();
  await page.keyboard.press('Enter');
  await page.clock.runFor(300);
  await expect(rows).toHaveCount(7);
});

test('passthrough Bounce describes and preserves its log when dwell changes', async ({ page }) => {
  await page.goto(`/?story=${BOUNCE}&arg-throttled=false`);
  await expect(page.getByText(/every truth transition publishes immediately/)).toBeVisible();
  await page.getByRole('button', { name: /^Bounce/ }).click();
  const published = page.locator('.throttling-table tbody .is-published');
  await expect(published).toHaveCount(3);
  await page.getByTestId('addon-control').click();
  const dwell = page.locator('input#dwellMs');
  await dwell.press('End');
  await expect(dwell).toHaveValue('400');
  await page.getByRole('button', { name: 'Close modal' }).click();
  await expect(published).toHaveCount(3);
});

test('passthrough Flood describes immediate publication and keeps panels when timing changes', async ({
  page,
}) => {
  await page.goto(`/?story=${FLOOD}&arg-throttled=false`);
  await expect(page.getByText(/all 24 panels publish immediately/)).toBeVisible();
  await page.getByRole('button', { name: 'Register 24 panels' }).click();
  const count = page.getByText(/published visible:/);
  await expect(count).toHaveText(/24 \/ 24/);
  await page.getByTestId('addon-control').click();
  for (const [id, max] of [
    ['notifyMs', '200'],
    ['staggerBatch', '25'],
    ['staggerMs', '400'],
  ] as const) {
    const range = page.locator(`input#${id}`);
    await range.press('End');
    await expect(range).toHaveValue(max);
  }
  await page.getByRole('button', { name: 'Close modal' }).click();
  await expect(count).toHaveText(/24 \/ 24/);
});

test('passthrough Truth vs Published keeps churning when inactive timing changes', async ({
  page,
}) => {
  await page.goto(`/?story=${TRUTH}&arg-throttled=false`);
  await page.getByRole('button', { name: 'Start churn' }).click();
  await page.getByTestId('addon-control').click();
  for (const [id, max] of [
    ['notifyMs', '200'],
    ['dwellMs', '400'],
  ] as const) {
    const range = page.locator(`input#${id}`);
    await range.press('End');
    await expect(range).toHaveValue(max);
  }
  await page.getByRole('button', { name: 'Close modal' }).click();
  await expect(page.getByRole('button', { name: 'Stop churn' })).toBeVisible();
});

test('the readout shows a truth-only lifecycle change before it publishes', async ({ page }) => {
  await openStory(page, `${TRUTH}&arg-dwellMs=400&arg-churnMs=600`);
  const first = page.getByRole('row').filter({ hasText: 'tvp-1' });
  await page.getByRole('button', { name: 'Start churn' }).click();
  await expect(first.getByRole('cell')).toHaveText(['tvp-1', 'hidden', 'visible']);
  await expect(first.getByRole('cell')).toHaveText(['tvp-1', 'hidden', 'hidden']);
});

test('reset publishes an empty flood before IDs can be registered again', async ({ page }) => {
  await page.goto(
    '/?story=throttling--cold-start-flood&arg-notifyMs=200&arg-staggerBatch=1&arg-staggerMs=25',
  );
  const count = page.getByText(/published visible:/);
  const flood = page.getByRole('button', { name: 'Register 24 panels' });
  const reset = page.getByRole('button', { name: 'Reset', exact: true });
  await flood.click();
  await expect(count).toHaveText(/24 \/ 24/);

  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await reset.dispatchEvent('click');
  await expect(count).toHaveText(/0 \/ 24/);
  await flood.dispatchEvent('click');
  await expect(count).toHaveText(/0 \/ 24/);
  await page.clock.resume();
  await expect(count).toHaveText(/24 \/ 24/);
});

test('the largest flood batch publishes all 24 panels in its first wave', async ({ page }) => {
  await page.goto(
    '/?story=throttling--cold-start-flood&arg-notifyMs=32&arg-staggerBatch=25&arg-staggerMs=400',
  );
  const flood = page.getByRole('button', { name: 'Register 24 panels' });
  await expect(flood).toBeEnabled();
  await page.getByTestId('addon-control').click();
  await expect(page.locator('input#staggerBatch')).toHaveAttribute('max', '25');
  await page.getByRole('button', { name: 'Close modal' }).click();
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await flood.dispatchEvent('click');
  await page.clock.runFor(100);
  await expect(page.getByText(/published visible:/)).toHaveText(/24 \/ 24/);
});

test('the parent zone takes one slot in the first flood wave', async ({ page }) => {
  await page.goto(`/?story=${FLOOD}&arg-notifyMs=32&arg-staggerBatch=24&arg-staggerMs=400`);
  const flood = page.getByRole('button', { name: 'Register 24 panels' });
  await expect(page.getByText(/parent zone uses one slot/)).toBeVisible();
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await flood.dispatchEvent('click');
  await page.clock.runFor(100);
  const count = page.getByText(/published visible:/);
  await expect(count).toHaveText(/23 \/ 24/);
  await page.clock.runFor(400);
  await expect(count).toHaveText(/24 \/ 24/);
});
