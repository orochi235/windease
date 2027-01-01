import { describe, expect, it } from 'vitest';
import { createNode } from '../../constructors.js';
import { ContainerHost } from '../../container-host/index.js';
import { layoutOutcome } from '../../container-host/outcome-preview.js';
import type { LayoutItem } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { commitDrop, withDropOutcome } from '../../test-utils/drop-outcome.js';
import { gridStrategy } from './index.js';

/** A grid of 100x50 cells, 3 across, with a 10px gap and no padding. A grid
 *  has the rows its children reach, so `low` holds row 1 open. */
const OPTIONS: Record<string, unknown> = { cols: 3, gap: 10, cell: { h: 50 } };
const low: LayoutItem = { id: 'low', placement: { cell: { col: 0, row: 1 } } };
const CONTAINER = { w: 320, h: 110 };

const cellAt = (items: LayoutItem[], point: { x: number; y: number }, options = OPTIONS) =>
  gridStrategy.cellAt?.({ items, container: CONTAINER, options, point, sourceId: 'drag' });

describe('gridStrategy.cellAt', () => {
  const explicit = (id: string, col: number, row: number): LayoutItem => ({
    id,
    placement: { cell: { col, row } },
  });

  it('refuses a compact vacant drop that pushes down an explicit resident', () => {
    expect(
      gridStrategy.cellAt?.({
        items: [explicit('resident', 1, 0)],
        insertItem: { id: 'wide', placement: { span: { cols: 2 } } },
        sourceId: 'wide',
        container: { w: 200, h: 200 },
        options: { cols: 2, compact: 'up', cell: { h: 100 }, drop: { cell: true, fit: 'refuse' } },
        point: { x: 50, y: 50 },
      }),
    ).toBeUndefined();
  });

  it('refuses a local compact displacement that evicts a placed pane', () => {
    expect(
      gridStrategy.cellAt?.({
        items: [explicit('a', 0, 0), explicit('b', 0, 1), explicit('drag', 1, 0)],
        sourceId: 'drag',
        container: { w: 200, h: 200 },
        options: { cols: 2, maxRows: 2, compact: 'up', drop: { cell: 'displace' } },
        point: { x: 50, y: 50 },
      }),
    ).toBeUndefined();
  });

  it('refuses a flowed displacement when an occupant holds the target slot', () => {
    expect(
      gridStrategy.cellAt?.({
        items: [{ id: 'held', placement: { pinned: true } }],
        sourceId: 'drag',
        insertItem: { id: 'drag' },
        container: { w: 100, h: 200 },
        options: { cols: 1, compact: 'up', drop: { cell: 'displace' } },
        point: { x: 50, y: 50 },
      }),
    ).toBeUndefined();
  });

  it('uses full store slots when a hidden child precedes a pinned flowed occupant', () => {
    const store = new Store();
    const grid = asNodeId('grid');
    const source = asNodeId('source');
    const options = { cols: 1, compact: 'up', drop: { cell: 'displace' } };
    store.registerNode(
      createNode({
        id: grid,
        container: { strategyId: 'grid', config: options, allowsPinning: true },
      }),
    );
    store.registerNode(createNode({ id: asNodeId('hidden'), parentId: grid }));
    const held = asNodeId('held');
    store.registerNode(createNode({ id: held, parentId: grid }));
    store.setPinned(held, 1);
    store.showNode(held);
    store.registerNode(createNode({ id: source }));
    store.showNode(source);
    expect(store.truth.getPinnedIndex(held)).toBe(1);
    const host = new ContainerHost(store, grid, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 100, h: 200 });
    expect(host.cellAt({ x: 50, y: 50 }, source)).toBeUndefined();
    host.destroy();
  });

  it('accepts displacement into the row the occupant settles at after departure', () => {
    const items = [explicit('drag', 0, 0), explicit('b', 0, 1), explicit('c', 0, 2)];
    const container = { w: 100, h: 300 };
    const options = { cols: 1, compact: 'up', drop: { cell: 'displace' } };
    const point = { x: 50, y: 250 };
    const cell = gridStrategy.cellAt?.({ items, sourceId: 'drag', container, options, point });
    expect(cell).toBeDefined();
    const preview = gridStrategy.layout({
      items,
      container,
      options,
      state: undefined,
      preview: {
        insertId: 'drag',
        reorder: true,
        originalCell: { col: 0, row: 0 },
        cell: cell!,
        cursor: point,
      },
    });
    expect(preview.isPreview).toBe(true);
    expect(preview.placements.get('drag')?.y).toBe(100);
  });

  it('previews and commits strict displacement ahead of a flowed occupant', () => {
    const store = new Store();
    const z = asNodeId('z');
    const source = asNodeId('source');
    const incoming = asNodeId('incoming');
    const options = { cols: 1, compact: 'up', drop: { cell: 'displace', fit: 'refuse' } };
    const container = { w: 100, h: 200 };
    const cursor = { x: 50, y: 150 };
    const items: LayoutItem[] = [{ id: 'a' }, { id: 'b' }];
    store.registerNode(createNode({ id: z, container: { strategyId: 'grid', config: options } }));
    store.registerNode(createNode({ id: source, container: { strategyId: 'grid', config: {} } }));
    for (const { id } of items) {
      store.registerNode(createNode({ id: asNodeId(id), parentId: z }));
      store.showNode(asNodeId(id));
    }
    store.registerNode(createNode({ id: incoming, parentId: source }));
    store.showNode(incoming);
    const registry = new Map([['grid', gridStrategy as never]]);
    const cell = gridStrategy.cellAt?.({
      items,
      container,
      options,
      point: cursor,
      sourceId: incoming,
    });
    expect(cell).toEqual({ col: 0, row: 1, flowBefore: 'b' });
    if (!cell) throw new Error('flowed cell hit was refused');
    const request = { insertId: incoming, cursor, cell };
    const { outcome } = withDropOutcome(store, z, request, registry);
    const preview = layoutOutcome(outcome!.reader, z, { viewport: container, registry });
    expect([...preview.placements.keys()]).toEqual(['a', incoming, 'b']);

    commitDrop(store, z, request, registry);

    expect(store.truth.getContainerView(z)?.childOrder).toEqual(['a', incoming, 'b']);
    expect(store.getPlacement(incoming).cell).toBeUndefined();
    expect(
      gridStrategy.cellAt?.({
        items,
        container,
        options,
        point: cursor,
        sourceId: 'too-wide',
        insertItem: { id: 'too-wide', placement: { span: { cols: 2 } } },
      }),
    ).toBeUndefined();
  });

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
    const out = gridStrategy.layout({
      items: [{ id: 'drag', placement: { span: { cols: 2 } } }],
      container: CONTAINER,
      options: OPTIONS,
      state: undefined,
      preview: { insertId: 'drag', cursor: { x: 20, y: 20 }, reorder: false },
    });
    expect(out.placements.get('drag')?.w).toBe(210);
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

  it('previews a cell move when an unrelated overlapping pane is already unplaced', () => {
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
    const normal = gridStrategy.layout({ items, container, options, state: undefined, preview });
    expect(normal.isPreview).toBe(true);
    expect(normal.placements.get('c')).toMatchObject({ x: 300 });
    expect(normal.unplaced).toEqual(['b']);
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
    const normal = gridStrategy.layout({
      items: [...items, preview.insertItem],
      container,
      options,
      state: undefined,
      preview,
    });
    expect(normal.isPreview).toBe(false);
    expect(normal.placements.has('incoming')).toBe(false);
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
    const store = new Store();
    const z = asNodeId('z');
    store.registerNode(
      createNode({ id: z, container: { strategyId: 'grid', config: { cols: 3 } } }),
    );
    for (const [id, col] of [
      ['a', 0],
      ['b', 1],
    ] as const) {
      store.registerNode(
        createNode({
          id: asNodeId(id),
          parentId: z,
          placement: { cell: { col, row: 0 }, span: { cols: 2 } },
        }),
      );
      store.showNode(asNodeId(id));
    }
    const registry = new Map([['grid', gridStrategy as never]]);
    const request = {
      insertId: 'a',
      insertIndex: 2,
      cursor: { x: 250, y: 30 },
      cell: { col: 2, row: 0 },
    };
    const { outcome } = withDropOutcome(store, z, request, registry);
    const out = layoutOutcome(outcome!.reader, z, {
      viewport: { w: 300, h: 100 },
      registry,
    });
    expect(out.placements.get(asNodeId('a'))).toMatchObject({ x: 200, w: 100 });
    expect(out.unplaced).toEqual(['b']);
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
      reorder: false,
      insertId: incoming.id,
      insertItem: incoming,
      cursor: { x: 0, y: 0 },
      cell: { col: 0, row: 0 },
    },
  });
  expect(result.placements.get(incoming.id)).toMatchObject({ x: 0, w: 200 });
});

it('refuses a preview of a strict cell drop with a clipped span', () => {
  const result = gridStrategy.layout({
    items: [],
    container: { w: 200, h: 100 },
    options: {
      cols: 2,
      fill: false,
      cell: { w: 100, h: 100 },
      drop: { cell: true, fit: 'refuse' },
    },
    state: undefined,
    preview: {
      reorder: false,
      insertId: 'incoming',
      insertItem: { id: 'incoming', placement: { span: { cols: 2 } } },
      cell: { col: 1, row: 0 },
      cursor: { x: 150, y: 50 },
    },
  });
  expect(result.isPreview).toBe(false);
});

it('refuses a cell arrival that culls a visible resident', () => {
  const items: LayoutItem[] = [{ id: 'bottom', placement: { cell: { col: 0, row: 1 } } }];
  const container = { w: 200, h: 100 };
  const options = { cols: 2, overflowMode: 'unplaced', drop: { cell: true } };
  const insertItem = { id: 'incoming', hints: { minSize: { w: 0, h: 60 } } };
  const point = { x: 150, y: 25 };
  expect(
    gridStrategy.cellAt?.({
      items,
      container,
      options,
      point,
      sourceId: insertItem.id,
      insertItem,
    }),
  ).toBeUndefined();
  const result = gridStrategy.layout({
    items,
    container,
    options,
    state: undefined,
    preview: {
      reorder: false,
      insertId: insertItem.id,
      insertItem,
      cell: { col: 1, row: 0 },
      cursor: point,
    },
  });
  expect(result.isPreview).toBe(false);
});

it('settles a compact drop whose cursor footprint crosses a resident', () => {
  const items: LayoutItem[] = [
    { id: 'right', placement: { cell: { col: 1, row: 0 }, span: { rows: 2 } } },
    { id: 'bottom', placement: { cell: { col: 0, row: 2 }, span: { cols: 2 } } },
  ];
  expect(
    gridStrategy.cellAt?.({
      items,
      container: { w: 200, h: 300 },
      options: { cols: 2, maxRows: 3, compact: 'up', drop: { cell: true, fit: 'refuse' } },
      point: { x: 50, y: 150 },
      sourceId: 'incoming',
      insertItem: { id: 'incoming', placement: { span: { rows: 2 } } },
    }),
  ).toEqual({ col: 0, row: 1 });
});

it.each([undefined, 1])('refuses an incoming explicit reservation with row cap %s', (maxRows) => {
  const items: LayoutItem[] = [
    { id: 'resident', placement: { cell: { col: 0, row: 0 } } },
    { id: 'incoming', placement: { cell: { col: 0, row: 0 } } },
  ];
  expect(gridStrategy.canAccept?.(items, { cols: 2, maxRows }, { sourceId: 'incoming' })).toBe(
    false,
  );
});
