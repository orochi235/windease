import { expect, test } from '@playwright/test';
import { asNodeId, deserialize } from '../src/index.js';
import { openStory } from './fixtures.js';

const STORY = 'playground--playground';

test('Playground controls stay available when the sidebar reaches its capacity', async ({
  page,
}) => {
  await openStory(page, STORY);
  const controls = page.locator('.pg-zone-controls').filter({ hasText: 'Sidebar' });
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
  const restored = deserialize(JSON.parse(await page.locator('.pg-snap').inputValue()));
  expect(restored.getNode(asNodeId('main'))?.container?.config).toMatchObject({ maxItems: 4 });
});
