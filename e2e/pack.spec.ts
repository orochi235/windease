import { expect, type Page, test } from '@playwright/test';
import { openStory, settledBox } from './fixtures.js';

const STORY = 'pack--packed-boxes';
const ZONE = 'pack';

interface Placed {
  id: string;
  /** The size the box asked for, from its `w×h` title. */
  own: { w: number; h: number };
  rotation: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Every rendered box, relative to the zone's inside corner, with its title's size and turn. */
async function placed(page: Page): Promise<Placed[]> {
  return page.evaluate((root) => {
    const container = document.querySelector(`[data-node-container="${root}"]`);
    if (!container) return [];
    const origin = container.getBoundingClientRect();
    return [...container.querySelectorAll(':scope > [data-node]')].map((el) => {
      const r = el.getBoundingClientRect();
      const [w, h] = (el.textContent ?? '').match(/\d+/g)!.map(Number);
      const id = el.getAttribute('data-node') ?? '';
      const turned = container.querySelector(`[data-turned="${id}"]`) ? 90 : 0;
      return {
        id,
        own: { w: w!, h: h! },
        rotation: turned,
        x: Math.round(r.left - origin.left - container.clientLeft),
        y: Math.round(r.top - origin.top - container.clientTop),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
  }, ZONE);
}

const atOrigin = async (page: Page) =>
  (await placed(page)).filter((b) => b.x === 0 && b.y === 0).map((b) => b.id);

test.describe('the Pack story drives the packers from config', () => {
  test('boxes can extend past the dotted viewport outline', async ({ page }) => {
    await openStory(page, `${STORY}&arg-strategy=shelf&arg-height=120`);
    const viewport = page.locator('.pack-demo__viewport');
    await expect(viewport).toHaveCSS('height', '120px');
    expect(
      await viewport.evaluate((element) => getComputedStyle(element, '::after').outlineStyle),
    ).toBe('dotted');
    await expect
      .poll(async () => Math.max(...(await placed(page)).map((box) => box.y + box.h)))
      .toBeGreaterThan(120);
  });

  test('sort decides which box packs first', async ({ page }) => {
    await openStory(page, `${STORY}&arg-strategy=shelf`);
    await expect.poll(() => atOrigin(page)).toEqual(['box-1']);

    await openStory(page, `${STORY}&arg-strategy=shelf&arg-sort=height`);
    // 140×220, the tallest box, is seventh in the list.
    await expect.poll(() => atOrigin(page)).toEqual(['box-7']);
    expect(await placed(page)).toHaveLength(14);

    await openStory(page, `${STORY}&arg-strategy=shelf&arg-sort=width`);
    await expect.poll(() => atOrigin(page)).toEqual(['box-3']);
  });

  test('a second sort order breaks ties on the first', async ({ page }) => {
    // 90×30 (box-4) and 90×180 (box-14) tie on width; shelf places in order, row by row.
    const order = async () => {
      const boxes = await placed(page);
      const at = (id: string) => boxes.find((b) => b.id === id)!;
      const [a, b] = [at('box-4'), at('box-14')];
      return a.y < b.y || (a.y === b.y && a.x < b.x) ? 'box-4 first' : 'box-14 first';
    };
    await openStory(page, `${STORY}&arg-strategy=shelf&arg-sort=width`);
    await expect(page.getByTestId('pack-readout')).toHaveText('14 placed, 0 unplaced');
    expect(await order()).toBe('box-4 first');

    await openStory(page, `${STORY}&arg-strategy=shelf&arg-sort=width&arg-thenBy=height`);
    await expect.poll(order).toBe('box-14 first');
  });

  for (const strategy of ['shelf', 'skyline', 'column']) {
    test(`overflowMode unplaced keeps ${strategy} inside the container's height`, async ({
      page,
    }) => {
      const readout = page.getByTestId('pack-readout');
      await openStory(page, `${STORY}&arg-strategy=${strategy}&arg-height=200`);
      await expect(readout).toHaveText('14 placed, 0 unplaced');
      const contentBottom = Math.max(...(await placed(page)).map((b) => b.y + b.h));
      expect(contentBottom).toBeGreaterThan(200);
      const zone = await settledBox(page.locator(`[data-node-container="${ZONE}"]`));
      const counts = await settledBox(readout);
      expect(counts.y - zone.y).toBeGreaterThanOrEqual(contentBottom);

      await openStory(
        page,
        `${STORY}&arg-strategy=${strategy}&arg-height=200&arg-overflowMode=unplaced`,
      );
      await expect(readout).toHaveText(/^\d+ placed, [1-9]\d* unplaced$/);
      const boxes = await placed(page);
      await expect(readout).toHaveText(`${boxes.length} placed, ${14 - boxes.length} unplaced`);
      expect(Math.max(...boxes.map((b) => b.y + b.h))).toBeLessThanOrEqual(200);
    });
  }

  test('rotate turns a box too wide for the container, and the chrome reads the turn', async ({
    page,
  }) => {
    const wide = async () => (await placed(page)).find((b) => b.id === 'box-3')!;
    await openStory(page, `${STORY}&arg-strategy=shelf&arg-width=180`);
    await expect.poll(async () => (await wide()).w).toBe(200);

    await openStory(page, `${STORY}&arg-strategy=shelf&arg-width=180&arg-rotate=true`);
    await expect.poll(async () => (await wide()).rotation).toBe(90);
    expect(await wide()).toMatchObject({ w: 150, h: 200 });
    await expect(page.getByTestId('pack-readout')).toContainText(/, [1-9]\d* turned$/);
    const marker = await settledBox(page.locator('[data-turned="box-3"]'));
    const labelRight = await page.getByText('200×150', { exact: true }).evaluate((label) => {
      const range = document.createRange();
      range.selectNodeContents(label);
      return range.getBoundingClientRect().right;
    });
    expect(marker.x).toBeGreaterThanOrEqual(labelRight);
  });

  test('every box, turned or not, shows its whole dimensions clear of the turn marker', async ({
    page,
  }) => {
    await openStory(page, `${STORY}&arg-strategy=shelf&arg-width=240&arg-rotate=true`);
    await expect
      .poll(async () => (await placed(page)).find((box) => box.id === 'box-4'))
      .toMatchObject({ rotation: 90, w: 30, h: 90 });
    const hidden = await page.getByTestId('pack-box').evaluateAll((boxes) =>
      boxes
        .filter((box) => {
          const frame = box.getBoundingClientRect();
          const id = box.closest('[data-node]')?.getAttribute('data-node');
          const marker = document.querySelector(`[data-turned="${id}"]`)?.getBoundingClientRect();
          const range = document.createRange();
          const text: DOMRect[] = [];
          const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            range.selectNodeContents(walker.currentNode);
            text.push(...range.getClientRects());
          }
          return (
            text.length === 0 ||
            text.some(
              (side) =>
                side.left < frame.left ||
                side.right > frame.right ||
                side.top < frame.top ||
                side.bottom > frame.bottom ||
                (marker && side.right > marker.left && side.top < marker.bottom),
            )
          );
        })
        .map((box) => box.textContent),
    );
    expect(hidden).toEqual([]);
  });

  for (const strategy of ['shelf', 'skyline', 'column']) {
    test(`rotate places every ${strategy} box at its own size or turned, as its channel says`, async ({
      page,
    }) => {
      await openStory(page, `${STORY}&arg-strategy=${strategy}&arg-rotate=true&arg-sort=area`);
      await expect.poll(async () => (await placed(page)).length).toBe(14);
      for (const box of await placed(page)) {
        const want =
          box.rotation === 90 ? { w: box.own.h, h: box.own.w } : { w: box.own.w, h: box.own.h };
        expect({ w: box.w, h: box.h }, box.id).toEqual(want);
        expect(box.x + box.w, box.id).toBeLessThanOrEqual(480);
      }
    });
  }

  test('cols fixes the column count and widens the columns to fill the width', async ({ page }) => {
    const xs = async () => [...new Set((await placed(page)).map((b) => b.x))].sort((a, b) => a - b);
    await openStory(page, `${STORY}&arg-strategy=column&arg-columnSizing=count&arg-columnSize=3`);
    // (480 − 2·8) / 3 ≈ 154.7 wide: every box starts on one of three columns.
    await expect.poll(xs).toEqual([0, 163, 325]);

    await openStory(
      page,
      `${STORY}&arg-strategy=column&arg-columnSizing=count&arg-columnSize=3&arg-width=720`,
    );
    await expect.poll(xs).toEqual([0, 243, 485]);
  });

  test('limits the column count when the requested gaps would consume the width', async ({
    page,
  }) => {
    await openStory(
      page,
      `${STORY}&arg-strategy=column&arg-columnSizing=count&arg-width=160&arg-gap=8&arg-columnSize=30&arg-overflowMode=unplaced`,
    );
    const notice = page.getByRole('status');
    await expect(notice).toHaveText(
      'Only 20 of the requested 30 columns fit at this width and gap.',
    );
    const count = await settledBox(page.getByTestId('pack-readout'));
    expect((await settledBox(notice)).y).toBeGreaterThanOrEqual(count.y + count.h);
    expect((await placed(page)).length).toBeGreaterThan(0);

    await openStory(
      page,
      `${STORY}&arg-strategy=column&arg-columnSizing=count&arg-width=160&arg-gap=8&arg-columnSize=19`,
    );
    await expect(notice).toHaveCount(0);
    expect((await placed(page)).length).toBeGreaterThan(0);
  });

  test('justify places fixed-width columns in the width they leave', async ({ page }) => {
    const left = async () => Math.min(...(await placed(page)).map((b) => b.x));
    const base = `${STORY}&arg-strategy=column&arg-columnSizing=width&arg-columnSize=100`;
    await openStory(page, base);
    await expect.poll(left).toBe(0);
    // Four columns of 100 and three gaps of 8 leave 56 of 480.
    await openStory(page, `${base}&arg-justify=center`);
    await expect.poll(left).toBe(28);
    await openStory(page, `${base}&arg-justify=end`);
    await expect.poll(left).toBe(56);
  });
});

test('the Pocket story fits the full dimension label inside its smallest boxes', async ({
  page,
}) => {
  await openStory(page, 'pack--pocket');
  const label = page.getByTestId('pocket-box').getByText('20×20', { exact: true });
  await expect(label).toBeVisible();
  await expect(page.getByTestId('pocket-readout')).toContainText('pocketed (dashed outline)');
  await expect(page.getByTestId('pack-pocket')).toBeEmpty();
  await expect(page.getByTestId('pack-pocket')).toHaveCSS('border-top-style', 'dashed');
  expect(
    await label.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      return text.left >= box.left && text.right <= box.right && text.height <= box.height;
    }),
  ).toBe(true);
});

test('changing a control repacks the boxes', async ({ page }) => {
  // Every other spec here opens a fresh URL, which mounts a Provider for the first time and so
  // never exercises a store swapped under a live one.
  await openStory(page, `${STORY}&arg-strategy=shelf&arg-sort=none`);
  const before = await placed(page);

  await page.getByRole('button', { name: /Explore different versions/ }).click();
  await page.locator('input[type="radio"][name="sort"][value="area"]').check();

  await expect
    .poll(async () =>
      (await placed(page)).map((b) => `${b.id}@${Math.round(b.x)},${Math.round(b.y)}`).join(' '),
    )
    .not.toBe(before.map((b) => `${b.id}@${Math.round(b.x)},${Math.round(b.y)}`).join(' '));
});

for (const [story, control] of [
  [`${STORY}&arg-strategy=shelf&arg-width=160&arg-height=900`, 'gap'],
  ['pack--pocket&arg-width=240&arg-height=900', 'pocketUnder'],
] as const) {
  test(`changing ${control} in ${story.split('&')[0]} keeps the preview's scroll position`, async ({
    page,
  }) => {
    await openStory(page, story);
    const scroller = page.locator('.pack-demo');
    const scrollTop = () => scroller.evaluate((el) => el.scrollTop);
    await scroller.evaluate((el) => el.scrollTo(0, 150));
    expect(await scrollTop()).toBe(150);
    const before = JSON.stringify(await placed(page));
    await page.getByRole('button', { name: /Explore different versions/ }).click();
    await page.locator(`input#${control}`).fill('12');
    await expect.poll(async () => JSON.stringify(await placed(page))).not.toBe(before);
    expect(await scrollTop()).toBe(150);
  });
}
