import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost, type ContainerLayout } from '../container-host/index.js';
import type { LayoutPreview, LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';
import { stripStrategy } from './strip/index.js';
import { swell, tilt, warp } from './warp.js';

it.each([false, true])('keeps hidden slots in the fast path (wrapped: %s)', (wrapped) => {
  const store = new Store();
  const zone = asNodeId('zone');
  const shown = asNodeId('shown');
  const hiddenId = asNodeId('hidden');
  const source = asNodeId('source');
  store.registerNode(createNode({ id: zone, container: { strategyId: 'preview', config: {} } }));
  for (const id of [shown, hiddenId]) {
    store.registerNode(createNode({ id, parentId: zone }));
    store.showNode(id);
  }
  store.hideNode(hiddenId);
  const inner: LayoutStrategy<void, string> = {
    name: 'preview',
    layout: () => ({ placements: new Map(), affordances: [] }),
    getDropPreview({ items, hidden, insertId }) {
      expect(items.map(({ id }) => id)).toEqual([shown]);
      expect(hidden).toEqual([{ id: hiddenId, before: 1, placement: {} }]);
      return {
        placements: new Map([[insertId, { x: 0, y: 0, z: 0, w: 40, h: 40 }]]),
        accepted: true,
      };
    },
  };
  const strategy = wrapped ? warp(inner, [tilt()]) : inner;
  const host = new ContainerHost(store, zone, new Map([['preview', strategy as never]]));
  host.setViewport({ w: 300, h: 100 });
  host.setPreview({
    insertId: source,
    insertIndex: 0,
    insertItem: { id: source },
    cursor: { x: 25, y: 25 },
  });
  const preview = host.layout();
  expect(preview.isPreview).toBe(true);
  expect(preview.placements.has(source)).toBe(true);
  host.destroy();
});

it('gives an index-aware fast preview the incumbent order after warp composition', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'index-aware',
    layout: () => ({ placements: new Map(), affordances: [] }),
    getDropPreview({ items, insertId, insertIndex }) {
      expect(items.map((item) => item.id)).toEqual(['a', 'b', 'c']);
      expect(insertIndex).toBe(2);
      return {
        placements: new Map(),
        accepted: items.findIndex((item) => item.id === insertId) !== insertIndex,
      };
    },
  };
  const strategy = warp(inner, [tilt()]);
  const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const preview = strategy.getDropPreview?.({
    items,
    container: { w: 300, h: 100 },
    options: {},
    cursor: { x: 250, y: 30 },
    insertId: 'a',
    insertIndex: 2,
  });

  expect(preview?.accepted).toBe(true);
  expect(items.map((item) => item.id)).toEqual(['a', 'b', 'c']);
});

it('infers an incoming preview from fallback layout when the wrapped fast path defers', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'deferring-preview',
    layout({ items }) {
      return {
        placements: new Map(
          items.map(({ id }, index) => [id, { x: index * 50, y: 0, z: 0, w: 50, h: 40 }]),
        ),
        affordances: [],
      };
    },
    getDropPreview: () => null,
  };
  const wrapped = floatingStrategy(inner);
  const result = wrapped.getDropPreview?.({
    items: [{ id: 'a' }],
    container: { w: 200, h: 100 },
    options: {},
    insertId: 'incoming',
    insertIndex: 1,
    insertItem: { id: 'incoming' },
    cursor: { x: 70, y: 20 },
  });
  expect(result?.placements.has('incoming')).toBe(true);
  expect(result?.accepted).toBe(true);
});

it('preserves cleared state and leaves a cursor-driven fast preview index open', () => {
  const inner: LayoutStrategy<null | { initialized: true }, string> = {
    name: 'cursor-preview',
    initialState: () => ({ initialized: true }),
    layout: () => ({ placements: new Map(), affordances: [] }),
    getDropPreview({ state, insertIndex, insertId }) {
      expect(state).toBeNull();
      expect(insertIndex).toBeUndefined();
      return {
        accepted: true,
        placements: new Map([[insertId, { x: 0, y: 0, z: 0, w: 40, h: 40 }]]),
      };
    },
  };
  const preview = {
    items: [{ id: 'first' }],
    container: { w: 300, h: 100 },
    options: {},
    insertId: 'arriving',
    insertIndex: undefined,
    cursor: { x: 5, y: 30 },
  };
  expect(warp(inner, [tilt()]).getDropPreview?.({ ...preview, state: null })?.accepted).toBe(true);
  const result = floatingStrategy(inner).getDropPreview?.({
    ...preview,
    state: { at: {}, inner: null },
  });
  expect(result?.accepted).toBe(true);
});

it('forwards the incumbent cell and lets the host infer a deferred reorder preview', () => {
  const store = new Store();
  const zone = asNodeId('zone');
  const first = asNodeId('first');
  const source = asNodeId('source');
  const cell = { col: 1, row: 0 };
  store.registerNode(createNode({ id: zone, container: { strategyId: 'preview', config: {} } }));
  store.registerNode(createNode({ id: first, parentId: zone }));
  store.registerNode(createNode({ id: source, parentId: zone, placement: { cell } }));
  store.showNode(first);
  store.showNode(source);
  const inner: LayoutStrategy<void, string> = {
    name: 'deferring-preview',
    layout({ items }) {
      return {
        placements: new Map(
          items.map(({ id }, index) => [id, { x: index * 50, y: 0, z: 0, w: 50, h: 40 }]),
        ),
        affordances: [],
      };
    },
    getDropPreview({ items }) {
      expect(items.find(({ id }) => id === source)?.placement?.cell).toEqual(cell);
      return null;
    },
  };
  const strategy = warp(inner, [tilt()]);
  const host = new ContainerHost(store, zone, new Map([['preview', strategy as never]]));
  host.setViewport({ w: 200, h: 100 });
  host.setPreview({ insertId: source, insertIndex: 0, cursor: { x: 5, y: 25 } });
  expect(host.layout().isPreview).toBe(true);
  expect(host.layout().placements.get(source)?.x).toBe(0);
  expect(host.layout().placements.get(first)?.x).toBe(50);
  host.destroy();
});

it('reindexes a hidden slot for the fallback layout of a wrapped arrival', () => {
  const inner: LayoutStrategy<void, string> = {
    name: 'hidden-slot-preview',
    layout({ items, hidden }) {
      expect(items.map(({ id }) => id)).toEqual(['b', 'a']);
      expect(hidden?.map(({ before }) => before)).toEqual([2]);
      return {
        placements: new Map([['b', { x: 0, y: 0, z: 0, w: 50, h: 40 }]]),
        affordances: [],
      };
    },
    getDropPreview({ hidden }) {
      expect(hidden?.map(({ before }) => before)).toEqual([1]);
      return null;
    },
  };
  const result = floatingStrategy(inner).getDropPreview?.({
    items: [{ id: 'a' }],
    hidden: [{ id: 'hidden', before: 1 }],
    container: { w: 200, h: 100 },
    options: {},
    insertId: 'b',
    insertIndex: 0,
    cursor: { x: 5, y: 20 },
  });
  expect(result?.accepted).toBe(true);
});

it('keeps the incumbent when a wrapped grid rejects an inserted preview', () => {
  const strategy = floatingStrategy(gridStrategy);
  const rejected = strategy.getDropPreview?.({
    items: [{ id: 'incumbent' }],
    container: { w: 200, h: 100 },
    options: { inner: { cols: 1, maxItems: 1 } },
    insertId: 'newcomer',
    insertIndex: 0,
    cursor: { x: 20, y: 30 },
  });
  expect(rejected?.accepted).toBe(false);
  expect([...(rejected?.placements.keys() ?? [])]).toEqual(['incumbent']);
});

/** `gridStrategy`, counting how often its fast path answers. */
function countingGrid() {
  const counter = { calls: 0 };
  const grid: LayoutStrategy<void, string> = {
    ...gridStrategy,
    getDropPreview(input) {
      counter.calls++;
      return gridStrategy.getDropPreview?.(input) ?? null;
    },
  };
  return { grid: grid as LayoutStrategy<never, string, unknown>, counter };
}

/** Mulberry32: a seeded generator, so a failing case replays. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Child {
  id: string;
  placement?: Record<string, unknown>;
  size?: { w: number; h: number };
}

interface Case {
  name: string;
  make: (grid: LayoutStrategy<never, string, unknown>) => LayoutStrategy<never, string, unknown>;
  config: Record<string, unknown>;
  children: Child[];
  state?: unknown;
  pointer?: { x: number; y: number };
  /** Children a same-parent drag can pick up, beside an arrival from elsewhere. */
  movable: string[];
  /** Whether some preview reaches the inner grid's fast path. */
  reachesInner: boolean;
  /** Whether the wrapper draws handles of its own, which a drag must keep. */
  handles?: true;
}

const VIEWPORT = { w: 400, h: 300 };
const tiles = (n: number, extra: Record<string, unknown> = {}): Child[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, placement: { ...extra } }));

const CASES: Case[] = [
  {
    name: 'grid, celled',
    make: (g) => g,
    config: { cols: 4, gap: 4 },
    children: [
      { id: 'c0', placement: { cell: { col: 3, row: 0 } } },
      ...tiles(3),
      { id: 'c1', placement: { cell: { col: 1, row: 2 } } },
    ],
    movable: ['c0', 't1', 'c1'],
    reachesInner: true,
  },
  {
    name: 'floating(grid)',
    make: (g) => floatingStrategy(g) as never,
    config: { snapToPanes: true, inner: { cols: 3, gap: 6 } },
    children: [
      ...tiles(5),
      { id: 'f1', placement: { floating: true }, size: { w: 80, h: 60 } },
      { id: 'f2', placement: { floating: true }, size: { w: 50, h: 40 } },
    ],
    state: { at: { f1: { x: 30, y: 40, anchor: null }, f2: { x: 0, y: 0, anchor: 'top-right' } } },
    movable: ['t1', 't4'],
    reachesInner: true,
    handles: true,
  },
  {
    name: 'desktop(grid), mirrored',
    make: (g) => desktopStrategy(g) as never,
    config: {
      iconFrom: 'top-right',
      drag: true,
      resizable: true,
      inner: { cols: 4, cell: { h: 50 }, gap: 4 },
    },
    children: [
      ...tiles(4, { icon: true }),
      { id: 'w1', placement: { x: 40, y: 30, size: { w: 160, h: 120 } } },
      { id: 'w2', placement: { x: 300, y: 250, size: { w: 200, h: 100 } } },
    ],
    movable: ['t0', 't2', 'w1'],
    reachesInner: true,
    handles: true,
  },
  {
    name: 'page(grid), assigned',
    make: (g) => pageStrategy(g) as never,
    config: { pages: 3, bar: 24, barSide: 'top', inner: { cols: 3, gap: 4 } },
    children: [
      ...tiles(3, { page: 0 }),
      { id: 'p1a', placement: { page: 1 } },
      { id: 'p1b', placement: { page: 1 } },
    ],
    state: { page: 1 },
    movable: ['p1a', 'p1b'],
    reachesInner: true,
    handles: true,
  },
  {
    name: 'page(grid), flowed',
    make: (g) => pageStrategy(g) as never,
    config: { mode: 'flowed', inner: { cols: 2, rows: 2 } },
    children: tiles(7),
    state: { page: 1 },
    movable: ['t2', 't5'],
    reachesInner: true,
  },
  {
    name: 'page(desktop(grid))',
    make: (g) => pageStrategy(desktopStrategy(g)) as never,
    config: { bar: 20, inner: { drag: true, inner: { cols: 3 } } },
    children: [
      ...tiles(3, { icon: true, page: 0 }),
      { id: 'w1', placement: { x: 10, y: 10, page: 0, size: { w: 100, h: 80 } } },
    ],
    movable: ['t1', 'w1'],
    reachesInner: true,
    handles: true,
  },
  {
    name: 'warp(grid, tilt, swell)',
    make: (g) => warp(g, [tilt({ tilt: 0.6 }), swell({ gain: 1.6, reach: 140 })]) as never,
    config: { cols: 4, gap: 5 },
    children: tiles(6),
    pointer: { x: 170, y: 120 },
    movable: ['t0', 't3', 't5'],
    reachesInner: true,
  },
  {
    name: 'warp(floating(grid), tilt)',
    make: (g) => warp(floatingStrategy(g) as never, [tilt({ tilt: 0.4 })]) as never,
    config: { inner: { cols: 2 } },
    children: [...tiles(3), { id: 'f1', placement: { floating: true }, size: { w: 60, h: 60 } }],
    state: { at: { f1: { x: 100, y: 90, anchor: null } } },
    movable: ['t1'],
    reachesInner: true,
    handles: true,
  },
];

const Z = asNodeId('z');

function host(c: Case, strategy: LayoutStrategy<never, string, unknown>): ContainerHost {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'x', config: c.config } }),
  );
  for (const child of c.children) {
    const id = asNodeId(child.id);
    store.registerNode(
      createNode({
        kind: 'panel',
        id,
        parentId: Z,
        ...(child.placement ? { placement: child.placement } : {}),
        ...(child.size ? { hints: { preferredSize: child.size } } : {}),
      }),
    );
    store.showNode(id);
  }
  const registry: StrategyRegistry = new Map([['x', strategy as never]]);
  const h = new ContainerHost(store, Z, registry);
  if (c.state !== undefined) {
    const seeded = strategy.initialState?.([], c.config) as Record<string, unknown> | undefined;
    store.setContainerState(Z, { ...seeded, ...(c.state as Record<string, unknown>) });
  }
  h.setViewport(VIEWPORT);
  if (c.pointer) h.setPointer(c.pointer);
  return h;
}

it('previews a same-grid cell drop in the committed compacting order', () => {
  const strategy = gridStrategy as LayoutStrategy<never, string, unknown>;
  const config = { cols: 2, rows: 2, compact: 'up' };
  const cell = { col: 0, row: 1 };
  const c: Case = {
    name: 'compact same-grid drop',
    config,
    children: [
      { id: 'source', placement: { cell: { col: 1, row: 0 } } },
      { id: 'other', placement: { cell } },
    ],
    make: () => strategy,
    movable: ['source'],
    reachesInner: true,
  };
  const view = host(c, strategy);
  view.setPreview({
    insertId: 'source',
    insertIndex: 1,
    cursor: { x: 20, y: 75 },
    cell,
  });
  const preview = view.layout();
  expect(preview.isPreview).toBe(true);
  const committed = host(
    {
      ...c,
      children: [{ id: 'source', placement: { cell } }, c.children[1]!],
    },
    strategy,
  );
  expect(preview.placements).toEqual(committed.layout().placements);
  expect(preview.placements.get(asNodeId('source'))?.y).toBe(0);
  view.destroy();
  committed.destroy();
});

/** Everything a layout carries that a drag shows. */
const comparable = (l: ContainerLayout) => ({
  placements: l.placements,
  affordances: l.affordances.map((a) => ({ id: a.id, rect: a.rect })),
  isPreview: l.isPreview,
  unplaced: l.unplaced,
  overflow: l.overflow,
  channels: l.channels,
  sticky: l.sticky,
});

function previews(c: Case, random: () => number): LayoutPreview[] {
  const out: LayoutPreview[] = [];
  const n = c.children.length;
  for (let k = 0; k < 24; k++) {
    const pick = Math.floor(random() * (c.movable.length + 1));
    const insertId = c.movable[pick] ?? 'arrival';
    const at = random();
    const preview: LayoutPreview = {
      insertId,
      cursor: { x: Math.round(random() * VIEWPORT.w), y: Math.round(random() * VIEWPORT.h) },
    };
    if (at > 0.15) preview.insertIndex = Math.floor(random() * (n + 1));
    if (random() < 0.3) {
      preview.cell = { col: Math.floor(random() * 4), row: Math.floor(random() * 3) };
    }
    out.push(preview);
  }
  return out;
}

describe('getDropPreview matches layout({ preview }), bare and through a wrapper', () => {
  CASES.forEach((c, index) => {
    it(`${c.name}: matches layout({ preview })`, () => {
      const { grid, counter } = countingGrid();
      const strategy = c.make(grid);
      expect(strategy.getDropPreview).toBeDefined();
      const { getDropPreview: _fast, ...slow } = strategy;
      const fastHost = host(c, strategy);
      const slowHost = host(c, slow);
      let handles = 0;
      for (const preview of previews(c, rng(index + 1))) {
        fastHost.setPreview(preview);
        slowHost.setPreview(preview);
        const fast = comparable(fastHost.layout());
        const slowLayout = comparable(slowHost.layout());
        expect(fast, JSON.stringify(preview)).toEqual(slowLayout);
        handles += fast.affordances.length;
      }
      if (c.handles) expect(handles).toBeGreaterThan(0);
      if (c.reachesInner) expect(counter.calls).toBeGreaterThan(0);
      else expect(counter.calls).toBe(0);
      fastHost.destroy();
      slowHost.destroy();
    });
  });

  it('a wrapper over a strategy with no fast path adds none', () => {
    expect(floatingStrategy(stripStrategy).getDropPreview).toBeUndefined();
    expect(desktopStrategy().getDropPreview).toBeUndefined();
    expect(pageStrategy(desktopStrategy()).getDropPreview).toBeUndefined();
    expect(warp(stripStrategy, [tilt()]).getDropPreview).toBeUndefined();
  });

  it('desktop carries a cell to the inner grid unmirrored, and mirrors the answer', () => {
    const strategy = desktopStrategy(gridStrategy);
    const options = { iconFrom: 'top-right', inner: { cols: 4, cell: { h: 50 } } };
    const r = strategy.getDropPreview?.({
      items: [{ id: 'i0', placement: { icon: true } }],
      container: { w: 400, h: 300 },
      options,
      insertId: 'i0',
      insertIndex: 0,
      cursor: { x: 390, y: 10 },
      cell: { col: 0, row: 1 },
    });
    expect(r?.placements.get('i0')).toMatchObject({ x: 300, y: 50, w: 100, h: 50 });
  });

  it('page carries a cell to the inner grid below its bar', () => {
    const strategy = pageStrategy(gridStrategy);
    const options = { bar: 20, barSide: 'top', inner: { cols: 2, cell: { h: 40 } } };
    const r = strategy.getDropPreview?.({
      items: [{ id: 'a' }],
      container: { w: 200, h: 200 },
      options,
      insertId: 'new',
      insertIndex: 1,
      cursor: { x: 150, y: 100 },
      cell: { col: 1, row: 1 },
      state: { page: 0, inner: undefined },
    });
    expect(r?.accepted).toBe(true);
    expect(r?.placements.get('new')).toMatchObject({ x: 100, y: 60, w: 100, h: 40 });
  });
});
