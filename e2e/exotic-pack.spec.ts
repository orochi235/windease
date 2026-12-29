import { expect, type Page, test } from '@playwright/test';
import { centerOf, dragMouse, openStory, settledBox } from './fixtures.js';

const STORY = 'exotic--pack--scenarios';
/** `preset` runs the strategy the preset names. */
const STRATEGIES = ['preset', 'shelf', 'skyline', 'column'] as const;
type Strategy = (typeof STRATEGIES)[number];

/** Preset id → how many boxes render: those with a size, less any a bounded bin leaves out. */
const SCENARIOS: [string, number | Record<Strategy, number>][] = [
  ['pinterest-home-feed', 49],
  ['newspaper-front-on-phone', 13],
  ['flickr-justified-rows', 40],
  ['google-photos-panoramas', 38],
  ['masonry-images-loading', 20],
  ['texturepacker-pow2-sheet', 320],
  ['kenney-sprite-sheet', 300],
  ['flat-pack-van-floor', { preset: 7, shelf: 7, skyline: 7, column: 6 }],
  ['explorer-icons-125pct', 40],
];

interface Placed {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

async function open(page: Page, scenario: string, strategy: string, width = 0): Promise<void> {
  const args = `&arg-scenario=${scenario}&arg-strategy=${strategy}${width ? `&arg-width=${width}` : ''}`;
  await openStory(page, `${STORY}${args}`);
}

/** Every rendered box of the scenario's root, relative to the container's corner. */
async function placed(page: Page, scenario: string): Promise<Placed[]> {
  return page.evaluate((root) => {
    const container = document.querySelector(`[data-node-container="${root}"]`);
    if (!container) return [];
    const origin = container.getBoundingClientRect();
    return [...container.querySelectorAll(':scope > [data-node]')].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-node') ?? '',
        x: r.left - origin.left - container.clientLeft,
        y: r.top - origin.top - container.clientTop,
        w: r.width,
        h: r.height,
      };
    });
  }, `${scenario}:root`);
}

/** Pairs of boxes that overlap by more than subpixel rounding. */
function overlapping(boxes: Placed[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const apart =
        a.x + a.w <= b.x + 0.5 ||
        b.x + b.w <= a.x + 0.5 ||
        a.y + a.h <= b.y + 0.5 ||
        b.y + b.h <= a.y + 0.5;
      if (!apart) found.push(`${a.id}/${b.id}`);
    }
  }
  return found;
}

test.describe('exotic pack scenarios render without overlap through the React layer', () => {
  for (const [scenario, counts] of SCENARIOS) {
    test(`${scenario}: every packer renders its boxes, none overlapping`, async ({ page }) => {
      for (const strategy of STRATEGIES) {
        await open(page, scenario, strategy);
        await expect(
          page.locator(`[data-node-container="${scenario}:root"] > [data-node]`),
          strategy,
        ).toHaveCount(typeof counts === 'number' ? counts : counts[strategy]);
        const boxes = await placed(page, scenario);
        expect(overlapping(boxes), strategy).toEqual([]);
      }
    });
  }
});

test('Explorer file names wrap onto the lines provided by their tiles', async ({ page }) => {
  await open(page, 'explorer-icons-125pct', 'preset');
  const labels = page.locator('.exotic-pack__label');
  await expect(labels).toHaveCount(40);
  const lines = await labels.evaluateAll((elements) =>
    elements.map((label) => {
      const tile = label.closest('[data-node]')!;
      return {
        actual: Math.round(label.getBoundingClientRect().height / 19.2),
        expected: 1 + Math.round((tile.getBoundingClientRect().height - 96) / 19.2),
      };
    }),
  );
  expect(new Set(lines.map(({ actual }) => actual))).toEqual(new Set([1, 2, 3]));
  for (const { actual, expected } of lines) expect(actual).toBe(expected);
});

/** Distinct left edges of every box but `except`, rounded and sorted. */
const lefts = (boxes: Placed[], except?: string): number[] =>
  [...new Set(boxes.filter((b) => b.id !== except).map((b) => Math.round(b.x)))].sort(
    (a, b) => a - b,
  );

test.describe('Pinterest’s centered masonry', () => {
  const wideId = 'pinterest-home-feed#9';

  test('centers four columns in the 28px they leave, the full-bleed module at the left edge', async ({
    page,
  }) => {
    await open(page, 'pinterest-home-feed', 'preset');
    const boxes = await placed(page, 'pinterest-home-feed');
    const wide = boxes.find((b) => b.id === wideId)!;
    expect(wide.x).toBeCloseTo(0, 0);
    expect(wide.w).toBeCloseTo(1200, 0);
    expect(lefts(boxes, wideId)).toEqual([14, 266, 518, 770]);
  });

  test('centers two columns when the feed narrows to 600px', async ({ page }) => {
    await open(page, 'pinterest-home-feed', 'preset', 600);
    const boxes = await placed(page, 'pinterest-home-feed');
    expect(boxes.find((b) => b.id === wideId)!.x).toBeCloseTo(0, 0);
    expect(lefts(boxes, wideId)).toEqual([56, 308]);
    expect(overlapping(boxes)).toEqual([]);
  });
});

test('a TexturePacker sheet marks every sprite it turned, over that sprite’s box', async ({
  page,
}) => {
  await open(page, 'texturepacker-pow2-sheet', 'preset');
  await expect(page.getByTestId('exotic-stats')).toContainText(
    '320 placed, 0 unplaced, 128 turned',
  );
  const marks = page.locator('[data-turned]');
  await expect(marks).toHaveCount(128);
  const boxes = await placed(page, 'texturepacker-pow2-sheet');
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const marked = await marks.evaluateAll((els) => {
    const container = document.querySelector(
      '[data-node-container="texturepacker-pow2-sheet:root"]',
    )!;
    const origin = container.getBoundingClientRect();
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute('data-turned') ?? '',
        x: r.left - origin.left - container.clientLeft,
        y: r.top - origin.top - container.clientTop,
        w: r.width,
        h: r.height,
      };
    });
  });
  const off = marked.filter((m) => {
    const box = byId.get(m.id);
    return (
      !box ||
      Math.abs(box.x - m.x) > 0.5 ||
      Math.abs(box.y - m.y) > 0.5 ||
      Math.abs(box.w - m.w) > 0.5 ||
      Math.abs(box.h - m.h) > 0.5
    );
  });
  expect(off.map((m) => m.id)).toEqual([]);
});

test.describe('a 20ft container floor as a bin', () => {
  test('shelf loads 9 EUR pallets inside the floor and leaves 2 on the dock', async ({ page }) => {
    await open(page, 'iso-20ft-eur-pallets', 'shelf');
    await expect(page.getByTestId('exotic-stats')).toContainText('9 placed, 2 unplaced, 1 turned');
    const boxes = await placed(page, 'iso-20ft-eur-pallets');
    expect(boxes).toHaveLength(9);
    const outside = boxes.filter(
      (b) => b.x < -0.5 || b.y < -0.5 || b.x + b.w > 235.5 || b.y + b.h > 590.5,
    );
    expect(outside).toEqual([]);
    await expect(page.locator('[data-turned]')).toHaveCount(1);
  });

  test('the preset’s own skyline turns 7 pallets and loads all 11', async ({ page }) => {
    await open(page, 'iso-20ft-eur-pallets', 'preset');
    await expect(page.getByTestId('exotic-stats')).toContainText('11 placed, 0 unplaced, 7 turned');
    await expect(page.locator('[data-turned]')).toHaveCount(7);
  });
});

test('Flickr’s justified rows each run the full 1060px width, but the last', async ({ page }) => {
  await open(page, 'flickr-justified-rows', 'preset');
  const boxes = await placed(page, 'flickr-justified-rows');
  expect(boxes).toHaveLength(40);
  const rows = new Map<number, Placed[]>();
  for (const b of boxes) {
    const y = Math.round(b.y);
    rows.set(y, [...(rows.get(y) ?? []), b]);
  }
  const ordered = [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r);
  expect(ordered.length).toBeGreaterThan(1);
  for (const row of ordered.slice(0, -1)) {
    expect(Math.min(...row.map((b) => b.x))).toBeCloseTo(0, 0);
    expect(Math.max(...row.map((b) => b.x + b.w))).toBeCloseTo(1060, 0);
  }
  const last = ordered.at(-1)!;
  expect(Math.max(...last.map((b) => b.x + b.w))).toBeLessThan(1059);
  expect(overlapping(boxes)).toEqual([]);
});

test('the story reports the packing it shows', async ({ page }) => {
  await open(page, 'masonry-images-loading', 'column');
  await expect(page.getByTestId('exotic-stats')).toContainText(
    '20 placed, 10 unplaced, 0 turned, 800px wide',
  );
});

test('preset details describe the current packer and viewport', async ({ page }) => {
  await open(page, 'pinterest-home-feed', 'column', 600);
  const details = page.getByRole('region', { name: 'Preset details' });
  await expect(details.getByRole('row', { name: /Viewport/ })).toContainText('600 ×');
  await details.getByRole('tab', { name: 'JSX' }).click();
  await expect(details.getByRole('tabpanel', { name: 'JSX' })).toContainText('strategyId="column"');
  await expect(details.getByRole('tabpanel', { name: 'JSX' })).toContainText('viewport={{ w: 600,');
});

test('picking another preset from the dropdown packs it', async ({ page }) => {
  await open(page, 'pinterest-home-feed', 'preset');
  await expect(
    page.locator('[data-node-container="pinterest-home-feed:root"] > [data-node]'),
  ).toHaveCount(49);

  await page.getByTestId('preset-picker').selectOption('flickr-justified-rows');
  await expect(
    page.locator('[data-node-container="flickr-justified-rows:root"] > [data-node]'),
  ).toHaveCount(40);

  await page.getByTestId('preset-picker').selectOption('google-keep-notes');
  await expect(
    page.locator('[data-node-container="google-keep-notes:root"] > [data-node]'),
  ).not.toHaveCount(0);

  await page.getByTestId('addon-control').click();
  const scenario = page.locator('select#scenario');
  await expect(scenario).toHaveValue('google-keep-notes');
  await scenario.selectOption('pinterest-home-feed');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('preset-picker')).toHaveValue('pinterest-home-feed');
});

test('Keep targets the note in the pointed column and Reset restores the original order', async ({
  page,
}) => {
  const scenario = 'google-keep-notes';
  await open(page, scenario, 'preset');
  const before = (await placed(page, scenario)).map((item) => item.id);
  const third = centerOf(await settledBox(page.getByText('note 3', { exact: true })));
  const second = await settledBox(page.getByText('note 2', { exact: true }));
  await dragMouse(page, third, { x: second.x + second.w / 2, y: second.y + 2 });
  await expect
    .poll(async () => (await placed(page, scenario)).slice(0, 3).map((item) => item.id))
    .toEqual([before[0], before[2], before[1]]);
  await page.getByTestId('preset-reset').click();
  await expect
    .poll(async () => (await placed(page, scenario)).map((item) => item.id))
    .toEqual(before);
});

test('Keep packed into shelves inserts before or after a note by its left and right halves', async ({
  page,
}) => {
  const scenario = 'google-keep-notes';
  for (const [side, order] of [
    [0.25, [0, 2, 1]],
    [0.75, [1, 0, 2]],
  ] as const) {
    await open(page, scenario, 'shelf');
    const before = (await placed(page, scenario)).map((item) => item.id);
    const source = side < 0.5 ? 'note 3' : 'note 1';
    const from = centerOf(await settledBox(page.getByText(source, { exact: true })));
    const second = await settledBox(page.locator(`[data-node="${before[1]}"]`));
    await dragMouse(page, from, { x: second.x + second.w * side, y: second.y + second.h / 2 });
    await expect
      .poll(async () => (await placed(page, scenario)).slice(0, 3).map((item) => item.id))
      .toEqual(order.map((index) => before[index]));
  }
});

test.describe('Keep on touch screens', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'touch input needs CDP');
  test.use({ hasTouch: true });

  test('a swipe scrolls and a hold reorders', async ({ page }) => {
    const scenario = 'google-keep-notes';
    await open(page, scenario, 'preset');
    const order = async () => (await placed(page, scenario)).map((item) => item.id);
    const viewport = page.locator('.exotic-pack__viewport');
    const swipe = async (
      from: { x: number; y: number },
      to: { x: number; y: number },
      hold: number,
    ) => {
      const session = await page.context().newCDPSession(page);
      try {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        if (hold) await page.waitForTimeout(hold);
        for (let step = 1; step <= 12; step++) {
          const x = from.x + ((to.x - from.x) * step) / 12;
          const y = from.y + ((to.y - from.y) * step) / 12;
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y }],
          });
          await page.waitForTimeout(16);
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally {
        await session.detach();
      }
    };
    const secondNote = page.getByText('note 2', { exact: true });
    const thirdNote = page.getByText('note 3', { exact: true });
    const before = await order();
    const start = centerOf(await settledBox(thirdNote));
    await swipe(start, { x: start.x, y: start.y - 130 }, 0);
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(30);
    expect(await order()).toEqual(before);
    await viewport.evaluate((el) => {
      el.scrollTop = 0;
    });
    const second = await settledBox(secondNote);
    await swipe(
      centerOf(await settledBox(thirdNote)),
      { x: second.x + second.w / 2, y: second.y + 2 },
      700,
    );
    await expect
      .poll(async () => (await order()).slice(0, 3))
      .toEqual([before[0], before[2], before[1]]);
  });
});

test('a dragged Keep note scrolls to the later notes at the bottom edge', async ({ page }) => {
  await page.setViewportSize({ width: 1300, height: 1200 });
  await open(page, 'google-keep-notes', 'preset');
  const viewport = page.locator('.exotic-pack__viewport');
  const edge = await settledBox(viewport);
  const from = centerOf(await settledBox(page.getByText('note 1', { exact: true })));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  try {
    await page.mouse.move(from.x, edge.y + edge.h - 10, { steps: 12 });
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  } finally {
    await page.mouse.up();
  }
});

test('fixed atlas fill uses the full bin', async ({ page }) => {
  await open(page, 'stb-strip-among-tiles', 'preset');
  await expect(page.getByTestId('exotic-stats')).toHaveText(/1201 placed.*fill 0\.8%/);
});

test('Keep fill updates before the reorder commits', async ({ page }) => {
  await openStory(page, `${STORY}&mode=preview&arg-scenario=google-keep-notes`);
  const fill = page.locator('.exotic-pack__number');
  const before = await fill.innerText();
  const from = centerOf(await settledBox(page.getByText('packing checklist (212 items)')));
  const note = await settledBox(page.getByText('note 5', { exact: true }));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(note.x + note.w / 2, note.y + 2, { steps: 12 });
  try {
    await expect(page.locator('[data-preview-source="true"]')).toHaveCount(1);
    await expect(fill).not.toHaveText(before);
  } finally {
    await page.mouse.up();
  }
  await expect(fill).not.toHaveText(before);
});
