import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { stripStrategy } from './strip/index.js';

const sized = (id: string, w: number, minW = 40): LayoutItem => ({
  id,
  placement: { size: { w } },
  hints: { minSize: { w: minW, h: 0 } },
});
const main = (over: Partial<LayoutItem> = {}): LayoutItem => ({
  id: 'main',
  placement: { fill: true },
  hints: { minSize: { w: 100, h: 0 } },
  ...over,
});
const MODES = ['neighbor', 'redistribute'] as const;

const input = (items: LayoutItem[], w: number, options: object) => ({
  items,
  container: { w, h: 50 },
  state: undefined as void,
  options: { axis: 'x', ...options },
});

function widths(items: LayoutItem[], w = 1000, options: object = {}) {
  const { placements } = stripStrategy.layout(input(items, w, options));
  return Object.fromEntries([...placements].map(([id, rect]) => [id, rect.w]));
}

/** `items` after the seam following `id` is dragged by `dx`, and the ids it wrote. */
function drag(items: LayoutItem[], id: string, dx: number, w = 1000, options: object = {}) {
  const at = input(items, w, options);
  const affordance = stripStrategy.layout(at).affordances.find((a) => a.childId === id)!;
  const writes = (stripStrategy.dispatchAffordance!({
    ...at,
    affordance,
    event: { affordanceId: affordance.id, kind: 'drag', payload: { dx, dy: 0 } },
  } as never) ?? []) as unknown as { id: string; patch: object }[];
  return {
    wrote: writes.map((x) => String(x.id)).sort(),
    items: items.map((item) => {
      const patch = writes.find((x) => String(x.id) === item.id)?.patch;
      return patch ? { ...item, placement: { ...item.placement, ...patch } } : item;
    }),
  };
}

describe('placement.fill on a strip pane', () => {
  it('takes what the others leave, over a size, share, or hint of its own', () => {
    for (const placement of [
      { fill: true },
      { fill: true, size: { w: 50 } },
      { fill: true, share: 0.1 },
    ])
      expect(widths([sized('a', 260), main({ placement })]).main).toBe(740);
    const hinted = main({ hints: { preferredSize: { w: 200, h: 10 }, sizing: { w: 'content' } } });
    expect(widths([sized('a', 260), hinted]).main).toBe(740);
    expect(widths([hinted], 1000, { fill: false, defaultItemSize: 80 }).main).toBe(1000);
  });

  it('takes the tenth that shares of 0.5 and 0.4 leave', () => {
    const row = [
      { id: 'a', placement: { share: 0.5 } },
      main({ hints: {} }),
      { id: 'b', placement: { share: 0.4 } },
    ];
    expect(widths(row).main).toBeCloseTo(100, 6);
  });

  it.each(MODES)('keeps filling at every width after a drag on either side (%s)', (resizeMode) => {
    let row = [sized('a', 260), main(), sized('b', 200)];
    for (const [id, dx] of [
      ['a', 40],
      ['main', 60],
    ] as const) {
      const step = drag(row, id, dx, 1000, { resizeMode });
      expect(step.wrote).not.toContain('main');
      expect(step.wrote).toHaveLength(1);
      row = step.items;
    }
    expect(widths(row)).toEqual({ a: 300, main: 560, b: 140 });
    expect(widths(row, 1600)).toEqual({ a: 300, main: 1160, b: 140 });
  });

  it.each(MODES)('stops the seam at its floor and ceiling (%s)', (resizeMode) => {
    const row = [sized('a', 260), main({ hints: { minSize: { w: 100, h: 0 } } })];
    expect(widths(drag(row, 'a', 5000, 1000, { resizeMode }).items)).toEqual({ a: 900, main: 100 });
    expect(widths(drag(row, 'a', -5000, 1000, { resizeMode }).items)).toEqual({ a: 40, main: 960 });
  });

  it('keeps the other panes stored sizes when a seam between two of them is dragged squeezed', () => {
    // 900 of stored width beside a floor of 100, in 700: drawn at two thirds.
    const row = [sized('a', 300), sized('b', 300), sized('c', 300), main()];
    const step = drag(row, 'a', 30, 700, { resizeMode: 'neighbor' });
    expect(step.wrote).toEqual(['a', 'b']);
    const now = widths(step.items, 700);
    expect(now.a).toBeCloseTo(230, 6);
    expect(now.b).toBeCloseTo(170, 6);
    expect(now.c).toBeCloseTo(200, 6);
    expect(widths(step.items, 2000).c).toBe(300);
  });

  it('holds the others where they are drawn when a squeezed row gives the fill pane room', () => {
    const row = [sized('a', 300), sized('b', 300), main()];
    const step = drag(row, 'b', -50, 500, { resizeMode: 'neighbor' });
    const now = widths(step.items, 500);
    expect(now).toEqual({ a: 200, b: 150, main: 150 });
  });

  it('shares the rest equally with an unsized pane, and gives a seam between two fills no travel', () => {
    expect(widths([sized('a', 200), main(), { id: 'c' }])).toEqual({ a: 200, main: 400, c: 400 });
    const two = [main(), main({ id: 'other' })];
    expect(drag(two, 'main', 50, 1000, { resizeMode: 'neighbor' }).wrote).toEqual([]);
    const seam = stripStrategy.layout(input(two, 1000, {})).affordances[0]!;
    expect(seam.bounds).toMatchObject({ valueMin: 500, valueMax: 500 });
  });

  it('is not resized while locked, by its own seam or another', () => {
    const row = [sized('a', 260), sized('b', 200), main({ lock: { resize: true } })];
    expect(drag(row, 'b', 50).wrote).toEqual([]);
    expect(widths(drag(row, 'a', 50, 1000, { resizeMode: 'neighbor' }).items).main).toBe(540);
    // Nothing but the locked pane could take what this drag gives up.
    const alone = [sized('a', 260), { ...sized('b', 200), lock: { resize: true } }, row[2]!];
    expect(drag(alone, 'a', -50).wrote).toEqual([]);
    expect(widths(drag([sized('a', 260), sized('b', 200), main()], 'a', -50).items).main).toBe(590);
  });

  it('writes shares beside a fill pane and still fills', () => {
    const row = [
      { id: 'a', placement: { share: 0.5 } },
      { id: 'b', placement: { share: 0.3 } },
      main(),
    ];
    const step = drag(row, 'b', 50, 1000, { resizeMode: 'neighbor' });
    expect(step.wrote).toEqual(['b']);
    expect(widths(step.items).main).toBeCloseTo(150, 6);
    expect(widths(step.items, 2000).main).toBeCloseTo(300, 6);
  });
});

it('keeps the stored request of a capped pane during an unrelated squeezed drag', () => {
  const capped = { ...sized('c', 600), hints: { maxSize: { w: 300, h: 50 } } };
  const row = [sized('a', 300), sized('b', 300), capped, main()];
  const result = drag(row, 'a', 30, 700, { resizeMode: 'neighbor' });
  expect(result.wrote).toEqual(['a', 'b']);
  expect(widths(result.items, 2000).c).toBe(300);
});

it('counts fixed off-step panes at their actual widths in a stepped drag', () => {
  const fixed = (id: string, w: number): LayoutItem => ({
    ...sized(id, w, w),
    hints: { minSize: { w, h: 0 }, maxSize: { w, h: 50 } },
  });
  const options = { step: 10 };
  const row = [sized('a', 100), fixed('b', 45), fixed('c', 55), sized('d', 50, 0)];
  const result = drag(row, 'a', 100, 250, options);
  expect(widths(result.items, 250, options)).toEqual({ a: 150, b: 45, c: 55, d: 0 });
});

describe('fill pane seam travel', () => {
  const bounds = (row: LayoutItem[], w: number, options: object) =>
    stripStrategy.layout(input(row, w, options)).affordances.find((a) => a.childId === row[0]?.id)
      ?.bounds;

  it.each(['scroll', 'overlap'])(
    'resizes the writable pane beside a leading fill in %s',
    (overflowMode) => {
      const row = [main(), sized('b', 100)];
      const options = { overflowMode, step: 10 };
      const result = drag(row, 'main', -20, 300, options);
      expect(result.wrote).toEqual(['b']);
      expect(widths(result.items, 300, options)).toEqual({ main: 180, b: 120 });
      const range = bounds(row, 300, options)!;
      expect(range.valueMin).toBe(100);
      expect(range.valueMax).toBe(260);
      expect(
        widths(drag(row, 'main', range.valueMin - range.valueNow, 300, options).items, 300, options)
          .main,
      ).toBe(100);
      expect(
        widths(drag(row, 'main', range.valueMax - range.valueNow, 300, options).items, 300, options)
          .main,
      ).toBe(260);
    },
  );

  it('grows the pane before a trailing fill in a full end-aligned row', () => {
    const row = [sized('a', 100), main()];
    const options = { justify: 'end' };
    expect(widths(drag(row, 'a', 20, 300, options).items, 300, options)).toEqual({
      a: 120,
      main: 180,
    });
    const range = bounds(row, 300, options)!;
    expect(range.valueMax - range.valueNow).toBe(100);
    expect(
      widths(drag(row, 'a', range.valueMax - range.valueNow, 300, options).items, 300, options)
        .main,
    ).toBe(100);
  });

  it('holds the neighbor total when a capped fill has slack', () => {
    const row = [sized('a', 100), main({ hints: { maxSize: { w: 100, h: 50 } } })];
    const options = { resizeMode: 'neighbor' };
    expect(drag(row, 'a', 20, 300, options).wrote).toEqual([]);
    expect(bounds(row, 300, options)).toMatchObject({ atMin: true, atMax: true });
  });

  it.each([main({ id: 'c' }), { id: 'c' }])(
    'holds another remainder pane during neighbor resize (%j)',
    (other) => {
      const row = [main(), sized('b', 100), other];
      const options = { resizeMode: 'neighbor' };
      expect(drag(row, 'main', 20, 500, options).wrote).toEqual([]);
      expect(bounds(row, 500, options)).toMatchObject({ atMin: true, atMax: true });
    },
  );

  it('shrinks as far as unlocked siblings can absorb beside a locked fill', () => {
    const row = [
      sized('a', 100, 0),
      { ...sized('b', 100), hints: { maxSize: { w: 120, h: 50 } } },
      main({ hints: {}, lock: { resize: true } }),
    ];
    const options = { step: 10 };
    expect(widths(drag(row, 'a', -10, 300, options).items, 300, options)).toEqual({
      a: 90,
      b: 110,
      main: 100,
    });
    const range = bounds(row, 300, options)!;
    expect(range.valueNow - range.valueMin).toBe(20);
    expect(
      widths(drag(row, 'a', range.valueMin - range.valueNow, 300, options).items, 300, options),
    ).toEqual({ a: 80, b: 120, main: 100 });
  });
});

it.each(MODES)('uses the slack before a capped locked fill when resizing by %s', (resizeMode) => {
  const row = [
    sized('a', 100, 0),
    sized('b', 100, 0),
    main({ lock: { resize: true }, hints: { maxSize: { w: 50, h: 0 } } }),
  ];
  for (const step of [undefined, 10]) {
    const options = { resizeMode, overflowMode: 'scroll', step };
    const seam = stripStrategy.layout(input(row, 300, options)).affordances[0]!;
    const reach = resizeMode === 'neighbor' ? 100 : 50;
    expect(seam.bounds?.valueMax).toBeCloseTo(100 + reach);
    expect(seam.bounds?.valueMin).toBeCloseTo(0);
    for (const [dx, w] of [
      [-20, 80],
      [20, 120],
      [300, 100 + reach],
    ] as const) {
      const resized = widths(drag(row, 'a', dx, 300, options).items, 300, options);
      expect(resized.a).toBeCloseTo(w);
      expect(resized.main).toBeCloseTo(50);
    }
  }
});

it('preserves the unsqueezed budget when both sized panes move', () => {
  const options = { resizeMode: 'neighbor' };
  const row = [sized('a', 300), sized('b', 300), main()];
  const result = drag(row, 'a', -30, 400, options);
  expect(widths(result.items, 400, options)).toEqual({ a: 120, b: 180, main: 100 });
  expect(widths(result.items, 700, options)).toEqual({ a: 240, b: 360, main: 100 });
});

it.each([200, 180])('preserves a held request of %ipx when it renders at its floor', (request) => {
  const options = { resizeMode: 'neighbor' };
  const row = [sized('a', 200), sized('b', 200), sized('c', request, 100), main({ hints: {} })];
  const result = drag(row, 'a', 20, 300, options);
  expect(result.wrote).toEqual(['a', 'b']);
  expect(widths(result.items, 300, options)).toEqual({ a: 120, b: 80, c: 100, main: 0 });
});

it('keeps stepped recipients from gaining width while giving space back', () => {
  const options = { step: 10 };
  const row = [sized('a', 100, 0), sized('b', 754, 0), sized('c', 10, 0)];
  const result = drag(row, 'a', 10, 864, options);
  expect(result.items[2]?.placement?.size).toEqual({ w: 10 });
  expect(widths(result.items, 864, options)).toEqual({ a: 110, b: 744, c: 10 });
});

it.each(['scroll', 'overlap'])(
  'holds an oversized pixel/fill trade in neighbor %s',
  (overflowMode) => {
    const row = [sized('a', 300, 0), main({ hints: {} })];
    const options = { resizeMode: 'neighbor', overflowMode };
    expect(drag(row, 'a', -20, 200, options).wrote).toEqual([]);
    const bounds = stripStrategy.layout(input(row, 200, options)).affordances[0]?.bounds;
    expect(bounds?.valueMin).toBe(bounds?.valueMax);
  },
);

it('grows a leading fill once its following pane gives up the overlap', () => {
  const row = [main({ hints: { minSize: { w: 200, h: 0 } } }), sized('b', 100, 0)];
  const options = { overflowMode: 'overlap' };
  const result = drag(row, 'main', 20, 250, options);
  expect(result.wrote).toEqual(['b']);
  expect(widths(result.items, 250, options)).toEqual({ main: 220, b: 30 });
});
