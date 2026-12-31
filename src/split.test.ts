import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  configureTrace,
  createNode,
  deserialize,
  gridStrategy,
  HistoryController,
  type LayoutStrategy,
  type NodeId,
  nodeToLayoutItem,
  pageStrategy,
  type SerializedStore,
  Store,
  serialize,
  shelfStrategy,
  stackStrategy,
  stripStrategy,
} from './index.js';
import { limitHints } from './layout-node-adapter.js';
import { captureTrace } from './test-utils/capture-trace.js';

function layoutOf(store: Store, parentId: NodeId, container = { w: 1200, h: 800 }) {
  const node = store.getNode(parentId);
  if (!node?.container) throw new Error(`${parentId} has no container`);
  const strategy = node.container.strategyId === 'grid' ? gridStrategy : stripStrategy;
  return strategy.layout({
    items: store.getChildren(parentId).map((n) => nodeToLayoutItem(n)),
    container,
    state: undefined as never,
    options: node.container.config as Record<string, unknown>,
  });
}

function seeded(): Store {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x' } },
      id: asNodeId('z'),
    }),
  );
  store.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p1'),
      parentId: asNodeId('z'),
    }),
  );
  return store;
}

describe('split slot handoff', () => {
  const root = asNodeId('z');
  const pane = asNodeId('p1');
  const wrapper = asNodeId('wrapper');
  const first = asNodeId('first');
  const second = asNodeId('second');

  it.each(['split', 'splitInto', 'stackNodes'] as const)(
    'carries the turned footprint through %s without turning the wrapper',
    (operation) => {
      const store = seeded();
      store.setHints(pane, {
        preferredSize: { w: 120, h: 80 },
        minSize: { w: 40, h: 30 },
        turn: 90,
      });
      store.showNode(pane);
      expect(layoutOf(store, root).placements.get(pane)).toMatchObject({
        w: 80,
        turn: { deg: 90 },
      });
      if (operation === 'split') {
        store.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
      } else {
        store.registerNode(createNode({ id: first, parentId: root }));
        store.showNode(first);
        if (operation === 'splitInto') {
          store.splitInto(first, pane, { id: wrapper, axis: 'y', edge: 'end' });
        } else {
          store.stackNodes(first, pane, { id: wrapper });
        }
      }
      expect(store.truth.getNode(wrapper)?.hints).toEqual({ preferredSize: { w: 80, h: 120 } });
      expect(limitHints(store.truth, store.truth.getNode(wrapper)!)?.minSize).toEqual({
        w: 40,
        h: 30,
      });
      expect(layoutOf(store, root).placements.get(wrapper)).toMatchObject({ w: 80 });
      expect(layoutOf(store, root).placements.get(wrapper)).not.toHaveProperty('turn');
      expect(store.truth.getNode(pane)?.hints?.turn).toBe(90);
      expect(store.truth.getNode(first)?.hints?.turn).toBeUndefined();
      if (operation !== 'stackNodes') {
        expect(layoutOf(store, wrapper).placements.get(pane)?.turn?.deg).toBe(90);
        expect(layoutOf(store, wrapper).placements.get(first)).not.toHaveProperty('turn');
      }
    },
  );

  it('preserves the unturned outer slot when the shelf ignores pane turns', () => {
    const store = seeded();
    store.setStrategy(root, 'shelf-alias');
    store.setHints(pane, { preferredSize: { w: 200, h: 100 }, turn: 90 });
    store.showNode(pane);
    const host = new ContainerHost(store, root, new Map([['shelf-alias', shelfStrategy as never]]));
    host.setViewport({ w: 500, h: 400 });

    const before = host.layout().placements.get(pane);
    expect(before).toMatchObject({ w: 200, h: 100 });
    store.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    expect(host.layout().placements.get(wrapper)).toEqual(before);
    expect(store.truth.getNode(pane)?.hints?.turn).toBe(90);
    host.destroy();
  });

  it('refuses to split a retained destroyed pane into siblings', () => {
    const store = seeded();
    store.showNode(pane);
    store.truth.getNode(pane)!.lifecycle.send('destroy');

    expect(() => store.split(pane, { direction: 'x', newIds: [first] })).toThrow(
      'cannot split destroyed target',
    );
    expect(store.truth.getContainerView(root)?.childOrder).toEqual([pane]);
    expect(store.truth.getNode(first)).toBeUndefined();
  });

  it.each([false, true])(
    'replaces an incompatible inherited cap when switching a root to grid (strict: %s)',
    (strict) => {
      const s = seeded();
      s.showNode(pane);
      s.updateContainerConfig(root, { maxItems: 6 });
      s.split(root, {
        direction: 'grid',
        into: 2,
        cols: 2,
        newIds: [first],
        config: { maxRows: 2 },
        ...(strict ? { strict: { size: { w: 200, h: 100 } } } : {}),
      });
      const config = s.getContainerView(root)?.config;
      expect(config).toMatchObject({ cols: 2, maxRows: 2 });
      expect(config).not.toHaveProperty('maxItems');
      expect([...layoutOf(s, root).placements.keys()]).toEqual([pane, first]);
    },
  );

  it.each([
    { before: { cols: 2, maxCols: 4 }, config: { maxItems: 8 }, dropped: [] },
    { before: { tracks: { cols: [80, 80] }, maxCols: 4 }, config: { maxItems: 8 }, dropped: [] },
    { before: { rows: 2, maxRows: 4 }, config: { maxItems: 8 }, dropped: [] },
    { before: { cols: 2, maxItems: 8 }, config: { maxCols: 4 }, dropped: [] },
    // Explicit columns leave the rows to the row cap, which does conflict.
    { before: { cols: 2, maxCols: 4, maxRows: 3 }, config: { maxItems: 8 }, dropped: ['maxRows'] },
    {
      before: { cols: 2, maxCols: 4 },
      config: { cols: undefined, maxItems: 8 },
      dropped: ['maxCols'],
    },
    { before: { maxItems: 8 }, config: { maxCols: 4 }, dropped: ['maxItems'] },
  ])(
    'drops only the caps a reconfigured grid cannot hold together: $before with $config',
    ({ before, config, dropped }) => {
      const s = seeded();
      s.showNode(pane);
      s.setStrategy(root, 'grid');
      s.updateContainerConfig(root, before);
      const held = { ...(s.truth.getContainerView(root)?.config as Record<string, unknown>) };
      s.split(root, { direction: 'grid', into: 2, newIds: [first], config });
      const expected: Record<string, unknown> = { ...held, ...config };
      for (const key of dropped) delete expected[key];
      const after = s.truth.getContainerView(root)?.config as Record<string, unknown>;
      expect({ ...after }).toEqual(expected);
      expect(layoutOf(s, root).placements.size).toBe(2);
    },
  );

  it.each([
    ['wraps', pane],
    ['reconfigures', root],
  ])('lets config.cols win over cols where a grid split %s, and says so once', (_, target) => {
    const s = seeded();
    s.showNode(pane);
    const trace = captureTrace('store');
    s.split(target, {
      direction: 'grid',
      into: 4,
      groupId: wrapper,
      newIds: [first, asNodeId('n2'), asNodeId('n3')],
      cols: 2,
      config: { cols: 4 },
    });
    const grid = target === pane ? wrapper : root;
    expect(s.truth.getContainerView(grid)?.config).toMatchObject({ cols: 4 });
    expect(trace.matching(/config\.cols 4 overrides cols 2/)).toHaveLength(1);
  });

  it('returns a survivor to the default page of its outer slot', () => {
    const s = seeded();
    s.setStrategy(root, 'page');
    s.registerNode(
      createNode({ id: wrapper, parentId: root, container: { strategyId: 'strip', config: {} } }),
    );
    s.moveNode(pane, wrapper);
    s.showNode(wrapper);
    s.showNode(pane);
    s.patchPlacement(pane, { page: 1 });
    s.unsplit(wrapper);
    const strategy = pageStrategy(stripStrategy);
    const items = s.getChildren(root).map(nodeToLayoutItem);
    const options = { mode: 'assigned' };
    const layout = strategy.layout({
      items,
      options,
      container: { w: 200, h: 100 },
      state: strategy.initialState(items, options),
    });
    expect(s.getPlacement(pane)).not.toHaveProperty('page');
    expect(layout.placements.has(pane)).toBe(true);
  });

  it.each([false, true])(
    'wraps the only pane of an assigned page, so the new one lands beside it (strict: %s)',
    (strict) => {
      const pager = pageStrategy(stripStrategy);
      const s = new Store({ strategies: new Map([['page', pager as never]]) });
      s.registerNode(createNode({ id: root, container: { strategyId: 'page', config: {} } }));
      s.registerNode(createNode({ id: pane, parentId: root, placement: { page: 1 } }));
      s.showNode(pane);
      s.setContainerState(root, { page: 1 });
      const size = { w: 400, h: 100 };
      s.split(pane, {
        direction: 'x',
        groupId: wrapper,
        newIds: [first],
        ...(strict ? { strict: { size, rowSize: size } } : {}),
      });
      expect(s.getContainerView(root)?.childOrder).toEqual([wrapper]);
      expect(s.getContainerView(wrapper)?.childOrder).toEqual([pane, first]);
      expect(s.getPlacement(wrapper)).toMatchObject({ page: 1 });
    },
  );

  it('keeps a flattened run in order after a pinned sibling', () => {
    const s = seeded();
    const pinned = asNodeId('pinned');
    const tail = asNodeId('tail');
    for (const id of [pinned, tail]) s.registerNode(createNode({ id, parentId: root }));
    s.setPinned(pinned);
    s.split(pane, { direction: 'x', into: 3, newIds: [first, second] });
    expect(s.getContainerView(root)?.childOrder).toEqual([pane, pinned, first, second, tail]);
  });

  it('leaves the outer cell and span on the wrapper alone', () => {
    const s = seeded();
    s.setStrategy(root, 'grid');
    s.registerNode(createNode({ id: second, parentId: root }));
    const placement = { cell: { col: 2, row: 1 }, span: { cols: 2 } };
    s.patchPlacement(pane, placement);
    s.split(pane, { direction: 'grid', cols: 2, into: 2, groupId: wrapper, newIds: [first] });
    expect(s.getPlacement(wrapper)).toMatchObject(placement);
    expect(s.getPlacement(pane)).toEqual({});
  });

  it('keeps the new wrapper selected when splitting an active tab', () => {
    const s = seeded();
    s.registerNode(createNode({ id: first, parentId: root }));
    s.setStrategy(root, 'stack');
    s.showNode(first);
    s.updateContainerConfig(root, { activeId: first, zoom: first });
    s.split(first, { direction: 'y', groupId: wrapper, newIds: [second] });
    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: wrapper, zoom: wrapper });
  });

  it('preserves a departure listener’s tab and zoom changes during wrap', () => {
    const s = seeded();
    s.setStrategy(root, 'stack');
    s.registerNode(createNode({ id: first, parentId: root }));
    s.showNode(pane);
    s.showNode(first);
    s.updateContainerConfig(root, { activeId: pane, zoom: pane });
    s.events.on('node.moved', ({ id, fromParentId }) => {
      if (id !== pane || fromParentId !== root) return;
      s.setActiveChild(root, first);
      s.updateContainerConfig(root, { zoom: undefined });
    });
    s.split(pane, { direction: 'x', groupId: wrapper, newIds: [second] });
    const config = s.getContainerView(root)?.config;
    expect(config).toMatchObject({ activeId: first });
    expect(config).not.toHaveProperty('zoom');
  });

  it('moves the selected tab into the split before a registration listener raises its floor', () => {
    const s = seeded();
    s.setStrategy(root, 'stack');
    s.showNode(pane);
    s.updateContainerConfig(root, { activeId: pane, show: 'dropped' });
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setHints(pane, { minSize: { w: 999, h: 0 } });
    });
    s.split(pane, {
      direction: 'x',
      groupId: wrapper,
      newIds: [first],
      strict: { size: { w: 200, h: 100 } },
    });
    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: wrapper });
    expect(s.getContainerView(wrapper)?.childOrder).toEqual([pane, first]);
    expect(s.truth.getNode(pane)?.hints?.minSize).toEqual({ w: 999, h: 0 });
  });

  it('fills the wrapper before a registration listener caps it', () => {
    const s = seeded();
    s.showNode(pane);
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.updateContainerConfig(wrapper, { maxItems: 1 });
    });
    s.split(pane, {
      direction: 'y',
      groupId: wrapper,
      newIds: [first],
      strict: { size: { w: 300, h: 300 } },
    });
    expect(s.getContainerView(wrapper)?.childOrder).toEqual([pane, first]);
    expect(s.getContainerView(wrapper)?.config).toMatchObject({ axis: 'y', maxItems: 1 });
  });

  it('fills the wrapper before a show listener destroys it', () => {
    const s = seeded();
    s.showNode(pane);
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === wrapper && machine === 'lifecycle' && to === 'visible') {
        s.truth.getNode(wrapper)?.lifecycle.send('destroy');
      }
    });
    s.split(pane, {
      direction: 'y',
      groupId: wrapper,
      newIds: [first],
      strict: { size: { w: 300, h: 300 }, minSize: { w: 80, h: 0 } },
    });
    expect(s.truth.getNode(wrapper)?.lifecycle.state).toBe('destroyed');
    expect(s.getContainerView(wrapper)?.childOrder).toEqual([pane, first]);
    expect(s.truth.getNode(pane)?.hints?.minSize).toEqual({ w: 80, h: 0 });
  });

  it('keeps the zoom a listener sets once the wrapper has taken the slot', () => {
    const s = seeded();
    s.showNode(pane);
    s.registerNode(createNode({ id: first, parentId: root }));
    s.showNode(first);
    s.updateContainerConfig(root, { zoom: pane });
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.updateContainerConfig(root, { zoom: s.truth.getParent(first)?.id });
    });
    s.split(first, { direction: 'y', groupId: wrapper, newIds: [second] });
    expect(s.getContainerView(root)?.config).toMatchObject({ zoom: wrapper });
  });

  it.each(['stack', 'tabs'])(
    'keeps effective selection when replacing and promoting a %s child',
    (strategyId) => {
      const s = seeded();
      s.setStrategy(root, strategyId);
      s.registerNode(createNode({ id: first, parentId: root }));
      s.showNode(pane);
      s.showNode(first);
      s.updateContainerConfig(
        root,
        strategyId === 'tabs' ? { activeId: first, fallback: 'next' } : { fallback: 'next' },
      );
      const host = new ContainerHost(s, root, new Map([[strategyId, stackStrategy as never]]));
      try {
        host.setViewport({ w: 300, h: 300 });
        const selected = strategyId === 'tabs' ? first : pane;
        s.split(selected, { direction: 'y', groupId: wrapper, newIds: [second] });
        expect(s.getContainerView(root)?.config).toMatchObject({ activeId: wrapper });
        s.unregisterNode(second);
        s.unsplit(wrapper);
        expect(s.getContainerView(root)?.config).toMatchObject({ activeId: selected });
      } finally {
        host.destroy();
      }
    },
  );

  it('keeps a locked parent intact and carries sticky placement and zoom to the wrapper', () => {
    const s = seeded();
    const group = asNodeId('group');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        lock: { destroy: true },
        container: { strategyId: 'strip', config: { axis: 'x', zoom: pane }, autoUnsplit: true },
      }),
    );
    s.moveNode(pane, group);
    s.showNode(pane);
    s.patchPlacement(pane, { sticky: true, size: { w: 200 } });
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    expect(s.getContainerView(group)?.childOrder).toEqual([wrapper]);
    expect(s.getContainerView(group)?.config).toMatchObject({ zoom: wrapper });
    expect(s.getPlacement(wrapper)).toMatchObject({ sticky: true, size: { w: 200 } });
    expect(s.getPlacement(pane)).toEqual({});
  });

  it('keeps an autoUnsplit group inside a locked grandparent while splitting', () => {
    const s = seeded();
    const group = asNodeId('group');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'strip', config: { axis: 'x' }, autoUnsplit: true },
      }),
    );
    s.moveNode(pane, group);
    s.setLock(root, { arrange: true });

    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });

    expect(s.getContainerView(root)?.childOrder).toEqual([group]);
    expect(s.getContainerView(group)?.childOrder).toEqual([wrapper]);
    expect(s.getContainerView(wrapper)?.childOrder).toEqual([pane, first]);
  });

  it.each(['y', 'both'] as const)(
    'replaces the sole child of an autoUnsplit strip with a %s split',
    (direction) => {
      const s = seeded();
      const group = asNodeId('group');
      s.registerNode(
        createNode({
          id: group,
          parentId: root,
          container: { strategyId: 'strip', config: { axis: 'x' }, autoUnsplit: true },
        }),
      );
      s.moveNode(pane, group);
      const column = asNodeId('column');
      s.split(
        pane,
        direction === 'both'
          ? { direction, into: [1, 2], groupIds: [wrapper, column], newIds: [first] }
          : { direction, groupId: wrapper, newIds: [first] },
      );
      expect(s.getContainerView(root)?.childOrder).toEqual([group]);
      expect(s.getContainerView(group)?.childOrder).toEqual([wrapper]);
      expect(s.getContainerView(direction === 'both' ? column : wrapper)?.childOrder).toEqual([
        pane,
        first,
      ]);
    },
  );

  it.each(['wrap', 'reconfigure'] as const)('keeps the requested strip axis in %s mode', (mode) => {
    const s = seeded();
    s.updateContainerConfig(root, { axis: 'y' });
    s.split(mode === 'wrap' ? pane : root, {
      direction: 'x',
      groupId: wrapper,
      newIds: [first],
      config: { axis: 'y', gap: 8 },
    });
    expect(s.getContainerView(mode === 'wrap' ? wrapper : root)?.config).toMatchObject({
      axis: 'x',
      gap: 8,
    });
  });

  it('keeps the outer slot when unsplitting also dissolves the parent', () => {
    const s = seeded();
    const group = asNodeId('outer');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        placement: { size: { w: 400 } },
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.registerNode(
      createNode({
        id: wrapper,
        parentId: group,
        placement: { size: { w: 180 } },
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.moveNode(pane, wrapper);
    s.unsplit(wrapper);
    expect(s.truth.getNode(group)).toBeUndefined();
    expect(s.truth.getNode(pane)?.membership?.parentId).toBe(root);
    expect(s.getPlacement(pane)).toMatchObject({ size: { w: 400 } });
  });

  it('keeps the survivor selected when dissolving the active tab with fallback enabled', () => {
    const s = seeded();
    s.setStrategy(root, 'stack');
    s.registerNode(
      createNode({
        id: wrapper,
        parentId: root,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.moveNode(pane, wrapper);
    s.registerNode(createNode({ id: second, parentId: root }));
    for (const child of [wrapper, pane, second]) s.showNode(child);
    s.updateContainerConfig(root, { activeId: wrapper, zoom: wrapper, fallback: 'next' });
    s.unsplit(wrapper);
    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: pane, zoom: pane });
  });

  it('keeps a pinned split slot in its original group under a pin-disabled zone', () => {
    const s = seeded();
    s.setAllowsPinning(root, false);
    const group = asNodeId('original');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'strip', config: { axis: 'x' }, autoUnsplit: true },
      }),
    );
    s.moveNode(pane, group);
    s.setPinned(pane);
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    expect(s.getContainerView(root)?.childOrder).toEqual([group]);
    expect(s.truth.getNode(wrapper)?.membership?.parentId).toBe(group);
    expect(s.getPinnedIndex(wrapper)).toBe(0);
  });

  it('returns a survivor to its group slot, removing the inner size and preserving neighboring pins', () => {
    const s = seeded();
    s.registerNode(createNode({ id: second, parentId: root }));
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    s.setPinned(wrapper, 0);
    s.setPinned(second, 1);
    s.patchPlacement(pane, { size: { w: 120 }, share: { w: 0.5 } });
    s.unregisterNode(first);
    s.unsplit(wrapper);
    expect(s.getContainerView(root)?.childOrder).toEqual([pane, second]);
    expect(s.getPinnedIndex(pane)).toBe(0);
    expect(s.getPinnedIndex(second)).toBe(1);
    expect(s.getPlacement(pane)).toEqual({ pinned: true });
  });
});

describe('Store.split validation', () => {
  it('rejects a one-row two-axis split at an empty root before changing it', () => {
    const store = new Store();
    const root = asNodeId('root');
    store.registerNode(createNode({ id: root }));
    expect(() =>
      store.split(root, {
        direction: 'both',
        into: [2, 1],
        groupIds: ['unused', 'col1', 'col2'].map(asNodeId),
        newIds: [asNodeId('first')],
      }),
    ).toThrow(/use direction 'x'/);
    expect(store.truth.getNode(root)?.container).toBeUndefined();
    expect(store.truth.nodes.size).toBe(1);
  });

  it('throws unknown-node for an absent target', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('nope'), {
        direction: 'x',
        groupId: asNodeId('g'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow(/nope/);
  });

  it('throws split-arity when newIds disagrees with into', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'x',
        into: 3,
        groupId: asNodeId('g'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow(/split-arity|newIds/);
  });

  it('throws split-arity when into is below 2', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), { direction: 'x', into: 1, groupId: asNodeId('g'), newIds: [] }),
    ).toThrow(/split-arity|into/);
  });

  it('throws duplicate-id when a newId is already registered', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'x',
        groupId: asNodeId('g'),
        newIds: [asNodeId('p1')],
      }),
    ).toThrow(/p1/);
  });

  it('throws duplicate-id when the call repeats an id internally', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'x',
        into: 3,
        groupId: asNodeId('g'),
        newIds: [asNodeId('p2'), asNodeId('p2')],
      }),
    ).toThrow(/p2/);
  });

  it('throws split-missing-group-id when wrap mode has no groupId', () => {
    const store = seeded();
    expect(() => store.split(asNodeId('p1'), { direction: 'y', newIds: [asNodeId('p2')] })).toThrow(
      /split-missing-group-id|groupId/,
    );
  });

  it('throws duplicate-id when groupId collides in wrap mode', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'y',
        groupId: asNodeId('z'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow(/z/);
  });

  it('throws duplicate-id when groupId repeats a newId', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'y',
        groupId: asNodeId('p2'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow(/p2/);
  });

  it('ignores a colliding groupId when flattening, since it is never registered', () => {
    const store = seeded();
    // Parent axis is 'x' and direction is 'x', so this flattens and no group
    // is created — a collision on the unused groupId must not be raised.
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'x',
        groupId: asNodeId('z'),
        newIds: [asNodeId('p2')],
      }),
    ).not.toThrow();
  });

  it('leaves the store untouched when validation throws', () => {
    const store = seeded();
    const before = store.getContainerView(asNodeId('z'))?.childOrder;
    expect(() =>
      store.split(asNodeId('p1'), { direction: 'y', newIds: [asNodeId('p2')] }),
    ).toThrow();
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(before);
    expect(store.getNode(asNodeId('p2'))).toBeUndefined();
  });
});

describe('Store.split — wrap mode', () => {
  it('interposes a group at the target index and puts the target at 0', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'g', 'b']);
    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2']);
    expect(store.getNode(asNodeId('p1'))?.membership?.parentId).toBe('g');
    expect(store.getNode(asNodeId('g'))?.kind).toBe('group');
  });

  it('gives the group a strip container on the requested axis', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    const g = store.getNode(asNodeId('g'));
    expect(g?.container?.strategyId).toBe('strip');
    expect(g?.container?.config).toMatchObject({ axis: 'y' });
  });

  it('merges config over the strip config', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
      config: { gap: 8 },
    });

    expect(store.getNode(asNodeId('g'))?.container?.config).toMatchObject({ axis: 'y', gap: 8 });
  });

  it('honors into for more than two children', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      into: 4,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('transfers the target placement to the group and clears the target', () => {
    const store = seeded();
    store.patchPlacement(asNodeId('p1'), { size: { w: 300 } });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getPlacement(asNodeId('g'))).toMatchObject({ size: { w: 300 } });
    expect(store.getPlacement(asNodeId('p1')).size).toBeUndefined();
  });

  it('transfers a share to the group and clears it from the target', () => {
    const store = seeded();
    store.patchPlacement(asNodeId('p1'), { share: 0.4 });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getPlacement(asNodeId('g'))).toMatchObject({ share: 0.4 });
    expect(store.getPlacement(asNodeId('p1')).share).toBeUndefined();
  });

  it('transfers a pinned index to the group', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.setPinned(asNodeId('p1'), 0);

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getPinnedIndex(asNodeId('g'))).toBe(0);
    expect(store.getPinnedIndex(asNodeId('p1'))).toBeNull();
  });

  it('wraps a group target the same way it wraps a panel', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    const inner = createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: asNodeId('inner'),
      parentId: asNodeId('z'),
    });
    inner.kind = 'group';
    store.registerNode(inner);

    store.split(asNodeId('inner'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['inner', 'p2']);
  });
});

describe('Store.split — flatten mode', () => {
  it('inserts siblings after the target when the parent axis matches', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );

    store.patchPlacement(asNodeId('p1'), { size: { w: 120 } });
    store.split(asNodeId('p1'), {
      direction: 'x',
      groupId: asNodeId('unused'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2', 'b']);
    expect(store.getNode(asNodeId('p1'))?.membership?.placement.size).toEqual({ w: 120 });
    expect(store.getNode(asNodeId('unused'))).toBeUndefined();
  });

  it('needs no groupId when flattening', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), { direction: 'x', newIds: [asNodeId('p2')] }),
    ).not.toThrow();
  });

  it('treats a strip with no explicit axis as x', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), { direction: 'x', newIds: [asNodeId('p2')] });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2']);
  });

  it('wraps rather than flattens when the axis differs', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['g']);
  });

  it('wraps rather than flattens when the parent is not a strip', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'x',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['g']);
  });
});

describe('Store.split — atomicity', () => {
  it('emits one transaction pair per split', () => {
    const store = seeded();
    let pairs = 0;
    store.events.on('transaction.end', () => {
      pairs += 1;
    });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(pairs).toBe(1);
  });

  it('notifies subscribers once', async () => {
    const store = seeded();
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    await Promise.resolve();

    expect(notifications).toBe(1);
  });
});

describe('Store.split — visibility', () => {
  it('shows every node it registers', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    for (const id of ['g', 'c0', 'c1', 'p2', 'p3', 'p4']) {
      expect(store.getNode(asNodeId(id))?.lifecycle.state).toBe('visible');
    }
  });

  it('shows the interposed group and new panel when wrapping', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getNode(asNodeId('g'))?.lifecycle.state).toBe('visible');
    expect(store.getNode(asNodeId('p2'))?.lifecycle.state).toBe('visible');
  });

  it('shows the new panel when flattening', () => {
    const store = seeded();
    store.split(asNodeId('p1'), { direction: 'x', newIds: [asNodeId('p2')] });

    expect(store.getNode(asNodeId('p2'))?.lifecycle.state).toBe('visible');
  });

  it('shows the new panels when reconfiguring a root', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), { direction: 'x', newIds: [asNodeId('p1')] });

    expect(store.getNode(asNodeId('p1'))?.lifecycle.state).toBe('visible');
  });
});

describe('Store.split — reconfigure mode', () => {
  it('makes an empty root the container and registers the new panels', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), {
      direction: 'x',
      into: 3,
      newIds: [asNodeId('p1'), asNodeId('p2')],
    });

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getNode(asNodeId('z'))?.container?.config).toMatchObject({ axis: 'x' });
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2']);
  });

  it('takes into - 1 newIds even at a root, so an empty root gains into - 1 children', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), { direction: 'x', into: 3, newIds: [asNodeId('a'), asNodeId('b')] });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b']);
  });

  it('keeps existing children ahead of the new ones', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('old'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), { direction: 'y', newIds: [asNodeId('new')] });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['old', 'new']);
  });

  it('ignores groupId at a root', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), {
      direction: 'x',
      groupId: asNodeId('unused'),
      newIds: [asNodeId('p1')],
    });

    expect(store.getNode(asNodeId('unused'))).toBeUndefined();
  });

  it('gives a container-less root a container', () => {
    const store = new Store();
    const orphan = createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: asNodeId('o'),
    });
    delete (orphan as { container?: unknown }).container;
    store.registerNode(orphan);

    store.split(asNodeId('o'), { direction: 'x', newIds: [asNodeId('p1')] });

    expect(store.getNode(asNodeId('o'))?.container?.strategyId).toBe('strip');
    expect(store.getContainerView(asNodeId('o'))?.childOrder).toEqual(['p1']);
  });

  it('merges over the existing config rather than replacing it', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 3, gap: 8 } },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), { direction: 'x', newIds: [asNodeId('p1')] });

    // `gap` survives because it is consumer intent, not strategy-specific.
    // `cols` survives too and is inert — strip never reads it.
    expect(store.getNode(asNodeId('z'))?.container?.config).toEqual({
      cols: 3,
      gap: 8,
      axis: 'x',
      fill: true,
    });
  });
});

describe("Store.split — direction 'both'", () => {
  it('builds an outer x strip of inner y strips, filling column-major', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    expect(store.getNode(asNodeId('g'))?.container?.config).toMatchObject({ axis: 'x' });
    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['c0', 'c1']);
    expect(store.getNode(asNodeId('c0'))?.container?.config).toMatchObject({ axis: 'y' });
    expect(store.getContainerView(asNodeId('c0'))?.childOrder).toEqual(['p1', 'p2']);
    expect(store.getContainerView(asNodeId('c1'))?.childOrder).toEqual(['p3', 'p4']);
  });

  it('handles a non-square grid', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [3, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1'), asNodeId('c2')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4'), asNodeId('p5'), asNodeId('p6')],
    });

    expect(store.getContainerView(asNodeId('c0'))?.childOrder).toEqual(['p1', 'p2']);
    expect(store.getContainerView(asNodeId('c1'))?.childOrder).toEqual(['p3', 'p4']);
    expect(store.getContainerView(asNodeId('c2'))?.childOrder).toEqual(['p5', 'p6']);
  });

  it('throws when groupIds is not 1 + cols', () => {
    const store = seeded();
    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'both',
        into: [2, 2],
        groupIds: [asNodeId('g'), asNodeId('c0')],
        newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
      }),
    ).toThrow(/groupIds/);
  });

  it('replaces the target at its old index in the parent', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'g']);
  });

  it('makes the target itself the outer container at a root', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('unused'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p1'), asNodeId('p2'), asNodeId('p3')],
    });

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getNode(asNodeId('z'))?.container?.config).toMatchObject({ axis: 'x' });
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['c0', 'c1']);
    expect(store.getContainerView(asNodeId('c0'))?.childOrder).toEqual(['p1', 'p2']);
    expect(store.getContainerView(asNodeId('c1'))?.childOrder).toEqual(['p3']);
    expect(store.getNode(asNodeId('unused'))).toBeUndefined();
  });
});

describe("Store.split — direction 'grid'", () => {
  it('builds one grid container with all children flat', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'grid',
      into: 4,
      cols: 2,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    expect(store.getNode(asNodeId('g'))?.container?.strategyId).toBe('grid');
    expect(store.getNode(asNodeId('g'))?.container?.config).toMatchObject({ cols: 2 });
    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('omits cols from the config when not given', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'grid',
      into: 2,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getNode(asNodeId('g'))?.container?.config).not.toHaveProperty('cols');
  });

  it('reconfigures a root into a grid', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );

    store.split(asNodeId('z'), {
      direction: 'grid',
      into: 3,
      cols: 3,
      newIds: [asNodeId('a'), asNodeId('b')],
    });

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('grid');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b']);
  });
});

describe('Store.split — Task 3 nits', () => {
  afterEach(() => {
    configureTrace(null);
  });

  it('reports flatten trace with the axis, like wrap', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    configureTrace('store');
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    store.split(asNodeId('p1'), { direction: 'x', newIds: [asNodeId('p2')] });
    const lines = spy.mock.calls.map((call) => call.join(' '));
    spy.mockRestore();

    expect(lines.some((line) => /flatten.*\bx\b/.test(line))).toBe(true);
  });
});

describe('Store.setStrategy', () => {
  it('drops container state belonging to the outgoing strategy', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.setContainerState(asNodeId('z'), { kind: 'leaf', id: 'old' });

    store.setStrategy(asNodeId('z'), 'strip');

    expect(store.getContainerState(asNodeId('z'))).toBeUndefined();
  });

  it('leaves state alone when the strategy is unchanged', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.setContainerState(asNodeId('z'), { keep: true });

    store.setStrategy(asNodeId('z'), 'strip');

    expect(store.getContainerState(asNodeId('z'))).toEqual({ keep: true });
  });

  it('reconfiguring a split root clears its persisted strategy state', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.setContainerState(asNodeId('z'), { kind: 'leaf', id: 'old' });

    store.split(asNodeId('z'), { direction: 'x', newIds: [asNodeId('p1')] });

    expect(store.getContainerState(asNodeId('z'))).toBeUndefined();
  });
});

describe('Store.split — geometry', () => {
  it('fills the container on a two-pane x split', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'x',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    const { placements } = layoutOf(store, asNodeId('g'));
    const p1 = placements.get('p1')!;
    const p2 = placements.get('p2')!;
    expect(p1.w).toBe(600);
    expect(p2.w).toBe(600);
    expect(p1.h).toBe(800);
    expect(p2.h).toBe(800);
    expect(p1.x + p1.w).toBe(p2.x);
    expect(p1.w + p2.w).toBe(1200);
  });

  it('fills the container on a two-pane y split', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    const { placements } = layoutOf(store, asNodeId('g'));
    const p1 = placements.get('p1')!;
    const p2 = placements.get('p2')!;
    expect(p1.h).toBe(400);
    expect(p2.h).toBe(400);
    expect(p1.w).toBe(1200);
    expect(p2.w).toBe(1200);
    expect(p1.y + p1.h).toBe(p2.y);
    expect(p1.h + p2.h).toBe(800);
  });

  it('gives every pane non-zero width on a four-pane x split, not W/2^k', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'x',
      into: 4,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    const { placements } = layoutOf(store, asNodeId('g'));
    const widths = ['p1', 'p2', 'p3', 'p4'].map((id) => placements.get(id)!.w);
    for (const w of widths) expect(w).toBe(300);
    expect(widths.reduce((sum, w) => sum + w, 0)).toBe(1200);
  });

  it('fills both levels of a both[2,2] split', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    const outer = layoutOf(store, asNodeId('g'));
    const c0Rect = outer.placements.get('c0')!;
    const c1Rect = outer.placements.get('c1')!;
    expect(c0Rect.w).toBe(600);
    expect(c1Rect.w).toBe(600);
    expect(c0Rect.w + c1Rect.w).toBe(1200);

    const col0 = layoutOf(store, asNodeId('c0'), { w: c0Rect.w, h: c0Rect.h });
    const p1 = col0.placements.get('p1')!;
    const p2 = col0.placements.get('p2')!;
    expect(p1.h).toBe(400);
    expect(p2.h).toBe(400);
    expect(p1.h + p2.h).toBe(800);

    const col1 = layoutOf(store, asNodeId('c1'), { w: c1Rect.w, h: c1Rect.h });
    const p3 = col1.placements.get('p3')!;
    const p4 = col1.placements.get('p4')!;
    expect(p3.h).toBe(400);
    expect(p4.h).toBe(400);
  });

  it('fills every cell of a grid split', () => {
    const store = seeded();

    store.split(asNodeId('p1'), {
      direction: 'grid',
      into: 4,
      cols: 2,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    const { placements } = layoutOf(store, asNodeId('g'));
    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      const rect = placements.get(id)!;
      expect(rect.w).toBeGreaterThan(0);
      expect(rect.h).toBeGreaterThan(0);
    }
  });

  it('honors an explicit fill: false override rather than hardcoding fill on', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );

    store.split(asNodeId('p1'), {
      direction: 'x',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
      config: { fill: false },
    });

    const { placements } = layoutOf(store, asNodeId('g'));
    expect(placements.get('p1')!.w).toBe(0);
    expect(placements.get('p2')!.w).toBe(0);
  });
});

describe('Store.unsplit', () => {
  const root = asNodeId('z');
  const pane = asNodeId('p1');
  const wrapper = asNodeId('g');
  const first = asNodeId('p2');
  const second = asNodeId('p3');

  function slotted(pinned: boolean) {
    const store = new Store({ throttle: { notifyMs: 250 } });
    const root = asNodeId('root');
    const group = asNodeId('group');
    const survivor = asNodeId('survivor');
    const cell = { col: 2, row: 1 };
    store.registerNode(createNode({ id: root, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: root,
        placement: { cell },
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: asNodeId('peer'), parentId: root }));
    store.registerNode(createNode({ id: survivor, parentId: group }));
    store.setPinned(survivor, 0);
    if (pinned) store.setPinned(group, 0);
    store.flushNow();
    return { store, root, group, survivor, cell };
  }

  it('restores a pinned group slot before a listener removes the survivor', () => {
    const { store, root, group, survivor, cell } = slotted(true);
    const restored: unknown[] = [];
    store.events.on('node.moved', ({ id }) => {
      if (id !== survivor) return;
      restored.push({
        first: store.truth.getContainerView(root)?.childOrder[0],
        cell: store.truth.getNode(survivor)?.membership?.placement.cell,
        pinned: store.truth.getPinnedIndex(survivor),
      });
      store.unregisterNode(survivor);
    });
    store.unsplit(group);
    expect(restored).toEqual([{ first: survivor, cell, pinned: 0 }]);
    expect(store.truth.getContainerView(root)?.childOrder).toEqual(['peer']);
    store.flushNow();
    expect(store.getContainerView(root)?.childOrder).toEqual(['peer']);
    expect(store.getNode(survivor)).toBeUndefined();
  });

  it('clears the survivor’s inner pin when its inherited slot is unpinned', () => {
    const { store, group, survivor } = slotted(false);
    store.unsplit(group);
    expect(store.truth.getPinnedIndex(survivor)).toBeNull();
  });

  it('publishes only the completed inherited slot when a move observer flushes', () => {
    const { store, root, group, survivor, cell } = slotted(false);
    const published = vi.fn();
    store.subscribe(() => {
      published(
        store.getNode(group),
        store.getParent(survivor)?.id,
        store.getNode(survivor)?.membership?.placement.cell,
      );
    });
    store.events.on('node.moved', ({ id }) => {
      if (id === survivor) store.flushNow();
    });
    store.unsplit(group);
    expect(published).toHaveBeenCalled();
    for (const args of published.mock.calls) expect(args).toEqual([undefined, root, cell]);
  });

  it('leaves a pane that a begin listener docks in another container', () => {
    const store = seeded();
    const root = asNodeId('z');
    const group = asNodeId('g');
    const pane = asNodeId('p1');
    const docked = asNodeId('p2');
    const dock = asNodeId('dock');
    store.registerNode(createNode({ id: dock, container: { strategyId: 'strip', config: {} } }));
    store.split(pane, { direction: 'y', groupId: group, newIds: [docked] });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'unsplit') store.moveNode(docked, dock);
    });

    store.unsplit(group);

    expect(store.truth.getNode(group)).toBeUndefined();
    expect(store.getContainerView(root)?.childOrder).toEqual([pane]);
    expect(store.getContainerView(dock)?.childOrder).toEqual([docked]);
    expect(store.truth.getNode(docked)?.membership?.parentId).toBe(dock);
  });

  it('moves children up to the group index in order, then removes the group', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.split(asNodeId('p1'), {
      direction: 'y',
      into: 3,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3')],
    });

    store.unsplit(asNodeId('g'));

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'p1', 'p2', 'p3', 'b']);
    expect(store.getNode(asNodeId('g'))).toBeUndefined();
  });

  it('round-trips with split', () => {
    const store = seeded();
    const before = store.getContainerView(asNodeId('z'))?.childOrder;
    const beforeSnapshot = serialize(store);

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    store.unregisterNode(asNodeId('p2'));
    store.unsplit(asNodeId('g'));

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(before);
    expect(serialize(store)).toEqual(beforeSnapshot);
  });

  it('returns the group placement to a sole surviving child', () => {
    const store = seeded();
    store.patchPlacement(asNodeId('p1'), { size: { w: 300 } });
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    store.unregisterNode(asNodeId('p2'));

    store.unsplit(asNodeId('g'));

    expect(store.getPlacement(asNodeId('p1'))).toMatchObject({ size: { w: 300 } });
  });

  it('replaces the survivor’s inner placement with the group’s outer slot', () => {
    const s = seeded();
    s.updateContainerConfig(root, { overflowMode: 'scroll' });
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    s.unregisterNode(first);
    s.patchPlacement(wrapper, { size: { w: 240 } });
    s.patchPlacement(pane, { sticky: true, size: { h: 120 } });
    const landed = vi.fn();
    s.events.on('node.moved', ({ id, toParentId }) => {
      if (id === pane && toParentId === root) landed(s.getPlacement(pane));
    });
    s.unsplit(wrapper);
    expect(landed).toHaveBeenCalledWith({ size: { w: 240 } });
    expect(s.getPlacement(pane)).toEqual({ size: { w: 240 } });
  });

  it.each([undefined, 'dropped'] as const)(
    'keeps a selection made by a move listener when stack show is %s',
    (show) => {
      const s = seeded();
      s.setStrategy(root, 'stack');
      s.showNode(pane);
      s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
      s.unregisterNode(first);
      s.registerNode(createNode({ id: second, parentId: root }));
      s.showNode(second);
      s.updateContainerConfig(root, { activeId: wrapper, zoom: wrapper, show });
      const selection = vi.fn();
      s.events.on('node.moved', ({ id, toParentId }) => {
        if (id !== pane || toParentId !== root) return;
        selection(s.truth.getNode(root)?.container?.config);
        s.setActiveChild(root, second);
        s.updateContainerConfig(root, { zoom: undefined });
      });
      s.unsplit(wrapper);
      expect(selection).toHaveBeenCalledWith(
        expect.objectContaining({ activeId: pane, zoom: pane }),
      );
      expect(s.getContainerView(root)?.config).toMatchObject({ activeId: second });
      expect(s.getContainerView(root)?.config).not.toHaveProperty('zoom');
    },
  );

  it.each([1, 2])('reports all %s promoted arrivals to the destination strategy', (count) => {
    const s = seeded();
    s.showNode(pane);
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    if (count === 1) s.unregisterNode(first);
    const land = vi.fn<NonNullable<LayoutStrategy<undefined>['land']>>();
    const strategy = {
      ...stripStrategy,
      initialState: () => undefined,
      land,
    };
    const host = new ContainerHost(s, root, new Map([['strip', strategy as never]]));
    try {
      host.setViewport({ w: 300, h: 200 });
      s.unsplit(wrapper);
      expect(land).toHaveBeenCalledOnce();
      const arrival = land.mock.calls[0]?.[0];
      expect(arrival?.ids).toEqual(count === 1 ? [pane] : [pane, first]);
      expect(arrival?.promotedId).toBe(count === 1 ? pane : undefined);
    } finally {
      host.destroy();
    }
  });

  it('places promoted children in the dissolved group’s free pinned slot', () => {
    const s = seeded();
    const neighbor = asNodeId('neighbor');
    const pinned = asNodeId('pinned');
    const tail = asNodeId('tail');
    for (const id of [neighbor, pinned, tail]) s.registerNode(createNode({ id, parentId: root }));
    s.setPinned(pane, 0);
    s.setPinned(pinned, 2);
    s.split(pane, { direction: 'y', groupId: wrapper, newIds: [first] });
    expect(s.getContainerView(root)?.childOrder).toEqual([wrapper, neighbor, pinned, tail]);
    const moved = vi.fn();
    s.events.on('node.moved', ({ id, toIndex }) => moved(id, toIndex));
    s.unsplit(wrapper);
    expect(s.getContainerView(root)?.childOrder).toEqual([pane, first, pinned, neighbor, tail]);
    expect(s.getPinnedIndex(pinned)).toBe(2);
    expect(moved.mock.calls).toEqual([
      [pane, 0],
      [first, 1],
    ]);
  });

  it('returns a transferred pin to a sole surviving child', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x' } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.setPinned(asNodeId('p1'), 0);
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    store.unregisterNode(asNodeId('p2'));

    store.unsplit(asNodeId('g'));

    expect(store.getPinnedIndex(asNodeId('p1'))).toBe(0);
  });

  it('drops the group placement when several children survive', () => {
    const store = seeded();
    store.patchPlacement(asNodeId('p1'), { size: { w: 300 } });
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    store.unsplit(asNodeId('g'));

    // One slot's size cannot describe two siblings; picking one would be arbitrary.
    expect(store.getPlacement(asNodeId('p1')).size).toBeUndefined();
    expect(store.getPlacement(asNodeId('p2')).size).toBeUndefined();
  });

  it('throws when the target has no container', () => {
    const store = seeded();
    expect(() => store.unsplit(asNodeId('p1'))).toThrow(/container/);
  });

  it('throws when the target has no parent', () => {
    const store = seeded();
    expect(() => store.unsplit(asNodeId('z'))).toThrow(/membership|parent/);
  });

  it('emits one transaction pair', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    let pairs = 0;
    store.events.on('transaction.end', () => {
      pairs += 1;
    });

    store.unsplit(asNodeId('g'));

    expect(pairs).toBe(1);
  });

  it('refuses when the group is locked against destroy', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    store.setLock(asNodeId('g'), { destroy: true });

    expect(() => store.unsplit(asNodeId('g'))).toThrow();
    expect(store.getNode(asNodeId('g'))).toBeDefined();
  });

  it('force overrides the lock', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });
    store.setLock(asNodeId('g'), { destroy: true });

    store.unsplit(asNodeId('g'), { force: true });

    expect(store.getNode(asNodeId('g'))).toBeUndefined();
  });

  /** zone `z` › autoUnsplit strip `g` (from `splitInto`) › `p1`, `p2`; `b` after it. */
  function autoGroup(): Store {
    const store = seeded();
    for (const p of ['p2', 'b']) {
      store.registerNode(
        createNode({ kind: 'panel', focus: true, id: asNodeId(p), parentId: asNodeId('z') }),
      );
    }
    store.splitInto(asNodeId('p2'), asNodeId('p1'), { id: asNodeId('g'), axis: 'y', edge: 'end' });
    return store;
  }

  it('dissolves an autoUnsplit group with two children', () => {
    const store = autoGroup();
    store.patchPlacement(asNodeId('g'), { size: { w: 300 } });
    store.unsplit(asNodeId('g'));
    expect(store.getNode(asNodeId('g'))).toBeUndefined();
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2', 'b']);
    // Several survivors: the group's placement belongs to neither.
    expect(store.getPlacement(asNodeId('p2')).size).toBeUndefined();
  });

  it('dissolves an autoPrune group with two children', () => {
    const store = autoGroup();
    store.setAutoUnsplit(asNodeId('g'), false);
    store.setAutoPrune(asNodeId('g'), true);
    store.unsplit(asNodeId('g'));
    expect(store.getNode(asNodeId('g'))).toBeUndefined();
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2', 'b']);
  });
});

describe('Store.split — locks', () => {
  it('refuses when the target is locked against move', () => {
    const store = seeded();
    store.setLock(asNodeId('p1'), { move: true });

    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'y',
        groupId: asNodeId('g'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow();
    expect(store.getNode(asNodeId('g'))).toBeUndefined();
  });

  it('refuses when the parent is locked against arrange', () => {
    const store = seeded();
    store.setLock(asNodeId('z'), { arrange: true });

    expect(() =>
      store.split(asNodeId('p1'), {
        direction: 'y',
        groupId: asNodeId('g'),
        newIds: [asNodeId('p2')],
      }),
    ).toThrow();
  });

  it('refuses a flatten when the parent is locked against arrange', () => {
    const store = seeded();
    store.setLock(asNodeId('z'), { arrange: true });

    expect(() =>
      store.split(asNodeId('p1'), { direction: 'x', newIds: [asNodeId('p2')] }),
    ).toThrow();
  });

  it('force overrides every axis', () => {
    const store = seeded();
    store.setLock(asNodeId('p1'), { move: true });
    store.setLock(asNodeId('z'), { arrange: true, dragOut: true });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
      force: true,
    });

    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2']);
  });

  it('does not refuse when the new group is registered under a parent locked against accept', () => {
    const store = seeded();
    store.setLock(asNodeId('z'), { accept: true });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2']);
  });

  // registerNode never checks 'accept', so the case above passes either way.
  // This is the real proof: applyWrap's patchPlacement checks 'resize', which is not in split's own list.
  it('forces its own steps, so an axis outside the contract does not refuse', () => {
    const store = seeded();
    store.setLock(asNodeId('p1'), { resize: true });

    store.split(asNodeId('p1'), {
      direction: 'y',
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2')],
    });

    expect(store.getContainerView(asNodeId('g'))?.childOrder).toEqual(['p1', 'p2']);
    expect(store.getPlacement(asNodeId('p1')).size).toBeUndefined();
  });

  it('leaves unrelated locks standing for the strategy hooks a split and an unsplit run', () => {
    const store = seeded();
    const [zone, pane, sibling, group] = ['z', 'p1', 'locked', 'g'].map(asNodeId) as [
      NodeId,
      NodeId,
      NodeId,
      NodeId,
    ];
    store.registerNode(createNode({ id: sibling, parentId: zone, lock: { resize: true } }));
    store.showNode(pane);
    store.showNode(sibling);
    const refused: string[] = [];
    const resizeSibling = (hook: string) => {
      try {
        store.patchPlacement(sibling, { size: { w: 50 } });
      } catch (error) {
        refused.push(`${hook}: ${(error as { code?: string }).code}`);
      }
    };
    const strategy: LayoutStrategy<unknown, string> = {
      ...(stripStrategy as unknown as LayoutStrategy<unknown, string>),
      depart(_id, state) {
        resizeSibling('depart');
        return state;
      },
      land({ state }) {
        resizeSibling('land');
        return state;
      },
    };
    const host = new ContainerHost(store, zone, new Map([['strip', strategy as never]]));
    store.setContainerState(zone, {});

    store.split(pane, { direction: 'y', groupId: group, newIds: [asNodeId('p2')] });
    expect(refused).toContain('depart: locked');
    refused.length = 0;
    store.unsplit(group);
    expect(refused).toContain('land: locked');
    expect(store.truth.getPlacement(sibling)).not.toHaveProperty('size');
    host.destroy();
  });
});

describe('Store.split — persistence and undo', () => {
  it('round-trips a split tree through serialize/deserialize', () => {
    const store = seeded();
    store.split(asNodeId('p1'), {
      direction: 'both',
      into: [2, 2],
      groupIds: [asNodeId('g'), asNodeId('c0'), asNodeId('c1')],
      newIds: [asNodeId('p2'), asNodeId('p3'), asNodeId('p4')],
    });

    const snap = serialize(store);
    const revived = deserialize(snap);

    expect(revived.getContainerView(asNodeId('c0'))?.childOrder).toEqual(['p1', 'p2']);
    expect(revived.getContainerView(asNodeId('c1'))?.childOrder).toEqual(['p3', 'p4']);
  });

  it('undoes a split in one step when history brackets the transaction pair', () => {
    const store = seeded();
    const history = new HistoryController<SerializedStore>();
    history.push(serialize(store));
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(serialize(store)));

    store.split(asNodeId('p1'), {
      direction: 'y',
      into: 3,
      groupId: asNodeId('g'),
      newIds: [asNodeId('p2'), asNodeId('p3')],
    });

    const previous = history.undo();
    expect(previous).toBeDefined();
    if (previous) store.withLocksSuspended(() => deserialize(store, previous));

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1']);
    expect(store.getNode(asNodeId('g'))).toBeUndefined();
  });
});
