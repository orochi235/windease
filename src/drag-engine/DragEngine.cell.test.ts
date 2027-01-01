import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  type LayoutStrategy,
  type ScreenRectInput,
  Store,
} from '../index.js';
import { recordEvents } from '../test-utils/record-events.js';
import { DragEngine } from './index.js';

const anything: LayoutStrategy<unknown, string, unknown> = {
  name: 'anything',
  layout: () => ({ placements: new Map(), affordances: [] }),
};
const SQUARE: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };
const BOARD = asNodeId('board');
const TRAY = asNodeId('tray');
const CELL = { col: 2, row: 1 };

/** `board` (a grid) holds `a`, celled at 0,0; `p` waits in `tray`. */
function build(s = new Store()): Store {
  for (const z of [BOARD, TRAY]) {
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'anything', config: {} }, id: z }),
    );
  }
  s.registerNode(
    createNode({
      kind: 'panel',
      id: asNodeId('a'),
      parentId: BOARD,
      placement: { cell: { col: 0, row: 0 } },
    }),
  );
  s.registerNode(createNode({ kind: 'panel', id: asNodeId('p'), parentId: TRAY }));
  s.showNode(asNodeId('a'));
  s.showNode(asNodeId('p'));
  return s;
}

function dropOnCell(s: Store, dragging: string, strategy = anything) {
  const e = new DragEngine(s, { getStrategy: () => strategy });
  e.addDropTarget(BOARD, {
    bounds: () => SQUARE,
    getDropIntent: () => ({ kind: 'cell', cell: CELL }),
  });
  e.tryBegin(asNodeId(dragging));
  e.updateHoverByPoint(50, 50);
  return e;
}

describe('DragEngine — a drop onto an empty grid cell', () => {
  it('reports the cell on the hover and accepts it', () => {
    const hover = dropOnCell(build(), 'p').state()?.hover;
    expect(hover?.accepted).toBe(true);
    expect(hover?.intent).toEqual({ kind: 'cell', cell: CELL });
  });

  it('moves the child in and writes the cell, as one transaction', () => {
    const s = build();
    const rec = recordEvents(s, 'transaction.begin');
    dropOnCell(s, 'p').drop();
    expect(s.getParent(asNodeId('p'))?.id).toBe(BOARD);
    expect(s.getNode(asNodeId('p'))?.membership?.placement.cell).toEqual(CELL);
    expect(rec.of('transaction.begin')).toEqual([{ label: 'drop to cell' }]);
  });

  it('keeps the armed cell independent of a release hover subscriber', () => {
    const s = build();
    const engine = dropOnCell(s, 'p');
    engine.subscribe((state) => {
      const intent = state?.hover?.intent;
      if (intent?.kind === 'cell' && intent.cell.flowBefore === undefined) intent.cell.col += 1;
    });
    engine.drop({ x: 51, y: 50 });
    expect(s.getPlacement(asNodeId('p')).cell).toEqual(CELL);
  });

  it('honors strategy acceptance for a new cell in the current parent', () => {
    const s = build();
    const engine = dropOnCell(s, 'a', {
      ...anything,
      canAccept: (items) => items.find((item) => item.id === 'a')?.placement?.cell?.row !== 1,
    });
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop();
    expect(s.getPlacement(asNodeId('a')).cell).toEqual({ col: 0, row: 0 });
  });

  it('moves a child back from its live parent while publication is delayed', () => {
    const s = build(new Store({ throttle: { notifyMs: 1000 } }));
    const a = asNodeId('a');
    s.flushNow();
    const engine = dropOnCell(s, 'a');
    s.moveNode(a, TRAY);
    expect(s.getNode(a)?.membership?.parentId).toBe(BOARD);

    engine.drop();
    expect(s.truth.getNode(a)?.membership).toMatchObject({
      parentId: BOARD,
      placement: { cell: CELL },
    });
  });

  it('gives the arrival hook the destination cell', () => {
    const s = build();
    const arrivals: unknown[] = [];
    const strategy: typeof anything = {
      ...anything,
      land: ({ ids }) => {
        for (const id of ids) arrivals.push(s.truth.getNode(id)?.membership?.placement.cell);
      },
    };
    const host = new ContainerHost(s, BOARD, new Map([['anything', strategy]]));
    host.setViewport(SQUARE);
    dropOnCell(s, 'p', strategy).drop();
    // Every trial of the drop runs the hook too, the commit last.
    expect(arrivals.length).toBeGreaterThan(0);
    expect(arrivals).toEqual(arrivals.map(() => CELL));
    host.destroy();
  });

  it('does not call the order owner when a child changes cells within its grid', () => {
    const s = build();
    const e = dropOnCell(s, 'a');
    const onOrder = vi.fn();
    e.registerOrderControl(BOARD, onOrder);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getContainerView(BOARD)?.childOrder).toEqual(['a']);
    expect(s.getPlacement(asNodeId('a')).cell).toEqual(CELL);
    expect(onOrder).not.toHaveBeenCalled();
  });

  it('moves a child already in the grid to the cell without reordering it', () => {
    const s = build();
    dropOnCell(s, 'a').drop();
    expect(s.getNode(asNodeId('a'))?.membership?.placement.cell).toEqual(CELL);
    expect(s.getContainerView(BOARD)?.childOrder).toEqual(['a']);
  });

  it('releases the old cell when dropping back into flow at the same index', () => {
    const s = build();
    const a = asNodeId('a');
    const e = new DragEngine(s, { getStrategy: () => anything });
    e.addDropTarget(BOARD, {
      bounds: () => SQUARE,
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
    });
    e.tryBegin(a);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getContainerView(BOARD)?.childOrder).toEqual([a]);
    expect(s.getPlacement(a)).not.toHaveProperty('cell');
  });

  it('never starts for a source with lock.move, as any drag does', () => {
    const s = build();
    s.setLock(asNodeId('p'), { move: true });
    expect(dropOnCell(s, 'p').state()).toBeNull();
  });

  it('hands an incoming cell and proposed order to the controlled destination', () => {
    const s = build();
    const p = asNodeId('p');
    const e = dropOnCell(s, 'p');
    const onOrder = vi.fn();
    e.registerOrderControl(BOARD, onOrder);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(onOrder).toHaveBeenCalledExactlyOnceWith(['a', p], {
      movedId: p,
      fromParentId: TRAY,
      toParentId: BOARD,
      insertIndex: 1,
      toOrder: ['a', p],
      cell: CELL,
    });
    expect(s.getParent(p)?.id).toBe(TRAY);
    expect(s.getPlacement(p).cell).toBeUndefined();
  });
});

it('hands an incoming grid cell to the source order owner without writing the Store', () => {
  const store = build();
  const pane = asNodeId('p');
  const engine = dropOnCell(store, pane);
  const commit = vi.fn();
  engine.registerOrderControl(TRAY, commit);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
  expect(commit).toHaveBeenCalledExactlyOnceWith([], {
    movedId: pane,
    fromParentId: TRAY,
    toParentId: BOARD,
    insertIndex: 1,
    toOrder: ['a', pane],
    cell: CELL,
  });
  expect(store.truth.getParent(pane)?.id).toBe(TRAY);
});

it('discards a same-grid cell change when the target disappears during release', () => {
  const store = build();
  const pane = asNodeId('a');
  const engine = new DragEngine(store, { getStrategy: () => anything });
  let showing = true;
  engine.addDropTarget(BOARD, {
    bounds: () => SQUARE,
    present: () => showing,
    getDropIntent: () => ({ kind: 'cell', cell: CELL }),
    acceptPolicy: () => {
      showing = false;
      return true;
    },
  });
  engine.tryBegin(pane);
  engine.drop({ x: 50, y: 50 });
  expect(store.getPlacement(pane)?.cell).toEqual({ col: 0, row: 0 });
});

it('gives collapse queries the prospective cell as well as the arriving child’s new parent', () => {
  const arriving = asNodeId('p');
  const palette = asNodeId('palette');
  const store = build(
    new Store({
      collapsePolicy: ({ id, getNode }) => {
        if (id !== palette) return null;
        const next = getNode(arriving)?.membership;
        const cell = next?.placement.cell as { col: number; row: number } | undefined;
        return {
          extent:
            next?.parentId === BOARD && cell?.col === CELL.col && cell.row === CELL.row ? 70 : 0,
        };
      },
    }),
  );
  store.registerNode(
    createNode({ id: palette, parentId: BOARD, container: { strategyId: 'anything', config: {} } }),
  );
  store.showNode(palette);
  const accept = vi.fn(() => undefined);
  const engine = new DragEngine(store, { getStrategy: () => anything });
  engine.addDropTarget(BOARD, {
    bounds: () => SQUARE,
    acceptPolicy: accept,
    getDropIntent: () => ({ kind: 'cell', cell: CELL }),
  });
  engine.tryBegin(arriving);
  engine.updateHoverByPoint(50, 50);
  expect(accept).toHaveBeenLastCalledWith(
    expect.objectContaining({
      items: expect.arrayContaining([
        expect.objectContaining({ id: palette, collapse: { extent: 70 } }),
        expect.objectContaining({ id: arriving, placement: { cell: CELL } }),
      ]),
    }),
  );
  engine.cancel();
});

it('reports the cell settled by landing and isolates each controlled proposal', () => {
  const store = build();
  const moved = asNodeId('p');
  const settledCell = { col: 3, row: 1 };
  const strategy = {
    ...anything,
    land: ({ store, ids }: Parameters<NonNullable<typeof anything.land>>[0]) => {
      if (ids.includes(moved)) store.patchPlacement(moved, { cell: settledCell });
    },
  };
  const host = new ContainerHost(store, BOARD, new Map([['anything', strategy]]));
  const e = new DragEngine(store, { getStrategy: () => strategy });
  const source = vi.fn();
  e.registerOrderControl(TRAY, source);
  e.registerOrderControl(BOARD, (order, change) => {
    expect(change.cell).toEqual(settledCell);
    order.reverse();
    change.toOrder?.reverse();
    if (change.cell) change.cell.col = 42;
  });
  e.addDropTarget(BOARD, {
    bounds: () => SQUARE,
    getDropIntent: () => ({ kind: 'cell', cell: CELL }),
  });

  e.tryBegin(moved);
  e.updateHoverByPoint(50, 50);
  e.drop();

  expect(source).toHaveBeenCalledExactlyOnceWith(
    [],
    expect.objectContaining({ cell: settledCell, toOrder: ['a', 'p'] }),
  );
  expect(store.truth.getParent(moved)?.id).toBe(TRAY);
  expect(store.getPlacement(moved).cell).toBeUndefined();
  host.destroy();
});
