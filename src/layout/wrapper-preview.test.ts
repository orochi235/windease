import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import type { LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { withDropOutcome } from '../test-utils/drop-outcome.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';
import { stripStrategy } from './strip/index.js';
import { tilt, warp } from './warp.js';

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
const Z = asNodeId('z');

function host(
  c: Case,
  strategy: LayoutStrategy<never, string, unknown>,
): { h: ContainerHost; store: Store; registry: StrategyRegistry } {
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
  return { h, store, registry };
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
  const { h: view, store, registry } = host(c, strategy);
  const request = { insertId: 'source', insertIndex: 1, cursor: { x: 20, y: 75 }, cell };
  view.setPreview(withDropOutcome(store, Z, request, registry as never));
  const preview = view.layout();
  expect(preview.isPreview).toBe(true);
  const { h: committed } = host(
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

describe('getDropPreview through a wrapper', () => {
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
