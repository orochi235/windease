import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  floatingStrategy,
  gridStrategy,
  type LayoutStrategy,
  NoSpaceError,
  pageStrategy,
  runStrategyForContainer,
  Store,
  stackStrategy,
  stripStrategy,
  tilt,
  warp,
} from '../index.js';
import type { AnyLayoutStrategy } from '../layout-types.js';
import { shownChildren } from '../showing.js';
import { SPLIT_SOURCE_WRAPPER } from '../store/wrap.js';
import { arrangementOf, desktopArrangement, raiseModeFor } from './arrangement.js';

const id = asNodeId;
const ROOT = id('root');

/** A container under an id the library has never heard of, drawn by `strategy`. */
function hosted(
  strategy: object,
  config: Record<string, unknown>,
  panes: Record<string, Record<string, unknown>>,
  store = new Store(),
) {
  store.registerNode(
    createNode({ id: ROOT, kind: 'zone', container: { strategyId: 'mine', config } }),
  );
  for (const [pane, placement] of Object.entries(panes)) {
    store.registerNode(createNode({ id: id(pane), parentId: ROOT, focus: true, placement }));
    store.showNode(id(pane));
  }
  const host = new ContainerHost(
    store,
    ROOT,
    new Map([['mine', strategy as LayoutStrategy<unknown>]]),
  );
  host.setViewport({ w: 600, h: 400 });
  return { store, host };
}

const split = (store: Store, pane: string) => {
  store.split(id(pane), { direction: 'x', newIds: [id('new')], groupId: id('group') });
  return store.truth.getNode(id('group')) ? 'wrap' : 'flatten';
};

describe('arrangementOf', () => {
  it.each([
    ['row', stripStrategy],
    ['stack', stackStrategy],
    ['grid', gridStrategy],
  ] as const)('reads a %s through every wrapper', (arranges, inner) => {
    const wrappers: [string, LayoutStrategy<never>][] = [
      ['floating', floatingStrategy(inner) as never],
      ['desktop', desktopStrategy(inner) as never],
      ['page', pageStrategy(inner) as never],
      ['warp', warp(inner, [tilt()]) as never],
      ['page of floating', pageStrategy(floatingStrategy(inner) as never) as never],
    ];
    for (const [name, strategy] of wrappers) {
      expect(strategy.arranges, name).toBe(arranges);
      for (const registered of [strategy, { ...strategy, name: 'copy' }]) {
        const { store, host } = hosted(registered, {}, { a: {} });
        const node = store.truth.getNode(ROOT)!;
        expect(arrangementOf(store.truth, node)?.arranges, name).toBe(arranges);
        host.destroy();
      }
    }
  });

  it('keeps what a copied wrapper leaves out of its inner strategy', () => {
    const copy = { ...floatingStrategy(stripStrategy), name: 'copy' };
    const { store } = hosted(copy, {}, { a: {}, b: { floating: true } });
    const row = arrangementOf(store.truth, store.truth.getNode(ROOT)!)!;
    expect(row.tiles(store.truth.getNode(id('a'))!)).toBe(true);
    expect(row.tiles(store.truth.getNode(id('b'))!)).toBe(false);
  });

  it('knows nothing about a strategy that does not say', () => {
    const { arranges: _said, ...silent } = stripStrategy;
    const { store } = hosted(silent, {}, { a: {} });
    expect(arrangementOf(store.truth, store.truth.getNode(ROOT)!)).toBeUndefined();
  });

  it.each([false, true])(
    'uses flowed membership in nested pagers through a wrapper: %s',
    (wrapped) => {
      const inner = pageStrategy(stackStrategy);
      const strategy = wrapped ? pageStrategy(floatingStrategy(inner)) : pageStrategy(inner);
      const { store, host } = hosted(strategy, { mode: 'flowed' }, { tab: { page: 1 } });
      const arrangement = arrangementOf(store.truth, store.truth.getNode(ROOT)!)!;
      const tab = store.truth.getNode(id('tab'))!;

      expect(host.layout().placements.has(tab.id)).toBe(true);
      expect(arrangement.members([tab])).toEqual(new Set([tab.id]));
      expect(arrangement.patch({ activeId: tab.id })).toEqual({
        inner: { inner: { activeId: tab.id } },
      });
      host.destroy();
    },
  );
});

describe('splitting a pane of a row under a wrapper', () => {
  it.each([
    ['a renamed strip', { ...stripStrategy, name: 'lanes' }, {}],
    ['floating', floatingStrategy(stripStrategy), {}],
    ['page', pageStrategy(stripStrategy), {}],
    ['warp', warp(stripStrategy, [tilt()]), {}],
  ])('joins the row: %s', (_name, strategy, config) => {
    const { store } = hosted(strategy, config, { a: {}, b: {} });
    expect(split(store, 'a')).toBe('flatten');
    expect(store.truth.getContainerView(ROOT)?.childOrder).toEqual(['a', 'new', 'b']);
  });

  it('reads the axis from the inner config', () => {
    const { store } = hosted(pageStrategy(stripStrategy), { inner: { axis: 'y' } }, { a: {} });
    expect(split(store, 'a')).toBe('wrap');
  });

  it.each([
    ['a floating pane', floatingStrategy(stripStrategy), {}, { floating: true }],
    // A new pane would be a window beside the icon, not another icon.
    ['a desktop icon', desktopStrategy(stripStrategy), { minimize: 'icon' }, { minimized: true }],
    // A new pane would be assigned to the first page.
    ['a pane on a later page', pageStrategy(stripStrategy), { pages: 2 }, { page: 1 }],
    ['a pane under a flowed pager', pageStrategy(stripStrategy), { mode: 'flowed' }, {}],
    ['a pane under an implicitly flowed pager', pageStrategy(pageStrategy(stripStrategy)), {}, {}],
  ])('wraps %s, whose new sibling would land elsewhere', (_name, strategy, config, placement) => {
    const { store, host } = hosted(strategy, config, { b: {}, a: placement });
    if (placement && 'page' in placement) host.command({ type: 'page', page: 1 } as never);
    expect(split(store, 'a')).toBe('wrap');
  });

  it('refuses a strict split over the inner row limit', () => {
    const { store } = hosted(
      pageStrategy(stripStrategy),
      { inner: { maxItems: 2 } },
      { a: {}, b: {} },
    );
    expect(() =>
      store.split(id('a'), {
        direction: 'x',
        newIds: [id('new')],
        groupId: id('group'),
        strict: { size: { w: 300, h: 400 } },
      }),
    ).toThrow(NoSpaceError);
  });
});

it('opens the dragged tab in a source wrapper that is a wrapped stack', () => {
  const paged = pageStrategy(stackStrategy);
  const { store, host } = hosted(stripStrategy, {}, { a: {}, b: {} });
  host.destroy();
  const registry = new Map([
    ['mine', stripStrategy as never],
    ['tabs', paged as never],
  ]);
  new ContainerHost(store, ROOT, registry).setViewport({ w: 600, h: 400 });
  store.splitInto(id('a'), id('b'), {
    id: id('group'),
    axis: 'y',
    edge: 'start',
    [SPLIT_SOURCE_WRAPPER]: { id: id('tabs'), strategyId: 'tabs', config: { bar: 20 } },
  } as never);
  expect(store.truth.getNode(id('tabs'))?.container?.config).toEqual({
    bar: 20,
    inner: { activeId: 'a' },
  });
});

it.each([0, 1])(
  'brings a tab on page %s into view over the page a headless pager keeps',
  (page) => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ROOT, kind: 'zone', container: { strategyId: 'pages', config: {} } }),
    );
    store.showNode(ROOT);
    for (const [pane, at] of [
      ['first', 0],
      ['second', 1],
    ] as const) {
      store.registerNode(
        createNode({ id: id(pane), parentId: ROOT, focus: true, placement: { page: at } }),
      );
      store.showNode(id(pane));
    }
    const pager = pageStrategy(stackStrategy);
    const state = { page: 1, inner: undefined };
    runStrategyForContainer(store, ROOT, { w: 300, h: 200 }, pager, state);

    const tab = id(page === 0 ? 'first' : 'second');
    store.setActiveChild(ROOT, tab);

    expect(store.truth.getContainerState(ROOT)).toEqual(page === 0 ? { page: 0 } : undefined);
    expect([...shownChildren(store.truth, store.truth.getNode(ROOT)!)!]).toEqual([tab]);
  },
);

it.each([
  [warp(desktopStrategy(), [tilt()]), true],
  [warp(warp(desktopStrategy(), [tilt()]), [tilt()]), true],
  [warp(stripStrategy, [tilt()]), false],
] as const)('reads icon ranking through shared wrappers (%s)', (inner, ranked) => {
  const { store, host } = hosted(
    desktopStrategy(inner as AnyLayoutStrategy),
    { minimize: 'icon' },
    {},
  );
  expect((desktopArrangement(store.truth, store.truth.getNode(ROOT)!)?.length ?? 0) > 1).toBe(
    ranked,
  );
  host.destroy();
});

it.each(['focus', 'click'] as const)('scopes inner %s raise to desktop members', (mode) => {
  const { store, host } = hosted(
    floatingStrategy(desktopStrategy()),
    { inner: { raise: mode } },
    {
      floater: { floating: true },
      window: {},
    },
  );
  const get = (pane: string) => store.truth.getNode(id(pane))!;
  const parent = store.truth.getNode(ROOT)!;
  expect(raiseModeFor(store.truth, parent, undefined, get('floater'))).toBeUndefined();
  expect(raiseModeFor(store.truth, parent, undefined, get('window'))).toBe(mode);
  store.updateContainerConfig(ROOT, { raise: mode });
  expect(raiseModeFor(store.truth, store.truth.getNode(ROOT), undefined, get('floater'))).toBe(
    mode,
  );
  host.destroy();
});

it.each([
  ['floating', floatingStrategy(pageStrategy(stackStrategy)), {}],
  ['desktop', desktopStrategy(pageStrategy(stackStrategy)), { icon: true }],
] as const)(
  'initializes outer state when selecting an assigned page with %s',
  (_name, strategy, tabs) => {
    const { store, host } = hosted(
      strategy,
      {},
      {
        first: { ...tabs, page: 0 },
        second: { ...tabs, page: 1 },
        overlay: { floating: true, size: { w: 80, h: 60 } },
      },
    );
    store.setActiveChild(ROOT, id('first'));
    expect(store.truth.getContainerState(ROOT)).toBeUndefined();
    store.setActiveChild(ROOT, id('second'));
    expect(store.truth.getContainerState(ROOT)).toMatchObject({ inner: { page: 1 } });
    expect(() => host.layout()).not.toThrow();
    host.destroy();
  },
);

it.each([false, true])(
  'selects a tab any host of the stack shows, with that host attached last: %s',
  (last) => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: ROOT,
        container: { strategyId: 'stack', config: { activeId: 'a', show: 'dropped' } },
      }),
    );
    for (const pane of ['a', 'b', 'c', 'd']) {
      store.registerNode(createNode({ id: id(pane), parentId: ROOT, focus: true }));
      store.showNode(id(pane));
    }
    const registry = new Map([['stack', stackStrategy as never]]);
    const views = [['a', 'b', 'late'], ['c']];
    const hosts = (last ? views.reverse() : views).map((shown) => {
      const host = new ContainerHost(store, ROOT, registry, {
        includeChild: ({ id }) => shown.includes(id),
      });
      host.setViewport({ w: 100, h: 100 });
      return host;
    });
    const active = () => store.truth.getNode(ROOT)?.container?.config;
    store.setActiveChild(ROOT, id('b'));
    expect(active()).toMatchObject({ activeId: 'b' });
    store.setActiveChild(ROOT, id('d'));
    expect(active()).toMatchObject({ activeId: 'b' });
    store.registerNode(
      createNode({ id: id('from'), container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: id('late'), parentId: id('from'), focus: true }));
    store.showNode(id('late'));
    store.moveNode(id('late'), ROOT);
    expect(active()).toMatchObject({ activeId: 'late' });
    for (const host of hosts) host.destroy();
  },
);

it('only counts filtered tabs through hosts that draw a stack', () => {
  const { store, host: strip } = hosted(stripStrategy, {}, { preview: {}, tab: {} });
  const stack = new ContainerHost(store, ROOT, new Map([['mine', stackStrategy as never]]), {
    includeChild: (node) => node.id !== id('preview'),
  });
  // A view is the default one to read once it is measured.
  stack.setViewport({ w: 600, h: 400 });
  const parent = store.truth.getNode(ROOT)!;
  const preview = store.truth.getNode(id('preview'))!;
  expect(arrangementOf(store.truth, parent)?.includes(preview)).toBe(false);
  expect(arrangementOf(store.truth, parent)?.includesTab(preview)).toBe(false);
  expect(arrangementOf(store.truth, parent, {}, gridStrategy)?.includes(preview)).toBe(true);
  stack.destroy();
  strip.destroy();
});

it('raises minimized windows using the desktop layer that draws them', () => {
  const { store, host } = hosted(
    desktopStrategy(desktopStrategy()),
    { minimize: 'icon', inner: { raise: 'focus' } },
    {
      first: { minimized: true, x: 10, y: 10, size: { w: 100, h: 100 } },
      second: { minimized: true, x: 10, y: 10, size: { w: 100, h: 100 } },
    },
  );
  const parent = store.truth.getNode(ROOT)!;
  const first = store.truth.getNode(id('first'))!;
  expect(raiseModeFor(store.truth, parent, undefined, first)).toBe('focus');
  store.showNode(ROOT);
  const depth = (pane: string) => host.layout().placements.get(id(pane))!.z;
  expect(depth('first')).toBeLessThan(depth('second'));
  store.focusNode(id('first'));
  expect(depth('first')).toBeGreaterThan(depth('second'));
  host.destroy();
});

it.each([false, true])('shows the selected stack tab on its flowed page (nested: %s)', (nested) => {
  const pager = pageStrategy(stackStrategy);
  const { store, host } = hosted(
    nested ? pageStrategy(pager) : pager,
    { mode: 'flowed' },
    {
      first: {},
      second: {},
    },
  );
  expect(host.layout().placements.has(id('first'))).toBe(true);
  store.setActiveChild(ROOT, id('second'));
  expect(host.layout().placements.has(id('second'))).toBe(true);
  store.setActiveChild(ROOT, id('first'));
  expect(host.layout().placements.has(id('first'))).toBe(true);
  host.destroy();
});

it('raises nested desktop shades among their own peers', () => {
  const { store, host } = hosted(
    desktopStrategy(desktopStrategy(gridStrategy)),
    {
      minimize: 'icon',
      inner: { minimize: 'icon', raise: 'click', inner: { maxItems: 1, cols: 1 } },
    },
    {
      icon: { minimized: true, rank: 10, size: { w: 100, h: 100 } },
      first: { minimized: true, size: { w: 100, h: 100 } },
      second: { minimized: true, size: { w: 100, h: 100 } },
    },
  );
  store.showNode(ROOT);
  const depth = (pane: string) => host.layout().placements.get(id(pane))!.z;
  expect(depth('first')).toBeLessThan(depth('second'));
  const get = (pane: string) => store.truth.getNode(id(pane))!;
  expect(raiseModeFor(store.truth, get('root'), undefined, get('first'))).toBe('click');
  expect(raiseModeFor(store.truth, get('root'), undefined, get('icon'))).toBeUndefined();
  store.raise(id('first'));
  expect(depth('first')).toBeGreaterThan(depth('second'));
  expect(get('first').membership?.placement.rank).toBe(1);
  host.destroy();
});

it('opens a flowed tab in the view that admits it', () => {
  const pager = pageStrategy(stackStrategy);
  const { store, host } = hosted(pager, { mode: 'flowed' }, { first: {}, second: {} });
  const filtered = new ContainerHost(
    store,
    ROOT,
    new Map([['mine', pageStrategy(stackStrategy) as LayoutStrategy<unknown>]]),
    {
      includeChild: (child) => child.id === id('first'),
    },
  );
  filtered.setViewport({ w: 600, h: 400 });
  store.setActiveChild(ROOT, id('second'));
  expect(host.layout().placements.has(id('second'))).toBe(true);
  filtered.destroy();
  host.destroy();
});

it('selects a plain tab that the default view draws as a floater', () => {
  const { store, host } = hosted(stackStrategy, {}, { first: {}, second: { floating: true } });
  const floating = new ContainerHost(
    store,
    ROOT,
    new Map([['mine', floatingStrategy(stackStrategy) as LayoutStrategy<unknown>]]),
  );
  floating.setViewport({ w: 600, h: 400 });
  store.setActiveChild(ROOT, id('second'));
  expect(host.layout().placements.has(id('second'))).toBe(true);
  floating.destroy();
  host.destroy();
});

it.each(['pager', 'nested pager', 'warp'] as const)(
  'selects a flowed tab using the pointer inside a %s',
  (wrapper) => {
    const pointerStack = {
      ...stackStrategy,
      layout(input: Parameters<typeof stackStrategy.layout>[0]) {
        const { unplaced: _unplaced, ...layout } = stackStrategy.layout(input);
        return input.pointer && input.pointer.y < 16 && input.items.length > 1
          ? { ...layout, unplaced: input.items.slice(1).map(({ id }) => id) }
          : layout;
      },
    };
    const pager = pageStrategy(pointerStack);
    const strategy =
      wrapper === 'warp'
        ? warp(pager, [
            {
              name: 'pointer-offset',
              moves: false,
              apply: (result) => result,
              invert: (point) => ({ ...point, y: point.y - 32 }),
            },
          ])
        : wrapper === 'nested pager'
          ? pageStrategy(pager)
          : pager;
    const { store, host } = hosted(
      strategy,
      wrapper === 'warp'
        ? { mode: 'flowed' }
        : { mode: 'flowed', bar: 32, barSide: 'top', inner: { mode: 'flowed' } },
      { first: {}, second: {} },
    );
    host.setPointer({ x: 10, y: 40 });
    store.setActiveChild(ROOT, id('second'));
    expect(host.layout().placements.has(id('second'))).toBe(true);
    host.destroy();
  },
);

it.each(['bottom-left', 'top-right', 'bottom-right'] as const)(
  'selects a flowed tab in the desktop icon frame at %s',
  (iconFrom) => {
    const pointerStack = {
      ...stackStrategy,
      layout(input: Parameters<typeof stackStrategy.layout>[0]) {
        const { unplaced: _unplaced, ...layout } = stackStrategy.layout(input);
        const { x, y } = input.pointer ?? { x: 100, y: 100 };
        const fits = (iconFrom === 'bottom-left' || x < 16) && (iconFrom === 'top-right' || y < 16);
        return fits && input.items.length > 1
          ? { ...layout, unplaced: input.items.slice(1).map(({ id }) => id) }
          : layout;
      },
    };
    const { store, host } = hosted(
      desktopStrategy(pageStrategy(pointerStack)),
      { iconFrom, inner: { mode: 'flowed' } },
      { first: { icon: true }, second: { icon: true } },
    );
    host.setPointer({
      x: iconFrom === 'bottom-left' ? 10 : 590,
      y: iconFrom === 'top-right' ? 10 : 390,
    });
    store.setActiveChild(ROOT, id('second'));
    expect(host.layout().placements.has(id('second'))).toBe(true);
    host.destroy();
  },
);

it('keeps the shown page’s icon out of desktop stacking after pagination probes', () => {
  const minimized = { minimized: true, size: { w: 100, h: 100 } };
  const { store, host } = hosted(
    pageStrategy(desktopStrategy(gridStrategy)),
    {
      mode: 'flowed',
      inner: { minimize: 'icon', raise: 'click', inner: { maxItems: 1, cols: 1 } },
    },
    {
      a: minimized,
      b: minimized,
      oversized: {},
      c: minimized,
      d: minimized,
    },
  );
  store.showNode(ROOT);
  const page = host.layout().channels?.get(id('c'))?.page;
  expect(page).toBeGreaterThan(0);
  host.command({ type: 'page', to: page } as never);
  expect(host.layout().placements.has(id('c'))).toBe(true);
  expect(host.layout().placements.has(id('d'))).toBe(true);
  store.raise(id('c'));
  expect(store.truth.getNode(id('c'))?.membership?.placement.rank).toBeUndefined();
  host.destroy();
});
