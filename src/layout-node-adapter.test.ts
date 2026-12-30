import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { pageStrategy } from './layout/page.js';
import { stripStrategy } from './layout/strip/index.js';
import {
  childToLayoutItem,
  getLayoutNodes,
  layoutContextOf,
  layoutRow,
  limitHints,
  nodeToLayoutItem,
  nodeToLayoutNode,
} from './layout-node-adapter.js';
import { asNodeId, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';

function withPin(node: ReturnType<typeof createNode>, pinned: boolean) {
  const membership = node.membership!;
  return { ...node, membership: { ...membership, placement: { ...membership.placement, pinned } } };
}

describe('nodeToLayoutItem', () => {
  it('converts hints', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      hints: { minSize: { w: 10, h: 20 }, preferredSize: { w: 100, h: 200 } },
    });
    const item = nodeToLayoutItem(n);
    expect(item.id).toBe('p');
    expect(item.hints).toEqual({
      minSize: { w: 10, h: 20 },
      preferredSize: { w: 100, h: 200 },
    });
  });

  it('projects the whole placement bag into placement and node.meta into meta', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      placement: { column: 'left' },
      meta: { title: 'Files' },
    });
    const item = nodeToLayoutItem(withPin(n, true));
    expect(item.placement).toEqual({ pinned: true, column: 'left' });
    expect(item.meta).toEqual({ title: 'Files' });
    expect(item.meta).not.toBe(n.meta);
  });

  it('omits placement and meta when the node has neither', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
    });
    const item = nodeToLayoutItem(n);
    expect(item.placement).toBeUndefined();
    expect(item.meta).toBeUndefined();
  });

  it('propagates hints.maxSize', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      hints: { minSize: { w: 10, h: 10 }, maxSize: { w: 200, h: 300 } },
    });
    const item = nodeToLayoutItem(n);
    expect(item.hints?.maxSize).toEqual({ w: 200, h: 300 });
  });

  it('propagates hints.aspect', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      hints: { aspect: 1.5 },
    });
    expect(nodeToLayoutItem(n).hints).toEqual({ aspect: 1.5 });
  });

  it('surfaces placement.size as item.placement.size', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      placement: { size: { h: 180 } },
    });
    const item = nodeToLayoutItem(withPin(n, true));
    expect(item.placement).toEqual({ pinned: true, size: { h: 180 } });
  });

  it('omits placement when the bag is empty', () => {
    const n = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
    });
    expect(nodeToLayoutItem(n).placement).toBeUndefined();
  });
});

describe('nodeToLayoutNode', () => {
  it('copies all fields including isContainer', () => {
    const recursive = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
      meta: { title: 't' },
      hints: { maxSize: { w: 100, h: 60 }, aspect: 2 },
      container: { strategyId: 'stack', config: {} },
    });
    const ln = nodeToLayoutNode(withPin(recursive, true));
    expect(ln.id).toBe('p');
    expect(ln.kind).toBe('panel');
    expect(ln.hints.maxSize).toEqual({ w: 100, h: 60 });
    expect(ln.hints.aspect).toBe(2);
    expect(ln.meta).toEqual({ title: 't' });
    expect(ln.placement).toEqual({ pinned: true });
    expect(ln.isContainer).toBe(true);
  });

  it('isContainer false for leaf panels', () => {
    const leaf = createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p'),
      parentId: asNodeId('z'),
    });
    expect(nodeToLayoutNode(leaf).isContainer).toBe(false);
  });
});

describe('getLayoutNodes', () => {
  it('returns visible children in childOrder order, excludes hidden', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('c'),
        parentId: asNodeId('z'),
      }),
    );
    s.showNode(asNodeId('a'));
    s.showNode(asNodeId('b'));
    s.showNode(asNodeId('c'));
    s.hideNode(asNodeId('b'));
    const ln = getLayoutNodes(s.published, asNodeId('z'));
    expect(ln.map((n) => n.id)).toEqual(['a', 'c']);
  });

  it('excludes a child that was registered and never shown', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('a'), parentId: asNodeId('z') }));
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('b'), parentId: asNodeId('z') }));
    s.showNode(asNodeId('b'));
    expect(getLayoutNodes(s.published, asNodeId('z')).map((n) => n.id)).toEqual(['b']);
  });
});

describe('layout-node-adapter — activity passthrough', () => {
  it('nodeToLayoutNode populates activity (defaults to {})', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    const before = nodeToLayoutNode(store.getNode(asNodeId('p'))!);
    expect(before.activity).toEqual({});

    store.patchActivity(asNodeId('p'), { busy: true, lastAt: 42 });
    const after = nodeToLayoutNode(store.getNode(asNodeId('p'))!);
    expect(after.activity).toEqual({ busy: true, lastAt: 42 });
  });

  it('runStrategyForContainer exposes activity to LayoutNodes (via getLayoutNodes)', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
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
        id: asNodeId('p2'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('p1'));
    store.showNode(asNodeId('p2'));
    store.patchActivity(asNodeId('p2'), { lastAt: 100 });
    const nodes = getLayoutNodes(store.published, asNodeId('z'));
    expect(nodes.map((n) => n.activity)).toEqual([{}, { lastAt: 100 }]);
  });
});

describe('runStrategyForContainer', () => {
  it('runs stripStrategy on a container, returns NodeId-keyed placements', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'y', fill: true, defaultItemSize: 50 } },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    s.showNode(asNodeId('a'));
    s.showNode(asNodeId('b'));
    const initial = stripStrategy.initialState
      ? stripStrategy.initialState([{ id: 'a' }, { id: 'b' }])
      : undefined;
    const result = runStrategyForContainer(
      s,
      asNodeId('z'),
      { w: 200, h: 200 },
      stripStrategy,
      initial as never,
    );
    expect(result.placements.size).toBeGreaterThan(0);
    expect(result.placements.has(asNodeId('a'))).toBe(true);
    expect(result.placements.has(asNodeId('b'))).toBe(true);
  });

  it('uses the headless parent registry for later child and limit projections', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const group = asNodeId('group');
    const child = asNodeId('child');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({ id: group, parentId: parent, container: { strategyId: 'alias', config: {} } }),
    );
    store.registerNode(
      createNode({ id: child, parentId: group, hints: { minSize: { w: 80, h: 0 } } }),
    );
    store.showNode(group);
    store.showNode(child);
    const registry = new Map([['alias', stripStrategy]]);
    runStrategyForContainer(
      store,
      parent,
      { w: 300, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      registry,
    );
    const node = store.published.getNode(group)!;
    expect(childToLayoutItem(store.published, node).hints?.minSize?.w).toBe(80);
    expect(limitHints(store.published, node)?.minSize?.w).toBe(80);

    const mounted = new ContainerHost(
      store,
      parent,
      new Map([
        ['strip', stripStrategy],
        ['alias', { ...stripStrategy, limits: () => ({ min: { w: 96 } }) }],
      ]),
    );
    expect(childToLayoutItem(store.published, node).hints?.minSize?.w).toBe(96);
    expect(limitHints(store.published, node)?.minSize?.w).toBe(96);
    mounted.destroy();
  });

  it('gives a child that was registered and never shown no room and no seam', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'x', fill: true, resizable: true } },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        id: asNodeId('side'),
        parentId: asNodeId('z'),
        placement: { size: { w: 80 } },
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('main'), parentId: asNodeId('z') }));
    s.showNode(asNodeId('main'));
    const result = runStrategyForContainer(
      s,
      asNodeId('z'),
      { w: 200, h: 100 },
      stripStrategy,
      undefined as never,
    );
    expect([...result.placements.keys()]).toEqual(['main']);
    expect(result.placements.get(asNodeId('main'))).toMatchObject({ x: 0, w: 200 });
    expect(result.affordances).toEqual([]);
  });
});

describe('a nested strip under a flowed pager', () => {
  const [outer, nest, a, b] = ['outer', 'nest', 'a', 'b'].map(asNodeId) as [
    NodeId,
    NodeId,
    NodeId,
    NodeId,
  ];
  const strategies = new Map([
    ['strip', stripStrategy as never],
    ['paged', pageStrategy(stripStrategy) as never],
  ]);
  const lockedSeam = (strategyId: string, config: object, locked?: NodeId) => {
    const s = new Store();
    s.registerNode(createNode({ id: outer, container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ id: nest, parentId: outer, container: { strategyId, config } }));
    s.showNode(nest);
    for (const id of [a, b]) {
      s.registerNode(createNode({ id, parentId: nest }));
      s.showNode(id);
    }
    if (locked) s.setLock(locked, { resize: true });
    const host = new ContainerHost(s, outer, strategies);
    const { items } = layoutRow(s.truth, outer, layoutContextOf(s, s.truth.getNode(outer)!));
    host.destroy();
    return items[0]?.lock?.resize === true;
  };

  it.each([
    { inner: { maxItems: 1 }, by: 'capacity' },
    { inner: { zoom: 'a' }, by: 'zoom' },
  ])('holds the outer seam for a lock on any page split by $by', ({ inner }) => {
    const flowed = { mode: 'flowed', inner };
    expect(lockedSeam('paged', flowed)).toBe(false);
    expect(lockedSeam('paged', flowed, a)).toBe(true);
    expect(lockedSeam('paged', flowed, b)).toBe(true);
    // Without pages, the child left out has no slot a resize could reach.
    expect(lockedSeam('strip', inner, a)).toBe(true);
    expect(lockedSeam('strip', inner, b)).toBe(false);
  });
});
