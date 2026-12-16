import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import { gridStrategy } from './index.js';

/** A grid of 100x50 cells, 3 across, with a 10px gap and no padding. A grid
 *  has the rows its children reach, so `low` holds row 1 open. */
const OPTIONS: Record<string, unknown> = { cols: 3, gap: 10, cell: { h: 50 } };
const low: LayoutItem = { id: 'low', placement: { cell: { col: 0, row: 1 } } };
const CONTAINER = { w: 320, h: 110 };

const cellAt = (items: LayoutItem[], point: { x: number; y: number }, options = OPTIONS) =>
  gridStrategy.cellAt?.({ items, container: CONTAINER, options, point, sourceId: 'drag' });

describe('gridStrategy.cellAt', () => {
  it('names the empty cell under the point', () => {
    expect(cellAt([low], { x: 230, y: 80 })).toEqual({ col: 2, row: 1 });
    expect(cellAt([low], { x: 120, y: 20 })).toEqual({ col: 1, row: 0 });
  });

  it('answers nothing in a row past the last one a child reaches', () => {
    expect(cellAt([{ id: 'a' }], { x: 230, y: 80 })).toBeUndefined();
  });

  it('answers nothing over a cell a child already holds', () => {
    expect(cellAt([low], { x: 20, y: 80 })).toBeUndefined();
    const spanning: LayoutItem = {
      id: 'a',
      placement: { cell: { col: 1, row: 0 }, span: { cols: 2 } },
    };
    expect(cellAt([spanning], { x: 230, y: 20 })).toBeUndefined();
  });

  it('treats the dragged child as gone, so it can move to a cell of its own', () => {
    expect(cellAt([{ id: 'drag' }], { x: 20, y: 20 })).toEqual({ col: 0, row: 0 });
  });

  it('measures against the grid as shown, with the dragged child still counted', () => {
    // Five auto-balanced items tile 3×2; without the source, four would tile 2×2.
    const items = Array.from({ length: 5 }, (_, i) => ({ id: `i${i}` }));
    const hit = gridStrategy.cellAt?.({
      items,
      container: { w: 300, h: 300 },
      options: {},
      point: { x: 250, y: 225 },
      sourceId: 'i0',
    });
    expect(hit).toEqual({ col: 2, row: 1 });
  });

  it('refuses an empty origin if an incoming span would overlap an occupied cell', () => {
    const occupied: LayoutItem = { id: 'right', placement: { cell: { col: 2, row: 0 } } };
    expect(
      gridStrategy.cellAt?.({
        items: [occupied],
        container: CONTAINER,
        options: OPTIONS,
        point: { x: 120, y: 20 },
        sourceId: 'drag',
        insertItem: { id: 'drag', placement: { span: { cols: 2 } } },
      }),
    ).toBeUndefined();
  });

  it('previews the full span of a child from another container', () => {
    const out = gridStrategy.getDropPreview?.({
      items: [],
      container: CONTAINER,
      options: OPTIONS,
      insertId: 'drag',
      insertIndex: undefined,
      insertItem: { id: 'drag', placement: { span: { cols: 2 } } },
      cursor: { x: 20, y: 20 },
    });
    expect(out?.placements.get('drag')?.w).toBe(210);
  });

  it('refuses an incoming span that would cross the pixel row cutoff', () => {
    const items: LayoutItem[] = [{ id: 'held', placement: { cell: { col: 0, row: 0 } } }];
    const hit = gridStrategy.cellAt?.({
      items,
      container: { w: 200, h: 100 },
      options: { cols: 2, cell: { h: 60 }, overflowMode: 'unplaced' },
      point: { x: 150, y: 30 },
      sourceId: 'incoming',
      insertItem: { id: 'incoming', placement: { span: { rows: 2 } } },
    });
    expect(hit).toBeUndefined();
  });

  it('projects the tracked rows that an incoming span would create', () => {
    const hit = (height: number) =>
      gridStrategy.cellAt?.({
        items: [{ id: 'held', placement: { cell: { col: 0, row: 0 } } }],
        container: { w: 200, h: height },
        options: { cols: 2, tracks: { rows: [60, 60] }, overflowMode: 'unplaced' },
        point: { x: 150, y: 30 },
        sourceId: 'incoming',
        insertItem: { id: 'incoming', placement: { span: { rows: 2 } } },
      });
    expect(hit(100)).toBeUndefined();
    expect(hit(120)).toEqual({ col: 1, row: 0 });
  });

  it('checks how the full compact span would land under the row cap', () => {
    const hit = (items: LayoutItem[]) =>
      gridStrategy.cellAt?.({
        items,
        container: { w: 100, h: 200 },
        options: { cols: 1, maxRows: 2, fill: false, compact: 'up' },
        point: { x: 40, y: 150 },
        sourceId: 'incoming',
        insertItem: { id: 'incoming', placement: { span: { rows: 2 } } },
      });
    expect(hit([{ id: 'held', placement: { cell: { col: 0, row: 0 } } }])).toBeUndefined();
    expect(hit([])).toEqual({ col: 0, row: 1 });
  });

  it('agrees on a cell move when an unrelated overlapping pane is already unplaced', () => {
    const items: LayoutItem[] = [
      { id: 'a', placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } } },
      { id: 'b', placement: { cell: { col: 1, row: 0 }, span: { cols: 2 } } },
      { id: 'c', placement: { cell: { col: 2, row: 0 } } },
    ];
    const container = { w: 400, h: 100 };
    const options = { cols: 4, maxRows: 1 };
    const preview = {
      insertId: 'c',
      reorder: true,
      cursor: { x: 350, y: 40 },
      cell: { col: 3, row: 0 },
    };
    const fast = gridStrategy.getDropPreview?.({
      items,
      container,
      options,
      insertIndex: undefined,
      ...preview,
    });
    const normal = gridStrategy.layout({ items, container, options, state: undefined, preview });
    expect(fast?.accepted).toBe(true);
    expect(normal.isPreview).toBe(true);
    expect(fast?.placements).toEqual(normal.placements);
    expect(fast?.placements.get('c')).toMatchObject({ x: 300 });
    expect(fast?.unplaced).toEqual(['b']);
  });

  it('refuses a fragmented incoming preview even when its area would fit', () => {
    const items: LayoutItem[] = [
      { id: 'held', placement: { cell: { col: 1, row: 0 }, span: { cols: 2 } } },
    ];
    const container = { w: 300, h: 200 };
    const options = { cols: 3, maxRows: 2 };
    const preview = {
      insertId: 'incoming',
      insertIndex: 1,
      reorder: false,
      insertItem: { id: 'incoming', placement: { span: { cols: 2, rows: 2 } } },
      cursor: { x: 50, y: 50 },
    };
    const fast = gridStrategy.getDropPreview?.({ items, container, options, ...preview });
    const normal = gridStrategy.layout({ items, container, options, state: undefined, preview });
    expect(fast?.accepted).toBe(false);
    expect(normal.isPreview).toBe(false);
    expect(fast?.placements).toEqual(normal.placements);
    expect(fast?.placements.has('incoming')).toBe(false);
  });

  it('refuses a cell when the incoming pane’s height floor culls its row', () => {
    const hit = gridStrategy.cellAt?.({
      items: [{ id: 'bottom', placement: { cell: { col: 0, row: 1 } } }],
      container: { w: 200, h: 150 },
      options: { cols: 2, maxRows: 2, fill: false, overflowMode: 'unplaced' },
      point: { x: 150, y: 100 },
      sourceId: 'incoming',
      insertItem: { id: 'incoming', hints: { minSize: { w: 0, h: 100 } } },
    });
    expect(hit).toBeUndefined();
  });

  it('keeps a same-grid cell preview in the child order used by the commit', () => {
    const items: LayoutItem[] = [
      { id: 'a', placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } } },
      { id: 'b', placement: { cell: { col: 1, row: 0 }, span: { cols: 2 } } },
    ];
    const opts = { cols: 3 };
    const out = gridStrategy.getDropPreview?.({
      items,
      container: { w: 300, h: 100 },
      options: opts,
      insertId: 'a',
      insertIndex: 2,
      cursor: { x: 250, y: 30 },
      cell: { col: 2, row: 0 },
    });
    expect(out?.accepted).toBe(true);
    expect(out?.placements.get('a')).toMatchObject({ x: 200, w: 100 });
    expect(out?.unplaced).toEqual(['b']);
  });

  it('counts a gap as the cell before it', () => {
    expect(cellAt([low], { x: 105, y: 20 })).toEqual({ col: 0, row: 0 });
  });

  it('answers nothing past the grid, or outside the rows it has', () => {
    expect(cellAt([], { x: 330, y: 20 })).toBeUndefined();
    expect(cellAt([low], { x: 20, y: 200 })).toBeUndefined();
  });

  it('works on tracked axes', () => {
    const options = { cols: 3, tracks: { cols: [40, 200, 60], rows: [50] } };
    expect(cellAt([], { x: 250, y: 20 }, options)).toEqual({ col: 2, row: 0 });
  });

  it('finds an earlier track at its exposed edge beyond an overlapping track', () => {
    const options = { tracks: { cols: [100, 30] }, gap: -60 };
    const items = [{ id: 'drag' }, { id: 'overlap' }];
    expect(cellAt(items, { x: 80, y: 20 }, options)).toEqual({ col: 0, row: 0 });
    expect(cellAt(items, { x: 50, y: 20 }, options)).toBeUndefined();
  });
});

it('preserves an incoming two-column span in the direct cell preview', () => {
  const incoming = { id: 'incoming', placement: { span: { cols: 2 } } };
  const result = gridStrategy.layout({
    items: [],
    container: { w: 300, h: 100 },
    options: { cols: 3 },
    state: undefined,
    preview: {
      insertId: incoming.id,
      insertItem: incoming,
      cursor: { x: 0, y: 0 },
      cell: { col: 0, row: 0 },
    },
  });
  expect(result.placements.get(incoming.id)).toMatchObject({ x: 0, w: 200 });
});
