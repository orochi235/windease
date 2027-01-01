import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { desktopStrategy } from '../layout/desktop/index.js';
import { floatingStrategy } from '../layout/floating.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import { stripStrategy } from '../layout/strip/index.js';
import { tilt, warp } from '../layout/warp.js';
import type { AnyLayoutStrategy, LayoutStrategy, Rect } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { cycleOrder, resolveNavigation } from './resolve.js';
import { noteHeadlessStrategy } from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

/** a b across the top, c bottom-left. */
function grid(store = new Store()): { store: Store; geometry: GeometrySource } {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: id('z') }),
  );
  store.showNode(id('z'));
  for (const c of ['a', 'b', 'c']) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    store.showNode(id(c));
  }
  const map: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 110, y: 0, z: 0, w: 100, h: 100 },
    c: { x: 0, y: 110, z: 0, w: 100, h: 100 },
  };
  return { store, geometry: { rectOf: (nid) => map[nid] ?? null } };
}

describe('resolveNavigation — directional', () => {
  it.each(['first', 'last'] as const)(
    'rejects a still published hidden source for %s',
    (intent) => {
      const { store, geometry } = grid(
        new Store({
          throttle: { notifyMs: 100, dwell: { lifecycle: 100 } },
          clock: new FakeClock(),
        }),
      );
      store.flushNow();
      store.hideNode(id('b'));
      expect(resolveNavigation({ store, geometry, intent, from: id('b') })).toBeNull();
    },
  );

  it('excludes inactive stack tabs whose old measurements survive', () => {
    const { store, geometry } = grid();
    store.setStrategy(id('z'), 'stack');
    store.setActiveChild(id('z'), id('b'));
    expect(cycleOrder(store, geometry)).toEqual([id('b')]);
  });

  it.each(['destroyed', 'hidden'])(
    'skips a %s pane whose last geometry is still published',
    (reason) => {
      const { store, geometry } = grid(
        new Store({
          throttle: { notifyMs: 100, dwell: { lifecycle: 100 } },
          clock: new FakeClock(),
        }),
      );
      store.flushNow();
      if (reason === 'hidden') store.hideNode(id('b'));
      else store.unregisterNode(id('b'));
      expect(store.getNode(id('b'))?.lifecycle.state).toBe('visible');
      expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBeNull();
      expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('c'));
      expect(resolveNavigation({ store, from: id('a'), intent: 'cycleNext', geometry })).toBe(
        id('c'),
      );
    },
  );

  it('right moves to the neighbor in that half-plane', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it.each(['plain', 'assigned', 'flowed', 'desktop', 'floating', 'warped'] as const)(
    'honors hidden navigation slots in a %s strategy',
    (wrapper) => {
      const { store, geometry } = grid();
      const root = id('z');
      store.hideNode(id('b'));
      const strategy: LayoutStrategy = {
        ...stripStrategy,
        navigate: ({ hidden }) =>
          hidden?.some((slot) => slot.id === 'b' && slot.before === 1) ? null : 'c',
      };
      const variants = {
        plain: strategy,
        assigned: pageStrategy(strategy),
        flowed: pageStrategy(strategy),
        desktop: desktopStrategy(strategy),
        floating: floatingStrategy(strategy),
        warped: warp(strategy, [tilt({ tilt: 1 })]),
      };
      if (wrapper === 'flowed') store.updateContainerConfig(root, { mode: 'flowed' });
      if (wrapper === 'desktop') {
        for (const pane of ['a', 'b', 'c']) store.patchPlacement(id(pane), { icon: true });
      }
      const strategies = new Map<string, AnyLayoutStrategy>([['grid', variants[wrapper]]]);
      const host = new ContainerHost(store, root, strategies);
      try {
        host.setViewport({ w: 300, h: 300 });
        expect(
          resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies }),
        ).toBeNull();
      } finally {
        host.destroy();
      }
    },
  );

  it('passes content measurements from the attached host to strategy navigation', () => {
    const { store } = grid();
    const a = id('a');
    const b = id('b');
    const c = id('c');
    const root = id('z');
    store.setStrategy(root, 'cards');
    store.setHints(b, { sizing: { w: 'content' } });
    const wide = (items: Parameters<LayoutStrategy['layout']>[0]['items']) =>
      (items.find(({ id }) => id === b)?.natural?.w ?? 0) >= 150;
    const strategy: LayoutStrategy = {
      name: 'cards',
      layout: ({ items }) => ({
        placements: new Map([
          [a, { x: 0, y: 0, z: 0, w: 100, h: 100 }],
          [b, { x: wide(items) ? 0 : 120, y: wide(items) ? 120 : 0, z: 0, w: 100, h: 100 }],
          [c, { x: 120, y: wide(items) ? 0 : 120, z: 0, w: 100, h: 100 }],
        ]),
        affordances: [],
      }),
      navigate: ({ items }) => (wide(items) ? c : b),
    };
    const strategies = new Map([['cards', strategy]]);
    const host = new ContainerHost(store, root, strategies);
    host.setViewport({ w: 300, h: 300 });
    host.setNaturalSize(b, { w: 180, h: 80 });
    try {
      const geometry = { rectOf: (id: NodeId) => host.layout().placements.get(id) ?? null };
      expect(geometry.rectOf(b)?.y).toBe(120);
      expect(resolveNavigation({ store, from: a, intent: 'right', geometry, strategies })).toBe(c);
    } finally {
      host.destroy();
    }
  });

  it('validates a supplied stack strategy’s answer with the same strategy', () => {
    const { store, geometry } = grid();
    store.setStrategy(id('z'), 'stack');
    const strategy: LayoutStrategy = {
      name: 'two visible tabs',
      layout: () => ({ placements: new Map(), affordances: [] }),
      navigate: () => 'b',
    };
    const strategies = new Map([['stack', strategy]]);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('honors a recorded headless strategy’s refusal before looking at geometry', () => {
    const { store, geometry } = grid();
    store.setStrategy(id('z'), 'canvas');
    const strategy = { ...stripStrategy, navigate: () => null };
    runStrategyForContainer(store, id('z'), { w: 300, h: 100 }, strategy, undefined);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBeNull();
  });

  it('keeps a newly drawn strategy out of the still-published arrangement', () => {
    const store = new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    const { geometry } = grid(store);
    store.flushNow();
    store.setStrategy(id('z'), 'canvas');
    noteHeadlessStrategy(
      store,
      store.truth.getNode(id('z'))!,
      { ...stripStrategy, navigate: () => null },
      {
        viewport: { w: 300, h: 100 },
        state: undefined,
        storedState: undefined,
        natural: undefined,
        includeChild: undefined,
        pointer: undefined,
        drag: undefined,
      },
    );
    expect(store.published.getNode(id('z'))?.container?.strategyId).toBe('grid');
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it.each([false, true])(
    'uses the supplied view registry in either mount order (%s)',
    (reverse) => {
      const { store, geometry } = grid();
      const accepting = new Map([['grid', { ...stripStrategy, navigate: () => 'b' }]]);
      const refusing = new Map([['grid', { ...stripStrategy, navigate: () => null }]]);
      const hosts = (reverse ? [refusing, accepting] : [accepting, refusing]).map(
        (strategies) =>
          new ContainerHost(store, id('z'), strategies, {
            includeChild: (node) =>
              node.id !== 'c' && (strategies === accepting || node.id !== 'b'),
          }),
      );
      try {
        const input = { store, from: id('a'), intent: 'right', geometry } as const;
        expect(resolveNavigation({ ...input, strategies: accepting })).toBe(id('b'));
        expect(resolveNavigation({ ...input, strategies: refusing })).toBeNull();
        expect(
          resolveNavigation({ ...input, strategies: refusing, sourceHost: hosts[reverse ? 1 : 0] }),
        ).toBe(id('b'));
      } finally {
        for (const host of hosts) host.destroy();
      }
    },
  );

  it('passes the headless renderer’s child filter and content measurements to navigation', () => {
    const { store, geometry } = grid();
    store.setStrategy(id('z'), 'canvas');
    store.updateContainerConfig(id('z'), { fill: true });
    store.setHints(id('b'), { sizing: { w: 'content' } });
    const strategy: typeof stripStrategy = {
      ...stripStrategy,
      navigate: ({ items }) =>
        items.some((item) => item.id === 'c') ||
        items.find((item) => item.id === 'b')?.natural?.w !== 80
          ? null
          : 'b',
    };
    runStrategyForContainer(
      store,
      id('z'),
      { w: 300, h: 100 },
      strategy,
      undefined,
      undefined,
      new Map([['b', { w: 80, h: 60 }]]),
      undefined,
      undefined,
      (node) => node.id !== 'c',
    );
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('falls back to geometry when an attached navigation filter throws', () => {
    const { store, geometry } = grid();
    const strategy: LayoutStrategy = {
      name: 'throwing filter',
      layout: () => ({ placements: new Map(), affordances: [] }),
      navigate: () => null,
    };
    const host = new ContainerHost(store, id('z'), new Map([['grid', strategy]]), {
      includeChild: () => {
        throw new Error('missing application record');
      },
    });
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
    host.destroy();
  });

  it('charges less for cross-axis drift than forward travel', () => {
    const { store } = grid();
    const geometry: GeometrySource = {
      rectOf: (node) => {
        if (node === 'a') return { x: 0, y: 0, z: 0, w: 20, h: 20 };
        if (node === 'b') return { x: 60, y: 30, z: 0, w: 20, h: 20 };
        if (node === 'c') return { x: 110, y: 0, z: 0, w: 20, h: 20 };
        return null;
      },
    };
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBe(id('b'));
  });

  it('down moves to the node below', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'down', geometry })).toBe(id('c'));
  });

  it('returns null rather than wrapping', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('b'), intent: 'right', geometry })).toBeNull();
  });

  it('prefers the nearer candidate on the primary axis', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'up', geometry })).toBe(id('a'));
  });
});

describe('resolveNavigation — ordinal and cycle', () => {
  it('uses root order for sibling navigation between standalone panes', () => {
    const store = new Store();
    for (const root of ['first', 'second']) {
      store.registerNode(createNode({ kind: 'panel', focus: true, id: id(root) }));
      store.showNode(id(root));
    }
    const geometry = { rectOf: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) };
    expect(resolveNavigation({ store, from: id('first'), intent: 'next', geometry })).toBe(
      id('second'),
    );
    expect(resolveNavigation({ store, from: id('second'), intent: 'first', geometry })).toBe(
      id('first'),
    );
  });

  it('breaks spatial ties in registration order after linked publication', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 100 }, clock });
    for (const root of ['source', 'destination']) {
      store.registerNode(
        createNode({ kind: 'zone', id: id(root), container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id(root));
    }
    store.flushNow();
    // The destination's earlier group publishes b before a even though a registered first.
    store.setMeta(id('destination'), { title: 'Changed before either registration' });
    clock.advance(1);
    store.registerNode(createNode({ id: id('a'), parentId: id('source'), focus: true }));
    store.registerNode(createNode({ id: id('b'), parentId: id('destination'), focus: true }));
    store.showNode(id('a'));
    store.showNode(id('b'));
    store.flushNow();
    expect([...store.nodes.keys()].filter((key) => key === 'a' || key === 'b')).toEqual(['b', 'a']);

    const geometry = { rectOf: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) };
    expect(cycleOrder(store, geometry)).toEqual(['a', 'b']);
  });

  it('next moves to the following sibling', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('b'));
  });

  it('steps away from a focused pane that its layout now withholds', () => {
    const { store, geometry } = grid();
    store.focusNode(id('b'));
    const paged = {
      ...geometry,
      isPlaced: (nodeId: NodeId) => (nodeId === id('b') ? false : undefined),
    };
    expect(resolveNavigation({ store, from: id('b'), intent: 'next', geometry: paged })).toBe(
      id('c'),
    );
    expect(resolveNavigation({ store, from: id('b'), intent: 'prev', geometry: paged })).toBe(
      id('a'),
    );
  });

  it('selects a reachable recursive pane for ordinal sibling navigation', () => {
    const { store, geometry } = grid();
    store.ensureContainer(id('b'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), parentId: id('b'), focus: true }));
    store.showNode(id('child'));
    store.reorderInParent(id('b'), 2);
    const nested = {
      rectOf: (nodeId: NodeId) =>
        nodeId === id('child') ? geometry.rectOf(id('b')) : geometry.rectOf(nodeId),
    };
    expect(resolveNavigation({ store, from: id('c'), intent: 'next', geometry: nested })).toBe(
      id('b'),
    );
    expect(resolveNavigation({ store, from: id('a'), intent: 'last', geometry: nested })).toBe(
      id('b'),
    );
    expect(cycleOrder(store, nested)).toContain(id('child'));
    expect(cycleOrder(store, nested)).not.toContain(id('b'));
  });

  it('rejects an override to stale child geometry under a zero-width pane', () => {
    const { store, geometry } = grid(new Store({ navigationPolicy: () => id('child') }));
    store.ensureContainer(id('b'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), parentId: id('b'), focus: true }));
    store.showNode(id('child'));
    const nested = {
      rectOf(nodeId: NodeId) {
        if (nodeId === id('child')) return geometry.rectOf(id('b'));
        if (nodeId === id('b')) return { ...geometry.rectOf(id('b'))!, w: 0 };
        return geometry.rectOf(nodeId);
      },
    };
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry: nested }),
    ).toBeNull();
  });

  it('walks the order still presented during a throttled reorder', () => {
    const { store, geometry } = grid(
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    store.flushNow();
    store.reorderInParent(id('b'), 2);
    expect(resolveNavigation({ store, from: id('a'), intent: 'cycleNext', geometry })).toBe(
      id('b'),
    );
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('b'));
    store.flushNow();
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('c'));
  });

  it('skips a published next pane already moved into a different open root', () => {
    const { store, geometry } = grid(
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    const destination = id('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(destination);
    store.flushNow();
    const seen: (NodeId | null)[] = [];
    store.events.on('node.moved', () => {
      seen.push(resolveNavigation({ store, from: id('a'), intent: 'next', geometry }));
    });

    store.moveNode(id('b'), destination);

    expect(store.getParent(id('b'))?.id).toBe(id('z'));
    expect(store.truth.getParent(id('b'))?.id).toBe(destination);
    expect(seen).toEqual([id('c')]);
  });

  it('next returns null at the end of the row', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'next', geometry })).toBeNull();
  });

  it('first and last jump to the ends', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('b'), intent: 'first', geometry })).toBe(id('a'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'last', geometry })).toBe(id('c'));
  });

  it('cycleNext wraps around the whole tree', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('c'), intent: 'cycleNext', geometry })).toBe(
      id('a'),
    );
  });

  it('cycles every pane backwards while each focus raises it', () => {
    const { store, geometry } = grid();
    store.updateContainerConfig(id('z'), { raise: 'focus' });
    store.focusNode(id('c'));
    const seen: NodeId[] = [];
    for (let i = 0; i < 3; i++) {
      const from = store.truth.focusedId!;
      const to = resolveNavigation({ store, from, intent: 'cyclePrev', geometry })!;
      seen.push(to);
      store.focusNode(to);
    }
    expect(seen).toEqual(['b', 'a', 'c']);
  });

  it('enters at the last pane when cycling backwards from outside the ring', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('z'), intent: 'cyclePrev', geometry })).toBe(
      id('c'),
    );
  });

  it('cyclePrev wraps backwards', () => {
    const { store, geometry } = grid();
    expect(resolveNavigation({ store, from: id('a'), intent: 'cyclePrev', geometry })).toBe(
      id('c'),
    );
  });
});

it('uses dated geometry for directional ranking and document order while cycling waits for a draw', () => {
  const { store, geometry } = grid();
  store.reorderInParent(id('c'), 0);
  const stale = { ...geometry, isCurrent: () => false };
  expect(resolveNavigation({ store, geometry: stale, from: id('a'), intent: 'right' })).toBeNull();
  expect(cycleOrder(store, stale)).toEqual([id('c'), id('a'), id('b')]);
});

it.each([false, true, undefined])(
  'checks policy choices against geometry currency (%s)',
  (current) => {
    const { store, geometry } = grid(new Store({ navigationPolicy: () => id('b') }));
    store.setStrategy(id('z'), 'strip');
    store.updateContainerConfig(id('z'), { fill: true });
    expect(
      resolveNavigation({
        store,
        from: id('a'),
        intent: 'down',
        geometry: {
          rectOf: (node) =>
            node === id('b') ? { ...geometry.rectOf(node)!, w: 0 } : geometry.rectOf(node),
          isCurrent: (node) => (node === id('b') ? current : true),
        },
      }),
    ).toBe(id(current === false ? 'b' : 'c'));
  },
);

it('ranks a measured container when its only descendant has stale geometry', () => {
  const { store, geometry } = grid();
  store.ensureContainer(id('b'), 'strip', { fill: true });
  store.registerNode(createNode({ id: id('child'), parentId: id('b'), focus: true }));
  store.showNode(id('child'));
  expect(
    resolveNavigation({
      store,
      from: id('a'),
      intent: 'right',
      geometry: {
        rectOf: (node) => geometry.rectOf(node === id('child') ? id('b') : node),
        isCurrent: (node) => node !== id('child'),
      },
    }),
  ).toBe(id('b'));
});

it.each(['cyclePrev', 'cycleNext'] as const)(
  'visits every raised pane with stale geometry using %s',
  (intent) => {
    const { store, geometry } = grid();
    store.updateContainerConfig(id('z'), { raise: 'focus' });
    store.focusNode(id('c'));
    const seen = [];
    for (let i = 0; i < 3; i++) {
      const to = resolveNavigation({
        store,
        geometry: { ...geometry, isCurrent: () => false },
        from: store.truth.focusedId,
        intent,
      });
      seen.push(to);
      if (to) store.focusNode(to);
    }
    expect(seen).toEqual(intent === 'cyclePrev' ? ['b', 'a', 'c'] : ['a', 'b', 'c']);
  },
);

it.each(['floating', 'strip'])(
  'cycles through the current %s layout after a manual raise',
  (kind) => {
    const { store } = grid();
    const parent = id('z');
    const strategy = kind === 'floating' ? floatingStrategy(stripStrategy) : stripStrategy;
    store.setStrategy(parent, kind);
    store.updateContainerConfig(parent, { fill: true });
    for (const [index, child] of ['a', 'b', 'c'].entries()) {
      store.patchPlacement(id(child), {
        size: { w: 80, h: 80 },
        ...(kind === 'floating' ? { floating: true, at: { x: index * 100, y: 0 } } : {}),
      });
    }
    const drawn = runStrategyForContainer(
      store,
      parent,
      { w: 500, h: 200 },
      strategy as LayoutStrategy,
      undefined,
    );
    const geometry = { rectOf: (child: NodeId) => drawn.placements.get(child) ?? null };
    expect(cycleOrder(store, geometry)).toEqual(['a', 'b', 'c']);
    store.raise(id('b'));
    expect(store.published.getNode(parent)?.container?.childOrder).toEqual(['a', 'c', 'b']);
    expect(cycleOrder(store, { ...geometry, isCurrent: () => false })).toEqual(
      kind === 'floating' ? ['a', 'b', 'c'] : ['a', 'c', 'b'],
    );
  },
);

it.each(['a', 'z'])('rejects an explicitly unplaced directional origin at %s', (unplaced) => {
  const { store, geometry } = grid();
  store.setStrategy(id('z'), 'external-layout');
  expect(
    resolveNavigation({
      store,
      from: id('a'),
      intent: 'right',
      geometry: { ...geometry, isPlaced: (node) => node !== id(unplaced) },
    }),
  ).toBeNull();
});

it.each(['cycleNext', 'cyclePrev'] as const)('keeps current roots spatial for %s', (intent) => {
  const { store, geometry } = grid();
  const upper = id('upper');
  const pane = id('top');
  store.registerNode(createNode({ id: upper, container: { strategyId: 'grid', config: {} } }));
  store.showNode(upper);
  store.registerNode(createNode({ id: pane, parentId: upper, focus: true }));
  store.showNode(pane);
  const box = geometry.rectOf(id('a'))!;
  const dated = {
    rectOf: (node: NodeId) =>
      node === upper || node === pane
        ? { ...box, y: -200 }
        : node === id('z')
          ? box
          : geometry.rectOf(node),
    isCurrent: (node: NodeId) => node !== id('c'),
  };
  store.reorderInParent(id('c'), 0);
  expect(resolveNavigation({ store, geometry: dated, from: null, intent })).toBe(
    intent === 'cycleNext' ? pane : id('b'),
  );
});

it.each(['cycleNext', 'cyclePrev'] as const)(
  'keeps flow child order for %s with stale boxes',
  (intent) => {
    const { store, geometry } = grid();
    store.setHints(id('z'), { render: 'flow' });
    store.updateContainerConfig(id('z'), { raise: 'focus' });
    store.setChildOrder(id('z'), [id('c'), id('b'), id('a')]);
    expect(
      resolveNavigation({
        store,
        from: id('b'),
        intent,
        geometry: { ...geometry, isCurrent: () => false },
      }),
    ).toBe(intent === 'cycleNext' ? id('a') : id('c'));
  },
);

it('passes nested resize locks from the strategy that drew the navigation source', () => {
  const { store, geometry } = grid();
  const root = id('z');
  store.setStrategy(root, 'shared');
  store.ensureContainer(id('b'), 'strip', { axis: 'x', fill: true });
  store.registerNode(createNode({ id: id('inner'), parentId: id('b') }));
  store.showNode(id('inner'));
  store.setLock(id('inner'), { resize: true });
  const inspected: (boolean | undefined)[] = [];
  const strip = {
    ...stripStrategy,
    navigate: ({ items }: Parameters<NonNullable<LayoutStrategy['navigate']>>[0]) => {
      inspected.push(items.find((item) => item.id === 'b')?.lock?.resize);
      return null;
    },
  };
  const strategies = new Map([
    ['shared', strip],
    ['strip', stripStrategy],
  ]);
  const source = new ContainerHost(store, root, strategies);
  source.setViewport({ w: 300, h: 100 });
  const other = new ContainerHost(store, root, new Map([['shared', gridStrategy]]));
  other.setViewport({ w: 300, h: 100 });
  resolveNavigation({ store, geometry, strategies, from: id('a'), intent: 'right' });
  expect(inspected).toEqual([true]);
  other.destroy();
  source.destroy();
});

it.each(['cycleNext', 'cyclePrev'] as const)(
  'preserves free-position cycle order after a manual raise without a host viewport for %s',
  (intent) => {
    const { store, geometry } = grid();
    const root = id('z');
    store.setStrategy(root, 'floating');
    const strategies = new Map([['floating', floatingStrategy(stripStrategy)]]);
    for (const [index, child] of ['a', 'b', 'c'].entries()) {
      store.patchPlacement(id(child), {
        floating: true,
        at: { x: index * 100, y: 0 },
        size: { w: 80, h: 80 },
      });
    }
    store.raise(id('b'));
    expect(store.truth.getNode(root)?.container?.childOrder).toEqual(['a', 'c', 'b']);
    expect(
      resolveNavigation({
        store,
        strategies,
        from: id('a'),
        intent,
        geometry: {
          rectOf: (node) =>
            node === root ? { x: 0, y: 0, z: 0, w: 500, h: 200 } : geometry.rectOf(node),
          isCurrent: () => false,
        },
      }),
    ).toBe(id(intent === 'cycleNext' ? 'b' : 'c'));
  },
);

it.each([false, true])(
  'interleaves current branches with stale geometry (nested: %s)',
  (nested) => {
    const store = new Store();
    const root = id('outer');
    if (nested) {
      store.registerNode(
        createNode({ id: root, container: { strategyId: 'strip', config: { fill: true } } }),
      );
      store.showNode(root);
    }
    const boxes = new Map<NodeId, Rect>();
    for (const [x, name] of ['left', 'right', 'stale'].entries()) {
      const parent = id(name);
      store.registerNode(
        createNode({
          id: parent,
          ...(nested ? { parentId: root } : {}),
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.showNode(parent);
      boxes.set(parent, { x: x * 100, y: 0, z: 0, w: 100, h: 200 });
      for (const [y, slot] of ['top', 'bottom'].entries()) {
        const child = id(`${name}-${slot}`);
        store.registerNode(createNode({ id: child, parentId: parent, focus: true }));
        store.showNode(child);
        boxes.set(child, { x: x * 100, y: y * 100, z: 0, w: 100, h: 100 });
      }
    }
    const order = cycleOrder(store, {
      rectOf: (node) => boxes.get(node) ?? null,
      isCurrent: (node) => node !== id('stale-top'),
    });
    expect(order.filter((node) => !node.startsWith('stale'))).toEqual([
      'left-top',
      'right-top',
      'left-bottom',
      'right-bottom',
    ]);
  },
);

it('projects stale cycle positions using the source host', () => {
  const { store, geometry } = grid();
  const parent = id('z');
  const source = new ContainerHost(store, parent, new Map([['grid', gridStrategy]]));
  const reversed: typeof gridStrategy = {
    ...gridStrategy,
    layout: (input) =>
      gridStrategy.layout({
        ...input,
        items: [...input.items.slice(0, 1), ...input.items.slice(1).reverse()],
      }),
  };
  const other = new ContainerHost(store, parent, new Map([['grid', reversed]]));
  source.setViewport({ w: 220, h: 220 });
  other.setViewport({ w: 220, h: 220 });
  expect(
    resolveNavigation({
      store,
      from: id('a'),
      intent: 'cycleNext',
      sourceHost: source,
      geometry: { ...geometry, isCurrent: () => false },
    }),
  ).toBe(id('b'));
  source.destroy();
  other.destroy();
});
