import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../../constructors.js';
import type { LayoutEvent, LayoutItem } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { dispatchStrategyAffordance } from '../../test-utils/dispatch-strategy-affordance.js';
import * as geometry from './geometry.js';
import { gridStrategy } from './index.js';

const CONTAINER = { w: 400, h: 400 };
const OPTS = { resizable: true, gap: 0, padding: 0 };

const items = (n: number): LayoutItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `w${i + 1}` }));

const run = (its: LayoutItem[], options: Record<string, unknown> = OPTS) =>
  gridStrategy.layout({ items: its, container: CONTAINER, state: undefined as void, options });

const affordanceOf = (its: LayoutItem[], id: string, options: Record<string, unknown> = OPTS) =>
  run(its, options).affordances.find((a) => a.id === id);

/** Four items auto-balance to 2x2, so w1 has a seam on both edges. */
function store4(): Store {
  const s = new Store();
  const z = asNodeId('z');
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'grid', config: OPTS }, id: z }),
  );
  for (let i = 1; i <= 4; i++) {
    const nid = asNodeId(`w${i}`);
    s.registerNode(createNode({ kind: 'panel', id: nid, parentId: z }));
    s.showNode(nid);
  }
  return s;
}

const dispatch = (
  s: Store,
  its: LayoutItem[],
  affordanceId: string,
  payload: LayoutEvent['payload'],
) => {
  const aff = run(its).affordances.find((a) => a.id === affordanceId);
  if (!aff) throw new Error(`no affordance ${affordanceId}`);
  dispatchStrategyAffordance(gridStrategy, {
    event: { affordanceId, kind: 'drag', payload },
    affordance: aff,
    store: s,
    parentId: asNodeId('z'),
    container: CONTAINER,
    options: OPTS,
    items: its,
  });
};

const spanOf = (s: Store, id: string) =>
  s.getNode(asNodeId(id))?.membership?.placement?.span as
    | { cols?: number; rows?: number }
    | undefined;

describe('gridStrategy resize affordances', () => {
  it('quantizes movement from the pointer grab offset', () => {
    const panes = items(2);
    const options = { ...OPTS, cols: 3, cell: { w: 10 } };
    const affordance = run(panes, options).affordances.find(({ id }) => id === 'resize-x-w2')!;
    const request = (x: number) =>
      gridStrategy.dispatchAffordance?.({
        event: {
          affordanceId: affordance.id,
          kind: 'drag',
          payload: { dx: 1, point: { x, y: 30 }, grabOffset: { x: 5, y: 0 } },
        },
        affordance,
        store: new Store(),
        parentId: asNodeId('z'),
        container: CONTAINER,
        options,
        items: panes,
      });
    expect(request(26)).toBeUndefined();
    expect(request(31)).toEqual([{ id: 'w2', patch: { span: { cols: 2 } } }]);
  });

  it('lets a span add a column while preserving every pane in one row', () => {
    const panes = items(2);
    const options = { ...OPTS, rows: 1 };
    const container = { w: 300, h: 100 };
    const layout = (items: LayoutItem[]) =>
      gridStrategy.layout({ items, container, options, state: undefined });
    expect(
      layout(panes).affordances.find(({ id }) => id === 'resize-x-w1')?.bounds?.valueMax,
    ).toBeGreaterThanOrEqual(2);
    const grown = layout([{ id: 'w1', placement: { span: { cols: 2 } } }, panes[1]!]);
    expect(grown.placements.get('w1')).toMatchObject({ w: 200 });
    expect(grown.placements.get('w2')).toMatchObject({ w: 100 });
  });

  it('restricts span changes that would resize a locked sibling after reflow', () => {
    const options = { ...OPTS, cols: 2 };
    const panes = items(2);
    const hasHorizontalHandle = (items: LayoutItem[]) =>
      run(items, options).affordances.some(({ id }) => id === 'resize-x-w1');
    expect(hasHorizontalHandle(panes)).toBe(true);
    const locked = [panes[0]!, { id: 'w2', lock: { resize: true } }];
    expect(hasHorizontalHandle(locked)).toBe(false);
    expect(
      run(locked, { ...options, cell: { h: 100 } }).affordances.some(
        ({ id }) => id === 'resize-x-w1',
      ),
    ).toBe(true);
  });

  it('includes visible empty rows in the extent of an uncapped span', () => {
    const panes = [
      { id: 'a', placement: { cell: { col: 0, row: 0 } } },
      { id: 'b', placement: { cell: { col: 0, row: 9 } } },
    ];
    const result = run(panes, { ...OPTS, cols: 1, cell: { h: 30 } });
    expect(result.affordances.find(({ id }) => id === 'resize-y-a')?.bounds?.valueMax).toBe(9);
  });

  it('steps over an intermediate span that would lose a sibling', () => {
    const panes = [
      { id: 'a' },
      { id: 'b', placement: { span: { cols: 2 } } },
      { id: 'c', placement: { span: { rows: 2 } } },
    ];
    const options = { ...OPTS, cols: 4, maxRows: 2 };
    const aff = run(panes, options).affordances.find(({ id }) => id === 'resize-x-a')!;
    expect(aff.bounds?.valueMax).toBe(3);
    const request = (dx: number) =>
      gridStrategy.dispatchAffordance?.({
        event: { affordanceId: aff.id, kind: 'drag', payload: { dx } },
        affordance: aff,
        store: new Store(),
        parentId: asNodeId('z'),
        container: CONTAINER,
        options,
        items: panes,
        state: undefined,
      });
    expect(request(1)).toEqual([{ id: 'a', patch: { span: { cols: 3 } } }]);
    expect(request(2)).toEqual([{ id: 'a', patch: { span: { cols: 3 } } }]);
  });

  it('omits a span handle when neither smaller nor larger spans can settle', () => {
    const panes = [
      { id: 'a', placement: { span: { cols: 2 } } },
      { id: 'b', placement: { span: { rows: 2 } } },
      { id: 'c', placement: { span: { cols: 2 } } },
    ];
    const result = run(panes, { ...OPTS, cols: 3, maxRows: 2 });
    expect([...result.placements.keys()]).toEqual(['a', 'b', 'c']);
    expect(result.affordances.some(({ id }) => id === 'resize-x-a')).toBe(false);
  });

  it('emits nothing unless asked', () => {
    expect(run(items(4), { gap: 0, padding: 0 }).affordances).toEqual([]);
  });

  it('emits a seam on each axis a span can move along', () => {
    const ids = run(items(4)).affordances.map((a) => a.id);
    expect(ids).toContain('resize-x-w1');
    expect(ids).toContain('resize-y-w1');
  });

  it('emits none where the span cannot move at all', () => {
    // Four items in a grid capped at 2x2: every cell is taken, so no span can
    // grow, and none is above 1 to shrink.
    const boxed = { ...OPTS, maxCols: 2, maxRows: 2 };
    expect(run(items(4), boxed).affordances).toEqual([]);
  });

  it('keeps the seam on an item spanning to the edge, so it can come back', () => {
    const grown: LayoutItem[] = [
      { id: 'w1', placement: { span: { cols: 2 } } },
      ...items(4).slice(1),
    ];
    expect(run(grown).affordances.map((a) => a.id)).toContain('resize-x-w1');
  });

  it('reports bounds in cells, not pixels', () => {
    const b = affordanceOf(items(4), 'resize-x-w1')?.bounds;
    expect(b?.valueNow).toBe(1);
    expect(b?.valueMin).toBe(1);
    // Growing w1 to 2 columns still leaves room for the other three.
    expect(b?.valueMax).toBe(2);
    expect(b?.step).toBe(1);
  });

  it('resolves a pointer drag to a whole cell count', () => {
    const s = store4();
    // Cell is 200 wide; a pointer at 380 wants two columns.
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: 380, y: 100 } });
    expect(spanOf(s, 'w1')?.cols).toBe(2);
  });

  it('ignores a pointer still inside the current cell', () => {
    // The case incremental dx cannot express: a few pixels must not resize,
    // and must not accumulate into one either.
    const s = store4();
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: 204, y: 100 } });
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: 208, y: 100 } });
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: 212, y: 100 } });
    expect(spanOf(s, 'w1')).toBeUndefined();
  });

  it('steps one cell per synthesized key press', () => {
    const s = store4();
    dispatch(s, items(4), 'resize-x-w1', { dx: 1 });
    expect(spanOf(s, 'w1')?.cols).toBe(2);
    dispatch(
      s,
      [{ id: 'w1', placement: { span: { cols: 2 } } }, ...items(4).slice(1)],
      'resize-x-w1',
      {
        dx: -1,
      },
    );
    expect(spanOf(s, 'w1')?.cols).toBe(1);
  });

  it('refuses a span that would push a sibling out of the grid', () => {
    const s = store4();
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: 100000, y: 100 } });
    // 2x2 has four cells for four items; w1 can reach two columns and no more.
    expect(spanOf(s, 'w1')?.cols).toBe(2);
    expect(run(items(4)).unplaced ?? []).toEqual([]);
  });

  it('keeps the same panes when a capped grid already withholds a child', () => {
    const panes: LayoutItem[] = [
      { id: 'w1' },
      { id: 'w2', placement: { span: { cols: 2 } } },
      { id: 'w3' },
    ];
    const options = { ...OPTS, cols: 3, maxRows: 1 };
    const out = run(panes, options);
    expect(out.unplaced).toEqual(['w3']);
    expect(out.affordances.find((a) => a.id === 'resize-x-w1')).toBeUndefined();
    expect(out.affordances.find((a) => a.id === 'resize-x-w2')?.bounds?.valueMax).toBe(2);
  });

  it('honors the pixel cutoff before a span can displace another pane', () => {
    const out = run(items(2), { ...OPTS, cols: 1, cell: { h: 200 }, overflowMode: 'unplaced' });
    expect(out.placements.size).toBe(2);
    expect(out.affordances.find((a) => a.id === 'resize-y-w1')).toBeUndefined();
  });

  it('never writes a span below one', () => {
    const s = store4();
    dispatch(s, items(4), 'resize-x-w1', { dx: 4, point: { x: -500, y: 100 } });
    expect(spanOf(s, 'w1')?.cols ?? 1).toBe(1);
  });

  it('writes rows on the vertical seam', () => {
    const s = store4();
    dispatch(s, items(4), 'resize-y-w1', { dy: 4, point: { x: 100, y: 270 } });
    expect(spanOf(s, 'w1')?.rows).toBe(2);
  });

  it('resolves against the floored cells overflowMode draws', () => {
    const s = store4();
    const floored = items(2).map((it) => ({ ...it, hints: { minSize: { w: 150, h: 0 } } }));
    const opts = { ...OPTS, cols: 4, maxRows: 1, overflowMode: 'scroll' };
    const aff = run(floored, opts).affordances.find((a) => a.id === 'resize-x-w1');
    if (!aff) throw new Error('no seam');
    dispatchStrategyAffordance(gridStrategy, {
      event: { affordanceId: aff.id, kind: 'drag', payload: { point: { x: 300, y: 10 } } },
      affordance: aff,
      store: s,
      parentId: asNodeId('z'),
      container: CONTAINER,
      options: opts,
      items: floored,
    });
    // Cells are 150 wide at the floor, not 100, so 300px is two of them.
    expect(spanOf(s, 'w1')?.cols).toBe(2);
  });

  it('is refused by a resize lock, like a pixel size', () => {
    const s = store4();
    s.setLock(asNodeId('w1'), { resize: true });
    expect(() => s.patchPlacement(asNodeId('w1'), { span: { cols: 2 } })).toThrow();
  });
});

describe('resize reach follows current grid geometry', () => {
  const proposal = (
    its: LayoutItem[],
    options: Record<string, unknown>,
    childId: string,
    axis: 'x' | 'y',
    delta: number,
    store: Store = new Store(),
  ) => {
    const result = run(its, options);
    const id = `resize-${axis}-${childId}`;
    const affordance = result.affordances.find((a) => a.id === id);
    if (!affordance) throw new Error(`no ${id}`);
    const writes = gridStrategy.dispatchAffordance?.({
      event: {
        affordanceId: id,
        kind: 'drag',
        payload: axis === 'x' ? { dx: delta } : { dy: delta },
      },
      affordance,
      store,
      parentId: asNodeId('z'),
      container: CONTAINER,
      options,
      items: its,
    });
    return { bounds: affordance.bounds, writes };
  };

  it('grows the explicit pane’s column span past an uncapped auto grid’s current width', () => {
    const its = [{ id: 'a', placement: { cell: { col: 0, row: 0 } } }, { id: 'b' }];
    const result = proposal(its, OPTS, 'a', 'x', 2);
    expect(result.bounds?.valueMax).toBeGreaterThanOrEqual(3);
    expect(result.writes).toEqual([{ id: 'a', patch: { span: { cols: 3 } } }]);
  });

  it('grows a visible pane when reflow puts an oversized pane below the pixel cutoff', () => {
    const its = [
      { id: 'a', placement: { span: { cols: 2 } } },
      { id: 'oversized', hints: { minSize: { w: 0, h: 300 } } },
    ];
    const options = { ...OPTS, cols: 2, overflowMode: 'unplaced' };
    expect(run(its, options).unplaced).toEqual(['oversized']);
    expect(proposal(its, options, 'a', 'y', 1).writes).toEqual([
      { id: 'a', patch: { span: { cols: 2, rows: 2 } } },
    ]);
  });

  it('lets a flowing pane grow into the next compact column', () => {
    const its = [
      { id: 'first', placement: { cell: { col: 0, row: 0 }, span: { rows: 2 } } },
      { id: 'flowing' },
    ];
    const options = { ...OPTS, cols: 2, maxRows: 3, compact: 'up', flow: 'column' };
    expect(proposal(its, options, 'flowing', 'y', 1).writes).toEqual([
      { id: 'flowing', patch: { span: { rows: 2 } } },
    ]);
  });

  it('does not combine a new span with a live perpendicular edit that would evict a sibling', () => {
    const store = store4();
    store.patchPlacement(asNodeId('w1'), { span: { rows: 2 } });
    expect(
      proposal(items(2), { ...OPTS, cols: 2, maxRows: 2 }, 'w1', 'x', 1, store).writes,
    ).toBeUndefined();
  });

  it('chooses the same centered span from either direction', () => {
    const container = { w: 300, h: 100 };
    const options = { ...OPTS, cols: 3, cell: { w: 100 }, justify: 'center' };
    const request = (cols: number) => {
      const items = [{ id: 'a', placement: { span: { cols } } }];
      const affordance = gridStrategy
        .layout({ items, container, options, state: undefined })
        .affordances.find(({ id }) => id === 'resize-x-a')!;
      return gridStrategy.dispatchAffordance?.({
        event: { kind: 'drag', affordanceId: affordance.id, payload: { point: { x: 230, y: 25 } } },
        affordance,
        items,
        container,
        options,
        store: new Store(),
        parentId: asNodeId('z'),
        state: undefined,
      });
    };
    expect(request(1)).toEqual([{ id: 'a', patch: { span: { cols: 2 } } }]);
    expect(request(2)).toBeUndefined();
  });

  it('settles an uncapped row resize when the pointer stays put', () => {
    const container = { w: 100, h: 300 };
    const options = { ...OPTS, cols: 1 };
    const request = (rows: number) => {
      const items = [{ id: 'a', placement: { span: { rows } } }, { id: 'b' }];
      const affordance = gridStrategy
        .layout({ items, container, options, state: undefined })
        .affordances.find(({ id }) => id === 'resize-y-a')!;
      return gridStrategy.dispatchAffordance?.({
        event: { kind: 'drag', affordanceId: affordance.id, payload: { point: { x: 25, y: 280 } } },
        affordance,
        items,
        container,
        options,
        store: new Store(),
        parentId: asNodeId('z'),
        state: undefined,
      });
    };
    expect(request(1)).toEqual([{ id: 'a', patch: { span: { rows: 2 } } }]);
    expect(request(2)).toBeUndefined();
  });

  it('keeps keyboard cell increments available on a zero-width axis', () => {
    expect(proposal(items(2), { ...OPTS, cols: 3, padding: 200 }, 'w1', 'x', 1).writes).toEqual([
      { id: 'w1', patch: { span: { cols: 2 } } },
    ]);
  });

  it('can grow a compacted cell from its landed row', () => {
    const its = [{ id: 'a', placement: { cell: { col: 0, row: 2 } } }];
    const result = proposal(
      its,
      { resizable: true, cols: 1, maxRows: 3, compact: 'up' },
      'a',
      'y',
      2,
    );
    expect(result.bounds).toMatchObject({ valueNow: 1, valueMax: 3 });
    expect(result.writes).toEqual([{ id: 'a', patch: { span: { rows: 3 } } }]);
  });

  it('offers derived columns that the grid can add without losing a sibling', () => {
    const result = proposal(items(2), { resizable: true, rows: 1, maxCols: 4 }, 'w1', 'x', 1);
    expect(result.bounds).toMatchObject({ valueNow: 1, valueMax: 3 });
    expect(result.writes).toEqual([{ id: 'w1', patch: { span: { cols: 2 } } }]);
  });

  it('keeps the current span inside the advertised range of an unbounded grid', () => {
    const result = proposal(
      [{ id: 'a', placement: { span: { rows: 4 } } }],
      { resizable: true, cols: 1 },
      'a',
      'y',
      -1,
    );
    expect(result.bounds).toMatchObject({ valueNow: 4, valueMax: 4 });
    expect(result.writes).toEqual([{ id: 'a', patch: { span: { rows: 3 } } }]);
  });

  it('rejects a shrinking span that would displace a visible sibling', () => {
    const its = [
      { id: 'held', placement: { cell: { col: 1, row: 0 } } },
      { id: 'block', placement: { cell: { col: 2, row: 1 }, span: { cols: 2 } } },
      { id: 'a', placement: { span: { cols: 2 } } },
      { id: 'b', placement: { span: { rows: 2 } } },
    ];
    const options = { resizable: true, cols: 4, maxRows: 2 };
    const id = 'resize-x-a';
    const held = run(its.slice(0, -1), options).affordances.find((item) => item.id === id)!;
    expect(run(its, options).affordances.some((item) => item.id === id)).toBe(false);
    const writes = gridStrategy.dispatchAffordance?.({
      event: { affordanceId: id, kind: 'drag', payload: { dx: -1 } },
      affordance: held,
      store: new Store(),
      parentId: asNodeId('z'),
      container: CONTAINER,
      options,
      items: its,
      state: undefined,
    });
    expect(writes).toBeUndefined();
  });

  it('keeps a span update from overwriting the latest perpendicular value', () => {
    const store = store4();
    store.patchPlacement(asNodeId('w1'), { span: { rows: 2 } });
    const result = proposal(items(4), OPTS, 'w1', 'x', 1, store);
    expect(result.writes).toEqual([{ id: 'w1', patch: { span: { cols: 2, rows: 2 } } }]);
  });

  it('skips exact geometry probes when a pinned grid fills every cell', () => {
    const its = items(200);
    its[0] = { ...its[0]!, placement: { pinned: true } };
    const probe = vi.spyOn(geometry, 'gridGeometry');
    try {
      const result = run(its, { resizable: true, cols: 10, maxRows: 20 });
      expect(result.placements.size).toBe(200);
      expect(result.affordances).toEqual([]);
      expect(probe).toHaveBeenCalledTimes(1);
    } finally {
      probe.mockRestore();
    }
  });
});

it('keeps the current span when nudging to the right of the overlapping track union', () => {
  const panes = [{ id: 'w1', placement: { span: { cols: 2 } } }];
  const options = { ...OPTS, cols: 4, cell: { w: 20 }, gap: -30 };
  const layout = run(panes, options);
  const affordance = layout.affordances.find(({ id }) => id === 'resize-x-w1')!;
  const rect = layout.placements.get('w1')!;
  expect(rect.x + rect.w).toBe(20);
  expect(
    gridStrategy.dispatchAffordance?.({
      event: {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: { dx: 1, point: { x: 21, y: 30 } },
      },
      affordance,
      store: new Store(),
      parentId: asNodeId('z'),
      container: CONTAINER,
      options,
      items: panes,
    }),
  ).toBeUndefined();
});

it.each([
  { w: 400, h: 100 },
  { w: 400, h: 300 },
  { w: 1000, h: 100 },
])('advertises only a fitted span dispatch can reach in %j', (container) => {
  const panes = items(4);
  const options = { resizable: true, orientation: 'fit' } as const;
  let maximum = 1;
  for (let cols = 2; cols <= 40; cols++) {
    const direct = geometry.gridGeometry(
      [{ ...panes[0]!, placement: { span: { cols } } }, ...panes.slice(1)],
      container,
      options,
    );
    if (direct.cells.size === panes.length && direct.cells.get('w1')?.cols === cols) maximum = cols;
  }
  const affordance = gridStrategy
    .layout({ items: panes, container, options, state: undefined })
    .affordances.find(({ id }) => id === 'resize-x-w1')!;
  expect(affordance.bounds?.valueMax).toBe(maximum);
  expect(
    gridStrategy.dispatchAffordance?.({
      event: { affordanceId: affordance.id, kind: 'drag', payload: { dx: maximum - 1 } },
      affordance,
      store: new Store(),
      items: panes,
      container,
      options,
      parentId: asNodeId('z'),
    }),
  ).toEqual([{ id: 'w1', patch: { span: { cols: maximum } } }]);
});

it('shrinks a full-height span when each fitted candidate shares the far edge', () => {
  const panes = [{ id: 'a', placement: { span: { rows: 2 } } }];
  const options = { cols: 1, resizable: true };
  const container = { w: 150, h: 200 };
  const affordance = gridStrategy
    .layout({ items: panes, container, options, state: undefined })
    .affordances.find(({ id }) => id === 'resize-y-a')!;
  expect(
    gridStrategy.dispatchAffordance?.({
      event: {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: {
          point: { x: 0, y: 140 },
          dy: -60,
          press: { point: { x: 0, y: 200 }, snap: { value: 2, pixels: 100 } },
        },
      },
      affordance,
      store: new Store(),
      items: panes,
      container,
      options,
      parentId: asNodeId('z'),
    }),
  ).toEqual([{ id: 'a', patch: { span: { rows: 1 } } }]);
});

it('grows the last fitted row from the press even though its far edge stays fixed', () => {
  const options = { cols: 1, resizable: true };
  const container = { w: 150, h: 200 };
  const request = (rows: number, y: number) => {
    const panes = [{ id: 'a' }, { id: 'b', placement: { span: { rows } } }];
    const affordance = gridStrategy
      .layout({ items: panes, container, options, state: undefined })
      .affordances.find(({ id }) => id === 'resize-y-b')!;
    if (rows === 1) expect(affordance.bounds?.pointerStep).toBe(100);
    return gridStrategy.dispatchAffordance?.({
      event: {
        affordanceId: affordance.id,
        kind: 'drag',
        payload: {
          point: { x: 75, y },
          press: { point: { x: 75, y: 200 }, snap: { value: 1, pixels: 100 } },
        },
      },
      affordance,
      items: panes,
      container,
      options,
      store: new Store(),
      parentId: asNodeId('z'),
    });
  };
  expect(request(1, 240)).toBeUndefined();
  expect(request(1, 260)).toEqual([{ id: 'b', patch: { span: { rows: 2 } } }]);
  expect(request(2, 260)).toBeUndefined();
  expect(request(2, 240)).toEqual([{ id: 'b', patch: { span: { rows: 1 } } }]);
});

it.each([undefined, 40])('returns a shrinking span to its press size with row height %s', (h) => {
  const options = { cols: 1, resizable: true, ...(h === undefined ? {} : { cell: { h } }) };
  const container = { w: 100, h: 200 };
  const pane = (rows: number) => ({ id: 'a', placement: { span: { rows } } });
  const handle = (rows: number) =>
    gridStrategy
      .layout({
        items: [pane(rows)],
        container,
        options,
        state: undefined,
      })
      .affordances.find(({ id }) => id === 'resize-y-a')!;
  const start = handle(5);
  expect(start.bounds?.pointerStep).toBe(40);
  const press = {
    point: { x: 50, y: 200 },
    snap: { value: 5, pixels: start.bounds!.pointerStep! },
  };
  for (const [from, y, to] of [
    [5, 160, 4],
    [4, 200, 5],
    [5, 160, 4],
  ] as const) {
    const affordance = handle(from);
    expect(
      gridStrategy.dispatchAffordance?.({
        event: {
          kind: 'drag',
          affordanceId: affordance.id,
          payload: { point: { x: 50, y }, press },
        },
        affordance,
        items: [pane(from)],
        container,
        options,
        store: new Store(),
        parentId: asNodeId('z'),
      }),
    ).toEqual([{ id: 'a', patch: { span: { rows: to } } }]);
  }
});

it('offers all fixed rows that fit and skips unreachable logical rows', () => {
  const options = { cols: 1, cell: { h: 40 }, overflowMode: 'unplaced', resizable: true };
  expect(affordanceOf(items(1), 'resize-y-w1', options)?.bounds?.valueMax).toBe(10);
  const probe = vi.spyOn(geometry, 'gridGeometry');
  try {
    const result = run(items(10), { ...options, maxRows: 5000 });
    expect(result.affordances).toEqual([]);
    expect(probe).toHaveBeenCalledTimes(1);
  } finally {
    probe.mockRestore();
  }
});

it.each([
  {
    axis: 'x',
    options: { cols: 4, cell: { w: 20 }, gap: -30 },
    from: 2,
    to: 3,
    delta: 10,
    count: 1,
  },
  {
    axis: 'x',
    options: { cols: 3, cell: { w: 80 }, justify: 'end' },
    from: 3,
    to: 2,
    delta: -80,
    count: 1,
  },
  {
    axis: 'y',
    options: { cols: 1, cell: { h: 100 }, align: 'center' },
    from: 1,
    to: 2,
    delta: 35,
    count: 2,
  },
] as const)(
  'snaps a span by its settled edge motion with $options',
  ({ axis, options: config, from, to, delta, count }) => {
    const options = { ...OPTS, ...config };
    const container = { w: 300, h: 400 };
    const dimension = axis === 'x' ? 'cols' : 'rows';
    const panesAt = (value: number) => [
      { id: 'a', placement: { span: { [dimension]: value } } },
      ...items(count - 1),
    ];
    const handleAt = (value: number) =>
      gridStrategy
        .layout({ items: panesAt(value), container, options, state: undefined })
        .affordances.find(({ id }) => id === `resize-${axis}-a`)!;
    const handle = handleAt(from);
    const start = { x: handle.rect.x + handle.rect.w / 2, y: handle.rect.y + handle.rect.h / 2 };
    const press = { point: start, snap: { value: from, pixels: handle.bounds!.pointerStep! } };
    for (const [current, point, expected] of [
      [from, { ...start, [axis]: start[axis] + delta }, to],
      [to, start, from],
    ] as const) {
      const affordance = handleAt(current);
      expect(
        gridStrategy.dispatchAffordance?.({
          event: { kind: 'drag', affordanceId: affordance.id, payload: { point, press } },
          affordance,
          items: panesAt(current),
          container,
          options,
          store: new Store(),
          parentId: asNodeId('z'),
        }),
      ).toEqual([{ id: 'a', patch: { span: { [dimension]: expected } } }]);
    }
  },
);

it('allows a locked pane to reflow across equal fractional rows', () => {
  const panes = [
    { id: 'a' },
    { id: 'locked', lock: { resize: true } },
    { id: 'reserved', placement: { cell: { col: 0, row: 1 }, span: { cols: 2 } } },
  ];
  const options = { ...OPTS, cols: 2, tracks: { rows: [30.1, 30.1, 30.1] } };
  expect(affordanceOf(panes, 'resize-x-a', options)?.bounds?.valueMax).toBe(2);
});
