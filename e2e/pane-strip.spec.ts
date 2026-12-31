import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, openStory, settledBox } from './fixtures.js';

const STORY = 'pane-strip--saved-sizes';
const seam = (page: Page, name: string) => page.getByRole('separator', { name });

async function expectWidth(page: Page, id: string, w: number): Promise<void> {
  await expect
    .poll(async () => Math.abs((await boxOf(page.getByTestId(`pane-${id}`))).w - w), {
      message: `${id} is ${w}`,
    })
    .toBeLessThan(1);
}

test('a pane strip saves a drag once, and gives back the size of a pane shown or opened again', async ({
  page,
}) => {
  await openStory(page, STORY);
  await expectWidth(page, 'main', 720 - 180 - 160);

  const grip = centerOf(await settledBox(seam(page, 'resize Files and Main')));
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x + 20, grip.y);
  await page.mouse.move(grip.x + 40, grip.y);
  await expectWidth(page, 'files', 220);
  await expect(page.getByTestId('pane-strip-saves')).toHaveText('0');
  await page.mouse.up();
  await expect(page.getByTestId('pane-strip-saves')).toHaveText('1');
  await expect(page.getByTestId('pane-strip-sizes')).toHaveText('files 220');
  await expectWidth(page, 'main', 720 - 220 - 160);

  await page.getByLabel('show Outline').uncheck();
  await expectWidth(page, 'main', 720 - 220);
  await page.getByLabel('show Outline').check();
  await expectWidth(page, 'outline', 160);

  await page.getByLabel('fold Files').check();
  await expect.poll(async () => (await boxOf(page.getByTestId('pane-files'))).w).toBeLessThan(100);
  await page.getByLabel('fold Files').uncheck();
  await expectWidth(page, 'files', 220);
  await expect(page.getByTestId('pane-strip-saves')).toHaveText('1');
});
