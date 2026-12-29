import { expect, type Page, test } from '@playwright/test';
import { boxOf, centerOf, dragMouse, expectStill, openStory, settledBox } from './fixtures.js';

const TABLE = 'grid--periodic-table';

const element = (page: Page, id: string) => page.locator(`[data-node="${id}"]`);

async function place(page: Page, id: string, col: number, row: number): Promise<void> {
  await page.getByTestId('cell-target').selectOption(id);
  await page.getByTestId('cell-col').fill(String(col));
  await page.getByTestId('cell-row').fill(String(row));
  await page.getByRole('button', { name: 'Place' }).click();
}

test('the outer grid tracks fit inside the zone border when padding is zero', async ({ page }) => {
  await openStory(page, 'grid--grid&arg-padding=0');
  const zone = page.locator('[data-node-container="grid"]');
  await expect(zone.locator('[data-node="panel-4"]')).toBeVisible();
  await expect
    .poll(() =>
      zone.evaluate((el) => {
        const root = el.getBoundingClientRect();
        const pane = el.querySelector('[data-node="panel-4"]')!.getBoundingClientRect();
        return [
          pane.right - (root.x + el.clientLeft + el.clientWidth),
          pane.bottom - (root.y + el.clientTop + el.clientHeight),
        ].map(Math.round);
      }),
    )
    .toEqual([0, 0]);
});

test('the content-sized grid redraws its tiles when the controls change', async ({ page }) => {
  await openStory(page, 'grid--content-sized-grid');
  const tiles = page.locator('[data-node^="card-"]');
  await expect(tiles).toHaveCount(5);
  await page.getByTestId('addon-control').click();
  await page.locator('input#tileCount').fill('2');
  await expect(page.getByTestId('tiling')).toContainText('2 x 1');
  await expect(tiles).toHaveCount(2);
  await page.locator('input#width').fill('200');
  await expect(page.getByTestId('tiling')).toContainText('1 x 2');
  await expect
    .poll(async () => {
      const [first, second] = [
        await boxOf(element(page, 'card-1')),
        await boxOf(element(page, 'card-2')),
      ];
      return [Math.round(second.x - first.x), second.y > first.y];
    })
    .toEqual([0, true]);
});

test.describe('grid placement.cell — periodic table', () => {
  test('each element sits at its group and period, leaving the gaps open', async ({ page }) => {
    await openStory(page, TABLE);
    const h = await settledBox(element(page, 'h'));
    const he = await settledBox(element(page, 'he'));
    const ne = await settledBox(element(page, 'ne'));
    const be = await settledBox(element(page, 'be'));
    const b = await settledBox(element(page, 'b'));

    expect(Math.abs(he.y - h.y)).toBeLessThan(1);
    expect(Math.abs(he.x - ne.x)).toBeLessThan(1);
    expect(ne.y).toBeGreaterThan(he.y);
    // Ten empty groups (3–12) between Be and B.
    expect(b.x - be.x).toBeGreaterThan(10 * be.w);
  });

  test('a cell someone already holds sends the newcomer to unplaced', async ({ page }) => {
    await openStory(page, TABLE);
    await place(page, 'h', 17, 0);
    await expect(element(page, 'h')).toHaveCount(0);
    const status = page.getByTestId('unplaced');
    await expect(status).toHaveText('Unplaced: h');
    await expect(status).toBeInViewport();
    await expect(element(page, 'he')).toBeVisible();
  });

  test('refusing placement onto a flowed element leaves it free to flow later', async ({
    page,
  }) => {
    await openStory(page, TABLE);
    const before = await settledBox(element(page, 'h'));
    const source = centerOf(await settledBox(element(page, 'o')));
    const be = await settledBox(element(page, 'be'));
    await dragMouse(page, source, { x: be.x + 6 * be.w, y: be.y + be.h / 2 });
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'o'))).y))
      .toBe(Math.round(before.y));
    await place(page, 'h', 1, 0);
    await expect(
      page.getByText('That cell contains a flowing element. Choose an empty cell.'),
    ).toBeVisible();
    const oxygen = await settledBox(element(page, 'o'));
    const hydrogen = await settledBox(element(page, 'h'));
    expect(oxygen.x).toBeCloseTo(hydrogen.x + hydrogen.w + 4, 0);
    expect(oxygen.y).toBeCloseTo(hydrogen.y, 0);
    await place(page, 'h', 2, 0);
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'o'))).x))
      .toBe(Math.round(before.x));
  });

  test('the occupied-cell notice clears once a drag frees the cell', async ({ page }) => {
    await openStory(page, TABLE);
    const notice = page.getByText('That cell contains a flowing element. Choose an empty cell.');
    const h = await settledBox(element(page, 'h'));
    const period2 = (await settledBox(element(page, 'be'))).y;
    // Measured per drag: the notice moves the table down while it shows.
    const dragOxygenToPeriod2 = async () => {
      const be = await settledBox(element(page, 'be'));
      const from = centerOf(await settledBox(element(page, 'o')));
      await dragMouse(page, from, { x: be.x + 6 * (be.w + 4) + be.w / 2, y: be.y + be.h / 2 });
    };
    await dragOxygenToPeriod2();
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'o'))).y))
      .toBe(Math.round(h.y));
    await place(page, 'h', 1, 0);
    await expect(notice).toBeVisible();
    for (const change of [
      () => page.getByTestId('cell-target').selectOption('he'),
      () => page.getByTestId('cell-col').fill('2'),
      () => page.getByTestId('cell-row').fill('1'),
    ]) {
      await change();
      await expect(notice).toHaveCount(0);
      await place(page, 'h', 1, 0);
      await expect(notice).toBeVisible();
    }
    await page.getByTestId('cell-drop').check();
    await expect(notice).toBeVisible();
    await dragOxygenToPeriod2();
    await expect(notice).toHaveCount(0);
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'o'))).y))
      .toBe(Math.round(period2));
  });

  test('cell mode refuses a drop onto an occupied cell without clearing the old cell', async ({
    page,
  }) => {
    await openStory(page, TABLE);
    await page.getByTestId('cell-drop').check();
    const oxygen = await settledBox(element(page, 'o'));
    const neon = await settledBox(element(page, 'ne'));
    await dragMouse(page, centerOf(oxygen), centerOf(neon));
    await expectStill(page, () => boxOf(element(page, 'o')), oxygen);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: none');
  });

  test('the empty third period remains available for a cell drop', async ({ page }) => {
    await openStory(page, TABLE);
    const originalThird = await settledBox(element(page, 'na'));
    for (const [index, id] of ['na', 'mg', 'al', 'si', 'p', 's', 'cl', 'ar'].entries()) {
      await place(page, id, index + 2, 0);
    }
    await page.getByTestId('cell-drop').check();
    const oxygen = centerOf(await settledBox(element(page, 'o')));
    await dragMouse(page, oxygen, centerOf(originalThird));
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'o'))).y))
      .toBe(Math.round(originalThird.y));
  });

  test('requires both coordinates and restores the form defaults on reset', async ({ page }) => {
    await openStory(page, TABLE);
    const row = page.getByTestId('cell-row');
    const col = page.getByTestId('cell-col');
    const target = page.getByTestId('cell-target');
    const neon = await settledBox(element(page, 'ne'));
    await col.fill('2');
    await row.fill('');
    await page.getByRole('button', { name: 'Place' }).click();
    await expect(row).toHaveValue('');
    await expectStill(page, () => boxOf(element(page, 'ne')), neon);
    await place(page, 'h', 18, 0);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: h');
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(target).toHaveValue('ne');
    await expect(col).toHaveValue('17');
    await expect(row).toHaveValue('1');
    await page.getByRole('button', { name: 'Place' }).click();
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: none');
  });

  test('a row past the last period sends the element to unplaced without shrinking the tiles', async ({
    page,
  }) => {
    await openStory(page, TABLE);
    const before = await settledBox(element(page, 'he'));
    await place(page, 'ne', 17, 3);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: ne');
    await expect(element(page, 'ne')).toHaveCount(0);
    expect((await settledBox(element(page, 'he'))).h).toBe(before.h);
  });

  test('a cell past the last column sends the element to unplaced', async ({ page }) => {
    await openStory(page, TABLE);
    await place(page, 'ar', 18, 2);
    await expect(element(page, 'ar')).toHaveCount(0);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: ar');
  });

  test('moving an element to a free cell moves it there', async ({ page }) => {
    await openStory(page, TABLE);
    const be = await settledBox(element(page, 'be'));
    await place(page, 'mg', 5, 1);
    const mg = () => boxOf(element(page, 'mg'));
    await expect.poll(async () => Math.abs((await mg()).y - be.y)).toBeLessThan(1);
    await expect.poll(async () => (await mg()).x).toBeGreaterThan(be.x + 3 * be.w);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: none');
  });

  test('dragging an element clears its cell, so it drops into the first free cell', async ({
    page,
  }) => {
    await openStory(page, TABLE);
    const cellDrop = page.getByTestId('cell-drop');
    await cellDrop.check();
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(cellDrop).not.toBeChecked();
    const h = await settledBox(element(page, 'h'));
    const be = await settledBox(element(page, 'be'));
    const from = centerOf(await settledBox(element(page, 'o')));
    // An empty stretch of period 2.
    const to = { x: be.x + 6 * be.w, y: be.y + be.h / 2 };
    await dragMouse(page, from, to);

    // The one flowing element takes the first free cell: group 2, period 1.
    await expect
      .poll(async () => {
        const o = await boxOf(element(page, 'o'));
        return [Math.round(o.x - be.x), Math.round(o.y - h.y)];
      })
      .toEqual([0, 0]);
  });
});

test.describe('grid drop.cell — periodic table', () => {
  test('a drag lands in the empty cell under the pointer, keeping it', async ({ page }) => {
    await openStory(page, TABLE);
    await page.getByTestId('cell-drop').check();
    const be = await settledBox(element(page, 'be'));
    const from = centerOf(await settledBox(element(page, 'o')));
    // The middle of group 8 of period 2, six cells right of Be.
    const to = { x: be.x + 6 * (be.w + 4) + be.w / 2, y: be.y + be.h / 2 };
    await dragMouse(page, from, to);

    await expect
      .poll(async () => {
        const o = await boxOf(element(page, 'o'));
        return Math.round((o.x - be.x) / (be.w + 4));
      })
      .toBe(6);
    expect(Math.abs((await settledBox(element(page, 'o'))).y - be.y)).toBeLessThan(1);
    await expect(page.getByTestId('unplaced')).toHaveText('Unplaced: none');
  });
});

const DOCK = 'grid--dock';

function zoneOf(page: Page, nodeId: string) {
  return page.evaluate(
    (id) =>
      document
        .querySelector(`[data-node="${id}"]`)
        ?.closest('[data-node-container]')
        ?.getAttribute('data-node-container') ?? null,
    nodeId,
  );
}

async function dragInto(page: Page, id: string, zone: string): Promise<void> {
  const from = centerOf(await settledBox(element(page, id)));
  const to = await settledBox(page.locator(`[data-node-container="${zone}"]`));
  await dragMouse(page, from, { x: to.x + to.w - 20, y: to.y + to.h / 2 });
}

test.describe('grid fixed cells — dock', () => {
  test('icons keep their cell size instead of filling the grid', async ({ page }) => {
    await openStory(page, DOCK);
    for (const id of ['phone', 'mail']) {
      const b = await settledBox(element(page, id));
      expect([Math.round(b.w), Math.round(b.h)]).toEqual([56, 56]);
    }
  });

  test('the library wraps after as many icons as fit across', async ({ page }) => {
    await openStory(page, DOCK);
    // (456 + 12) / (56 + 12) → 6 columns, so the seventh app starts row two.
    const mail = await settledBox(element(page, 'mail'));
    const clock = await settledBox(element(page, 'clock'));
    const news = await settledBox(element(page, 'news'));
    expect(Math.round(clock.y - mail.y)).toBe(0);
    expect(Math.round(news.x - mail.x)).toBe(0);
    expect(Math.round(news.y - mail.y)).toBe(68);
  });

  test('a drag within the library previews the reorder before the drop', async ({ page }) => {
    await openStory(page, DOCK);
    const mail = await settledBox(element(page, 'mail'));
    const from = centerOf(mail);
    const to = centerOf(await settledBox(element(page, 'music')));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    // Maps slides into the slot Mail left while the pointer is still down.
    await expect
      .poll(async () => Math.round((await boxOf(element(page, 'maps'))).x))
      .toBe(Math.round(mail.x));
    await page.mouse.up();
  });

  test('an icon dropped on the dock joins it, and a sixth is refused', async ({ page }) => {
    await openStory(page, DOCK);
    await dragInto(page, 'mail', 'dock');
    await expect.poll(() => zoneOf(page, 'mail')).toBe('dock');
    await expect(element(page, 'mail')).toHaveCSS('width', '56px');

    await dragInto(page, 'maps', 'dock');
    await page.waitForTimeout(200);
    expect(await zoneOf(page, 'maps')).toBe('app-library');
  });

  test('changing the dock alignment keeps the moved icons', async ({ page }) => {
    await openStory(page, DOCK);
    await dragInto(page, 'mail', 'dock');
    await expect.poll(() => zoneOf(page, 'mail')).toBe('dock');
    const before = await settledBox(element(page, 'phone'));
    await page.getByTestId('addon-control').click();
    await page.locator('input[name="justify"][value="start"]').check();
    await page.getByRole('button', { name: 'Close modal' }).click();
    await expect.poll(async () => (await boxOf(element(page, 'phone'))).x).toBeLessThan(before.x);
    await expect.poll(() => zoneOf(page, 'mail')).toBe('dock');
  });

  test('justify evenly spaces the dock icons, and respaces them after a drop', async ({ page }) => {
    await openStory(page, DOCK);
    const spaces = async (ids: string[], read = settledBox) => {
      const zone = await read(page.locator('[data-node-container="dock"]'));
      const boxes = (await Promise.all(ids.map((id) => read(element(page, id))))).sort(
        (a, b) => a.x - b.x,
      );
      // Children sit inside the zone's 1px border, in the 480px viewport the
      // strategy lays out: 12px padding, then 456px.
      const left = zone.x + 1 + 12;
      const inner = { left, right: left + 456 };
      const out = [boxes[0]!.x - inner.left];
      for (let i = 1; i < boxes.length; i++) {
        out.push(boxes[i]!.x - (boxes[i - 1]!.x + boxes[i - 1]!.w) - 12);
      }
      const last = boxes[boxes.length - 1]!;
      out.push(inner.right - (last.x + last.w));
      return out.map((v) => Math.round(v));
    };

    // 456px inside the padding, 4 × 56 + 3 × 12 occupied: 196 / 5 = 39.2 each.
    const four = await spaces(['phone', 'safari', 'messages', 'camera']);
    for (const v of four) expect(Math.abs(v - 39)).toBeLessThanOrEqual(1);

    await dragInto(page, 'mail', 'dock');
    await expect.poll(() => zoneOf(page, 'mail')).toBe('dock');
    // 5 × 56 + 4 × 12 occupied: 128 / 6 ≈ 21.3 each.
    await expect
      .poll(async () => {
        const five = await spaces(['phone', 'safari', 'messages', 'camera', 'mail'], boxOf);
        return five.filter((v) => Math.abs(v - 21) > 1);
      })
      .toEqual([]);
  });

  test('justify start keeps the icons at the left, one gap apart', async ({ page }) => {
    await page.goto(`/?story=${DOCK}&arg-justify=start`);
    await expect(element(page, 'phone')).toBeVisible({ timeout: 30_000 });
    const zone = await settledBox(page.locator('[data-node-container="dock"]'));
    const phone = await settledBox(element(page, 'phone'));
    const safari = await settledBox(element(page, 'safari'));
    // The zone's 1px border, then its 12px padding.
    expect(Math.round(phone.x - zone.x)).toBe(13);
    expect(Math.round(safari.x - phone.x)).toBe(68);
  });
});

test.describe('grid align', () => {
  test("align: 'end' moves the library's rows into the leftover height", async ({ page }) => {
    await openStory(page, `${DOCK}&arg-align=start`);
    const top = (await settledBox(element(page, 'mail'))).y;
    await openStory(page, `${DOCK}&arg-align=end`);
    await expect.poll(async () => (await boxOf(element(page, 'mail'))).y).toBeGreaterThan(top + 20);
  });
});
