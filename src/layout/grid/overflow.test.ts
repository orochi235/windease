import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import { gridStrategy } from './index.js';

function items(n: number, min?: { w: number; h: number }): LayoutItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    ...(min ? { hints: { minSize: min } } : {}),
  })) as LayoutItem[];
}

const run = (its: LayoutItem[], options: Record<string, unknown>, w = 100, h = 100) =>
  gridStrategy.layout({
    items: its,
    container: { w, h },
    state: undefined as never,
    options,
  });

describe('gridStrategy — overflowMode', () => {
  it('squeezes past the floors by default, reporting nothing', () => {
    const out = run(items(2, { w: 0, h: 80 }), { cols: 1 });
    expect(out.overflow).toBeUndefined();
    expect(out.placements.get('p1')?.h).toBe(50);
  });

  it('scroll holds the cells at their floor and reports the excess', () => {
    const out = run(items(2, { w: 0, h: 80 }), { cols: 1, overflowMode: 'scroll' });
    expect(out.placements.get('p0')?.h).toBe(80);
    expect(out.placements.get('p1')?.h).toBe(80);
    expect(out.overflow).toEqual({ w: 0, h: 60 });
    expect(out.unplaced ?? []).toEqual([]);
  });

  it('scroll reports nothing when the floors fit', () => {
    const out = run(items(2, { w: 0, h: 40 }), { cols: 1, overflowMode: 'scroll' });
    expect(out.overflow).toBeUndefined();
  });

  it('unplace keeps the rows that fit and sends the rest away', () => {
    const out = run(items(2, { w: 0, h: 80 }), { cols: 1, overflowMode: 'unplaced' });
    expect(out.unplaced).toEqual(['p1']);
    expect(out.placements.has('p0')).toBe(true);
    expect(out.overflow).toBeUndefined();
  });

  it('withholds the first row when its floor is taller than the container', () => {
    const out = run(items(3, { w: 0, h: 500 }), { cols: 1, overflowMode: 'unplaced' });
    expect(out.placements.size).toBe(0);
    expect(out.unplaced).toEqual(['p0', 'p1', 'p2']);
    expect(out.overflow).toBeUndefined();
  });

  it('withholds a single fixed row that is taller than the viewport', () => {
    const out = run(items(1), { cols: 1, cell: { h: 56 }, overflowMode: 'unplaced' }, 100, 40);
    expect(out.placements.size).toBe(0);
    expect(out.unplaced).toEqual(['p0']);
    expect(out.overflow).toBeUndefined();
  });

  it('keeps as many rows as fit at their floor', () => {
    const out = run(items(3, { w: 0, h: 40 }), { cols: 1, overflowMode: 'unplaced' });
    expect(out.unplaced).toEqual(['p2']);
    expect(out.overflow).toBeUndefined();
  });

  it('lists count- and pixel-rejected children in input order', () => {
    const out = run(
      items(3),
      { cols: 1, maxRows: 2, cell: { h: 60 }, overflowMode: 'unplaced' },
      100,
      60,
    );
    expect([...out.placements.keys()]).toEqual(['p0']);
    expect(out.unplaced).toEqual(['p1', 'p2']);
  });

  it('keeps the last row when fractional heights fill the viewport', () => {
    const out = run(items(11), { cols: 1, overflowMode: 'unplaced' });
    expect(out.placements.size).toBe(11);
    expect(out.unplaced).toBeUndefined();
    expect(out.overflow).toBeUndefined();
  });

  it('rechecks the retained row floors when a taller lower row is withheld', () => {
    const panes = [20, 20, 80].map((h, index) => ({
      id: String(index),
      hints: { minSize: { w: 0, h } },
    }));
    const out = run(panes, { cols: 1, overflowMode: 'unplaced' });
    expect([...out.placements.keys()]).toEqual(['0', '1']);
    expect(out.placements.get('1')).toMatchObject({ y: 50, h: 50 });
    expect(out.unplaced).toEqual(['2']);
  });

  it('withholds spans crossing the row cutoff', () => {
    const out = run([{ id: 'span', placement: { span: { rows: 3 } } }], {
      cols: 2,
      cell: { h: 50 },
      overflowMode: 'unplaced',
    });
    expect(out.unplaced).toEqual(['span']);
    expect(out.placements.size).toBe(0);
  });

  it('redistributes shares after a track reaches its floor', () => {
    const out = run(
      items(2, { w: 0, h: 100 }),
      { cols: 1, tracks: { rows: [{ share: 1 }, { share: 4 }] }, overflowMode: 'unplaced' },
      100,
      300,
    );
    expect(out.placements.get('p0')?.h).toBe(100);
    expect(out.placements.get('p1')?.h).toBeCloseTo(200);
    expect(out.overflow).toBeUndefined();
  });

  it('unplace still reports width overflow, which dropping rows cannot fix', () => {
    const out = run(items(2, { w: 80, h: 0 }), { cols: 2, overflowMode: 'unplaced' });
    expect(out.overflow?.w).toBe(60);
  });

  it('reports width overflow from a wider column under an overlapping track', () => {
    const out = run(items(2), { tracks: { cols: [100, 30] }, gap: -60 }, 80);
    expect(out.placements.get('p1')).toMatchObject({ x: 40, w: 30 });
    expect(out.overflow).toEqual({ w: 20, h: 0 });
  });

  it('measures a span and its overflow through overlapping pixel columns', () => {
    const out = run(
      [{ id: 'span', placement: { span: { cols: 2 } } }],
      { tracks: { cols: [100, 30] }, gap: -60 },
      80,
    );
    expect(out.placements.get('span')?.w).toBe(100);
    expect(out.overflow).toEqual({ w: 20, h: 0 });
  });

  it('uses the furthest overlapping row for alignment, culling, and overflow', () => {
    const options = { cols: 1, tracks: { rows: [100, 30] }, gap: -60, align: 'end' };
    const out = run(items(2), options, 100, 80);
    expect(out.placements.get('p0')?.y).toBe(0);
    expect(out.overflow).toEqual({ w: 0, h: 20 });
    expect(run(items(2), { ...options, overflowMode: 'unplaced' }, 100, 80).unplaced).toEqual([
      'p0',
      'p1',
    ]);
  });

  it('retains overlapping rows when their centered interval fits the viewport', () => {
    const out = run(
      items(2),
      {
        cols: 1,
        tracks: { rows: [30, 100] },
        gap: -60,
        align: 'center',
        overflowMode: 'unplaced',
      },
      100,
      120,
    );
    expect(out.placements.get('p0')).toMatchObject({ y: 40, h: 30 });
    expect(out.placements.get('p1')).toMatchObject({ y: 10, h: 100 });
    expect(out.unplaced).toBeUndefined();
    expect(out.overflow).toBeUndefined();
  });

  it('reports leading overflow from a track that starts before the viewport', () => {
    const out = run(items(2), { tracks: { cols: [30, 100] }, gap: -60 });
    expect(out.placements.get('p1')?.x).toBe(-30);
    expect(out.overflow).toEqual({ w: 0, h: 0, left: 30 });
  });

  it.each([0, -4])('culls a sparse collapsed grid with gap %s', (gap) => {
    const out = run(
      [
        { id: 'rail', collapse: { extent: 24 } },
        { id: 'distant', placement: { cell: { col: 0, row: 10000 } } },
      ],
      { cols: 1, cell: { h: 24 }, gap, overflowMode: 'unplaced' },
      100,
      240,
    );
    expect(out.unplaced).toEqual(['distant']);
    expect(out.placements.get('rail')?.h).toBe(24);
  });

  it('reports nothing when no item states a floor', () => {
    for (const overflowMode of ['squeeze', 'scroll', 'unplaced']) {
      expect(run(items(4), { cols: 2, overflowMode }).overflow).toBeUndefined();
    }
  });

  it('accounts for gap in the excess', () => {
    const out = run(items(2, { w: 0, h: 80 }), { cols: 1, overflowMode: 'scroll', gap: 10 });
    // two 80px rows plus one 10px gap against a 100px box
    expect(out.overflow).toEqual({ w: 0, h: 70 });
  });

  it('composes with maxItems, which caps by count instead', () => {
    const out = run(items(4, { w: 0, h: 80 }), {
      cols: 1,
      maxItems: 2,
      overflowMode: 'unplaced',
    });
    expect(out.unplaced).toContain('p2');
    expect(out.unplaced).toContain('p3');
  });
});

describe('grid row packing at viewport edges', () => {
  it('withholds a row extending above the viewport in unplaced mode', () => {
    const out = gridStrategy.layout({
      items: [{ id: 'first' }, { id: 'second' }],
      container: { w: 100, h: 100 },
      state: undefined,
      options: { cols: 1, tracks: { rows: [30, 100] }, gap: -60, overflowMode: 'unplaced' },
    });
    expect([...out.placements.keys()]).toEqual(['first']);
    expect(out.overflow).toBeUndefined();
  });

  it('hit-tests the empty slot on an exact-fit fractional row', () => {
    const items = Array.from({ length: 5 }, (_, i) => ({ id: `item-${i}` }));
    const container = { w: 200, h: 80.07 };
    const options = { cols: 2, cell: { h: 26.69 }, overflowMode: 'unplaced' };
    expect(
      gridStrategy.layout({ items, container, options, state: undefined }).placements.size,
    ).toBe(5);
    expect(
      gridStrategy.cellAt?.({
        items,
        container,
        options,
        point: { x: 150, y: 70 },
        sourceId: 'incoming',
      }),
    ).toEqual({ col: 1, row: 2 });
  });

  it('reports no scroll overflow when the only requested cell is outside the row cap', () => {
    const out = gridStrategy.layout({
      items: [{ id: 'withheld', placement: { cell: { col: 0, row: 1 } } }],
      container: { w: 200, h: 50 },
      state: undefined,
      options: { cols: 2, maxRows: 1, cell: { h: 100 } },
    });
    expect(out.placements.size).toBe(0);
    expect(out.overflow).toBeUndefined();
  });
});

it('fits dense single-row collapse prefixes with logarithmic item reads', () => {
  let reads = 0;
  const panes = items(512).map(
    (item, index) =>
      new Proxy(index === 0 ? { ...item, collapse: { extent: 0 } } : item, {
        get(target, key, receiver) {
          if (key === 'collapse') reads++;
          return Reflect.get(target, key, receiver);
        },
      }),
  );
  const result = run(
    panes,
    { cols: 1, cell: { h: 24 }, gap: 2, overflowMode: 'unplaced' },
    100,
    260,
  );
  expect(result.placements.size).toBe(11);
  expect(reads).toBeLessThan(panes.length * 80);
});

it.each(['fixed', 'tracks'] as const)(
  'matches exhaustive collapsed row fitting with %s sizing',
  (sizing) => {
    const panes: LayoutItem[] = [
      { id: 'rail', placement: { cell: { col: 0, row: 0 } }, collapse: { extent: 70 } },
      { id: 'span', placement: { cell: { col: 1, row: 0 }, span: { rows: 3 } } },
      { id: 'short', placement: { cell: { col: 0, row: 2 } }, collapse: { extent: 10 } },
      { id: 'floor', placement: { cell: { col: 1, row: 3 } }, hints: { minSize: { w: 0, h: 25 } } },
      { id: 'last', placement: { cell: { col: 0, row: 5 } } },
    ];
    const options = {
      cols: 2,
      fill: false,
      gap: 3,
      ...(sizing === 'fixed'
        ? { cell: { h: 18 } }
        : {
            tracks: { rows: [12, { share: 1 }, 20, { share: 2 }, 12, 15] },
          }),
    };
    for (let height = 10; height <= 120; height += 5) {
      let expected: LayoutItem[] = [];
      for (let rows = 6; rows > 0; rows--) {
        const prefix = panes.filter(
          ({ placement }) => (placement?.cell?.row ?? 0) + (placement?.span?.rows ?? 1) <= rows,
        );
        const probe = run(prefix, { ...options, rows, overflowMode: 'scroll' }, 100, height);
        if (!probe.overflow?.h) {
          expected = prefix;
          break;
        }
      }
      const fitted = run(panes, { ...options, rows: 6, overflowMode: 'unplaced' }, 100, height);
      expect([...fitted.placements.keys()]).toEqual(expected.map(({ id }) => id));
    }
  },
);
