import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import type {
  Affordance,
  AnyLayoutStrategy,
  HiddenItem,
  LayoutItem,
  LayoutStrategy,
  StrategyRegistry,
} from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { floatNode } from '../tear.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { FORWARDED_HOOKS, type ForwardedHook } from './forward.js';
import { type GeometryHooks, STRIP_PROPOSALS } from './geometry-hooks.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';
import { stripStrategy } from './strip/index.js';
import { type Pass, swell, tilt, warp } from './warp.js';

it('passes the same projected hidden slots to a floating tiler layout and dispatch', () => {
  const affordance = { id: 'test', kind: 'click', rect: { x: 0, y: 0, w: 10, h: 10, z: 0 } };
  const expected = [{ id: 'hidden-tile', before: 0 }];
  const seen: Array<HiddenItem[] | undefined> = [];
  const inner: LayoutStrategy<void, string> = {
    name: 'hidden-slot',
    layout({ hidden }) {
      seen.push(hidden);
      return { placements: new Map(), affordances: [affordance] };
    },
    dispatchAffordance({ hidden }) {
      seen.push(hidden);
    },
  };
  const strategy = floatingStrategy(inner);
  const items = [
    { id: 'float', placement: { floating: true }, natural: { w: 40, h: 40 } },
    { id: 'tile' },
  ];
  const input = {
    items,
    hidden: [
      { id: 'hidden-tile', before: 1 },
      { id: 'hidden-float', before: 2, placement: { floating: true } },
    ],
    container: { w: 300, h: 200 },
    options: {},
    state: strategy.initialState(items),
  };
  strategy.layout(input);
  strategy.dispatchAffordance?.({
    ...input,
    event: { affordanceId: 'test', kind: 'click', payload: {} },
    affordance,
    store: new Store(),
    parentId: asNodeId('root'),
  });
  expect(seen).toEqual([expected, expected]);
});

const REGISTRY: StrategyRegistry = new Map([
  ['floating', floatingStrategy(stripStrategy) as never],
]);
const Z = asNodeId('z');

function build(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'floating', config: { inner: { axis: 'y', fill: true } } },
      id: Z,
    }),
  );
  for (const id of ['p1', 'p2']) {
    const nid = asNodeId(id);
    s.registerNode(createNode({ kind: 'panel', id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

describe('floatingStrategy over a strip', () => {
  it("routes a nested floating child's drag to the strategy that placed it", () => {
    const strategy = floatingStrategy(floatingStrategy());
    const items = [{ id: 'nested', natural: { w: 40, h: 30 } }];
    const container = { w: 200, h: 100 };
    const options = { inner: { snapThreshold: 0 } };
    const state = strategy.initialState(items);
    const before = strategy.layout({ items, container, options, state });
    const handle = before.affordances[0]!;
    const next = strategy.reduce?.(
      state,
      { affordanceId: handle.id, kind: 'drag', payload: { dx: 20 } },
      { items, container, options },
    );
    if (!next) throw new Error('floating fixture has no reducer');
    const after = strategy.layout({ items, container, options, state: next });
    expect(after.placements.get('nested')?.x).toBe(before.placements.get('nested')!.x + 20);
    expect(next.at).toEqual({});
  });
  it("routes a drag on the strip's seam to the strip", () => {
    const store = build();
    const h = new ContainerHost(store, Z, REGISTRY);
    h.setViewport({ w: 200, h: 400 });
    const seam = h.layout().affordances.find((a) => !a.id.startsWith('floating:'));
    if (!seam) throw new Error('fixture has no seam to drag');
    h.dispatchAffordance({ affordanceId: seam.id, kind: 'drag', payload: { dx: 0, dy: 40 } });
    const sizes = ['p1', 'p2'].map((id) => store.getNode(asNodeId(id))?.membership?.placement.size);
    expect(sizes.some((s) => s !== undefined)).toBe(true);
    h.destroy();
  });

  it('passes the hover point to its inner layout', () => {
    const points: unknown[] = [];
    const strategy = floatingStrategy({
      name: 'pointer-probe',
      layout(input) {
        points.push(input.pointer);
        return { placements: new Map(), affordances: [] };
      },
    });
    const point = { x: 40, y: 20 };
    strategy.layout({
      container: { w: 100, h: 50 },
      options: {},
      items: [],
      state: strategy.initialState([]),
      pointer: point,
    });
    expect(points).toEqual([point]);
  });

  it('releases only departed children from stored floating positions', () => {
    const store = build();
    const h = new ContainerHost(store, Z, REGISTRY);
    const first = asNodeId('p1');
    const second = asNodeId('p2');
    const target = asNodeId('target');
    const positions = {
      p1: { x: 20, y: 10, anchor: null },
      p2: { x: 50, y: 30, anchor: null, fill: 'p1', fillNudge: { x: 2, y: 0 } },
      corner: { x: 0, y: 0, anchor: 'top-left', anchorTo: 'p1', anchoredAt: { x: 25, y: 30 } },
    };
    store.registerNode(
      createNode({
        kind: 'zone',
        id: target,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.setContainerState(Z, { at: positions });
    store.hideNode(first);
    expect(store.getContainerState(Z)).toEqual({ at: positions });
    store.moveNode(first, target);
    const corner = { x: 25, y: 30, anchor: null };
    const detached = { at: { p2: { x: 50, y: 30, anchor: null }, corner } };
    expect(store.getContainerState(Z)).toEqual(detached);
    store.unregisterNode(first);
    store.registerNode(createNode({ id: first, parentId: Z }));
    store.showNode(first);
    expect(store.getContainerState(Z)).toEqual(detached);
    store.unregisterNode(second);
    expect(store.getContainerState(Z)).toEqual({ at: { corner } });
    h.destroy();
  });
});

describe('floatingStrategy over a grid', () => {
  it.each<AnyLayoutStrategy>([floatingStrategy(gridStrategy), floatingStrategy()])(
    'previews incoming floats directly in $name',
    (strategy) => {
      const items = [{ id: 'tile', natural: { w: 40, h: 30 } }];
      const insertItem = { id: 'float', placement: { floating: true }, natural: { w: 40, h: 30 } };
      const container = { w: 200, h: 100 };
      const options = { inner: { cols: 2 } };
      const state = strategy.initialState?.(items);
      const input = { container, options, state };
      const preview = {
        reorder: false,
        insertId: insertItem.id,
        insertItem,
        cursor: { x: 25, y: 25 },
      };
      const direct = strategy.layout({ ...input, items, preview });
      const spliced = strategy.layout({ ...input, items: [...items, insertItem], preview });
      expect(direct.placements).toEqual(spliced.placements);
      expect(direct.placements.get('tile')).toEqual(
        strategy.layout({ ...input, items }).placements.get('tile'),
      );
      expect(direct.isPreview).toBe(true);
    },
  );

  it('uses the displacement target for grid admission and layout', () => {
    const strategy = floatingStrategy(gridStrategy);
    const incumbent = { id: 'tile', placement: { cell: { col: 0, row: 0 } } };
    const incoming = { id: 'arrival', placement: { span: { rows: 2 } } };
    const items = [incumbent];
    const container = { w: 100, h: 100 };
    const point = { x: 25, y: 25 };
    const options = {
      inner: { cols: 1, rows: 2, compact: 'up', cell: { h: 50 } },
      drop: { cell: 'displace' },
    };
    const cell = strategy.cellAt?.({ items, container, options, point, sourceId: incoming.id });
    expect(cell).toMatchObject({ col: 0, row: 0 });
    expect.assert(cell && cell.flowBefore === undefined);
    const landed = [
      ...items,
      {
        ...incoming,
        placement: { ...incoming.placement, cell: { ...cell, before: incumbent.id } },
      },
    ];
    expect(strategy.canAccept?.(landed, options, { sourceId: incoming.id })).toBe(true);
    expect(
      strategy
        .layout({
          items: landed,
          container,
          options,
          state: strategy.initialState(landed, options),
        })
        .placements.get(incoming.id),
    ).toMatchObject({ y: 0, h: 100 });
  });

  it("answers cellAt from the grid's tiled items", () => {
    const strategy = floatingStrategy(gridStrategy);
    const low: LayoutItem = { id: 'low', placement: { cell: { col: 0, row: 1 } } };
    const items: LayoutItem[] = [low, { id: 'f', placement: { floating: true } }];
    const input = { container: { w: 320, h: 110 }, point: { x: 230, y: 80 } };
    const options = { inner: { cols: 3, gap: 10, cell: { h: 50 } } };
    expect(strategy.cellAt?.({ ...input, items, options })).toEqual({ col: 2, row: 1 });
  });

  it('keeps a floating source out of grid cell probes and previews', () => {
    const strategy = floatingStrategy(gridStrategy);
    const items: LayoutItem[] = [
      { id: 'tile' },
      { id: 'float', placement: { floating: true }, natural: { w: 40, h: 30 } },
    ];
    const container = { w: 200, h: 100 };
    const options = { inner: { cols: 2, cell: { h: 50 } } };
    const cursor = { x: 160, y: 75 };
    const state = strategy.initialState(items);
    const base = strategy.layout({ items, container, state, options });
    const preview = strategy.layout({
      items,
      container,
      state,
      options,
      preview: { reorder: true, insertId: 'float', cursor, cell: { col: 1, row: 1 } },
    });
    expect(
      strategy.cellAt?.({ items, container, options, sourceId: 'float', point: cursor }),
    ).toBeNull();
    expect(preview).toEqual(base);
  });
});

describe('pageStrategy over a floating strategy', () => {
  const strategy = pageStrategy(desktopStrategy());
  const state = { page: 2, inner: { inner: undefined } };

  it('floats a child below a top bar, on the shown page', () => {
    const r = strategy.float?.place({
      id: 'w',
      at: { x: 10, y: 50 },
      state,
      options: { bar: 30, barSide: 'top' },
    });
    expect(r?.placement).toMatchObject({ x: 10, y: 20, page: 2 });
  });

  it('leaves the page to pagination under flowed mode', () => {
    const r = strategy.float?.place({
      id: 'w',
      at: { x: 10, y: 50 },
      state,
      options: { mode: 'flowed' },
    });
    expect(r?.placement).not.toHaveProperty('page');
  });

  it('clears the page along with the inner keys when a child docks out', () => {
    expect(strategy.float?.keys).toContain('page');
  });
});

describe('desktopStrategy over a grid', () => {
  const low: LayoutItem = {
    id: 'low',
    placement: { icon: true, cell: { col: 0, row: 1 } },
  };
  const container = { w: 320, h: 110 };
  const grid = { cols: 3, gap: 10, cell: { h: 50 } };

  it("answers cellAt from the icon layer's grid", () => {
    const strategy = desktopStrategy(gridStrategy);
    const r = strategy.cellAt?.({
      items: [low],
      container,
      options: { inner: grid },
      point: { x: 230, y: 80 },
    });
    expect(r).toEqual({ col: 2, row: 1 });
  });

  it('mirrors the point under a flipped iconFrom', () => {
    const strategy = desktopStrategy(gridStrategy);
    const options = { inner: grid, iconFrom: 'top-right' };
    const r = strategy.cellAt?.({
      items: [low],
      container,
      options,
      point: { x: 320 - 230, y: 80 },
    });
    expect(r).toEqual({ col: 2, row: 1 });
  });
});

/** An inner strategy with every forwardable hook, recording what each call is handed. */
function probe() {
  const calls: Record<string, unknown[]> = {};
  const log =
    <R>(hook: string, answer: R) =>
    (...args: unknown[]): R => {
      calls[hook] = args;
      return answer;
    };
  const strategy: LayoutStrategy<string, string, unknown> = {
    name: 'probe',
    initialState: () => 'seed',
    layout: () => ({ placements: new Map(), affordances: [] }),
    reduce: log('reduce', 'reduced'),
    dispatchAffordance: log('dispatchAffordance', undefined),
    command: log('command', 'commanded'),
    land: log('land', 'landed'),
    depart: log('depart', 'departed'),
    renameChild: log('renameChild', { state: 'renamed' }),
    canAccept: log('canAccept', false),
    navigate: log('navigate', 'n1'),
    cellAt: log('cellAt', { col: 7, row: 7 }),
  };
  return { strategy, calls };
}

/** The ids of the children a recorded call was handed. */
const handedIds = (arg: unknown) => (arg as { items: LayoutItem[] }).items.map((i) => i.id);

const shiftX: Pass = {
  name: 'shift-x',
  moves: true,
  apply: (r) => r,
  invert: (p) => ({ x: p.x - 100, y: p.y }),
};

describe('every wrapper forwards every hook its inner strategy has', () => {
  const wrappers: [
    string,
    (inner: LayoutStrategy<string, string, unknown>) => LayoutStrategy<never>,
    ForwardedHook[],
  ][] = [
    ['floating', (i) => floatingStrategy(i) as never, []],
    ['desktop', (i) => desktopStrategy(i) as never, []],
    ['page', (i) => pageStrategy(i) as never, []],
    ['warp', (i) => warp(i, [shiftX]) as never, []],
  ];
  for (const [name, wrap, withheld] of wrappers) {
    it(name, () => {
      const strategy = wrap(probe().strategy);
      const missing = FORWARDED_HOOKS.filter((h) => !withheld.includes(h) && !strategy[h]);
      expect(missing).toEqual([]);
    });
  }
});

describe('forwarded hooks reach the inner strategy in its own frame', () => {
  const container = { w: 300, h: 200 };

  it('gives a nested warp its own strategy state when dispatching a pointer', () => {
    const { strategy: inner, calls } = probe();
    const seen: unknown[] = [];
    const strategy = floatingStrategy(
      warp(inner, [
        {
          ...shiftX,
          invert(point, args) {
            seen.push(args.state);
            return point;
          },
        },
      ]),
    );
    const store = build();
    store.setContainerState(Z, { at: {}, inner: 'stored' });
    const rect = { x: 0, y: 0, z: 0, w: 10, h: 10 };
    strategy.dispatchAffordance?.({
      store,
      parentId: Z,
      container,
      options: {},
      items: [],
      state: { at: {}, inner: 'current' },
      event: { affordanceId: 'seam', kind: 'drag', payload: { dx: 2, point: { x: 4, y: 5 } } },
      affordance: { id: 'seam', rect, kind: 'drag-x' },
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((value) => value === 'current')).toBe(true);
    expect(calls.dispatchAffordance?.[0]).toMatchObject({ state: 'current' });
  });

  it('desktop hands a command the inner state and stores the answer under inner', () => {
    const { strategy: inner, calls } = probe();
    const s = desktopStrategy(inner);
    const next = s.command?.(
      { inner: 'mine' },
      { type: 'next' },
      { container, options: {}, items: [] },
    );
    expect(calls.command?.[0]).toBe('mine');
    expect(next).toEqual({ inner: 'commanded' });
  });

  it('floating lands arrivals through the inner strategy, minus its floating children', () => {
    const { strategy: inner, calls } = probe();
    const s = floatingStrategy(inner);
    const items: LayoutItem[] = [{ id: 'a' }, { id: 'f', placement: { floating: true } }];
    const next = s.land?.({
      ids: [asNodeId('a')],
      state: { at: {}, inner: 'mine' },
      store: new Store(),
      parentId: Z,
      container,
      options: {},
      items,
    });
    expect(handedIds(calls.land?.[0])).toEqual(['a']);
    expect(next).toEqual({ at: {}, inner: 'landed' });
  });

  it("floating's reduce hands the inner strategy only its tiled children", () => {
    const { strategy: inner, calls } = probe();
    const s = floatingStrategy(inner);
    const items: LayoutItem[] = [{ id: 'a' }, { id: 'f', placement: { floating: true } }];
    s.reduce?.(
      { at: {}, inner: 'mine' },
      { affordanceId: 'seam', kind: 'drag', payload: { dx: 1 } },
      { container, options: {}, items },
    );
    expect(handedIds(calls.reduce?.[2])).toEqual(['a']);
  });

  it('page passes a command it does not know on to the inner strategy', () => {
    const { strategy: inner, calls } = probe();
    const s = pageStrategy(inner);
    const next = s.command?.(
      { page: 0, inner: 'mine' },
      { type: 'zoom' },
      { container, options: {}, items: [] },
    );
    expect(calls.command?.[1]).toEqual({ type: 'zoom' });
    expect(next).toEqual({ page: 0, inner: 'commanded' });
  });

  it('page still answers its own commands without asking the inner strategy', () => {
    const { strategy: inner, calls } = probe();
    pageStrategy(inner).command?.(
      { page: 0, inner: 'mine' },
      { type: 'next' },
      { container, options: {}, items: [] },
    );
    expect(calls.command).toBeUndefined();
  });

  it('warp answers cellAt through the inverted point', () => {
    const s = warp(gridStrategy, [shiftX]);
    const low: LayoutItem = { id: 'low', placement: { cell: { col: 0, row: 1 } } };
    const input = {
      items: [low],
      container: { w: 320, h: 110 },
      options: { cols: 3, gap: 10, cell: { h: 50 } },
    };
    expect(s.cellAt?.({ ...input, point: { x: 330, y: 80 } })).toEqual(
      gridStrategy.cellAt?.({ ...input, point: { x: 230, y: 80 } }),
    );
    expect(s.cellAt?.({ ...input, point: { x: 330, y: 80 } })).toEqual({ col: 2, row: 1 });
  });

  it('an affordance the wrapper owns never reaches the inner strategy', () => {
    const { strategy: inner, calls } = probe();
    const s = floatingStrategy(inner);
    s.reduce?.(
      { at: {}, inner: 'mine' },
      { affordanceId: 'floating:drag:x', kind: 'drag', payload: { dx: 1 } },
      { container, options: {}, items: [] },
    );
    expect(calls.reduce).toBeUndefined();
  });
});

describe('forwarding preserves effects and geometry in the inner frame', () => {
  const viewport = { w: 400, h: 300 };
  const float = {
    id: 'float',
    placement: { floating: true },
    hints: { preferredSize: { w: 60, h: 40 } },
  };

  it('accepts and previews a float even when the tile layer is full', () => {
    const strategy = floatingStrategy(gridStrategy);
    const items = [{ id: 'tile' }, { id: 'withheld' }];
    const options = { inner: { maxItems: 1 } };
    expect(strategy.canAccept?.([...items, float], options, { sourceId: float.id })).toBe(true);
    expect(
      strategy.canAccept?.([...items, { id: 'otherTile' }], options, { sourceId: 'otherTile' }),
    ).toBe(false);
    const preview = strategy.layout({
      items: [...items, float],
      container: viewport,
      options,
      state: strategy.initialState([...items, float], options),
      preview: { insertId: float.id, cursor: { x: 100, y: 50 }, reorder: false },
    });
    expect(preview.isPreview).not.toBe(false);
    expect(preview.placements.get(float.id)).toMatchObject({ w: 60, h: 40 });
  });

  it('leaves a floating arrival’s carried page alone while assigning a tiled arrival', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: Z, kind: 'zone', container: { strategyId: 'wrapped', config: {} } }),
    );
    const floater = asNodeId('float');
    const tile = asNodeId('tile');
    store.registerNode(
      createNode({ id: floater, parentId: Z, placement: { floating: true, page: 3 } }),
    );
    store.registerNode(createNode({ id: tile, parentId: Z, placement: { page: 3 } }));
    const strategy = floatingStrategy(pageStrategy(gridStrategy));
    const options = {};
    strategy.land?.({
      ids: [floater, tile],
      parentId: Z,
      store,
      items: [],
      container: viewport,
      options,
      state: strategy.initialState([], options),
    });
    expect(store.getPlacement(floater).page).toBe(3);
    expect(store.getPlacement(tile).page).toBe(0);
  });

  it('rebuilds rejected pagination from the incumbent items', () => {
    const strategy = pageStrategy(gridStrategy);
    const items = [{ id: 'tile' }];
    const options = { bar: 20, inner: { maxItems: 1 } };
    const state = strategy.initialState(items, options);
    const result = strategy.layout({
      items: [...items, { id: 'incoming', placement: { page: 3 } }],
      container: viewport,
      options,
      state,
      preview: { insertId: 'incoming', cursor: { x: 60, y: 70 }, reorder: false },
    });
    const incumbent = strategy.layout({ items, container: viewport, options, state });
    expect(result.isPreview).toBe(false);
    expect(result.affordances).toEqual(incumbent.affordances);
    expect(result.channels).toEqual(incumbent.channels);
  });

  it('takes a paged float’s layout hover point into the same space as its drag', () => {
    const seen: unknown[] = [];
    const inner: LayoutStrategy<void, string> = {
      name: 'pointer',
      layout: ({ pointer }) => {
        seen.push(pointer);
        return { placements: new Map(), affordances: [] };
      },
    };
    const strategy = pageStrategy(floatingStrategy(inner));
    const items = [{ id: 'tile' }, float];
    const options = { bar: 40, barSide: 'top', inner: { snap: 'fill' } };
    strategy.reduce?.(
      strategy.initialState(items, options),
      {
        affordanceId: 'floating:drag:float',
        kind: 'drag',
        layoutPointer: { x: 100, y: 90 },
        payload: { dx: 2 },
      },
      { items, container: viewport, options },
    );
    expect(seen).toContainEqual({ x: 100, y: 50 });
  });

  it('keeps successive writes when nested wrappers translate the same dispatch', () => {
    const handle: Affordance = {
      id: 'write',
      kind: 'drag-x',
      rect: { x: 0, y: 0, z: 0, w: 40, h: 40 },
    };
    const inner: LayoutStrategy<void, string> = {
      name: 'writes',
      layout: () => ({ placements: new Map(), affordances: [handle] }),
      dispatchAffordance({ store, parentId }) {
        store.updateContainerConfig(parentId, { first: 30 });
        store.updateContainerConfig(parentId, { second: 40 });
      },
    };
    const strategy = floatingStrategy(pageStrategy(inner));
    const options = { inner: { pages: 1, inner: { first: 10, second: 20, carried: true } } };
    const store = new Store();
    store.registerNode(
      createNode({ id: Z, container: { strategyId: 'wrapped', config: options } }),
    );
    let observed: unknown;
    const off = store.events.on('container.configChanged', ({ id }) => {
      if (id !== Z) return;
      off();
      const config = store.truth.getNode(Z)?.container?.config as typeof options;
      observed = config;
      store.updateContainerConfig(Z, {
        inner: { ...config.inner, inner: { ...config.inner.inner, carried: false } },
      });
    });
    const host = new ContainerHost(store, Z, new Map([['wrapped', strategy as never]]));
    host.setViewport(viewport);
    host.dispatchAffordance({ affordanceId: handle.id, kind: 'drag', payload: { dx: 2 } });
    expect(observed).toEqual({
      inner: { pages: 1, inner: { first: 30, second: 40, carried: true } },
    });
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { pages: 1, inner: { first: 30, second: 40, carried: false } },
    });
    host.destroy();
  });

  it('writes an arriving tiled pane into the nested config read by its landing hook', () => {
    const arriving = asNodeId('arriving');
    const inner: LayoutStrategy<void, string> = {
      name: 'select-arrival',
      layout: () => ({ placements: new Map(), affordances: [] }),
      land({ ids, store, parentId }) {
        store.updateContainerConfig(parentId, { activeId: ids.at(-1) });
      },
    };
    const strategy = floatingStrategy(inner);
    const options = { inner: { activeId: 'previous', gap: 8 } };
    const items = [{ id: arriving }];
    const store = new Store();
    store.registerNode(
      createNode({ id: Z, container: { strategyId: 'wrapped', config: options } }),
    );
    store.registerNode(createNode({ id: arriving, parentId: Z }));
    strategy.land?.({
      ids: [arriving],
      state: strategy.initialState(items, options),
      store,
      parentId: Z,
      container: viewport,
      options,
      items,
    });
    expect(store.truth.getNode(Z)?.container?.config).toEqual({
      inner: { activeId: arriving, gap: 8 },
    });
  });

  it('applies the floating wrapper’s outer drop policy to the nested grid cell', () => {
    const strategy = floatingStrategy(gridStrategy);
    const source = { id: 'source', placement: { cell: { col: 0, row: 0 }, span: { cols: 2 } } };
    const items = [source];
    const options = { inner: { cols: 3 } };
    const input = {
      items,
      options,
      state: strategy.initialState(items, options),
      sourceId: source.id,
      container: viewport,
      point: { x: viewport.w * 0.85, y: viewport.h * 0.5 },
    };

    expect(strategy.cellAt?.(input)).toMatchObject({ col: 2, row: 0 });
    expect(
      strategy.cellAt?.({ ...input, options: { ...options, drop: { cell: true, fit: 'refuse' } } }),
    ).toBeUndefined();
  });

  it('inverts a hosted warp reducer through the drawn handle rectangle', () => {
    const seen: { point: unknown; affordance: unknown }[] = [];
    const handle: Affordance = {
      id: 'handle',
      kind: 'drag-x',
      rect: { x: 0, y: 0, z: 0, w: 100, h: 40 },
    };
    const strategy = warp<void>(
      {
        name: 'reducer',
        layout: () => ({ placements: new Map(), affordances: [handle] }),
        reduce(_state, event, context) {
          seen.push({ point: event.payload.point, affordance: context.affordance });
        },
      },
      [tilt({ tilt: 1 })],
    );
    const store = new Store();
    store.registerNode(createNode({ id: Z, container: { strategyId: 'warped', config: {} } }));
    const host = new ContainerHost(store, Z, new Map([['warped', strategy as never]]));
    host.setViewport(viewport);
    const { rect } = host.layout().affordances[0]!;
    host.dispatchAffordance({
      affordanceId: handle.id,
      kind: 'drag',
      payload: { dx: 2, point: { x: rect.x + rect.w / 4, y: rect.y + rect.h / 4 } },
    });
    expect(seen[0]?.point).toEqual({ x: expect.closeTo(25), y: expect.closeTo(10) });
    expect(seen[0]?.affordance).toEqual(handle);
    host.destroy();
  });
});

it('preserves an omitted drop context through each wrapper', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'acceptance',
    layout: () => ({ placements: new Map(), affordances: [] }),
    canAccept: (_items, _options, context) =>
      context === undefined || context.sourceId !== undefined,
  };
  expect(floatingStrategy(inner).canAccept?.([], {})).toBe(true);
  expect(desktopStrategy(inner).canAccept?.([], {})).toBe(true);
  expect(warp(inner, [shiftX]).canAccept?.([], {})).toBe(true);
  expect(pageStrategy(inner).canAccept?.([], { mode: 'assigned' })).toBe(true);
  expect(floatingStrategy(inner).canAccept?.([], {}, {})).toBe(false);
});

it.each([{ snap: 'fill' }, { snapToPanes: true }])(
  'uses hidden slots to lay out tiled panes during a floating drag with %j',
  (options) => {
    const tile = { id: 'tile' };
    const items = [tile, { id: 'win', placement: { floating: true }, natural: { w: 40, h: 40 } }];
    const strategy = floatingStrategy({
      name: 'reveal-rail',
      layout: ({ hidden }) => ({
        placements: new Map([
          [tile.id, { x: 50, y: hidden?.length ? 24 : 0, w: 100, h: 100, z: 0 }],
        ]),
        affordances: [],
      }),
    });
    const input = {
      items,
      options: { ...options, inset: 0 },
      hidden: [{ id: 'hidden', before: 0 }],
      container: { w: 300, h: 200 },
    };
    const start = strategy.initialState(items, input.options);
    const next = strategy.reduce!(
      start,
      {
        kind: 'drag',
        affordanceId: 'floating:drag:win',
        payload: { dx: 51, point: { x: 51, y: 1 }, grabRatio: { x: 0, y: 0 } },
      },
      input,
    );
    expect(next.at.win?.fill).toBeUndefined();
    expect(next.at.win?.anchorTo).toBeUndefined();
  },
);

it('dispatches, reduces and trials a flowed page using its drawn pointer context', () => {
  const seen: { ids: string[]; hidden: HiddenItem[] | undefined }[] = [];
  const inner: LayoutStrategy<void, string> & GeometryHooks<void> = {
    name: 'pointer-page',
    layout({ items, pointer }) {
      const allowed = pointer?.y === 50 ? 2 : 1;
      return {
        placements: new Map(
          items.slice(0, allowed).map(({ id }) => [id, { x: 0, y: 0, w: 20, h: 20, z: 0 }]),
        ),
        unplaced: items.slice(allowed).map(({ id }) => id),
        affordances: [{ id: 'control', kind: 'click', rect: { x: 0, y: 0, w: 20, h: 20, z: 0 } }],
      };
    },
    dispatchAffordance({ items, hidden }) {
      seen.push({ ids: items.map(({ id }) => id), hidden });
    },
    [STRIP_PROPOSALS]({ items, hidden }) {
      seen.push({ ids: items.map(({ id }) => id), hidden });
    },
    reduce(_state, _event, { items, hidden }) {
      seen.push({ ids: items.map(({ id }) => id), hidden });
    },
  };
  const strategy = floatingStrategy(pageStrategy(inner));
  const items: LayoutItem[] = [
    { id: 'float', placement: { floating: true }, natural: { w: 40, h: 40 } },
    ...['a', 'b', 'c'].map((id) => ({ id })),
  ];
  const hidden = [
    { id: 'hidden-float', before: 1, placement: { floating: true } },
    { id: 'hidden-tile', before: 3 },
  ];
  const options = { inner: { mode: 'flowed', bar: 40, barSide: 'top' } };
  const initial = strategy.initialState(items, options);
  const state = { ...initial, inner: { ...initial.inner!, page: 1 } };
  const input = { items, hidden, container: { w: 100, h: 120 }, options, state };
  const pointer = { x: 40, y: 90 };
  const drawn = strategy.layout({ ...input, pointer });
  expect([...drawn.placements.keys()]).toEqual(['c', 'float']);
  const affordance = drawn.affordances.find(({ id }) => id === 'control')!;
  const event = {
    kind: 'click',
    affordanceId: affordance.id,
    layoutPointer: pointer,
    payload: {},
  } as const;
  strategy.dispatchAffordance!({ ...input, event, affordance, store: new Store(), parentId: Z });
  strategy.reduce!(state, event, input);
  (strategy as typeof strategy & GeometryHooks<typeof state>)[STRIP_PROPOSALS]!({
    ...input,
    event,
    affordance,
  });
  const expected = { ids: ['c'], hidden: [{ id: 'hidden-tile', before: 0 }] };
  expect(seen).toEqual([expected, expected, expected]);
});

it.each([false, true])('floats from a scoped landing hook with nested wrappers %s', (nested) => {
  const store = new Store();
  const pane = asNodeId('inspector');
  const desktop = asNodeId('destination');
  const dest = floatingStrategy();
  const inner: LayoutStrategy<void, string> = {
    name: 'move-inspector',
    layout: () => ({ placements: new Map(), affordances: [] }),
    land({ store: scoped }) {
      floatNode(scoped, dest as never, pane, desktop, { at: { x: 10, y: 20 } });
    },
  };
  const strategy = floatingStrategy<unknown>(
    (nested ? pageStrategy(inner) : inner) as LayoutStrategy<unknown>,
  );
  store.registerNode(
    createNode({ id: Z, kind: 'zone', container: { strategyId: 'wrapped', config: {} } }),
  );
  store.registerNode(
    createNode({ id: desktop, kind: 'zone', container: { strategyId: 'floating', config: {} } }),
  );
  store.registerNode(createNode({ id: pane, parentId: Z }));
  const items = [{ id: pane }];
  strategy.land!({
    store,
    ids: [pane],
    items,
    parentId: Z,
    container: null,
    options: {},
    state: strategy.initialState(items),
  });
  expect(store.truth.getParent(pane)?.id).toBe(desktop);
});

it.each([
  ['move', false],
  ['unregister', true],
] as const)('keeps an anchored float at its reflowed position on tile %s', (action, trailing) => {
  const store = new Store();
  const target = asNodeId('target');
  const tile = asNodeId('tile');
  const floater = asNodeId('floater');
  const inner: LayoutStrategy<void, string> = {
    name: 'reflow',
    layout: ({ items, container }) => ({
      placements: new Map(
        items.map(({ id }) => [
          id,
          { x: container.w / 2, y: trailing ? 800 : 0, w: 100, h: 100, z: 0 },
        ]),
      ),
      sticky: new Map([[tile, { y: 0, trailingY: trailing }]]),
      overflow: { w: 0, h: 800 },
      affordances: [],
    }),
  };
  const strategy = floatingStrategy(inner);
  store.registerNode(
    createNode({ id: target, kind: 'zone', container: { strategyId: 'other', config: {} } }),
  );
  store.registerNode(
    createNode({
      id: Z,
      kind: 'zone',
      container: { strategyId: 'wrapped', config: { snapToPanes: true, inset: 0 } },
    }),
  );
  store.registerNode(createNode({ id: tile, parentId: Z }));
  store.registerNode(
    createNode({
      id: floater,
      parentId: Z,
      placement: { floating: true },
      hints: { preferredSize: { w: 50, h: 50 } },
    }),
  );
  store.showNode(tile);
  store.showNode(floater);
  store.setContainerState(Z, {
    at: {
      floater: { x: 300, y: 0, anchor: 'top-left', anchorTo: tile, anchoredAt: { x: 300, y: 0 } },
    },
    inner: undefined,
  });
  const host = new ContainerHost(store, Z, new Map([['wrapped', strategy as never]]));
  host.setViewport({ w: 600, h: 200 });
  expect(host.layout().placements.get(floater)?.x).toBe(300);
  host.setViewport({ w: 900, h: 200 });
  expect(host.layout().placements.get(floater)?.x).toBe(450);
  host.setScroll({ x: 0, y: 200 });
  if (action === 'move') store.moveNode(tile, target);
  else store.unregisterNode(tile);
  expect(host.layout().placements.get(floater)).toMatchObject({
    x: 450,
    y: trailing ? 300 : 200,
  });
  host.destroy();
});

it('forwards the tiled strip minimum through floating', () => {
  const strategy = floatingStrategy(stripStrategy);
  const items = [
    { id: 'a', hints: { minSize: { w: 120, h: 0 } } },
    { id: 'b', hints: { minSize: { w: 120, h: 0 } } },
    { id: 'float', hints: { minSize: { w: 500, h: 0 } }, placement: { floating: true } },
  ];
  expect(strategy.limits?.({ items, options: { inner: { axis: 'x' } } })?.min?.w).toBe(240);
});

it('reports the filled windows affected by a tile resize handle', () => {
  const strategy = floatingStrategy(gridStrategy);
  const items = [
    { id: 'left' },
    { id: 'right' },
    {
      id: 'float',
      lock: { resize: true },
      placement: { floating: true },
      natural: { w: 25, h: 25 },
    },
  ];
  const options = {
    snap: 'fill',
    inner: { cols: 2, tracks: { cols: [100, 100] }, resizable: true },
  };
  const state = { at: { float: { x: 0, y: 0, anchor: null, fill: 'left' } }, inner: undefined };
  const { affordances } = strategy.layout({ items, container: { w: 200, h: 100 }, options, state });
  const resize = affordances.find(({ kind }) => kind === 'resize-x');
  expect(resize?.affects).toEqual(expect.arrayContaining(['left', 'float']));
});

it('measures warped bury travel with the children on the drawn flowed page', () => {
  const seen: string[][] = [];
  const inner: typeof stripStrategy = {
    ...stripStrategy,
    layout(input) {
      const allowed = (input.pointer?.x ?? 0) > 220 ? 2 : 1;
      return {
        ...stripStrategy.layout({ ...input, items: input.items.slice(0, allowed) }),
        unplaced: input.items.slice(allowed).map(({ id }) => id),
      };
    },
    [STRIP_PROPOSALS]({ items }) {
      seen.push(items.map(({ id }) => id));
    },
  };
  const strategy = warp(pageStrategy(inner), [swell({ axis: 'y', gain: 3, lift: 40 })]);
  const items = ['a', 'b', 'c'].map((id) => ({ id, placement: { size: { w: 200 } } }));
  const options = {
    mode: 'flowed',
    bar: 0,
    inner: { axis: 'x', resizeMode: 'neighbor', overshoot: 'hide', gap: 0 },
  };
  const drawn = strategy.layout({
    items,
    options,
    state: strategy.initialState!(items, options),
    container: { w: 400, h: 400 },
    pointer: { x: 200, y: 100 },
  });
  expect([...drawn.placements.keys()]).toEqual(['a', 'b']);
  expect(seen.length).toBeGreaterThan(0);
  for (const ids of seen) expect(ids).toEqual(['a', 'b']);
});

it.each(['floating', 'page', 'desktop'] as const)(
  're-seeds a renamed child under %s',
  (wrapper) => {
    const seen: string[][] = [];
    const inner: LayoutStrategy<string[], string> = {
      name: 'rename-reset',
      initialState: (items) => items.map(({ id }) => id),
      renameChild: () => ({ state: undefined }),
      layout({ state }) {
        seen.push(state);
        return { placements: new Map(), affordances: [] };
      },
      reduce(state) {
        seen.push(state);
        return state;
      },
    };
    const strategy = (wrapper === 'floating'
      ? floatingStrategy(inner)
      : wrapper === 'page'
        ? pageStrategy(inner)
        : desktopStrategy(inner)) as unknown as LayoutStrategy<unknown, string>;
    const before = [{ id: 'old', placement: { icon: true } }];
    const options = {};
    const container = { w: 400, h: 300 };
    const initial = strategy.initialState!(before, options);
    const { state } = strategy.renameChild!({
      from: 'old',
      to: 'new',
      items: before,
      options,
      state: initial,
    });
    const items = [{ ...before[0]!, id: 'new' }];
    strategy.layout({ items, container, options, state });
    strategy.reduce!(
      state,
      { kind: 'click', affordanceId: 'inner-control', payload: {} },
      { items, container, options },
    );
    expect(seen).toEqual([['new'], ['new']]);
  },
);
