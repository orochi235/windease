import { describe, expect, it } from 'vitest';
import { gridStrategy, gridTiling } from './index.js';

const mkItem = (id: string) => ({ id: id });

describe('gridStrategy', () => {
  it('fits every fractional fixed column when the viewport reaches the last edge', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), mkItem('c')],
      container: { w: 80.07, h: 60 },
      state: undefined,
      options: { cell: { w: 26.69 } },
    });
    expect(result.placements.get('c')).toMatchObject({ x: 53.38, y: 0, w: 26.69 });
  });

  it('counts only successful explicit reservations when a fixed row can grow sideways', () => {
    const pane = (id: string) => ({ id, placement: { cell: { col: 0, row: 0 } } });
    const layout = gridStrategy.layout({
      items: ['a', 'b', 'c', 'd'].map(pane),
      container: { w: 400, h: 100 },
      options: { rows: 1 },
      state: undefined,
    });
    expect(layout.placements.get('a')).toMatchObject({ x: 0, w: 400 });
    expect(layout.unplaced).toEqual(['b', 'c', 'd']);
  });

  it('lays out items in a grid with cols, gap, padding', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), mkItem('c'), mkItem('d')],
      container: { w: 410, h: 410 },
      state: undefined as void,
      options: { cols: 2, gap: 10, padding: 20 },
    });
    expect(result.placements.get('a')).toEqual({ x: 20, y: 20, z: 0, w: 180, h: 180 });
    expect(result.placements.get('b')).toEqual({ x: 210, y: 20, z: 0, w: 180, h: 180 });
    expect(result.placements.get('c')).toEqual({ x: 20, y: 210, z: 0, w: 180, h: 180 });
    expect(result.placements.get('d')).toEqual({ x: 210, y: 210, z: 0, w: 180, h: 180 });
    expect(result.affordances).toEqual([]);
  });

  it('single item fills the container with default options', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a')],
      container: { w: 100, h: 80 },
      state: undefined as void,
      options: {},
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 80 });
  });

  it('auto-balances cols to stay as square as possible (wide bias)', () => {
    // 3 items: ceil(sqrt(3)) = 2 cols, ceil(3/2) = 2 rows
    const r3 = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), mkItem('c')],
      container: { w: 200, h: 200 },
      state: undefined as void,
      options: {},
    });
    expect(r3.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
    expect(r3.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 100 });
    expect(r3.placements.get('c')).toEqual({ x: 0, y: 100, z: 0, w: 100, h: 100 });

    // 7 items: ceil(sqrt(7)) = 3 cols, ceil(7/3) = 3 rows — adds a col before a row
    const r7 = gridStrategy.layout({
      items: Array.from({ length: 7 }, (_, i) => mkItem(`p${i}`)),
      container: { w: 300, h: 300 },
      state: undefined as void,
      options: {},
    });
    expect(r7.placements.get('p6')).toEqual({ x: 0, y: 200, z: 0, w: 100, h: 100 });
  });

  it('tall orientation biases toward more rows', () => {
    // 3 items, tall: floor(sqrt(3)) = 1 col, 3 rows
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), mkItem('c')],
      container: { w: 100, h: 300 },
      state: undefined as void,
      options: { orientation: 'tall' },
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
    expect(result.placements.get('b')).toEqual({ x: 0, y: 100, z: 0, w: 100, h: 100 });
    expect(result.placements.get('c')).toEqual({ x: 0, y: 200, z: 0, w: 100, h: 100 });
  });

  describe("orientation 'fit'", () => {
    it('considers enough columns to keep the requested spans intact on a wide viewport', () => {
      const items = ['a', 'b'].map((id) => ({ id, placement: { span: { cols: 2 } } }));
      const layout = gridStrategy.layout({
        items,
        options: { orientation: 'fit' },
        container: { w: 800, h: 200 },
        state: undefined,
      });
      expect(layout.placements.get('a')).toMatchObject({ x: 0, y: 0, w: 400, h: 200 });
      expect(layout.placements.get('b')).toMatchObject({ x: 400, y: 0, w: 400, h: 200 });
    });

    const colsOf = (n: number, w: number, h: number, options = {}) => {
      const r = gridStrategy.layout({
        items: Array.from({ length: n }, (_, i) => mkItem(`p${i}`)),
        container: { w, h },
        state: undefined as void,
        options: { orientation: 'fit', ...options },
      });
      // One row's worth of placements share a y, so counting them counts the
      // columns without the test having to know the cell size.
      const top = r.placements.get('p0')?.y;
      return [...r.placements.values()].filter((p) => p.y === top).length;
    };

    it('reads the container, where wide and tall read only the count', () => {
      // Ten items: 'wide' answers ceil(sqrt(10)) = 4 whatever the shape is.
      expect(colsOf(10, 300, 450)).toBe(3);
      expect(colsOf(10, 450, 300)).toBe(4);
      // A strip that wide takes one row: ten 120x200 cells score 120, where
      // eight in two rows would score 100.
      expect(colsOf(10, 1200, 200)).toBe(10);
    });

    it('scores a cell by its shorter side, so a long thin one never wins', () => {
      // Six items across a strip: one row of six is the only way to keep the
      // cells square-ish, and six 200x200 cells beat three 400x100 ones.
      expect(colsOf(6, 1200, 200)).toBe(6);
      expect(colsOf(6, 200, 1200)).toBe(1);
    });

    it('scores the packed rows when wide spans cannot share a candidate row', () => {
      const items = Array.from({ length: 4 }, (_, i) => ({
        id: `span-${i}`,
        placement: { span: { cols: 2 } },
      }));
      const options = { orientation: 'fit' };
      const container = { w: 400, h: 300 };
      expect(gridTiling(items, options, container)).toEqual({ cols: 4, rows: 2 });
      const drawn = gridStrategy.layout({ items, container, options, state: undefined });
      expect(drawn.placements.get('span-1')).toMatchObject({ x: 200, y: 0, w: 200, h: 150 });
    });

    it('takes the narrower grid where two counts tie', () => {
      expect(colsOf(12, 400, 400)).toBe(3);
    });

    it('breaks ties among the column counts the cap allows', () => {
      expect(colsOf(12, 1000, 300, { maxCols: 5 })).toBe(4);
    });

    it('spends the gap and the padding it is given', () => {
      expect(colsOf(4, 400, 400, { gap: 0 })).toBe(2);
      expect(colsOf(4, 400, 400, { gap: 20, padding: 10 })).toBe(2);
    });

    it('still lets a set cols or rows have the last word', () => {
      expect(colsOf(10, 300, 450, { cols: 5 })).toBe(5);
      expect(colsOf(10, 300, 450, { rows: 2 })).toBe(5);
    });

    it('falls back to wide where the caller has no container to give', () => {
      // gridTiling is the entry that may be asked without one. ceil(sqrt(10))
      // is 4, which is what 'wide' answers.
      const items = Array.from({ length: 10 }, (_, i) => mkItem(`p${i}`));
      expect(gridTiling(items, { orientation: 'fit' })).toEqual({ cols: 4, rows: 3 });
      expect(gridTiling(items, { orientation: 'fit' }, { w: 300, h: 450 })).toEqual({
        cols: 3,
        rows: 4,
      });
    });
  });

  it('rows option derives cols from item count', () => {
    // 5 items in 2 rows → ceil(5/2) = 3 cols
    const result = gridStrategy.layout({
      items: Array.from({ length: 5 }, (_, i) => mkItem(`p${i}`)),
      container: { w: 300, h: 200 },
      state: undefined as void,
      options: { rows: 2 },
    });
    expect(result.placements.get('p0')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
    expect(result.placements.get('p4')).toEqual({ x: 100, y: 100, z: 0, w: 100, h: 100 });
  });

  it('returns empty for empty items', () => {
    const result = gridStrategy.layout({
      items: [],
      container: { w: 100, h: 100 },
      state: undefined as void,
      options: {},
    });
    expect(result.placements.size).toBe(0);
    expect(result.affordances).toEqual([]);
    expect(result.unplaced).toBeUndefined();
  });

  it('omits unplaced field when everything fits', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b')],
      container: { w: 200, h: 100 },
      state: undefined as void,
      options: { cols: 2 },
    });
    expect(result.unplaced).toBeUndefined();
  });

  describe('maxCols / maxRows', () => {
    it('maxCols caps auto-balanced cols, rows grow unbounded', () => {
      // 10 items: ideal cols = ceil(sqrt(10)) = 4, but capped at 2 → 5 rows
      const result = gridStrategy.layout({
        items: Array.from({ length: 10 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 200, h: 500 },
        state: undefined as void,
        options: { maxCols: 2 },
      });
      expect(result.placements.size).toBe(10);
      expect(result.unplaced).toBeUndefined();
      // 2 cols × 5 rows, cell 100×100
      expect(result.placements.get('p0')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
      expect(result.placements.get('p9')).toEqual({ x: 100, y: 400, z: 0, w: 100, h: 100 });
    });

    it('maxCols does not constrain when ideal cols is below the cap', () => {
      // 4 items: ideal ceil(sqrt(4)) = 2; maxCols=5 should not interfere
      const result = gridStrategy.layout({
        items: [mkItem('a'), mkItem('b'), mkItem('c'), mkItem('d')],
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxCols: 5 },
      });
      expect(result.placements.get('d')).toEqual({ x: 100, y: 100, z: 0, w: 100, h: 100 });
    });

    it('maxRows caps auto-balanced rows when used with tall orientation', () => {
      // 10 items tall: ideal cols = floor(sqrt(10)) = 3, rows = ceil(10/3) = 4
      // maxRows=4 fits exactly, no overflow
      const result = gridStrategy.layout({
        items: Array.from({ length: 10 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 300, h: 400 },
        state: undefined as void,
        options: { orientation: 'tall', maxRows: 4 },
      });
      expect(result.placements.size).toBe(10);
      expect(result.unplaced).toBeUndefined();
    });

    it('maxRows alone grows columns rather than dropping items', () => {
      // 9 items: ideal ceil(sqrt(9)) = 3 cols would need 3 rows; 2 rows need 5 cols
      const items = Array.from({ length: 9 }, (_, i) => mkItem(`p${i}`));
      const result = gridStrategy.layout({
        items,
        container: { w: 500, h: 200 },
        state: undefined as void,
        options: { maxRows: 2 },
      });
      expect(result.unplaced).toBeUndefined();
      expect(result.placements.get('p8')).toEqual({ x: 300, y: 100, z: 0, w: 100, h: 100 });
      expect(gridStrategy.canAccept?.([...items, mkItem('p9')], { maxRows: 2 })).toBe(true);
    });

    it('overflows to unplaced when both maxCols and maxRows are set', () => {
      // capacity = 2 × 2 = 4; 6 items → 4 placed, 2 unplaced
      const result = gridStrategy.layout({
        items: Array.from({ length: 6 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxCols: 2, maxRows: 2 },
      });
      expect(result.placements.size).toBe(4);
      expect(result.unplaced).toEqual(['p4', 'p5']);
      // Cells are sized based on the placed (2×2) layout, not the full 6-item count
      expect(result.placements.get('p0')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
      expect(result.placements.get('p3')).toEqual({ x: 100, y: 100, z: 0, w: 100, h: 100 });
    });

    it('explicit cols ignores maxCols but respects maxRows for overflow', () => {
      // cols=3 (explicit), maxRows=2 → capacity 6; 8 items → 2 unplaced
      const result = gridStrategy.layout({
        items: Array.from({ length: 8 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 300, h: 200 },
        state: undefined as void,
        options: { cols: 3, maxCols: 1, maxRows: 2 },
      });
      expect(result.placements.size).toBe(6);
      expect(result.unplaced).toEqual(['p6', 'p7']);
    });

    it('explicit rows ignores maxRows but respects maxCols', () => {
      // rows=2 (explicit), 10 items, maxCols=3 → cols = min(3, ceil(10/2)=5) = 3,
      // capacity = 3*2 = 6, overflow = 4
      const result = gridStrategy.layout({
        items: Array.from({ length: 10 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 300, h: 200 },
        state: undefined as void,
        options: { rows: 2, maxCols: 3, maxRows: 99 },
      });
      expect(result.placements.size).toBe(6);
      expect(result.unplaced).toHaveLength(4);
      expect(result.unplaced?.[0]).toBe('p6');
    });

    it('preserves item order in unplaced', () => {
      const result = gridStrategy.layout({
        items: [mkItem('first'), mkItem('a'), mkItem('b'), mkItem('c'), mkItem('last')],
        container: { w: 100, h: 100 },
        state: undefined as void,
        options: { maxCols: 1, maxRows: 1 },
      });
      expect(result.placements.size).toBe(1);
      expect(result.placements.has('first')).toBe(true);
      expect(result.unplaced).toEqual(['a', 'b', 'c', 'last']);
    });

    it('clamps maxCols and maxRows to at least 1', () => {
      const result = gridStrategy.layout({
        items: [mkItem('a'), mkItem('b'), mkItem('c')],
        container: { w: 100, h: 100 },
        state: undefined as void,
        options: { maxCols: 0, maxRows: -3 },
      });
      // Both treated as 1; capacity 1; 2 unplaced
      expect(result.placements.size).toBe(1);
      expect(result.unplaced).toEqual(['b', 'c']);
    });

    it('items fit exactly at capacity → no overflow', () => {
      const result = gridStrategy.layout({
        items: Array.from({ length: 4 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxCols: 2, maxRows: 2 },
      });
      expect(result.placements.size).toBe(4);
      expect(result.unplaced).toBeUndefined();
    });

    it('fill: false reserves the full maxCols/maxRows grid even when underfilled', () => {
      const result = gridStrategy.layout({
        items: [mkItem('a'), mkItem('b'), mkItem('c')],
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxCols: 2, maxRows: 2, fill: false },
      });
      // Each cell is 100×100, three items in (0,0)(1,0)(0,1), (1,1) empty.
      expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
      expect(result.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 100 });
      expect(result.placements.get('c')).toEqual({ x: 0, y: 100, z: 0, w: 100, h: 100 });
    });

    it('fill: true (default) lets 2 items in a 2×2 max grid use a 2×1 layout filling the height', () => {
      const result = gridStrategy.layout({
        items: [mkItem('a'), mkItem('b')],
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxCols: 2, maxRows: 2 },
      });
      expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 200 });
      expect(result.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 200 });
    });

    it('maxItems caps placement count regardless of cols/rows auto-balance', () => {
      const result = gridStrategy.layout({
        items: Array.from({ length: 6 }, (_, i) => mkItem(`p${i}`)),
        container: { w: 200, h: 200 },
        state: undefined as void,
        options: { maxItems: 3 },
      });
      expect(result.placements.size).toBe(3);
      expect(result.unplaced).toEqual(['p3', 'p4', 'p5']);
    });

    it('canAccept honors maxItems independently of grid caps', () => {
      expect(
        gridStrategy.canAccept?.(
          Array.from({ length: 4 }, (_, i) => mkItem(`p${i}`)),
          { maxItems: 3 },
        ),
      ).toBe(false);
      expect(
        gridStrategy.canAccept?.(
          Array.from({ length: 3 }, (_, i) => mkItem(`p${i}`)),
          { maxItems: 3 },
        ),
      ).toBe(true);
    });

    it.each(['wide', 'tall', 'fit'] as const)(
      'uses the capped item count for %s auto-balance',
      (orientation) => {
        const items = Array.from({ length: 9 }, (_, index) => mkItem(`p${index}`));
        const layout = (items: { id: string }[]) =>
          gridStrategy.layout({
            items,
            container: { w: 200, h: 200 },
            state: undefined,
            options: { orientation, maxItems: 2 },
          });
        expect(layout(items).placements).toEqual(layout(items.slice(0, 2)).placements);
      },
    );

    it('keeps an explicit row cap when columns come from track sizes', () => {
      const items = ['a', 'b', 'c', 'd', 'e'].map(mkItem);
      const options = { rows: 2, tracks: { cols: [100, 100] }, flow: 'column' };
      const result = gridStrategy.layout({
        items,
        options,
        container: { w: 200, h: 200 },
        state: undefined,
      });
      expect(result.placements.get('c')).toMatchObject({ x: 100, y: 0 });
      expect(result.placements.get('d')).toMatchObject({ x: 100, y: 100 });
      expect(result.unplaced).toEqual(['e']);
      expect(gridStrategy.canAccept?.(items.slice(0, 4), options)).toBe(true);
      expect(gridStrategy.canAccept?.(items, options)).toBe(false);
    });

    it('maxItems combined with maxCols/maxRows throws', () => {
      expect(() =>
        gridStrategy.layout({
          items: [mkItem('a')],
          container: { w: 100, h: 100 },
          state: undefined as void,
          options: { maxItems: 4, maxCols: 2 },
        }),
      ).toThrow(/mutually exclusive/);
      expect(() => gridStrategy.canAccept?.([mkItem('a')], { maxItems: 4, maxRows: 2 })).toThrow(
        /mutually exclusive/,
      );
    });

    it('keeps maxRows active when fixed columns take precedence over rows', () => {
      const options = { cols: 3, rows: 2, maxRows: 4 };
      const items = Array.from({ length: 13 }, (_, i) => mkItem(`p${i}`));
      const layout = gridStrategy.layout({
        items,
        options,
        state: undefined,
        container: { w: 300, h: 400 },
      });
      expect(layout.unplaced).toEqual(['p12']);
      expect(gridStrategy.canAccept?.(items, options)).toBe(false);
      expect(() => gridStrategy.canAccept?.(items, { ...options, maxItems: 20 })).toThrow(
        /mutually exclusive/,
      );
    });

    it('canAccept rejects prospective lists that would overflow capacity', () => {
      // 2×2 cap = 4 items; 5 is too many.
      expect(
        gridStrategy.canAccept?.(
          Array.from({ length: 5 }, (_, i) => mkItem(`p${i}`)),
          { maxCols: 2, maxRows: 2 },
        ),
      ).toBe(false);
      expect(
        gridStrategy.canAccept?.(
          Array.from({ length: 4 }, (_, i) => mkItem(`p${i}`)),
          { maxCols: 2, maxRows: 2 },
        ),
      ).toBe(true);
    });

    it('cell size reflects placed-count layout, not capacity', () => {
      // maxCols=2 maxRows=2 = cap 4, but only 2 items → 1 row 2 cols (auto-balance under cap)
      // Items fit in a 2×1 arrangement, not 2×2 with empty cells
      const result = gridStrategy.layout({
        items: [mkItem('a'), mkItem('b')],
        container: { w: 200, h: 100 },
        state: undefined as void,
        options: { maxCols: 2, maxRows: 2 },
      });
      expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
      expect(result.placements.get('b')).toEqual({ x: 100, y: 0, z: 0, w: 100, h: 100 });
    });
  });
});

describe('gridStrategy — preview', () => {
  it('marks isPreview=true when preview is set on layout()', () => {
    const result = gridStrategy.layout({
      items: [{ id: 'a' }, { id: 'ghost' }, { id: 'b' }],
      container: { w: 300, h: 200 },
      state: undefined,
      options: { cols: 3 },
      preview: { reorder: false, insertId: 'ghost', insertIndex: 1, cursor: { x: 150, y: 100 } },
    });
    expect(result.isPreview).toBe(true);
    expect(result.placements.get('ghost')).toBeDefined();
  });

  it('refuses a preview that would overflow maxItems', () => {
    const out = gridStrategy.layout({
      items: [{ id: 'a' }, { id: 'b' }, { id: 'ghost' }],
      container: { w: 200, h: 200 },
      options: { maxItems: 2 },
      state: undefined,
      preview: { insertId: 'ghost', insertIndex: 2, cursor: { x: 100, y: 50 }, reorder: false },
    });
    expect(out.isPreview).toBe(false);
    expect(out.placements.has('ghost')).toBe(false);
  });
});

describe('gridStrategy — placement.size is currently ignored', () => {
  it('child with placement.size still occupies a uniform cell', () => {
    const result = gridStrategy.layout({
      items: [{ id: 'a', placement: { size: { w: 999, h: 999 } } } as never, { id: 'b' }],
      container: { w: 200, h: 100 },
      state: undefined as void,
      options: { cols: 2 },
    });
    expect(result.placements.get('a')?.w).toBe(100);
    expect(result.placements.get('a')?.h).toBe(100);
    expect(result.placements.get('b')?.w).toBe(100);
  });
});

describe('gridStrategy — pinned capacity', () => {
  const pinned = (id: string) => ({ id, placement: { pinned: true } });

  it('overflows unpinned children before pinned ones', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), pinned('c'), mkItem('d')],
      container: { w: 300, h: 100 },
      state: undefined as void,
      options: { maxItems: 3 },
    });
    expect(result.unplaced).toEqual(['d']);
    expect([...result.placements.keys()]).toEqual(['a', 'b', 'c']);
  });

  it('overflows an unpinned child ahead of a pinned one that sorts later in childOrder', () => {
    // 'd' is pinned but LAST in childOrder — naive first-N truncation would
    // drop it. Priority selection must keep it and overflow 'c' instead.
    const result = gridStrategy.layout({
      items: [mkItem('a'), mkItem('b'), mkItem('c'), pinned('d')],
      container: { w: 300, h: 100 },
      state: undefined as void,
      options: { maxItems: 3 },
    });
    expect(result.unplaced).toEqual(['c']);
    expect([...result.placements.keys()]).toEqual(['a', 'b', 'd']);
  });

  it('leaves ordering untouched when everything fits', () => {
    const result = gridStrategy.layout({
      items: [mkItem('a'), pinned('b')],
      container: { w: 200, h: 100 },
      state: undefined as void,
      options: { cols: 2 },
    });
    expect(result.unplaced).toBeUndefined();
    expect([...result.placements.keys()]).toEqual(['a', 'b']);
  });

  it('excess pinned children still overflow once capacity is full of pins', () => {
    // capacity 2, three pinned — pins fill capacity in childOrder; the third still overflows.
    const result = gridStrategy.layout({
      items: [pinned('a'), pinned('b'), pinned('c')],
      container: { w: 200, h: 100 },
      state: undefined as void,
      options: { maxItems: 2 },
    });
    expect(result.unplaced).toEqual(['c']);
    expect([...result.placements.keys()]).toEqual(['a', 'b']);
  });

  it('places a pinned survivor that childOrder alone could not fit', () => {
    // Pin-first fits P (2×2) beside A and B; childOrder puts A, B across row 0
    // and leaves P no 2×2 hole in two rows.
    const result = gridStrategy.layout({
      items: [
        mkItem('a'),
        mkItem('b'),
        { id: 'p', placement: { pinned: true, span: { cols: 2, rows: 2 } } },
      ],
      container: { w: 300, h: 200 },
      state: undefined as void,
      options: { cols: 3, maxRows: 2 },
    });
    expect(result.unplaced).toBeUndefined();
    expect([...result.placements.keys()].sort()).toEqual(['a', 'b', 'p']);
  });
});

describe('gridStrategy — span', () => {
  const spanned = (id: string, span: { cols?: number; rows?: number }) => ({
    id,
    placement: { span },
  });

  it('cols span occupies horizontal cells plus the intervening gap', () => {
    // a(span 2) + b(1) fill the row exactly — no wrap, so rows stays 1.
    const result = gridStrategy.layout({
      items: [spanned('a', { cols: 2 }), mkItem('b')],
      container: { w: 320, h: 100 },
      state: undefined as void,
      options: { cols: 3, gap: 10 },
    });
    // cellW = (320 - 2*10) / 3 = 100
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 210, h: 100 });
    expect(result.placements.get('b')).toEqual({ x: 220, y: 0, z: 0, w: 100, h: 100 });
  });

  it('rows span occupies vertical cells', () => {
    const result = gridStrategy.layout({
      items: [spanned('a', { rows: 2 }), mkItem('b'), mkItem('c')],
      container: { w: 100, h: 200 },
      state: undefined as void,
      options: { cols: 2 },
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 50, h: 200 });
  });

  it('cols+rows span occupies a block', () => {
    const result = gridStrategy.layout({
      items: [spanned('a', { cols: 2, rows: 2 }), mkItem('b')],
      container: { w: 300, h: 200 },
      state: undefined as void,
      options: { cols: 3 },
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 200 });
    expect(result.placements.get('b')).toEqual({ x: 200, y: 0, z: 0, w: 100, h: 100 });
  });

  it('reserves cells and skips over them in row-major order', () => {
    // cols:3, [a(span 2), b, c] -> a takes 0-1 on row0, b takes cell2 row0,
    // c wraps to row1 col0.
    const result = gridStrategy.layout({
      items: [spanned('a', { cols: 2 }), mkItem('b'), mkItem('c')],
      container: { w: 300, h: 200 },
      state: undefined as void,
      options: { cols: 3 },
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 100 });
    expect(result.placements.get('b')).toEqual({ x: 200, y: 0, z: 0, w: 100, h: 100 });
    expect(result.placements.get('c')).toEqual({ x: 0, y: 100, z: 0, w: 100, h: 100 });
  });

  it('a span wider than cols clamps to cols rather than overflowing', () => {
    const result = gridStrategy.layout({
      items: [spanned('a', { cols: 5 })],
      container: { w: 200, h: 100 },
      state: undefined as void,
      options: { cols: 2 },
    });
    expect(result.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 200, h: 100 });
  });

  it('a spanning child that cannot fit within capacity goes to unplaced', () => {
    const result = gridStrategy.layout({
      items: [spanned('a', { cols: 2, rows: 2 }), mkItem('b')],
      container: { w: 200, h: 200 },
      state: undefined as void,
      options: { maxCols: 2, maxRows: 2 },
    });
    expect(result.placements.has('a')).toBe(true);
    expect(result.placements.has('b')).toBe(false);
    expect(result.unplaced).toEqual(['b']);
  });

  it('span survives a serialize/deserialize round-trip as plain data', () => {
    const item = spanned('a', { cols: 2, rows: 3 });
    const round = JSON.parse(JSON.stringify(item));
    expect(round).toEqual(item);
  });
});

describe('gridStrategy — capacity counts cells, not items, once spans are involved', () => {
  it('a single item spanning the whole capacity leaves no room for another', () => {
    const result = gridStrategy.layout({
      items: [{ id: 'a', placement: { span: { cols: 2, rows: 2 } } }, { id: 'b' }, { id: 'c' }],
      container: { w: 200, h: 200 },
      state: undefined as void,
      options: { maxCols: 2, maxRows: 2 },
    });
    expect([...result.placements.keys()]).toEqual(['a']);
    expect(result.unplaced).toEqual(['b', 'c']);
  });

  it('canAccept rejects a prospective list whose spans exceed capacity even though item count fits', () => {
    // 2x2 grid = 4 cells; one item spanning all 4 plus a second item is over
    // capacity even though there are only 2 items (well under the old
    // items<=4 check).
    expect(
      gridStrategy.canAccept?.(
        [{ id: 'a', placement: { span: { cols: 2, rows: 2 } } }, { id: 'b' }],
        {
          maxCols: 2,
          maxRows: 2,
        },
      ),
    ).toBe(false);
  });

  it('canAccept still accepts when spans fit within capacity', () => {
    expect(
      gridStrategy.canAccept?.(
        [{ id: 'a', placement: { span: { cols: 2 } } }, { id: 'b' }, { id: 'c' }],
        { maxCols: 2, maxRows: 2 },
      ),
    ).toBe(true);
  });

  it('unplaced items after span overflow do not produce rects outside the container', () => {
    const result = gridStrategy.layout({
      items: [{ id: 'a', placement: { span: { cols: 2, rows: 2 } } }, { id: 'b' }],
      container: { w: 200, h: 200 },
      state: undefined as void,
      options: { maxCols: 2, maxRows: 2 },
    });
    for (const rect of result.placements.values()) {
      expect(rect.x + rect.w).toBeLessThanOrEqual(200);
      expect(rect.y + rect.h).toBeLessThanOrEqual(200);
    }
  });
});

const gridCell = (id: string, col: number, row = 0, cols = 1, rows = 1) => ({
  id,
  placement: { cell: { col, row }, span: { cols, rows } },
});
const gridSpan = (id: string, cols: number, rows: number) => ({
  id,
  placement: { span: { cols, rows } },
});

describe('grid admission follows packing', () => {
  const incoming = { id: 'source' };
  const wall = gridCell('wall', 1, 1);
  const tall = gridSpan('tall', 1, 2);
  const compact = { cols: 2, maxRows: 2, compact: 'up' };
  const base = { cols: 2, maxRows: 2 };
  it.each([
    [
      'keeps residents below a compact arrival',
      [gridCell('source', 0), gridCell('a', 0), gridCell('b', 0, 1)],
      { ...compact, cols: 1 },
      false,
      false,
    ],
    [
      'preserves a wide flow resident in column-major flow',
      [gridCell('a', 0), incoming, gridSpan('wide', 2, 1)],
      { ...compact, flow: 'column' },
      false,
      false,
    ],
    [
      'counts a feasible span after an impossible one',
      [gridCell('wall', 2, 0, 1, 3), gridSpan('wide', 3, 1), gridSpan('fits', 2, 3), incoming],
      { ...compact, cols: 3, maxRows: 3 },
      false,
      false,
    ],
    [
      'ignores a reservation that did not land',
      [gridCell('a', 0, 0, 1, 2), gridCell('lost', 0, 1, 2), gridCell('source', 1, 1)],
      base,
      false,
      true,
    ],
    [
      'checks explicit columns with uncapped rows',
      [gridCell('source', 2)],
      { cols: 2, compact: 'up' },
      false,
      false,
    ],
    [
      'requires the reordered pane to land',
      [wall, { id: 'unit' }, gridSpan('source', 1, 2)],
      base,
      true,
      false,
    ],
    ['preserves a tall resident after a unit arrival', [wall, incoming, tall], base, false, false],
  ] as const)('%s', (_name, items, options, reorder, expected) => {
    expect(gridStrategy.canAccept?.([...items], options, { sourceId: 'source', reorder })).toBe(
      expected,
    );
  });

  it('matches packing for small grids with cells, flow, spans and pins', () => {
    const variants = [
      { id: 'pane' },
      gridSpan('pane', 1, 2),
      gridSpan('pane', 2, 1),
      gridCell('pane', 0),
      gridCell('pane', 1, 1),
      { id: 'pane', placement: { cell: { col: 0, row: 0 }, pinned: true } },
    ];
    const container = { w: 200, h: 200 };
    for (const compact of [undefined, 'up']) {
      for (const flow of ['row', 'column']) {
        const options = { ...base, compact, flow };
        const pack = (items: typeof variants) =>
          gridStrategy.layout({ items, options, container, state: undefined }).placements;
        for (const a of variants) {
          for (const b of variants) {
            for (const source of variants) {
              const residents = [
                { ...a, id: 'a' },
                { ...b, id: 'b' },
              ];
              const items = [residents[0]!, { ...source, id: 'source' }, residents[1]!];
              const packed = pack(items);
              const expected =
                packed.has('source') && [...pack(residents).keys()].every((id) => packed.has(id));
              expect(gridStrategy.canAccept?.(items, options, { sourceId: 'source' })).toBe(
                expected,
              );
            }
          }
        }
      }
    }
  });
});

it.each([undefined, 'up'])(
  'fits around successful explicit reservations with compact=%s',
  (compact) => {
    const tile = (
      items: Parameters<typeof gridStrategy.layout>[0]['items'],
      w: number,
      h: number,
      options = {},
    ) =>
      gridStrategy.layout({
        items,
        container: { w, h },
        options: { orientation: 'fit', compact, ...options },
        state: undefined,
      });
    const first = gridCell('a', 0);
    const overlap = tile(
      [first, gridCell('overlap', 0, 0, 8)],
      800,
      200,
      compact ? { maxRows: 1 } : {},
    );
    expect(overlap.placements.get('a')?.w).toBe(800);

    const fixed = [first, gridCell('b', 1)];
    const capped = tile([gridSpan('first', 4, 1), gridSpan('second', 4, 1), ...fixed], 1000, 200, {
      maxItems: 2,
    });
    expect(capped.placements.get('a')?.w).toBe(500);
    expect(capped.placements.has('first')).toBe(false);

    const residents = Array.from({ length: 4 }, (_, i) => gridCell(`cell-${i}`, 0));
    const flowing = Array.from({ length: 4 }, (_, i) => mkItem(`flow-${i}`));
    const limited = tile([...residents, ...flowing], 300, 300, { maxRows: 2 });
    expect(limited.placements.get('cell-0')?.w).toBe(100);
    expect(limited.placements.size).toBe(compact ? 6 : 5);
  },
);

it.each([
  [6, 1000, 200],
  [2, 1000, 500],
  [6, 150, 150],
])('fits %i fixed-height cells in width %i as square as possible', (count, w, width) => {
  const result = gridStrategy.layout({
    items: Array.from({ length: count }, (_, i) => mkItem(String(i))),
    container: { w, h: 200 },
    options: { orientation: 'fit', cell: { h: 200 } },
    state: undefined,
  });
  expect(result.placements.get('0')).toMatchObject({ w: width, h: 200 });
});
