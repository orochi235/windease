import { expect, test } from '@playwright/test';
import { asNodeId, deserialize } from '../src/index.js';
import { boxOf, expectStill, openStory, settledBox } from './fixtures.js';

const STORY = 'playground--playground';

test('Playground controls stay available when the sidebar reaches its capacity', async ({
  page,
}) => {
  await openStory(page, STORY);
  const controls = page.getByRole('group', { name: 'Sidebar', exact: true });
  const capacity = controls.getByLabel('maxItems');
  await capacity.fill('1');
  await expect(page.locator('[data-node="widget-2"]')).toHaveCount(0);
  await expect(capacity).toBeVisible();
  await capacity.fill('');
  await expect(page.locator('[data-node="widget-2"]')).toBeVisible();
});

test('Playground switches grid capacity and exports a restorable snapshot', async ({ page }) => {
  await openStory(page, STORY);
  const controls = page.locator('.pg-zone-controls').filter({ hasText: 'Main' });
  await controls.getByLabel('maxCols').fill('3');
  await expect(controls.getByLabel('cols', { exact: true })).toHaveValue('');
  await controls.getByLabel('maxItems').fill('4');
  await expect(controls.getByLabel('maxCols')).toHaveValue('');
  await controls.getByLabel('allowsPinning').uncheck();
  await expect(page.locator('[data-node="panel-1"]').getByTitle('Pin')).toBeDisabled();
  await page.getByRole('button', { name: 'Snapshot' }).click();
  const restored = deserialize(
    JSON.parse(await page.getByRole('textbox', { name: 'Serialized store snapshot' }).inputValue()),
  );
  expect(restored.getNode(asNodeId('main'))?.container?.config).toMatchObject({ maxItems: 4 });
  expect(restored.getNode(asNodeId('sidebar'))?.container?.strategyId).toBe('strip');
  const root = asNodeId('root');
  expect(restored.getNode(root)?.lifecycle.state).toBe('visible');
  restored.hideNode(root);
  expect(restored.truth.getNode(root)?.lifecycle.state).toBe('hidden');
});

test('Playground keeps the Dock visible in a short canvas with a snapshot open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 360 });
  await openStory(page, STORY);
  await page.getByRole('button', { name: 'Snapshot' }).click();
  const dock = page.locator('[data-node="dock"]');
  await expect.poll(async () => (await boxOf(dock)).h).toBeGreaterThanOrEqual(79);
  await dock.scrollIntoViewIfNeeded();
  await expect(dock.getByText('Tool 1', { exact: true })).toBeVisible();
});

test('Playground keeps Main usable at the gutter minimum and names its panel controls', async ({
  page,
}) => {
  await openStory(page, STORY);
  await page.locator('[data-affordance-hit="resize-y-main"]').press('Home');
  const area = page.locator('[data-node-container="main"].pg-zone-inner');
  await expect.poll(async () => (await boxOf(area)).h).toBeGreaterThan(40);
  const panel = page.locator('[data-node="panel-1"]');
  await expect(panel.getByRole('button', { name: 'Close' })).toBeVisible();
  const pin = panel.getByRole('button', { name: 'Pin' });
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await pin.click();
  await expect(panel.getByRole('button', { name: 'Unpin' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a full Playground sidebar disables adding a widget until space opens', async ({ page }) => {
  await openStory(page, STORY);
  const capacity = page
    .locator('.pg-zone-controls')
    .filter({ hasText: 'Sidebar' })
    .getByLabel('maxItems');
  const add = page.getByRole('button', { name: '+ Widget → Sidebar' });
  await capacity.fill('2');
  await expect(add).toBeDisabled();
  for (const invalid of ['2.5', '0']) {
    await capacity.fill(invalid);
    await expect(add).toBeDisabled();
  }
  await capacity.fill('3');
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page.locator('[data-node="widget-3"]')).toBeVisible();
  await expect(add).toBeDisabled();
});

test('the Playground gutters leave room for the controls and Dock tools at their limits', async ({
  page,
}) => {
  await openStory(page, STORY);
  const horizontal = page.locator('[data-affordance-hit="resize-x-main-dock"]');
  const main = page.locator('[data-node="main"]');
  const sidebar = page.locator('[data-node="sidebar"]');
  await horizontal.press('Home');
  expect((await settledBox(main)).w).toBeGreaterThanOrEqual(229);
  await expect(main.getByLabel('maxItems')).toBeVisible();
  await horizontal.press('End');
  expect((await settledBox(sidebar)).w).toBeGreaterThanOrEqual(169);
  await expect(sidebar.getByLabel('maxItems')).toBeVisible();

  await page.locator('[data-affordance-hit="resize-y-main"]').press('End');
  const tools = page.locator('[data-node-container="dock"].pg-zone-inner');
  expect((await settledBox(tools)).h).toBeGreaterThan(35);
  await expect(tools.getByText('Tool 1', { exact: true })).toBeVisible();
});

test('a full Playground Main disables additions and leaves no unplaced panel in the snapshot', async ({
  page,
}) => {
  await openStory(page, STORY);
  const capacity = page
    .locator('.pg-zone-controls')
    .filter({ hasText: 'Main' })
    .getByLabel('maxItems');
  const add = page.getByRole('button', { name: '+ Panel → Main' });
  await capacity.fill('2');
  await expect(add).toBeDisabled();
  await page.getByRole('button', { name: 'Snapshot' }).click();
  let restored = deserialize(JSON.parse(await page.locator('.pg-snap').inputValue()));
  expect(restored.getNode(asNodeId('panel-3'))).toBeUndefined();
  await capacity.fill('3');
  await add.click();
  await expect(page.locator('[data-node="panel-3"]')).toBeVisible();
  await expect(add).toBeDisabled();
  await page.getByRole('button', { name: 'Snapshot' }).click();
  restored = deserialize(JSON.parse(await page.locator('.pg-snap').inputValue()));
  expect(restored.getNode(asNodeId('panel-4'))).toBeUndefined();
});

test('Playground stops adding to Main when its capped rows and columns are full', async ({
  page,
}) => {
  await openStory(page, STORY);
  const controls = page.locator('.pg-zone-controls').filter({ hasText: 'Main' });
  const add = page.getByRole('button', { name: '+ Panel → Main' });
  await controls.getByLabel('maxRows').fill('1');
  await expect(add).toBeDisabled();
  await controls.getByLabel('cols', { exact: true }).fill('3');
  await add.click();
  await expect(page.locator('[data-node="panel-3"]')).toBeVisible();
  await expect(add).toBeDisabled();
});

test('the keyboard cannot move an emptied Playground zone out of its place', async ({ page }) => {
  await openStory(page, STORY);
  for (const id of ['panel-1', 'panel-2']) {
    await page.locator(`[data-node="${id}"]`).getByRole('button', { name: 'Close' }).click();
  }
  const main = page.locator('[data-node="main"]');
  await expect(page.locator('[data-node="panel-2"]')).toHaveCount(0);
  const before = await settledBox(main);
  for (const key of ['ArrowRight', 'ArrowDown']) {
    await main.focus();
    await expect(main).toBeFocused();
    await page.keyboard.press(`Shift+${key}`);
    await expectStill(page, () => settledBox(main), before);
  }
});

test('Playground panes keep their buttons in reach in a crowded or finely divided zone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await openStory(page, STORY);
  await page.locator('[data-affordance-hit="resize-x-main-dock"]').press('Home');
  const buttonsFit = (id: string) =>
    page.locator(`[data-node="${id}"]`).evaluate((pane) => {
      const { left, right, bottom } = pane.getBoundingClientRect();
      return [...pane.querySelectorAll('button')].every((button) => {
        const box = button.getBoundingClientRect();
        return box.width > 0 && box.left >= left && box.right <= right && box.bottom <= bottom;
      });
    });

  const cols = page
    .locator('.pg-zone-controls')
    .filter({ hasText: 'Main' })
    .getByLabel('cols', { exact: true });
  for (const count of ['4', '40']) {
    await cols.fill(count);
    await settledBox(page.locator('[data-node="panel-2"]'));
    await expect.poll(() => buttonsFit('panel-2')).toBe(true);
  }
  await page.locator('[data-node="panel-2"]').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('[data-node="panel-2"]')).toHaveCount(0);

  const add = page.getByRole('button', { name: '+ Tool → Dock' });
  for (let n = 3; n <= 8; n++) await add.click();
  const last = page.locator('[data-node="tool-8"]');
  await expect(last.locator('.pg-drag')).toHaveCSS('touch-action', 'auto');
  await settledBox(last);
  const sidebar = await settledBox(page.locator('[data-node="sidebar"]'));
  const canvas = await settledBox(page.locator('[data-node-container="root"]'));
  expect(sidebar.x + sidebar.w).toBeLessThanOrEqual(canvas.x + canvas.w + 1);
  await expect.poll(() => buttonsFit('tool-8')).toBe(true);
  await last.getByRole('button', { name: 'Close' }).click();
  await expect(last).toHaveCount(0);
});

test('Mixed Provenance names its declared panes and removes imperative panes by creation order', async ({
  page,
}) => {
  await openStory(page, 'declarative--mixed-provenance');
  for (const id of ['jsx-a', 'jsx-b', 'jsx-c']) {
    await expect(page.locator(`[data-node="${id}"] header`)).toHaveText(id);
  }

  const remove = page.getByRole('button', { name: '− last imperative' });
  await expect(page.locator('[data-node="imp-2"]')).toBeVisible();
  await remove.click();
  await expect(page.locator('[data-node="imp-2"]')).toHaveCount(0);
  await expect(page.locator('[data-node="imp-1"]')).toBeVisible();
  await page.getByRole('button', { name: '+ imperative panel' }).click();
  await expect(page.locator('[data-node="imp-3"]')).toBeVisible();
  await remove.click();
  await expect(page.locator('[data-node="imp-3"]')).toHaveCount(0);
  await expect(page.locator('[data-node="imp-1"]')).toBeVisible();
});
