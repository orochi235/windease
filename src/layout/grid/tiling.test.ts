import { describe, expect, it, vi } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import type { GridConfig } from './config.js';
import { gridStrategy, gridTiling } from './index.js';
import * as tiling from './tiling.js';

function units(n: number): LayoutItem[] {
  return Array.from({ length: n }, (_, i) => ({ id: `i${i}` }));
}

/** Column and row origins the strategy actually placed into, which is what
 *  `gridTiling` claims to predict without laying anything out. */
function placedTracks(items: LayoutItem[], options: Record<string, unknown>) {
  const { placements } = gridStrategy.layout({
    items,
    container: { w: 900, h: 600 },
    state: undefined,
    options,
  });
  const xs = new Set<number>();
  const ys = new Set<number>();
  for (const rect of placements.values()) {
    xs.add(Math.round(rect.x));
    ys.add(Math.round(rect.y));
  }
  return { cols: xs.size, rows: ys.size };
}

describe('gridTiling', () => {
  it('fits columns from admitted explicit cells', () => {
    const items = [
      { id: 'first', placement: { cell: { col: 0, row: 0 } } },
      { id: 'collision', placement: { cell: { col: 0, row: 0 }, span: { cols: 12 } } },
    ];
    const container = { w: 300, h: 300 };
    const options = { orientation: 'fit' };
    const result = gridStrategy.layout({ items, options, container, state: undefined });
    expect(result.placements.get('first')?.w).toBe(300);
    expect(result.unplaced).toEqual(['collision']);
  });

  it('holds measured fit columns when the host derives a new height', () => {
    const items = units(4);
    const options = { orientation: 'fit' };
    const measured = gridTiling(items, options, { w: 400, h: 400 });
    const container = { w: 400, h: measured.rows * 50 };
    expect(gridTiling(items, options, container)).toEqual({ cols: 4, rows: 1 });
    expect(gridTiling(items, { ...options, cols: measured.cols }, container)).toEqual(measured);
  });

  it('reports the tiling with no container at all', () => {
    expect(gridTiling(units(6), { cols: 3 })).toEqual({ cols: 3, rows: 2 });
  });

  it('excludes a cell beyond the row cap from column reach', () => {
    const items = [{ id: 'visible' }, { id: 'outside', placement: { cell: { col: 11, row: 3 } } }];
    const options = { rows: 2 };
    expect(gridTiling(items, options)).toEqual({ cols: 1, rows: 1 });
    const result = gridStrategy.layout({
      items,
      state: undefined,
      options,
      container: { w: 300, h: 100 },
    });
    expect(result.placements.get('visible')?.w).toBe(300);
    expect(result.unplaced).toEqual(['outside']);
  });

  it.each(['wide', 'tall', 'fit'])(
    'sizes %s columns from admitted explicit panes',
    (orientation) => {
      const container = { w: 300, h: 300 };
      const items = [0, 1, 9].map((col) => ({
        id: String(col),
        placement: { cell: { col, row: 0 } },
      }));
      const options = { orientation, maxItems: 2 };
      expect(gridTiling(items, options, container)).toEqual({ cols: 2, rows: 1 });
      const result = gridStrategy.layout({ items, options, container, state: undefined });
      expect(result.placements.get('0')?.w).toBe(150);
      expect(result.unplaced).toEqual(['9']);
      expect(gridTiling(items, { ...options, maxItems: 3 }, container).cols).toBe(10);
    },
  );

  it('tiles an empty grid to nothing, so a content-sized host gets zero height', () => {
    expect(gridTiling([], { cols: 3 })).toEqual({ cols: 0, rows: 0 });
  });

  it('auto-balances toward a square when neither dimension is set', () => {
    expect(gridTiling(units(9), {})).toEqual({ cols: 3, rows: 3 });
  });

  it('honors the orientation bias on an imperfect square', () => {
    expect(gridTiling(units(5), { orientation: 'wide' }).cols).toBe(3);
    expect(gridTiling(units(5), { orientation: 'tall' }).cols).toBe(2);
  });

  it('caps columns with maxCols and grows rows instead', () => {
    expect(gridTiling(units(9), { maxCols: 2 })).toEqual({ cols: 2, rows: 5 });
  });

  it('counts the rows a span forces rather than the item count', () => {
    const items: LayoutItem[] = [
      { id: 'wide', placement: { span: { cols: 2 } } },
      { id: 'b' },
      { id: 'c' },
      { id: 'd' },
    ];
    expect(gridTiling(items, { cols: 3 })).toEqual({ cols: 3, rows: 2 });
  });

  it('drops what the item cap excludes from the row count', () => {
    expect(gridTiling(units(9), { cols: 3, maxItems: 4 })).toEqual({ cols: 3, rows: 2 });
  });

  it('fits the number of items that survive the count cap', () => {
    expect(gridTiling(units(25), { orientation: 'fit', maxItems: 4 }, { w: 400, h: 400 })).toEqual({
      cols: 2,
      rows: 2,
    });
  });

  it('grows uncapped columns around an explicit cell that fragments a fixed row', () => {
    const panes: LayoutItem[] = [
      { id: 'cell', placement: { cell: { col: 2, row: 0 } } },
      { id: 'wide', placement: { span: { cols: 3 } } },
    ];
    expect(gridTiling(panes, { rows: 1 })).toEqual({ cols: 6, rows: 1 });
  });

  it('refuses a config layout would refuse, rather than reporting a tiling for it', () => {
    expect(() => gridTiling(units(4), { maxItems: 4, maxCols: 2 })).toThrow(/mutually exclusive/);
  });

  it('defaults its options, so a bare call still answers', () => {
    expect(gridTiling(units(4))).toEqual({ cols: 2, rows: 2 });
  });
});

/** The counts are only worth having if they match the pass that places cells.
 *  These are the cases where the two could drift apart. */
describe('gridTiling agrees with layout', () => {
  const cases: Array<[string, number, Record<string, unknown>]> = [
    ['auto-balanced', 7, {}],
    ['fixed columns', 7, { cols: 4 }],
    ['fixed rows', 7, { rows: 2 }],
    ['capped columns', 7, { maxCols: 3 }],
    ['tall bias', 8, { orientation: 'tall' }],
    ['single column', 5, { cols: 1 }],
    ['one item', 1, {}],
  ];

  for (const [name, count, options] of cases) {
    it(`matches the placed tracks — ${name}`, () => {
      const items = units(count);
      expect(gridTiling(items, options)).toEqual(placedTracks(items, options));
    });
  }
});

it('admits compact fixed-column grids without packing when every pane fits', () => {
  const pack = vi.spyOn(tiling, 'resolveTiling');
  try {
    for (const rows of [undefined, 3]) {
      for (const displace of [false, true]) {
        const options = {
          cols: 3,
          ...(rows === undefined ? {} : { rows }),
          compact: 'up',
          ...(displace ? { drop: { cell: 'displace' } } : {}),
        } satisfies GridConfig;
        for (let offset = 0; offset < 9; offset++) {
          const items = units(8).map((item, index) => ({
            ...item,
            placement: {
              pinned: index % 2 === 0,
              ...(index % 3 !== 2
                ? {
                    cell: {
                      col: (index + Math.floor(index / 3) + offset) % 3,
                      row: offset,
                      before: 'i0',
                    },
                  }
                : {}),
              ...(rows === undefined && index % 2 ? { span: { cols: 2, rows: 2 } } : {}),
            },
          }));
          expect(tiling.resolveTiling(items, options).cells.size).toBe(items.length);
          pack.mockClear();
          expect(gridStrategy.canAccept?.(items, options, { sourceId: 'i0' })).toBe(true);
          expect(pack).not.toHaveBeenCalled();
        }
      }
    }
  } finally {
    pack.mockRestore();
  }
});
