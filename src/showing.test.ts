import { describe, expect, it, vi } from 'vitest';
import { dropBranchVisible } from './drag-engine/branch.js';
import { navigableLeaves } from './focus/navigable.js';
import { isShownInAncestors } from './focus/successor.js';
import type { GeometrySource } from './focus/types.js';
import { asNodeId, ContainerHost, collapse, createNode, type NodeId, Store } from './index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { runStrategyForContainer } from './run-strategy.js';
import {
  childrenShowing,
  chosenChild,
  DROPPABLE,
  ENTERABLE,
  firstRefused,
  type Showing,
  withGeometry,
} from './showing.js';

const id = (s: string) => asNodeId(s);
const ROOT = id('root');
const BOX = { x: 0, y: 0, z: 0, w: 100, h: 100 };

function container(strategyId: string, config: object, children: string[], store = new Store()) {
  store.registerNode(createNode({ id: ROOT, container: { strategyId, config } }));
  store.showNode(ROOT);
  for (const child of children) {
    store.registerNode(createNode({ id: id(child), parentId: ROOT, focus: true }));
    store.showNode(id(child));
  }
  return store;
}

const answers = (store: Store) =>
  Object.fromEntries(childrenShowing(store.truth, store.truth.getNode(ROOT)!)) as Record<
    string,
    Showing
  >;

const strategies = new Map<string, LayoutStrategy<unknown>>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
  ['pages', pageStrategy(stripStrategy) as never],
]);

describe('what each strategy says is showing', () => {
  const cases: [string, object, Record<string, Showing>][] = [
    ['strip', { fill: true }, { a: 'open', b: 'open' }],
    ['strip', { fill: true, maxItems: 1 }, { a: 'open', b: 'unplaced' }],
    ['strip', { fill: true, zoom: 'b' }, { a: 'unplaced', b: 'open' }],
    ['stack', { activeId: 'b' }, { a: 'unplaced', b: 'open' }],
    ['grid', { cols: 2, maxRows: 1 }, { a: 'open', b: 'open' }],
    ['pages', { pages: 2, inner: { fill: true } }, { a: 'open', b: 'open' }],
  ];

  it.each(cases)('%s %o, drawn and asked by focus and by a drop', (name, config, expected) => {
    const store = container(name, config, ['a', 'b']);
    const host = new ContainerHost(store, ROOT, strategies);
    host.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual(expected);
    for (const [child, showing] of Object.entries(expected)) {
      expect(isShownInAncestors(store.truth, id(child))).toBe(ENTERABLE[showing]);
      expect(dropBranchVisible(store, id(child), { store, getStrategy: undefined })).toBe(
        DROPPABLE[showing],
      );
    }
    host.destroy();
  });

  it('puts a pane on another page', () => {
    const store = container('pages', { pages: 2, inner: { fill: true } }, ['a', 'b']);
    store.patchPlacement(id('b'), { page: 1 });
    const host = new ContainerHost(store, ROOT, strategies);
    host.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual({ a: 'open', b: 'unplaced' });
    host.destroy();
  });

  it('tells lifecycle, the host filter, and the collapse policy apart', () => {
    const store = container(
      'strip',
      { fill: true },
      ['a', 'hidden', 'filtered'],
      new Store({ collapsePolicy: collapse({ to: 24 }) }),
    );
    store.hideNode(id('hidden'));
    store.registerNode(createNode({ id: id('waiting'), parentId: ROOT }));
    store.registerNode(
      createNode({
        id: id('dock'),
        parentId: ROOT,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('dock'));
    const expected = {
      a: 'open',
      hidden: 'hidden',
      filtered: 'filtered',
      waiting: 'mounted',
      dock: 'collapsed',
    };
    const host = new ContainerHost(store, ROOT, strategies, {
      includeChild: (node) => node.id !== id('filtered'),
    });
    host.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual(expected);
    host.destroy();
  });

  it('calls a drawn pane too small to enter small', () => {
    const store = container('strip', {}, ['a', 'sliver']);
    store.patchPlacement(id('sliver'), { size: 0.5 });
    store.patchPlacement(id('a'), { size: 100 });
    const tiny: LayoutStrategy = {
      name: 'tiny',
      layout: ({ items }) => ({
        placements: new Map(
          items.map((item) => [item.id, { ...BOX, w: item.id === 'a' ? 100 : 0.5 }]),
        ),
        affordances: [],
      }),
    };
    const host = new ContainerHost(store, ROOT, new Map([['strip', tiny as never]]));
    host.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual({ a: 'open', sliver: 'small' });
    host.destroy();
  });

  it('says unknown for a container nothing has laid out', () => {
    expect(answers(container('mystery', {}, ['a']))).toEqual({ a: 'unknown' });
  });
});

describe('a flow container', () => {
  const flow = (children: string[], store = new Store()) => {
    store.registerNode(
      createNode({
        id: ROOT,
        container: { strategyId: 'flow', config: {} },
        hints: { render: 'flow' },
      }),
    );
    store.showNode(ROOT);
    for (const child of children) {
      store.registerNode(createNode({ id: id(child), parentId: ROOT, focus: true }));
      store.showNode(id(child));
    }
    return store;
  };

  it('leaves out what its host filters, for focus and for a drop', () => {
    const store = flow(['a', 'filtered']);
    const host = new ContainerHost(store, ROOT, strategies, {
      includeChild: (node) => node.id !== id('filtered'),
    });
    expect(answers(store)).toEqual({ a: 'unknown', filtered: 'filtered' });
    for (const [child, shown] of [
      ['a', true],
      ['filtered', false],
    ] as const) {
      expect(isShownInAncestors(store.truth, id(child))).toBe(shown);
      expect(dropBranchVisible(store, id(child), { store, getStrategy: undefined })).toBe(shown);
    }
    host.destroy();
  });

  it('gives focus to the survivor of a group that dissolves in it', () => {
    const store = flow(['before']);
    store.registerNode(
      createNode({
        id: id('group'),
        parentId: ROOT,
        container: { strategyId: 'stack', config: { activeId: 'closing' }, autoUnsplit: true },
      }),
    );
    store.showNode(id('group'));
    for (const tab of ['closing', 'survivor']) {
      store.registerNode(createNode({ id: id(tab), parentId: id('group'), focus: true }));
      store.showNode(id(tab));
    }
    store.focusNode(id('closing'));
    store.unregisterNode(id('closing'));
    expect(store.truth.getParent(id('survivor'))?.id).toBe(ROOT);
    expect(store.truth.focusedId).toBe('survivor');
  });
});

it('finds a refused pane inside an accepted one', () => {
  const store = container('slivers', {}, []);
  store.registerNode(
    createNode({
      id: id('sliver'),
      parentId: ROOT,
      container: { strategyId: 'stack', config: { activeId: 'front' } },
    }),
  );
  store.showNode(id('sliver'));
  for (const tab of ['front', 'back']) {
    store.registerNode(createNode({ id: id(tab), parentId: id('sliver') }));
    store.showNode(id(tab));
  }
  const slivers: LayoutStrategy = {
    name: 'slivers',
    layout: ({ items }) => ({
      placements: new Map(items.map((item) => [item.id, { ...BOX, w: 0.5 }])),
      affordances: [],
    }),
  };
  const host = new ContainerHost(store, ROOT, new Map([['slivers', slivers as never]]));
  host.setViewport({ w: 400, h: 200 });
  expect(firstRefused(store.truth, id('front'), DROPPABLE)).toBeNull();
  expect(firstRefused(store.truth, id('back'), DROPPABLE)).toEqual({
    showing: 'unplaced',
    at: 'back',
  });
  expect(firstRefused(store.truth, id('front'), ENTERABLE)).toEqual({
    showing: 'small',
    at: 'sliver',
  });
  host.destroy();
});

describe('a row nothing has measured', () => {
  const row = (config: object, sizes: Record<string, number>, store = new Store()) => {
    container('strip', config, Object.keys(sizes), store);
    for (const [pane, w] of Object.entries(sizes)) store.patchPlacement(id(pane), { size: { w } });
    return store;
  };
  /** The same answers from a measured host and with none. */
  const both = (store: Store, ask: () => unknown) => {
    const headless = ask();
    const host = new ContainerHost(store, ROOT, strategies);
    host.setViewport({ w: 400, h: 200 });
    expect(headless).toEqual(ask());
    host.destroy();
    return headless;
  };

  it('calls a sliver small, so it takes drops but not focus', () => {
    const store = row({}, { a: 100, sliver: 0.5 });
    expect(both(store, () => answers(store))).toEqual({ a: 'open', sliver: 'small' });
    expect(dropBranchVisible(store, id('sliver'), { store, getStrategy: undefined })).toBe(true);
    expect(isShownInAncestors(store.truth, id('sliver'))).toBe(false);
  });

  it('calls a pane capped below the threshold small', () => {
    const store = row({}, { a: 100 });
    store.registerNode(
      createNode({ id: id('capped'), parentId: ROOT, hints: { maxSize: { w: 0.5, h: 200 } } }),
    );
    store.showNode(id('capped'));
    expect(both(store, () => answers(store))).toEqual({ a: 'open', capped: 'small' });
  });

  it('still leaves out a pane past the row’s cap, or behind the zoomed one', () => {
    const capped = row({ maxItems: 1 }, { a: 100, sliver: 0.5 });
    expect(both(capped, () => answers(capped))).toEqual({ a: 'open', sliver: 'unplaced' });
    const zoomed = row({ zoom: 'a' }, { a: 100, sliver: 0.5 });
    expect(both(zoomed, () => answers(zoomed))).toEqual({ a: 'open', sliver: 'unplaced' });
  });

  it.each([
    ['strip', { fill: true, zoom: 'a' }, 'unplaced'],
    ['strip', { fill: true }, 'open'],
    ['stack', { activeId: 'a' }, 'unplaced'],
  ])('lets a drag open an empty pane only where the layout has it: %s %o', (kind, config, dock) => {
    const store = container(
      kind,
      config,
      ['a', 'dragged'],
      new Store({
        collapsePolicy: (input) =>
          input.id === id('dock') ? { extent: input.drag ? 32 : 0 } : null,
      }),
    );
    store.registerNode(
      createNode({
        id: id('dock'),
        parentId: ROOT,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('dock'));
    const drag = { ids: [id('dragged')], accepts: () => true };
    const asked = () =>
      childrenShowing(store.truth, store.truth.getNode(ROOT)!, { navigation: { drag } }).get(
        id('dock'),
      );
    expect(both(store, asked)).toBe(dock);
  });
});

describe('two views of one container', () => {
  it.each([false, true])('shows a pane either of them draws, newest first: %s', (reverse) => {
    const store = container('strip', { fill: true }, ['a', 'b', 'neither']);
    const mount = (only: string) => {
      const host = new ContainerHost(store, ROOT, strategies, {
        includeChild: (node) => node.id === id(only),
      });
      host.setViewport({ w: 400, h: 200 });
      return host;
    };
    const hosts = (reverse ? ['b', 'a'] : ['a', 'b']).map(mount);
    expect(answers(store)).toEqual({ a: 'open', b: 'open', neither: 'filtered' });
    const seenBy = (pane: string): GeometrySource => ({
      rectOf: (node) => (node === id(pane) || node === ROOT ? BOX : null),
    });
    expect(navigableLeaves(store, seenBy('a'))).toEqual(['a']);
    expect(navigableLeaves(store, seenBy('b'))).toEqual(['b']);
    for (const host of hosts) host.destroy();
  });

  it.each([false, true])('asks each view by its own strategy, newest first: %s', (reverse) => {
    const store = container('panes', { activeId: 'a' }, ['a', 'b']);
    const views: LayoutStrategy<unknown>[] = [stripStrategy as never, stackStrategy as never];
    const hosts = (reverse ? views.reverse() : views).map((strategy) => {
      const host = new ContainerHost(store, ROOT, new Map([['panes', strategy]]));
      host.setViewport({ w: 400, h: 200 });
      return host;
    });
    store.patchPlacement(id('b'), { size: { w: 80 } });
    expect(answers(store)).toMatchObject({ b: 'open' });
    expect(dropBranchVisible(store, id('b'), { store, getStrategy: undefined })).toBe(true);
    for (const host of hosts) host.destroy();
  });

  it.each([false, true])('ignores a view not measured yet, newest first: %s', (reverse) => {
    const store = container('strip', { overflowMode: 'unplaced' }, ['a', 'b']);
    for (const pane of ['a', 'b']) store.patchPlacement(id(pane), { size: { w: 80 } });
    const mount = () => new ContainerHost(store, ROOT, strategies);
    const hosts = [mount(), mount()];
    expect(answers(store)).toEqual({ a: 'open', b: 'open' });
    hosts[reverse ? 1 : 0]!.setViewport({ w: 100, h: 100 });
    expect(answers(store)).toEqual({ a: 'open', b: 'unplaced' });
    expect(dropBranchVisible(store, id('b'), { store, getStrategy: undefined })).toBe(false);
    for (const host of hosts) host.destroy();
  });

  it('asks again when a second view mounts', () => {
    const store = container('strip', { fill: true }, ['a', 'b']);
    const first = new ContainerHost(store, ROOT, strategies, {
      includeChild: (node) => node.id === id('a'),
    });
    first.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual({ a: 'open', b: 'filtered' });
    const second = new ContainerHost(store, ROOT, strategies);
    second.setViewport({ w: 400, h: 200 });
    expect(answers(store)).toEqual({ a: 'open', b: 'open' });
    second.destroy();
    expect(answers(store)).toEqual({ a: 'open', b: 'filtered' });
    first.destroy();
  });
});

it('shows a paged pane whose inner layout makes room for it by the hidden ones', () => {
  const inner: LayoutStrategy = {
    name: 'inner',
    layout: ({ items, hidden = [] }) => ({
      placements: new Map(
        items.filter((item) => item.id !== 'late' || hidden.length > 0).map(({ id }) => [id, BOX]),
      ),
      affordances: [],
    }),
  };
  const store = container('pages', { pages: 1 }, ['a', 'late', 'away']);
  store.hideNode(id('away'));
  const paged = new Map([['pages', pageStrategy(inner) as never]]);
  const host = new ContainerHost(store, ROOT, paged);
  host.setViewport({ w: 400, h: 200 });
  expect(host.layout()?.placements.has(id('late'))).toBe(true);
  expect(answers(store)).toEqual({ a: 'open', late: 'open', away: 'hidden' });
  expect(dropBranchVisible(store, id('late'), { store, getStrategy: undefined })).toBe(true);
  host.destroy();
});

describe.each<[string, (inner: LayoutStrategy) => LayoutStrategy<unknown>, object]>([
  ['a flowed page', (inner) => pageStrategy(inner) as never, { mode: 'flowed' }],
  ['an assigned page', (inner) => pageStrategy(inner) as never, {}],
  ['floating', (inner) => floatingStrategy(inner) as never, {}],
])('%s of a strategy that fills a vacated slot', (_, wrap, config) => {
  it.each([true, false])('shows the pane drawn there, inner answer from its layout: %s', (laid) => {
    const layout: LayoutStrategy['layout'] = ({ items, hidden = [] }) => ({
      placements: new Map(
        items.filter((item) => item.id !== 'late' || hidden.length > 0).map(({ id }) => [id, BOX]),
      ),
      affordances: [],
    });
    const inner: LayoutStrategy = {
      name: 'inner',
      layout,
      shownChildren: ({ container, items, ...rest }) =>
        laid && container
          ? [...layout({ container, items, ...rest }).placements.keys()]
          : items.map(({ id }) => id),
    };
    const store = container('wrapped', config, ['a', 'late', 'away']);
    store.hideNode(id('away'));
    const host = new ContainerHost(store, ROOT, new Map([['wrapped', wrap(inner)]]));
    host.setViewport({ w: 400, h: 200 });
    expect(host.layout()?.placements.has(id('late'))).toBe(true);
    expect(answers(store)).toEqual({ a: 'open', late: 'open', away: 'hidden' });
    expect(isShownInAncestors(store.truth, id('late'))).toBe(true);
    host.destroy();
  });
});

describe('the last drawn geometry', () => {
  const store = container('strip', { fill: true }, ['a']);
  const ask = (tree: Showing, geometry: Partial<GeometrySource>) =>
    withGeometry(
      { view: store.truth, geometry: { rectOf: () => BOX, ...geometry }, drag: undefined },
      id('a'),
      tree,
    );

  it('never brings a pane back', () => {
    for (const tree of ['unplaced', 'collapsed', 'filtered', 'hidden', 'mounted', 'small'] as const)
      expect(ask(tree, { isPlaced: () => true, isCollapsed: () => false })).toBe(tree);
  });

  it('lowers an open pane when it is current, or cannot say', () => {
    expect(ask('open', { isPlaced: () => false })).toBe('unplaced');
    expect(ask('open', { isCollapsed: () => true, isCurrent: () => true })).toBe('collapsed');
    expect(ask('open', { rectOf: () => ({ ...BOX, w: 0 }) })).toBe('small');
  });

  it('cannot lower an open pane it was not measured with', () => {
    const isCurrent = vi.fn(() => false);
    expect(ask('open', { isPlaced: () => false, isCurrent })).toBe('open');
    expect(isCurrent).toHaveBeenCalledWith(id('a'), store.truth);
  });

  it('settles what the tree cannot say', () => {
    expect(ask('unknown', {})).toBe('open');
    expect(ask('unknown', { rectOf: () => null })).toBe('unknown');
    expect(ask('unknown', { isPlaced: () => false, isCurrent: () => false })).toBe('unknown');
  });
});

it('asks a host’s filter again once the host redraws', () => {
  const store = container('strip', { fill: true }, ['a', 'b']);
  let refused = 'b';
  const host = new ContainerHost(store, ROOT, strategies, {
    includeChild: (node) => node.id !== id(refused),
  });
  host.setViewport({ w: 400, h: 200 });
  expect(answers(store)).toEqual({ a: 'open', b: 'filtered' });
  refused = 'a';
  host.setPointer({ x: 1, y: 1 });
  host.setPointer(null);
  expect(answers(store)).toEqual({ a: 'filtered', b: 'open' });
  host.destroy();
});

it('answers afresh while locks are suspended', () => {
  const store = container('unlocked', {}, ['a']);
  store.registerNode(
    createNode({ id: id('dock'), parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ id: id('held'), parentId: id('dock'), lock: { resize: true } }));
  store.showNode(id('dock'));
  store.showNode(id('held'));
  const unlocked: LayoutStrategy = {
    name: 'unlocked',
    arranges: 'row',
    layout: ({ items }) => ({
      placements: new Map(items.flatMap((i) => (i.lock?.resize ? [] : [[i.id, BOX] as const]))),
      affordances: [],
    }),
  };
  const host = new ContainerHost(
    store,
    ROOT,
    new Map([...strategies, ['unlocked', unlocked as never]]),
  );
  host.setViewport({ w: 400, h: 200 });
  expect(answers(store)).toEqual({ a: 'open', dock: 'unplaced' });
  store.withLocksSuspended(() => {
    expect(answers(store)).toEqual({ a: 'open', dock: 'open' });
  });
  expect(answers(store)).toEqual({ a: 'open', dock: 'unplaced' });
  host.destroy();
});

it('runs the strategy once while nothing it reads has changed', () => {
  const store = container('counted', {}, ['a', 'b']);
  const layout = vi.fn(({ items }: { items: { id: NodeId }[] }) => ({
    placements: new Map(items.map((item) => [item.id, BOX])),
    affordances: [],
  }));
  const host = new ContainerHost(
    store,
    ROOT,
    new Map([['counted', { name: 'counted', layout } as never]]),
  );
  host.setViewport({ w: 400, h: 200 });
  answers(store);
  const runs = layout.mock.calls.length;
  answers(store);
  expect(layout).toHaveBeenCalledTimes(runs);
  store.hideNode(id('b'));
  expect(answers(store)).toEqual({ a: 'open', b: 'hidden' });
  host.destroy();
});

it('chooses a fallback from the page that an individual host draws', () => {
  const store = container('paged-tabs', { inner: { activeId: 'active', fallback: 'next' } }, [
    'first',
    'active',
    'next',
    'later',
  ]);
  store.patchPlacement(id('later'), { page: 1 });
  store.setContainerState(ROOT, { page: 1 });
  const registry = new Map([['paged-tabs', pageStrategy(stackStrategy) as never]]);
  const earlier = new ContainerHost(store, ROOT, registry, {
    includeChild: (node) => node.id !== id('later'),
  });
  const later = new ContainerHost(store, ROOT, registry, {
    includeChild: (node) => node.id === id('later'),
  });
  earlier.setViewport({ w: 400, h: 200 });
  later.setViewport({ w: 400, h: 200 });
  expect(earlier.layout().placements.has(id('active'))).toBe(true);
  store.hideNode(id('active'));
  expect(earlier.layout().placements.has(id('next'))).toBe(true);
  later.destroy();
  earlier.destroy();
});

it('selects the drawn tab using only visible pages', () => {
  const store = container('paged-tabs', {}, ['front', 'back', 'floater', 'hidden']);
  for (const child of ['front', 'back', 'floater']) store.patchPlacement(id(child), { page: 1 });
  store.patchPlacement(id('floater'), { floating: true, size: { w: 60, h: 60 } });
  store.patchPlacement(id('hidden'), { page: 3 });
  store.hideNode(id('hidden'));
  store.setContainerState(ROOT, { page: 3 });
  const registry = new Map([
    ['paged-tabs', pageStrategy(floatingStrategy(stackStrategy)) as never],
  ]);
  const host = new ContainerHost(store, ROOT, registry);
  host.setViewport({ w: 400, h: 200 });
  expect([...host.layout().placements.keys()]).toEqual(['front', 'floater']);
  expect(chosenChild(store.truth, store.truth.getNode(ROOT)!)).toBe(id('front'));
  host.destroy();
});

it('does not activate a held zoom target to test headless strip capacity', () => {
  const shownChildren = vi.fn(stripStrategy.shownChildren!);
  const strategy = { ...stripStrategy, shownChildren };
  const registry = new Map<string, LayoutStrategy<unknown>>([['strip', strategy as never]]);
  const store = container(
    'strip',
    { maxItems: 1, zoom: id('held') },
    ['a', 'held', 'other'],
    new Store({
      collapsePolicy: ({ id: pane }) => (pane === id('a') ? null : { extent: 0 }),
      strategies: registry,
    }),
  );
  for (const pane of ['held', 'other']) store.ensureContainer(id(pane), 'strip', {});
  expect(answers(store)).toEqual({ a: 'open', held: 'unplaced', other: 'unplaced' });
  expect(shownChildren).toHaveBeenCalledTimes(2);
});

it('keeps a drag-open slot collapsed when its cross extent is zero', () => {
  const store = container(
    'strip',
    { padding: 16, fill: true },
    ['a', 'dock'],
    new Store({
      collapsePolicy: ({ id: pane, drag }) =>
        pane === id('dock') ? { extent: drag ? 32 : 0 } : null,
    }),
  );
  store.ensureContainer(id('dock'), 'strip', {});
  const host = new ContainerHost(store, ROOT, strategies);
  host.setViewport({ w: 400, h: 32 });
  const drag = { ids: [id('a')], accepts: () => true };
  const showing = childrenShowing(store.truth, store.truth.getNode(ROOT)!, {
    navigation: { drag },
  });
  expect(showing.get(id('dock'))).toBe('collapsed');
  host.destroy();
});

it('infers the fallback tab of a headless opaque stack from projected options', () => {
  const { shownChildren: _shown, ...opaque } = stackStrategy;
  const store = container('opaque', { activeId: id('b'), fallback: 'next' }, ['a', 'b', 'c']);
  const answers = childrenShowing(store.truth, store.truth.getNode(ROOT)!, {
    strategies: new Map([['opaque', opaque as never]]),
    departing: id('b'),
    removeSlot: true,
  });
  expect(answers.get(id('a'))).toBe('unplaced');
  expect(answers.get(id('c'))).toBe('open');
});

it('refreshes the visibility memo when a nested registry limit changes', () => {
  const root: LayoutStrategy<unknown> = {
    name: 'limited',
    layout: () => ({ placements: new Map(), affordances: [] }),
    shownChildren: ({ items }) =>
      items.filter(({ hints }) => (hints?.minSize?.w ?? 0) < 100).map(({ id }) => id),
  };
  const store = container('limited', {}, ['nested']);
  store.ensureContainer(id('nested'), 'custom', {});
  const leaf = id('child');
  store.registerNode(createNode({ id: leaf, parentId: id('nested') }));
  store.showNode(leaf);
  const shown = (width: number) =>
    childrenShowing(store.truth, store.truth.getNode(ROOT)!, {
      strategies: new Map([
        ['limited', root],
        ['custom', { ...stripStrategy, limits: () => ({ min: { w: width } }) } as never],
      ]),
    }).get(id('nested'));
  expect(shown(50)).toBe('open');
  expect(shown(150)).toBe('unplaced');
});

it('keeps lifecycle and filter answers when a host has no drawing strategy', () => {
  const store = container('missing', {}, ['visible', 'hidden', 'filtered']);
  store.hideNode(id('hidden'));
  store.registerNode(createNode({ id: id('mounted'), parentId: ROOT }));
  const host = new ContainerHost(store, ROOT, strategies, {
    includeChild: (node) => node.id !== id('filtered'),
  });
  host.setViewport({ w: 400, h: 200 });
  expect(answers(store)).toEqual({
    visible: 'unplaced',
    hidden: 'hidden',
    filtered: 'filtered',
    mounted: 'mounted',
  });
  host.destroy();
});

it('selects the drawn tab in the projected registry beside a floater', () => {
  const store = container('float-tabs', {}, ['front', 'back', 'floater']);
  store.patchPlacement(id('floater'), { floating: true, size: { w: 60, h: 60 } });
  const drawnBy = new Map([['float-tabs', floatingStrategy(stackStrategy) as never]]);
  expect(chosenChild(store.truth, store.truth.getNode(ROOT)!, { drawnBy })).toBe(id('front'));
});

it.each(['x', 'y'] as const)(
  'checks current cross-axis geometry of a drag-opened %s row',
  (axis) => {
    const store = container(
      'strip',
      { axis },
      [],
      new Store({
        collapsePolicy: collapse({ dragTo: 40 }),
      }),
    );
    const pane = id('empty');
    store.registerNode(
      createNode({ id: pane, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(pane);
    const ask = (tree: Showing, cross: number) =>
      withGeometry(
        {
          view: store.truth,
          strategies,
          drag: { ids: [id('dragging')], accepts: () => true },
          geometry: {
            isCurrent: () => true,
            rectOf: () => ({ ...BOX, w: axis === 'x' ? 0 : cross, h: axis === 'y' ? 0 : cross }),
          },
        },
        pane,
        tree,
      );
    for (const tree of ['open', 'unknown'] as const) {
      expect(ask(tree, 0.5)).toBe('small');
      expect(ask(tree, 100)).toBe('open');
    }
  },
);

it('refreshes a headless parent when a nested redraw changes its limits', () => {
  const store = container('outer', {}, []);
  const dock = id('dock');
  const child = id('wide');
  store.registerNode(
    createNode({ id: dock, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(
    createNode({ id: child, parentId: dock, hints: { minSize: { w: 200, h: 0 } } }),
  );
  store.showNode(dock);
  store.showNode(child);
  const outer: LayoutStrategy = {
    name: 'outer',
    layout: ({ items }) => ({
      placements: new Map(
        items.filter((item) => (item.hints?.minSize?.w ?? 0) <= 100).map(({ id }) => [id, BOX]),
      ),
      affordances: [],
    }),
  };
  const registry = new Map([...strategies, ['outer', outer as never]]);
  const viewport = { w: 100, h: 100 };
  const draw = (includeChild: () => boolean) =>
    runStrategyForContainer(
      store,
      dock,
      viewport,
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      includeChild,
      registry,
    );
  draw(() => true);
  runStrategyForContainer(
    store,
    ROOT,
    viewport,
    outer,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    registry,
  );
  expect(answers(store)).toEqual({ dock: 'unplaced' });
  draw(() => false);
  expect(answers(store)).toEqual({ dock: 'open' });
});
