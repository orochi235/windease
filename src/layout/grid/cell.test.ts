import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../../constructors.js';
import { ContainerHost } from '../../container-host/index.js';
import { nodeToLayoutItem } from '../../layout-node-adapter.js';
import type { LayoutItem } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { dispatchStrategyAffordance } from '../../test-utils/dispatch-strategy-affordance.js';
import { withDropOutcome } from '../../test-utils/drop-outcome.js';
import { configureTrace } from '../../trace.js';
import { gridStrategy, gridTiling } from './index.js';

describe('grid cell capacity', () => {
  const container = { w: 300, h: 100 };
  const cell = (id: string, pinned?: number): LayoutItem => ({
    id,
    placement: { cell: { col: 0, row: 0 }, ...(pinned === undefined ? {} : { pinned }) },
  });

  it('keeps a slot for a pinned flow item during explicit reservations', () => {
    const items = [{ id: 'pin', placement: { pinned: true } }, cell('cell')];
    const out = gridStrategy.layout({
      items,
      container,
      options: { cols: 3, maxItems: 1 },
      state: undefined,
    });
    expect([...out.placements.keys()]).toEqual(['pin']);
  });

  it.each([undefined, 'up'])(
    'admits the earlier flowing pin before a later occupied cell at the count cap (%s)',
    (compact) => {
      const earlier = { id: 'flow', placement: { pinned: true } };
      for (const pin of [undefined, 1]) {
        const out = gridStrategy.layout({
          items: [earlier, cell('celled', pin)],
          container,
          options: { cols: 2, maxItems: 1, compact },
          state: undefined,
        });
        expect([...out.placements.keys()]).toEqual(['flow']);
        expect(out.unplaced).toEqual(['celled']);
      }
    },
  );

  it('reuses a reserved capacity slot when the flowing pin cannot fit', () => {
    const out = gridStrategy.layout({
      items: [
        { id: 'a', placement: { cell: { col: 0, row: 0 } } },
        { id: 'b', placement: { cell: { col: 1, row: 1 } } },
        { id: 'blocked', placement: { pinned: true, span: { cols: 2, rows: 2 } } },
      ],
      container: { w: 200, h: 100 },
      state: undefined,
      options: { rows: 2, cell: { w: 100 }, maxItems: 2 },
    });
    expect([...out.placements.keys()]).toEqual(['a', 'b']);
    expect(out.unplaced).toEqual(['blocked']);
  });

  it('reserves a span through layout and capacity checks', () => {
    const wide: LayoutItem = { id: 'wide', placement: { span: { cols: 2 } } };
    const out = gridStrategy.layout({
      items: [wide, { id: 'next' }],
      container: { w: 300, h: 100 },
      state: undefined,
      options: { cols: 3 },
    });
    expect(out.placements.get('wide')).toMatchObject({ x: 0, w: 200 });
    expect(out.placements.get('next')?.x).toBe(200);
    expect(gridStrategy.canAccept?.([wide, { id: 'next' }], { cols: 2, maxRows: 1 })).toBe(false);
  });

  it('gives the contested cell to the earlier child before considering capacity', () => {
    const items = [cell('first'), cell('pin', 1)];
    const out = gridStrategy.layout({
      items,
      container,
      options: { cols: 3, maxItems: 1 },
      state: undefined,
    });
    expect([...out.placements.keys()]).toEqual(['first']);
  });

  it('leaves capacity for a drop beside a cell collision in a non-compact grid', () => {
    const items = [cell('a'), cell('b'), { id: 'incoming' }];
    const options = { cols: 2, maxRows: 1 };
    expect(gridStrategy.canAccept?.(items, options)).toBe(true);
    expect(gridStrategy.canAccept?.(items, { ...options, compact: 'up' })).toBe(false);
    const out = gridStrategy.layout({ items, container, options, state: undefined });
    expect([...out.placements.keys()]).toEqual(['a', 'incoming']);
    expect(out.unplaced).toEqual(['b']);
  });

  it('lets a compact arrival use cells beside a span that is already unplaced', () => {
    const options = { cols: 2, maxRows: 2, compact: 'up' };
    const fixed = ['first', 'hidden'].map((id) => ({
      id,
      placement: { cell: { col: 0, row: 0 }, span: { rows: 2 } },
    }));
    const ctx = { sourceId: 'incoming' };
    for (const placement of [{}, { cell: { col: 1, row: 0 } }]) {
      const items = [...fixed, { id: 'incoming', placement }];
      expect(gridStrategy.canAccept?.(items, options, ctx)).toBe(true);
      const out = gridStrategy.layout({ items, container, options, state: undefined });
      expect([...out.placements.keys()]).toEqual(['first', 'incoming']);
      expect(out.unplaced).toEqual(['hidden']);
    }
    expect(
      gridStrategy.canAccept?.(
        [...fixed, { id: 'incoming', placement: { cell: { col: 0, row: 1 } } }],
        options,
        ctx,
      ),
    ).toBe(false);
  });

  it('admits a compact arrival past a flowing span that no hole fits', () => {
    const options = { cols: 3, maxRows: 2, compact: 'up' };
    const wall = { id: 'wall', placement: { cell: { col: 1, row: 0 }, span: { rows: 2 } } };
    const square = { id: 'square', placement: { span: { cols: 2, rows: 2 } } };
    const ctx = { sourceId: 'incoming' };
    const cases = [
      { residents: [wall, square], span: {}, fits: true },
      { residents: [wall, square], span: { rows: 2 }, fits: true },
      { residents: [wall, square], span: { cols: 2 }, fits: false },
      {
        residents: [square, { id: 'tall', placement: { span: { rows: 2 } } }],
        span: {},
        fits: false,
      },
    ];
    for (const { residents, span, fits } of cases) {
      const items = [...residents, { id: 'incoming', placement: { span } }];
      expect(gridStrategy.canAccept?.(items, options, ctx)).toBe(fits);
      const out = gridStrategy.layout({ items, container, options, state: undefined });
      expect(out.placements.has('incoming')).toBe(fits);
    }
  });

  it('skips a colliding span when only part of its rectangle overlaps', () => {
    const items = [
      { id: 'a', placement: { cell: { col: 0, row: 0 }, span: { cols: 2, rows: 2 } } },
      { id: 'overlap', placement: { cell: { col: 1, row: 1 }, span: { cols: 2, rows: 2 } } },
      { id: 'adjacent', placement: { cell: { col: 2, row: 0 }, span: { rows: 3 } } },
      { id: 'incoming', placement: { span: { cols: 2 } } },
    ];
    expect(gridStrategy.canAccept?.(items, { cols: 3, maxRows: 3 })).toBe(true);
  });

  it('counts the span clipped to the edge when checking capacity', () => {
    const items = [
      { id: 'edge', placement: { cell: { col: 2, row: 0 }, span: { cols: 3 } } },
      { id: 'incoming' },
    ];
    expect(gridStrategy.canAccept?.(items, { cols: 3, maxRows: 1 })).toBe(true);
  });
});

describe('grid cell drop policy', () => {
  const container = { w: 400, h: 500 };

  it('ranks a compact drop after panes drawn above the target', () => {
    const [a, b, c] = [
      { id: 'a', placement: { cell: { col: 0, row: 10 } } },
      { id: 'b', placement: { cell: { col: 1, row: 10 } } },
      { id: 'c', placement: { cell: { col: 0, row: 20 } } },
    ] as const;
    const items = [a, b, c];
    const options = { cols: 2, cell: { w: 100, h: 100 }, compact: 'up' };
    const point = { x: 150, y: 150 };
    const target = gridStrategy.cellAt?.({ items, container, options, point, sourceId: 'a' });
    expect(target).toEqual({ col: 1, row: 11 });
    expect.assert(target && target.flowBefore === undefined);
    const result = gridStrategy.layout({
      items: [{ ...a, placement: { cell: target } }, b, c],
      container,
      options,
      state: undefined,
    });
    expect(result.placements.get('a')).toMatchObject({ x: 100, y: 100 });
    expect(result.placements.get('b')).toMatchObject({ x: 100, y: 0 });
  });

  it('packs a displacing drop before earlier-column occupants of the same row', () => {
    const options = { cols: 4, cell: { w: 100, h: 100 }, compact: 'up' };
    const occupant = {
      id: 'occupant',
      placement: { cell: { col: 0, row: 0, priority: 3 }, span: { cols: 2, rows: 1 } },
    };
    const moved = {
      id: 'moved',
      placement: { cell: { col: 0, row: 1 }, span: { cols: 2, rows: 1 } },
    };
    const items = [occupant, moved];
    const input = { items, container, options, point: { x: 150, y: 50 }, sourceId: 'moved' };
    expect(gridStrategy.cellAt?.(input)).toBeUndefined();
    const drop = { ...options, drop: { cell: 'displace' } };
    expect(
      gridStrategy.cellAt?.({ ...input, options: { ...drop, compact: undefined } }),
    ).toBeUndefined();
    const cell = gridStrategy.cellAt?.({ ...input, options: drop });
    expect(cell).toEqual({ col: 1, row: 0, priority: 4 });
    expect.assert(cell && cell.flowBefore === undefined);
    const committed = gridStrategy.layout({
      items: [occupant, { ...moved, placement: { ...moved.placement, cell } }],
      container,
      options: drop,
      state: undefined,
    });
    expect(committed.placements.get('moved')).toMatchObject({ x: 100, y: 0 });
    expect(committed.placements.get('occupant')).toMatchObject({ x: 0, y: 100 });
  });

  it('displaces the occupied visual row when two occupants share a stored row', () => {
    const items = [cellAtOrigin('first'), cellAtOrigin('second')];
    function cellAtOrigin(id: string): LayoutItem {
      return { id, placement: { cell: { col: 0, row: 0 } } };
    }
    const source = { id: 'drop' };
    const options = {
      cols: 1,
      cell: { w: 100, h: 100 },
      compact: 'up',
      drop: { cell: 'displace' },
    };
    const point = { x: 20, y: 150 };
    const cell = gridStrategy.cellAt?.({
      items,
      container,
      options,
      point,
      insertItem: source,
      sourceId: source.id,
    });
    expect(cell).toMatchObject({ col: 0, row: 0, before: 'second' });
    expect.assert(cell && cell.flowBefore === undefined);
    const actual = gridStrategy.layout({
      items: [...items, { ...source, placement: { cell } }],
      container,
      options,
      state: undefined,
    });
    expect(actual.placements.get('first')?.y).toBe(0);
    expect(actual.placements.get('drop')?.y).toBe(100);
    expect(actual.placements.get('second')?.y).toBe(200);
  });

  it.each([{ cols: 3 }, { rows: 3 }])(
    'refuses a finite requested span larger than the whole destination %j',
    (span) => {
      const source = { id: 'incoming', placement: { span } };
      const options = { cols: 2, maxRows: 2, fill: false, cell: { w: 100, h: 100 } };
      const input = {
        items: [],
        insertItem: source,
        sourceId: source.id,
        container,
        point: { x: 10, y: 10 },
      };
      expect(gridStrategy.cellAt?.({ ...input, options })).toEqual({ col: 0, row: 0 });
      expect(
        gridStrategy.cellAt?.({
          ...input,
          options: { ...options, drop: { cell: true, fit: 'refuse' } },
        }),
      ).toBeUndefined();
    },
  );

  it('allows an infinite span to fill its bounded axis in strict cell fit', () => {
    const source = { id: 'wide', placement: { span: { cols: Infinity } } };
    const options = {
      cols: 2,
      maxRows: 2,
      fill: false,
      cell: { w: 100, h: 100 },
      drop: { cell: true, fit: 'refuse' },
    };
    const input = { items: [], insertItem: source, sourceId: source.id, options, container };
    expect(gridStrategy.cellAt?.({ ...input, point: { x: 10, y: 10 } })).toEqual({
      col: 0,
      row: 0,
    });
    expect(gridStrategy.cellAt?.({ ...input, point: { x: 110, y: 10 } })).toBeUndefined();
  });

  it('refuses clipping a fixed footprint at either edge when requested', () => {
    const options = { cols: 4, maxRows: 5, fill: false, cell: { w: 100, h: 100 } };
    const source = { id: 'widget', placement: { span: { cols: 3, rows: 3 } } };
    const input = { items: [], container, options, insertItem: source, sourceId: source.id };
    const strict = { ...options, drop: { cell: true, fit: 'refuse' } };
    for (const point of [
      { x: 250, y: 0 },
      { x: 0, y: 350 },
    ]) {
      expect(gridStrategy.cellAt?.({ ...input, point })).toBeDefined();
      expect(gridStrategy.cellAt?.({ ...input, options: strict, point })).toBeUndefined();
    }
    expect(gridStrategy.cellAt?.({ ...input, options: strict, point: { x: 150, y: 250 } })).toEqual(
      {
        col: 1,
        row: 2,
      },
    );
  });
});

type Cell = { col: number; row: number };
type Span = { cols?: number; rows?: number };

const at = (id: string, cell: Cell, span?: Span): LayoutItem => ({
  id,
  placement: { cell, ...(span ? { span } : {}) },
});
const flow = (id: string, span?: Span): LayoutItem => ({
  id,
  ...(span ? { placement: { span } } : {}),
});

const run = (
  items: LayoutItem[],
  options: Record<string, unknown>,
  container = { w: 400, h: 400 },
) => gridStrategy.layout({ items, container, state: undefined as void, options });

/** The cell each placed item's rect starts at, in a gap- and padding-free grid. */
function cellsOf(
  items: LayoutItem[],
  options: Record<string, unknown>,
  container = { w: 400, h: 400 },
): Record<string, [number, number]> {
  const { cols, rows } = gridTiling(items, options);
  const r = run(items, options, container);
  const out: Record<string, [number, number]> = {};
  for (const [id, rect] of r.placements) {
    out[id] = [
      Math.round(rect.x / (container.w / cols)),
      Math.round(rect.y / (container.h / rows)),
    ];
  }
  return out;
}

describe('gridStrategy — placement.cell', () => {
  it('puts a celled item at its cell, zero-based', () => {
    const r = run([at('a', { col: 2, row: 1 })], { cols: 4, fill: false, maxRows: 2 });
    expect(r.placements.get('a')).toEqual({ x: 200, y: 200, z: 0, w: 100, h: 200 });
  });

  it('places celled items first and flows the rest into the free cells in order', () => {
    // b holds (0,0) though it comes second, so a flows to (1,0).
    const items = [flow('a'), at('b', { col: 0, row: 0 }), flow('c'), at('d', { col: 2, row: 0 })];
    expect(cellsOf(items, { cols: 3 })).toEqual({
      a: [1, 0],
      b: [0, 0],
      c: [0, 1],
      d: [2, 0],
    });
  });

  it('reserves a celled span as a block the flow steps around', () => {
    const items = [
      at('big', { col: 1, row: 0 }, { cols: 2, rows: 2 }),
      flow('a'),
      flow('b'),
      flow('c'),
    ];
    expect(cellsOf(items, { cols: 3 })).toEqual({
      big: [1, 0],
      a: [0, 0],
      b: [0, 1],
      c: [0, 2],
    });
    expect(run(items, { cols: 3 }).placements.get('big')).toMatchObject({ w: 800 / 3 });
  });

  it('grows an uncapped grid to reach the furthest cell', () => {
    const items = [at('h', { col: 0, row: 0 }), at('he', { col: 17, row: 0 })];
    expect(gridTiling(items, {})).toEqual({ cols: 18, rows: 1 });
    expect(gridTiling([at('x', { col: 0, row: 6 })], {})).toEqual({ cols: 1, rows: 7 });
  });

  it('agrees with gridTiling on the rows a celled layout uses', () => {
    const items = [at('a', { col: 1, row: 3 }), flow('b')];
    expect(gridTiling(items, { cols: 2 })).toEqual({ cols: 2, rows: 4 });
    expect(run(items, { cols: 2 }).placements.get('a')).toEqual({
      x: 200,
      y: 300,
      z: 0,
      w: 200,
      h: 100,
    });
  });

  it('floors a fractional cell', () => {
    expect(cellsOf([at('a', { col: 1.7, row: 0.2 })], { cols: 2 })).toEqual({ a: [1, 0] });
  });

  it('flows an item whose cell is not two finite, non-negative numbers', () => {
    for (const cell of [
      { col: -1, row: 0 },
      { col: Number.NaN, row: 0 },
      { col: 0, row: Number.POSITIVE_INFINITY },
      { col: 1 } as unknown as Cell,
    ]) {
      const r = run([flow('a'), at('b', cell)], { cols: 2 });
      expect(r.placements.get('b')).toMatchObject({ x: 200, y: 0 });
      expect(r.unplaced).toBeUndefined();
    }
  });

  it('clamps a span that would run off a capped grid to the room past its cell', () => {
    const r = run([at('a', { col: 2, row: 0 }, { cols: 5, rows: 5 })], {
      cols: 4,
      maxRows: 2,
      fill: false,
    });
    expect(r.placements.get('a')).toEqual({ x: 200, y: 0, z: 0, w: 200, h: 400 });
  });

  it('counts a celled item toward maxItems', () => {
    const r = run([flow('a'), flow('b'), at('c', { col: 3, row: 3 })], { cols: 4, maxItems: 2 });
    expect(r.unplaced).toEqual(['b']);
  });

  it('keeps an unplaceable cell from widening the grid while flow items fit', () => {
    // Two cells collide in a row-capped grid. Growing columns cannot cure a
    // collision, so the grid must not grow looking for room.
    const items = [at('a', { col: 0, row: 0 }), at('b', { col: 0, row: 0 }), flow('c')];
    expect(gridTiling(items, { rows: 2 })).toEqual({ cols: 1, rows: 2 });
  });

  describe('collisions and bounds', () => {
    let logged: string[];
    beforeEach(() => {
      logged = [];
      vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
      configureTrace('layout');
    });
    afterEach(() => {
      configureTrace(null);
      vi.restoreAllMocks();
    });

    it('sends the later of two colliding cells to unplaced, with a trace', () => {
      const r = run([at('a', { col: 1, row: 1 }), at('b', { col: 1, row: 1 })], { cols: 2 });
      expect(r.placements.has('a')).toBe(true);
      expect(r.unplaced).toEqual(['b']);
      expect(logged.join('\n')).toMatch(/b.*cell \(1, 1\).*collides/);
    });

    it('traces a compact row collision as a capacity failure', () => {
      const out = run([at('a', { col: 0, row: 0 }), at('b', { col: 0, row: 5 })], {
        cols: 1,
        maxRows: 1,
        compact: 'up',
      });
      expect(out.unplaced).toEqual(['b']);
      expect(logged.join('\n')).toMatch(/b.*cell \(0, 5\).*grid is full/);
    });

    it('traces the available height when geometry withholds a reserved row', () => {
      const r = run(
        [at('a', { col: 0, row: 0 }), at('b', { col: 0, row: 1 })],
        { cols: 1, cell: { h: 60 }, overflowMode: 'unplaced' },
        { w: 100, h: 100 },
      );
      expect(r.unplaced).toEqual(['b']);
      expect(logged.join('\n')).toMatch(/b.*cell \(0, 1\).*exceeds the available height/);
    });

    it('counts an overlap with a celled span as a collision', () => {
      const r = run(
        [at('a', { col: 0, row: 0 }, { cols: 2, rows: 2 }), at('b', { col: 1, row: 1 })],
        {
          cols: 3,
        },
      );
      expect(r.unplaced).toEqual(['b']);
    });

    it('sends a cell past a fixed column count to unplaced, with a trace', () => {
      const r = run([at('a', { col: 4, row: 0 }), flow('b')], { cols: 4 });
      expect(r.unplaced).toEqual(['a']);
      expect(r.placements.get('b')).toMatchObject({ x: 0, y: 0 });
      expect(logged.join('\n')).toMatch(/a.*cell \(4, 0\).*outside/);
    });

    it('sends a cell past maxCols or a row cap to unplaced', () => {
      expect(run([at('a', { col: 5, row: 0 })], { maxCols: 5 }).unplaced).toEqual(['a']);
      expect(run([at('a', { col: 0, row: 2 })], { cols: 2, maxRows: 2 }).unplaced).toEqual(['a']);
      expect(run([at('a', { col: 0, row: 3 })], { rows: 3 }).unplaced).toEqual(['a']);
    });

    it('traces a cell it cannot read', () => {
      run([at('a', { col: -1, row: 0 })], { cols: 2 });
      expect(logged.join('\n')).toMatch(/a.*cell.*ignored/);
    });
  });

  it('flow items take the place a collision left, not the loser', () => {
    const items = [at('a', { col: 0, row: 0 }), at('b', { col: 0, row: 0 }), flow('c')];
    const r = run(items, { cols: 2, maxRows: 1 });
    expect(r.unplaced).toEqual(['b']);
    expect(r.placements.get('c')).toMatchObject({ x: 200, y: 0 });
  });

  describe('resize reach', () => {
    const OPTS = { cols: 4, maxRows: 2, resizable: true };
    const valueMax = (items: LayoutItem[], id: string, axis: 'x' | 'y', options = OPTS) =>
      run(items, options).affordances.find((a) => a.id === `resize-${axis}-${id}`)?.bounds
        ?.valueMax;

    it('stops a flow item short of a celled neighbor when it has no row to move to', () => {
      const items = [flow('a'), at('b', { col: 2, row: 0 })];
      expect(valueMax(items, 'a', 'x', { cols: 4, maxRows: 1, resizable: true })).toBe(2);
    });

    it('stops a celled item short of another cell', () => {
      const items = [at('a', { col: 0, row: 0 }), at('b', { col: 3, row: 0 })];
      expect(valueMax(items, 'a', 'x')).toBe(3);
    });

    it('lets a celled item push flow items along rather than stopping at them', () => {
      // The flow item re-flows to the next free cell, so it costs nothing.
      const items = [at('a', { col: 0, row: 0 }), flow('b')];
      expect(valueMax(items, 'a', 'x')).toBe(4);
    });

    it('respects cells in an unbounded grid too', () => {
      const items = [at('a', { col: 0, row: 0 }), at('b', { col: 2, row: 0 })];
      expect(valueMax(items, 'a', 'x', { cols: 4, resizable: true } as typeof OPTS)).toBe(2);
    });
  });

  describe('drop preview', () => {
    it('places an ordinary incoming preview passed directly to layout', () => {
      const result = gridStrategy.layout({
        items: [flow('incumbent')],
        container: { w: 200, h: 100 },
        options: { cols: 2 },
        state: undefined,
        preview: {
          reorder: false,
          insertId: 'arrival',
          insertItem: flow('arrival'),
          insertIndex: 0,
          cursor: { x: 0, y: 0 },
        },
      });
      expect(result.isPreview).toBe(true);
      expect(result.placements.get('arrival')?.x).toBe(0);
      expect(result.placements.get('incumbent')?.x).toBe(100);
    });
  });

  describe('canAccept over 10k celled children', () => {
    const celled = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        at(`c${i}`, { col: i % 100, row: Math.floor(i / 100) }),
      );
    const options = { cols: 100, maxRows: 200 };

    it('stays O(items)', () => {
      const readsFor = (count: number) => {
        let reads = 0;
        const counted = <T extends object>(target: T): T =>
          new Proxy(target, {
            get(object, key, receiver) {
              reads++;
              return Reflect.get(object, key, receiver);
            },
          });
        expect(gridStrategy.canAccept?.(counted(celled(count).map(counted)), options)).toBe(true);
        return reads;
      };
      const small = readsFor(1_000);
      expect(small).toBeGreaterThanOrEqual(1_000);
      expect(readsFor(10_000)).toBeLessThanOrEqual(small * 10);
    });

    it('answers within 5ms', () => {
      const items = celled(10_000);
      // Other processes can only slow a call, so the fastest one is its own cost.
      let fastest = Number.POSITIVE_INFINITY;
      for (let k = 0; k < 21; k++) {
        const t = performance.now();
        gridStrategy.canAccept?.(items, options);
        fastest = Math.min(fastest, performance.now() - t);
      }
      expect(fastest).toBeLessThan(5);
    });
  });
});

describe('placement.cell in the store', () => {
  function storeWith(ids: string[], cells: Record<string, Cell> = {}) {
    const s = new Store();
    const z = asNodeId('z');
    const other = asNodeId('other');
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: z }),
    );
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: other }),
    );
    for (const id of ids) {
      s.registerNode(createNode({ kind: 'panel', id: asNodeId(id), parentId: z }));
      const cell = cells[id];
      if (cell) s.patchPlacement(asNodeId(id), { cell });
    }
    return s;
  }
  const cellOf = (s: Store, id: string) => s.getPlacement(asNodeId(id)).cell;

  it('surfaces cell on the layout item', () => {
    const s = storeWith(['a'], { a: { col: 2, row: 3 } });
    const node = s.getNode(asNodeId('a'));
    if (!node) throw new Error('missing');
    expect(nodeToLayoutItem(node).placement?.cell).toEqual({ col: 2, row: 3 });
  });

  it('a reorder clears cell, so the item flows from its new index', () => {
    const s = storeWith(['a', 'b', 'c'], { a: { col: 3, row: 0 } });
    s.reorderInParent(asNodeId('a'), 2);
    expect(cellOf(s, 'a')).toBeUndefined();
    expect(s.getPlacement(asNodeId('a'))).not.toHaveProperty('cell');
  });

  it('a reorder to the index it already holds keeps cell', () => {
    const s = storeWith(['a', 'b'], { a: { col: 3, row: 0 } });
    s.reorderInParent(asNodeId('a'), 0);
    expect(cellOf(s, 'a')).toEqual({ col: 3, row: 0 });
  });

  it('a same-parent moveNode — what a drag commits — clears cell', () => {
    const s = storeWith(['a', 'b', 'c'], { a: { col: 3, row: 0 } });
    s.moveNode(asNodeId('a'), asNodeId('z'), 2);
    expect(cellOf(s, 'a')).toBeUndefined();
  });

  it('a moveNode that lands where it started keeps cell', () => {
    const s = storeWith(['a', 'b'], { a: { col: 3, row: 0 } });
    s.moveNode(asNodeId('a'), asNodeId('z'), 0);
    expect(cellOf(s, 'a')).toEqual({ col: 3, row: 0 });
  });

  it('a move to another parent clears cell, which named a cell in the old grid', () => {
    const s = storeWith(['a'], { a: { col: 3, row: 0 } });
    s.moveNode(asNodeId('a'), asNodeId('other'));
    expect(cellOf(s, 'a')).toBeUndefined();
  });

  it('moveNodes clears cell on every node it moves', () => {
    const s = storeWith(['a', 'b', 'c'], { a: { col: 3, row: 0 }, b: { col: 2, row: 0 } });
    s.moveNodes([asNodeId('a'), asNodeId('b')], asNodeId('other'));
    expect(cellOf(s, 'a')).toBeUndefined();
    expect(cellOf(s, 'b')).toBeUndefined();
  });

  it('reports the clear as a placement change', () => {
    const s = storeWith(['a', 'b'], { a: { col: 3, row: 0 } });
    const seen: unknown[] = [];
    s.events.on('node.placementChanged', (e) => seen.push(e));
    s.reorderInParent(asNodeId('a'), 1);
    expect(seen).toEqual([
      { id: 'a', changes: { cell: { from: { col: 3, row: 0 }, to: undefined } } },
    ]);
  });

  it('setChildOrder leaves cell alone: it arranges every child, not one', () => {
    const s = storeWith(['a', 'b'], { a: { col: 3, row: 0 } });
    s.setChildOrder(asNodeId('z'), [asNodeId('b'), asNodeId('a')]);
    expect(cellOf(s, 'a')).toEqual({ col: 3, row: 0 });
  });
});

describe('placement.cell under a ContainerHost drop preview', () => {
  it('keeps the cells of the children that are not moving', () => {
    const s = new Store();
    const z = asNodeId('z');
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: { cols: 4 } }, id: z }),
    );
    for (const id of ['a', 'b', 'c']) {
      s.registerNode(createNode({ kind: 'panel', id: asNodeId(id), parentId: z }));
      s.showNode(asNodeId(id));
    }
    s.patchPlacement(asNodeId('a'), { cell: { col: 3, row: 1 } });
    const registry = new Map([['grid', gridStrategy as never]]);
    const host = new ContainerHost(s, z, registry);
    host.setViewport({ w: 400, h: 200 });
    const request = { insertId: 'c', insertIndex: 0, cursor: { x: 0, y: 0 } };
    host.setPreview(withDropOutcome(s, z, request, registry));
    const preview = host.layout();
    expect(preview.isPreview).toBe(true);
    expect(preview.placements.get(asNodeId('c'))).toMatchObject({ x: 0, y: 0 });
    expect(preview.placements.get(asNodeId('a'))).toMatchObject({ x: 300, y: 100 });
  });

  /** The host's preview of reordering `insertId` to `insertIndex` among celled or flowing children. */
  function reorderPreview(
    cols: number,
    viewport: { w: number; h: number },
    children: [string, { col: number; row: number }?][],
    insertId: string,
    insertIndex: number,
  ) {
    const s = new Store();
    const z = asNodeId('z');
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: { cols } }, id: z }),
    );
    for (const [id, cell] of children) {
      s.registerNode(
        createNode({
          kind: 'panel',
          id: asNodeId(id),
          parentId: z,
          ...(cell ? { placement: { cell } } : {}),
        }),
      );
      s.showNode(asNodeId(id));
    }
    const registry = new Map([['grid', gridStrategy as never]]);
    const host = new ContainerHost(s, z, registry);
    host.setViewport(viewport);
    const request = { insertId, insertIndex, cursor: { x: 0, y: 0 } };
    host.setPreview(withDropOutcome(s, z, request, registry));
    return host.layout();
  }

  it('clears the cell of a celled child reordered among flowing ones', () => {
    const preview = reorderPreview(
      2,
      { w: 200, h: 100 },
      [['a', { col: 0, row: 0 }], ['b']],
      'a',
      1,
    );
    expect(preview.placements.get(asNodeId('a'))?.x).toBe(100);
    expect(preview.placements.get(asNodeId('b'))?.x).toBe(0);
  });

  it('flows a celled child reordered in its own grid at the index', () => {
    const preview = reorderPreview(
      4,
      { w: 400, h: 100 },
      [['a', { col: 3, row: 0 }], ['b'], ['c']],
      'a',
      1,
    );
    expect(preview.isPreview).toBe(true);
    // b, a, c flow into columns 0, 1, 2.
    expect(preview.placements.get(asNodeId('a'))).toMatchObject({ x: 100, y: 0 });
    expect(preview.placements.get(asNodeId('c'))).toMatchObject({ x: 200, y: 0 });
  });
});

describe('gridStrategy — fixed cell size (config cell)', () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => flow(`i${i}`));
  const CELL = { w: 64, h: 48 };

  it('keeps cells their size instead of stretching them to the container', () => {
    const r = run(ids(3), { cell: CELL, gap: 8 });
    expect(r.placements.get('i0')).toEqual({ x: 0, y: 0, z: 0, w: 64, h: 48 });
    expect(r.placements.get('i2')).toEqual({ x: 144, y: 0, z: 0, w: 64, h: 48 });
    expect(r.overflow).toBeUndefined();
  });

  it('takes its columns from how many cells fit across, and wraps', () => {
    // (400 + 8) / (64 + 8) = 5.67 → 5 columns.
    const r = run(ids(7), { cell: CELL, gap: 8 });
    expect(r.placements.get('i4')).toMatchObject({ x: 288, y: 0 });
    expect(r.placements.get('i5')).toMatchObject({ x: 0, y: 56 });
    expect(gridTiling(ids(7), { cell: CELL, gap: 8 }, { w: 400, h: 400 })).toEqual({
      cols: 5,
      rows: 2,
    });
  });

  it('fits columns inside the padding', () => {
    // (320 + 8) / 72 = 4.56 → 4 columns.
    const r = run(ids(5), { cell: CELL, gap: 8, padding: 40 });
    expect(r.placements.get('i4')).toMatchObject({ x: 40, y: 96 });
  });

  it('fits at least one column in a container narrower than a cell', () => {
    const r = run(ids(2), { cell: CELL }, { w: 30, h: 400 });
    expect(r.placements.get('i1')).toMatchObject({ x: 0, y: 48, w: 64 });
    expect(r.overflow).toEqual({ w: 34, h: 0 });
  });

  it('caps the fitted columns at maxCols', () => {
    expect(gridTiling(ids(6), { cell: CELL, maxCols: 3 }, { w: 400, h: 400 })).toEqual({
      cols: 3,
      rows: 2,
    });
  });

  it('lets cols override the fit, reporting the width it overflows by', () => {
    const r = run(ids(8), { cell: CELL, gap: 8, cols: 8 });
    expect(r.placements.get('i7')).toMatchObject({ x: 504, y: 0 });
    expect(r.overflow).toEqual({ w: 168, h: 0 });
  });

  it('reports rows past the container as overflow, or unplaces them on request', () => {
    const items = ids(12);
    const opts = { cell: { w: 100, h: 150 } };
    expect(run(items, opts).overflow).toEqual({ w: 0, h: 50 });
    const cut = run(items, { ...opts, overflowMode: 'unplaced' });
    expect(cut.unplaced).toEqual(['i8', 'i9', 'i10', 'i11']);
    expect(cut.overflow).toBeUndefined();
  });

  it('holds one row under maxRows: 1, like a dock', () => {
    const r = run(ids(7), { cell: CELL, gap: 8, maxRows: 1 });
    expect(r.unplaced).toEqual(['i5', 'i6']);
  });

  it('fixes one axis and divides the container on the other', () => {
    const r = run(ids(4), { cell: { h: 48 }, cols: 2 });
    expect(r.placements.get('i3')).toEqual({ x: 200, y: 48, z: 0, w: 200, h: 48 });
  });

  it('ignores an axis that is not a positive, finite number', () => {
    for (const cell of [
      { w: 0, h: 0 },
      { w: Number.NaN },
      { w: -5, h: Number.POSITIVE_INFINITY },
    ]) {
      const r = run(ids(4), { cell, cols: 2 });
      expect(r.placements.get('i3')).toEqual({ x: 200, y: 200, z: 0, w: 200, h: 200 });
    }
  });

  it('ignores minSize floors, since the cell size is stated', () => {
    const items = ids(2).map((it) => ({ ...it, hints: { minSize: { w: 300, h: 300 } } }));
    const r = run(items, { cell: CELL, overflowMode: 'scroll' });
    expect(r.placements.get('i1')).toMatchObject({ x: 64, w: 64, h: 48 });
  });

  it('spans whole fixed cells plus the gaps between them', () => {
    const r = run([flow('a', { cols: 2, rows: 2 })], { cell: CELL, gap: 8 });
    expect(r.placements.get('a')).toEqual({ x: 0, y: 0, z: 0, w: 136, h: 104 });
  });

  it('auto-balances when gridTiling has no container to fit into', () => {
    expect(gridTiling(ids(4), { cell: CELL })).toEqual({ cols: 2, rows: 2 });
  });

  it('resolves a seam drag in fixed-cell steps', () => {
    const s = new Store();
    const z = asNodeId('z');
    const opts = { cell: CELL, gap: 8, resizable: true, maxRows: 2 };
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: opts }, id: z }),
    );
    for (const id of ['a', 'b']) {
      s.registerNode(createNode({ kind: 'panel', id: asNodeId(id), parentId: z }));
    }
    const items = [flow('a'), flow('b')];
    const affordance = run(items, opts).affordances.find((a) => a.id === 'resize-x-a');
    if (!affordance) throw new Error('no seam');
    dispatchStrategyAffordance(gridStrategy, {
      event: { affordanceId: affordance.id, kind: 'drag', payload: { point: { x: 210, y: 10 } } },
      affordance,
      store: s,
      parentId: z,
      container: { w: 400, h: 400 },
      options: opts,
      items,
    });
    // 210px from the origin is nearest three 72px strides.
    expect(s.getPlacement(asNodeId('a')).span).toEqual({ cols: 3 });
  });
});

it('fits a strict arrival into columns its reservation adds', () => {
  expect(
    gridStrategy.cellAt?.({
      items: [
        { id: 'a', placement: { cell: { col: 0, row: 0 } } },
        { id: 'b', placement: { cell: { col: 1, row: 2 } } },
      ],
      options: { maxCols: 3, cell: { h: 100 }, drop: { cell: true, fit: 'refuse' } },
      container: { w: 300, h: 300 },
      point: { x: 20, y: 150 },
      sourceId: 'arriving',
      insertItem: { id: 'arriving', placement: { span: { cols: 3 } } },
    }),
  ).toEqual({ col: 0, row: 1 });
});

it('fits through an old pixel cutoff when the candidate pushes culled flow down', () => {
  expect(
    gridStrategy.cellAt?.({
      items: [
        { id: 'a', placement: { cell: { col: 0, row: 0 } } },
        { id: 'wide', placement: { span: { cols: 2 } }, hints: { minSize: { w: 0, h: 120 } } },
      ],
      options: { cols: 2, overflowMode: 'unplaced', drop: { cell: true } },
      container: { w: 200, h: 200 },
      point: { x: 150, y: 20 },
      sourceId: 'arriving',
      insertItem: { id: 'arriving', placement: { span: { rows: 2 } } },
    }),
  ).toEqual({ col: 1, row: 0 });
});

it('grows a fragmented two-row grid by only the column it needs', () => {
  const items = [
    { id: 'fixed', placement: { cell: { col: 1, row: 0 } } },
    { id: 'small' },
    { id: 'large', placement: { span: { cols: 2, rows: 2 } } },
  ];
  expect(gridTiling(items, { rows: 2 })).toEqual({ cols: 4, rows: 2 });
});

it('refuses an incoming preview with no explicit reorder flag when the grid is full', () => {
  const result = gridStrategy.layout({
    items: [{ id: 'resident' }],
    container: { w: 100, h: 100 },
    options: { maxItems: 1 },
    state: undefined,
    preview: {
      reorder: false,
      insertId: 'candidate',
      insertIndex: 0,
      insertItem: { id: 'candidate' },
      cursor: { x: 0, y: 0 },
    },
  });
  expect(result.isPreview).toBe(false);
  expect([...result.placements.keys()]).toEqual(['resident']);
});

it.each([undefined, 'up'])('checks bounded arrival shapes under compact %s', (compact) => {
  const wall = { id: 'wall', placement: { cell: { col: 1, row: 0 }, span: { rows: 2 } } };
  const square = { id: 'square', placement: { span: { cols: 2, rows: 2 } } };
  const options = { cols: 3, maxRows: 2, compact };
  const context = { sourceId: 'incoming' };
  expect(gridStrategy.canAccept?.([wall, { ...square, id: 'incoming' }], options, context)).toBe(
    false,
  );
  expect(gridStrategy.canAccept?.([wall, square, { id: 'incoming' }], options, context)).toBe(true);
  expect(
    gridStrategy.canAccept?.(
      [{ id: 'incoming' }, { id: 'b' }, { id: 'c' }],
      { cols: 2, maxItems: 2 },
      { ...context, reorder: true },
    ),
  ).toBe(true);
});

it.each([false, true])(
  'gives later pins the slots failed pins could not fill (flow %s)',
  (flow) => {
    const pin = (id: string, col: number, row: number): LayoutItem => ({
      id,
      placement: { pinned: true, cell: { col, row } },
    });
    const blocked: LayoutItem = flow
      ? { id: 'blocked', placement: { pinned: true, span: { cols: 2 } } }
      : pin('blocked', 0, 1);
    const items = [
      pin('a', 0, 0),
      blocked,
      pin('other', 0, 2),
      pin('c', 1, 0),
      { id: 'unpin', placement: { cell: { col: 1, row: 0 } } },
    ];
    const result = gridStrategy.layout({
      items,
      container: { w: 200, h: 100 },
      options: { tracks: { cols: [100, 100] }, rows: 1, maxItems: 2, compact: 'up' },
      state: undefined,
    });
    expect([...result.placements.keys()]).toEqual(['a', 'c']);
  },
);
