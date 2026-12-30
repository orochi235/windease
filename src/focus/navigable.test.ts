import { describe, expect, it, vi } from 'vitest';
import { type CollapseDrag, type CollapsePolicy, collapse } from '../collapse.js';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { hasReachableRect, navigableLeaves } from './navigable.js';
import { resolveNavigation } from './resolve.js';
import {
  focusLayoutInputs,
  hasCurrentFocusLayout,
  notedNaturalSizes,
  noteHeadlessStrategy,
} from './strategy-visibility.js';
import { chooseSuccessor } from './successor.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

function rects(map: Record<string, readonly [number, number, number, number]>): GeometrySource {
  return {
    rectOf(nid) {
      const r = map[nid];
      return r ? { x: r[0], y: r[1], z: 0, w: r[2], h: r[3] } : null;
    },
  };
}

function row(children: string[], s = new Store()): Store {
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  s.showNode(id('z'));
  for (const c of children) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    s.showNode(id(c));
  }
  return s;
}

describe('navigableLeaves', () => {
  it('returns visible focusable leaves in depth-first order', () => {
    const s = row(['a', 'b']);
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a'), id('b')]);
  });

  it('skips a zero-area node', () => {
    const s = row(['a', 'b']);
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 0, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a')]);
  });

  it('skips a sub-pixel node', () => {
    const s = row(['a', 'b']);
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 0.4, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a')]);
  });

  it('skips a hidden node', () => {
    const s = row(['a', 'b']);
    s.hideNode(id('b'));
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a')]);
  });

  it('descends into a container nobody showed', () => {
    const s2 = new Store();
    s2.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    for (const c of ['a', 'b']) {
      s2.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
      s2.showNode(id(c));
    }
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 10, 10] });
    expect(navigableLeaves(s2, g)).toEqual([id('a'), id('b')]);
  });

  it('keeps the visible parent when its only child group has never been shown', () => {
    const store = row([]);
    store.registerNode(
      createNode({
        id: id('pane'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('pane'));
    store.registerNode(
      createNode({
        id: id('mounted-group'),
        parentId: id('pane'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: id('child'), parentId: id('mounted-group'), focus: true }));
    store.showNode(id('child'));
    expect(navigableLeaves(store, rects({ pane: [0, 0, 100, 100] }))).toEqual([id('pane')]);
  });

  it('treats a pane as a leaf when its last child is pending hide', () => {
    const store = row(
      ['a'],
      new Store({ clock: new FakeClock(), throttle: { dwell: { lifecycle: 100 } } }),
    );
    store.ensureContainer(id('a'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), parentId: id('a'), focus: true }));
    store.showNode(id('child'));
    store.flushNow();
    const geometry = rects({ a: [0, 0, 100, 100], child: [0, 0, 100, 100] });
    expect(navigableLeaves(store, geometry)).toEqual([id('child')]);

    store.hideNode(id('child'));
    expect(store.getNode(id('child'))?.lifecycle.state).toBe('visible');
    expect(navigableLeaves(store, geometry)).toEqual([id('a')]);
  });

  it('skips the whole subtree of a hidden container', () => {
    const s = row(['a', 'b']);
    s.hideNode(id('z'));
    const g = rects({ a: [0, 0, 10, 10], b: [20, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([]);
  });

  it('skips published child bounds when their container is withheld', () => {
    const s = row(['a']);
    const g = rects({ z: [0, 0, 0, 0], a: [0, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([]);
  });

  it('skips descendants with stale rects when their unmeasured parent is explicitly withheld', () => {
    const s = row(['a']);
    const g = rects({ a: [0, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a')]);
    expect(
      navigableLeaves(s, { ...g, isPlaced: (id) => (id === 'z' ? false : undefined) }),
    ).toEqual([]);
  });

  it('omits a cached stack tab even when its geometry still says it is placed', () => {
    const store = row(['a', 'b']);
    const parent = id('z');
    store.setStrategy(parent, 'stack');
    const geometry = {
      ...rects({ a: [0, 0, 100, 100], b: [0, 0, 100, 100] }),
      isPlaced: () => true,
    };
    expect(navigableLeaves(store, geometry)).toEqual([id('a')]);

    store.setActiveChild(parent, id('b'));

    expect(navigableLeaves(store, geometry)).toEqual([id('b')]);
  });

  it('omits cached rectangles when the current page changes', () => {
    const store = row(['a', 'b']);
    const parent = id('z');
    store.setStrategy(parent, 'page');
    store.updateContainerConfig(parent, { mode: 'assigned', inner: { fill: true } });
    store.patchPlacement(id('b'), { page: 1 });
    const host = new ContainerHost(
      store,
      parent,
      new Map([['page', pageStrategy(stripStrategy) as never]]),
    );
    host.setViewport({ w: 200, h: 100 });
    const { placements } = host.layout();
    const geometry = { rectOf: (id: NodeId) => placements.get(id) ?? null };
    expect(navigableLeaves(store, geometry)).toEqual([id('a')]);

    host.command({ type: 'next' });

    expect(host.layout().placements.has(id('b'))).toBe(true);
    expect(navigableLeaves(store, geometry)).toEqual([]);
    host.destroy();
  });

  it('omits a stale grid rectangle after the host loses a cell', () => {
    const store = row(['a', 'b']);
    const parent = id('z');
    store.setStrategy(parent, 'grid');
    store.updateContainerConfig(parent, { cols: 2, maxRows: 1 });
    const host = new ContainerHost(store, parent, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    const { placements } = host.layout();
    const geometry = { rectOf: (id: NodeId) => placements.get(id) ?? null };
    expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('b')]);

    store.updateContainerConfig(parent, { cols: 1 });

    expect(navigableLeaves(store, geometry)).toEqual([id('a')]);
    host.destroy();
  });

  it('omits a stale grid rectangle after an unhosted grid loses a row', () => {
    const store = row(['a', 'b']);
    const root = id('z');
    const geometry = rects({ a: [0, 0, 100, 60], b: [0, 65, 100, 60] });
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 1 });

    expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('b')]);
    store.updateContainerConfig(root, { maxRows: 1 });
    expect(navigableLeaves(store, geometry)).toEqual([id('a')]);
  });

  it.each([{ cell: { w: 80 } }, { orientation: 'fit' }])(
    'leaves viewport-dependent unhosted grid visibility to geometry: %j',
    (config) => {
      const store = row(['a', 'b']);
      const root = id('z');
      store.setStrategy(root, 'grid');
      store.updateContainerConfig(root, config);
      expect(hasCurrentFocusLayout(store, store.truth.getNode(root)!)).toBe(false);

      store.updateContainerConfig(root, { cols: 1 });
      expect(hasCurrentFocusLayout(store, store.truth.getNode(root)!)).toBe(true);
    },
  );

  it('omits a positive-size collapsed grid rail from rect-only headless geometry', () => {
    const store = row(['rail', 'pane'], new Store({ collapsePolicy: collapse({ to: 24 }) }));
    const root = id('z');
    store.ensureContainer(id('rail'), 'strip', {});
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 2 });
    const { placements } = runStrategyForContainer(
      store,
      root,
      { w: 200, h: 100 },
      gridStrategy,
      undefined,
    );
    expect(placements.get(id('rail'))).toMatchObject({ w: 24, collapsed: true });

    expect(navigableLeaves(store, { rectOf: (id) => placements.get(id) ?? null })).toEqual([
      id('pane'),
    ]);
  });

  it('skips stale descendant geometry under a collapsed rail', () => {
    const store = row(['a', 'b']);
    store.ensureContainer(id('a'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), parentId: id('a'), focus: true }));
    store.showNode(id('child'));
    const geometry = {
      ...rects({ a: [0, 0, 24, 100], b: [30, 0, 100, 100], child: [0, 0, 10, 100] }),
      isCollapsed: (nodeId: NodeId) => nodeId === id('a'),
    };
    expect(navigableLeaves(store, geometry)).toEqual([id('b')]);
  });

  it('includes a childless focusable container', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        focus: true,
        container: { strategyId: 'strip', config: {} },
        id: id('dock'),
      }),
    );
    s.showNode(id('dock'));
    const g = rects({ dock: [0, 0, 100, 40] });
    // An empty dock is a legitimate arrow target — somewhere to land before
    // dropping into it.
    expect(navigableLeaves(s, g)).toEqual([id('dock')]);
  });

  it('offers the measured focusable tray when its descendants are decorative', () => {
    const store = row(['tray']);
    store.ensureContainer(id('tray'), 'strip', {});
    store.registerNode(createNode({ id: id('decoration'), parentId: id('tray') }));
    store.showNode(id('decoration'));
    const geometry = rects({ tray: [0, 0, 100, 100], decoration: [0, 0, 40, 40] });
    expect(navigableLeaves(store, geometry)).toEqual([id('tray')]);

    store.registerNode(createNode({ id: id('editor'), parentId: id('tray'), focus: true }));
    store.showNode(id('editor'));
    const interactive = rects({ tray: [0, 0, 100, 100], editor: [40, 0, 60, 100] });
    expect(navigableLeaves(store, interactive)).toEqual([id('editor')]);
  });

  it('skips a node with no geometry', () => {
    const s = row(['a', 'b']);
    const g = rects({ a: [0, 0, 10, 10] });
    expect(navigableLeaves(s, g)).toEqual([id('a')]);
  });

  describe('with a collapse policy', () => {
    /** z ▸ [a, side], where `side` is an empty focusable group. */
    const withSide = (policy: CollapsePolicy): Store => {
      const s = new Store({ collapsePolicy: policy });
      s.registerNode(
        createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
      );
      s.registerNode(createNode({ kind: 'panel', focus: true, id: id('a'), parentId: id('z') }));
      s.registerNode(
        createNode({
          kind: 'group',
          focus: true,
          id: id('side'),
          parentId: id('z'),
          container: { strategyId: 'strip', config: {} },
        }),
      );
      for (const n of ['z', 'a', 'side']) s.showNode(id(n));
      return s;
    };
    // The rect a host still holds from before `side` shut.
    const stale = rects({ a: [0, 0, 10, 10], side: [20, 0, 10, 10] });

    it('skips a container collapsed to nothing, whatever rect is reported', () => {
      expect(navigableLeaves(withSide(collapse()), stale)).toEqual([id('a')]);
    });

    it('uses CSS flow geometry for empty panes when the host has no collapse metadata', () => {
      const store = withSide(collapse());
      store.setHints(id('z'), { render: 'flow' });
      expect(navigableLeaves(store, stale)).toEqual([id('a'), id('side')]);
    });

    it('keeps published flow geometry until the parent’s render mode publishes', () => {
      const store = row(
        ['a'],
        new Store({
          clock: new FakeClock(),
          collapsePolicy: collapse(),
          throttle: { notifyMs: 100 },
        }),
      );
      store.ensureContainer(id('a'), 'strip', {});
      store.setHints(id('z'), { render: 'flow' });
      store.flushNow();
      const geometry = rects({ a: [0, 0, 100, 100] });
      expect(navigableLeaves(store, geometry)).toEqual([id('a')]);

      store.setHints(id('z'), { render: undefined });
      expect(store.truth.getNode(id('z'))?.hints?.render).toBeUndefined();
      expect(store.getNode(id('z'))?.hints?.render).toBe('flow');
      expect(navigableLeaves(store, geometry)).toEqual([id('a')]);

      store.flushNow();
      expect(navigableLeaves(store, geometry)).toEqual([]);
    });

    it('keeps an empty pane when its layout reports the shared tracks stayed open', () => {
      const geometry = { ...stale, isCollapsed: () => false };
      expect(navigableLeaves(withSide(collapse()), geometry)).toEqual([id('a'), id('side')]);
    });

    it('skips a pane the layout held collapsed', () => {
      const geometry = { ...stale, isCollapsed: (id: NodeId) => id === 'side' };
      expect(navigableLeaves(withSide(collapse({ to: 24 })), geometry)).toEqual([id('a')]);
    });

    it('excludes the rail after its last child is hidden', () => {
      const s = withSide(collapse({ to: 24 }));
      s.registerNode(createNode({ id: id('child'), parentId: id('side'), focus: true }));
      s.showNode(id('child'));
      s.hideNode(id('child'));
      expect(navigableLeaves(s, stale)).toEqual([id('a')]);
    });

    it('includes an empty target opened by the active drag', () => {
      const s = withSide(collapse({ dragTo: 32 }));
      const geometry = {
        ...stale,
        activeDrag: () => ({ ids: [id('a')], accepts: (target: NodeId) => target === id('side') }),
      };
      expect(navigableLeaves(s, geometry)).toEqual([id('a'), id('side')]);
      expect(
        navigableLeaves(s, {
          ...geometry,
          isCollapsed: (id) => id === 'side',
        }),
      ).toEqual([id('a'), id('side')]);
    });

    it('keeps an active drag target navigable while the attached strip still places it', () => {
      const store = withSide(collapse({ dragTo: 32 }));
      const root = id('z');
      store.updateContainerConfig(root, { fill: true });
      const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
      host.setViewport({ w: 200, h: 100 });
      const geometry = {
        ...stale,
        activeDrag: () => ({ ids: [id('a')], accepts: (target: NodeId) => target === id('side') }),
      };

      expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('side')]);
      store.updateContainerConfig(root, { maxItems: 1 });
      expect(navigableLeaves(store, geometry)).toEqual([id('a')]);
      host.destroy();
    });

    it('keeps a measured drag target navigable with a viewport-free strip registry', () => {
      const store = withSide(collapse({ dragTo: 32 }));
      const geometry = {
        ...stale,
        activeDrag: () => ({ ids: [id('a')], accepts: (target: NodeId) => target === id('side') }),
      };
      const strategies = new Map([['strip', stripStrategy as never]]);

      expect(
        resolveNavigation({ store, from: id('a'), intent: 'next', geometry, strategies }),
      ).toBe(id('side'));
    });

    it('navigates into a rail opened by the attached host without a geometry drag override', () => {
      const store = withSide(collapse({ dragTo: 32 }));
      const root = id('z');
      store.updateContainerConfig(root, { fill: true });
      const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
      host.setViewport({ w: 200, h: 100 });
      host.setDrag({ ids: [id('a')], accepts: (target) => target === id('side') });
      const geometry = { rectOf: (id: NodeId) => host.layout().placements.get(id) ?? null };

      expect(geometry.rectOf(id('side'))).toMatchObject({ w: 32, collapsed: true });
      expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('side')]);
      expect(navigableLeaves(store, { ...geometry, activeDrag: () => null })).toEqual([id('a')]);
      host.destroy();
    });

    it('keeps measured grid tracks open when both are shared with open panes', () => {
      const store = row(
        [],
        new Store({
          clock: new FakeClock(),
          collapsePolicy: collapse(),
          throttle: { dwell: { lifecycle: 100 } },
        }),
      );
      const root = id('z');
      const candidate = id('candidate');
      store.setStrategy(root, 'grid');
      store.updateContainerConfig(root, { cols: 2 });
      const places = [
        ['candidate', 0, 0],
        ['beside', 1, 0],
        ['below', 0, 1],
      ] as const;
      for (const [name, col, row] of places) {
        const child = id(name);
        store.registerNode(
          createNode({
            id: child,
            parentId: root,
            focus: true,
            placement: { cell: { col, row } },
            ...(child === candidate ? { container: { strategyId: 'strip', config: {} } } : {}),
          }),
        );
        store.showNode(child);
      }
      store.flushNow();
      const host = new ContainerHost(store, root, new Map([['grid', gridStrategy as never]]));
      host.setViewport({ w: 200, h: 200 });
      const { placements } = host.layout();
      try {
        expect(placements.get(candidate)).toMatchObject({ w: 100, h: 100 });
        expect(placements.get(candidate)?.collapsed).toBeUndefined();
        const geometry = { rectOf: (id: NodeId) => placements.get(id) ?? null };
        expect(navigableLeaves(store, geometry)).toContain(candidate);
        expect(navigableLeaves(store, { ...geometry, isCollapsed: () => false })).toContain(
          candidate,
        );
        store.hideNode(id('below'));
        expect(store.getNode(id('below'))?.lifecycle.state).toBe('visible');
        expect(navigableLeaves(store, geometry)).toContain(candidate);
        store.flushNow();
        expect(
          navigableLeaves(store, {
            rectOf: (id) => host.layout().placements.get(id) ?? null,
          }),
        ).not.toContain(candidate);
        store.showNode(id('below'));
        store.flushNow();
      } finally {
        host.destroy();
      }
      expect(navigableLeaves(store, { rectOf: (id) => placements.get(id) ?? null })).toContain(
        candidate,
      );
    });

    it('skips local rectangles under a stack tab its parent withholds', () => {
      const store = row(['current', 'old']);
      const parent = id('z');
      store.setStrategy(parent, 'stack');
      store.updateContainerConfig(parent, { activeId: 'current' });
      store.ensureContainer(id('old'), 'strip', {});
      store.registerNode(createNode({ id: id('editor'), parentId: id('old'), focus: true }));
      store.showNode(id('editor'));
      expect(
        navigableLeaves(
          store,
          rects({
            current: [0, 0, 100, 100],
            editor: [120, 0, 100, 100],
          }),
        ),
      ).toEqual([id('current')]);
    });

    it('skips a positive-size strip rail with rectangle-only host geometry', () => {
      const store = withSide(collapse({ to: 24 }));
      store.patchPlacement(id('a'), { size: { w: 80 } });
      const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
      host.setViewport({ w: 320, h: 100 });
      try {
        const { placements } = host.layout();
        expect(placements.get(id('side'))).toMatchObject({ w: 24, collapsed: true });
        const rectOnly = { rectOf: (id: NodeId) => placements.get(id) ?? null };
        expect(navigableLeaves(store, rectOnly)).toEqual([id('a')]);
        expect(
          navigableLeaves(store, {
            ...rectOnly,
            isCollapsed: (id) => placements.get(id)?.collapsed,
          }),
        ).toEqual([id('a')]);
      } finally {
        host.destroy();
      }
    });
  });
});

it('uses the current headless page to exclude stale measured panes', () => {
  const store = row(['editor', 'logs', 'notes']);
  const root = id('z');
  const page = pageStrategy(stripStrategy);
  store.setStrategy(root, 'page');
  store.updateContainerConfig(root, { inner: { fill: true } });
  store.patchPlacement(id('logs'), { page: 1 });
  const geometry = rects({
    editor: [0, 0, 100, 60],
    logs: [105, 0, 100, 60],
    notes: [210, 0, 100, 60],
  });
  runStrategyForContainer(store, root, { w: 300, h: 100 }, page, page.initialState!([], {}));
  expect(resolveNavigation({ store, from: id('editor'), intent: 'next', geometry })).toBe(
    id('notes'),
  );
});

it.each([false, true])('uses the recorded caller-managed page under throttle %s', (throttled) => {
  const store = row(
    ['first', 'second'],
    throttled ? new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }) : new Store(),
  );
  const root = id('z');
  const strategy = pageStrategy(stripStrategy);
  store.setStrategy(root, 'page');
  store.updateContainerConfig(root, { inner: { fill: true } });
  store.patchPlacement(id('second'), { page: 1 });
  store.flushNow();
  const geometry = rects({ first: [0, 0, 100, 60], second: [105, 0, 100, 60] });

  runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, { page: 1, inner: undefined });
  expect(navigableLeaves(store, geometry)).toEqual([id('second')]);

  store.setContainerState(root, { page: 0, inner: undefined });
  store.flushNow();
  expect(navigableLeaves(store, geometry)).toEqual([id('first')]);
});

it('keeps the recorded layout when a strategy-only note arrives later', () => {
  const store = row(['first', 'second']);
  const root = id('z');
  const strategy = pageStrategy(stripStrategy);
  store.setStrategy(root, 'page');
  store.updateContainerConfig(root, { inner: { fill: true } });
  store.patchPlacement(id('second'), { page: 1 });
  const geometry = rects({ first: [0, 0, 100, 60], second: [105, 0, 100, 60] });
  runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, { page: 1, inner: undefined });

  noteHeadlessStrategy(store, store.truth.getNode(root)!, stripStrategy as never);

  expect(navigableLeaves(store, geometry)).toEqual([id('second')]);
});

it('restores the remembered layout if a strategy swap and its render are rolled back', () => {
  const store = row(['first', 'second']);
  const root = id('z');
  const strategy = pageStrategy(stripStrategy);
  store.setStrategy(root, 'page');
  store.updateContainerConfig(root, { inner: { fill: true } });
  store.patchPlacement(id('second'), { page: 1 });
  const geometry = rects({ first: [0, 0, 100, 60], second: [105, 0, 100, 60] });
  const viewport = { w: 300, h: 100 };
  runStrategyForContainer(store, root, viewport, strategy, { page: 1, inner: undefined });

  expect(() =>
    store.transact(() => {
      store.setStrategy(root, 'strip');
      runStrategyForContainer(store, root, viewport, stripStrategy, undefined);
      throw new Error('undo swap');
    }),
  ).toThrow('undo swap');

  expect(navigableLeaves(store, geometry)).toEqual([id('second')]);
});

it('excludes stale rectangles beyond an unhosted strip’s current capacity', () => {
  const store = row(['a', 'b']);
  const geometry = rects({ a: [0, 0, 100, 60], b: [105, 0, 100, 60] });
  expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('b')]);
  store.updateContainerConfig(id('z'), { maxItems: 1 });
  expect(navigableLeaves(store, geometry)).toEqual([id('a')]);
});

it('preserves explicitly undefined state from the headless renderer', () => {
  const store = row(['seeded', 'automatic']);
  const root = id('z');
  const strategy: LayoutStrategy<'seeded' | undefined> = {
    name: 'automatic selection',
    initialState: () => 'seeded',
    shownChildren: ({ state }) => [state ?? 'automatic'],
    layout: ({ items, state }) => ({
      placements: new Map(
        items
          .filter(({ id }) => id === (state ?? 'automatic'))
          .map(({ id }) => [id, { x: 0, y: 0, w: 100, h: 60, z: 0 }]),
      ),
      affordances: [],
    }),
  };
  store.setStrategy(root, strategy.name);
  const rendered = runStrategyForContainer(store, root, { w: 100, h: 60 }, strategy, undefined);
  const geometry = { rectOf: (id: NodeId) => rendered.placements.get(id) ?? null };

  expect(navigableLeaves(store, geometry)).toEqual([id('automatic')]);
});

it('excludes stale panes withheld by headless strip zoom', () => {
  const store = row(['a', 'b', 'c']);
  const root = id('z');
  const geometry = rects({ a: [0, 0, 100, 60], b: [105, 0, 100, 60], c: [210, 0, 100, 60] });
  store.updateContainerConfig(root, { fill: true });
  runStrategyForContainer(store, root, { w: 300, h: 100 }, stripStrategy, undefined);
  store.updateContainerConfig(root, { zoom: id('c') });
  expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry })).toBe(id('c'));
});

it('projects a measured parent once when cycling across its siblings', () => {
  const store = row(['a', 'b', 'c']);
  const root = id('z');
  const layout = vi.fn(stripStrategy.layout);
  const strategy = { ...stripStrategy, layout };
  store.updateContainerConfig(root, { fill: true });
  const host = new ContainerHost(store, root, new Map([['strip', strategy as never]]));
  host.setViewport({ w: 300, h: 100 });
  layout.mockClear();
  const geometry = rects({ a: [0, 0, 100, 60], b: [105, 0, 100, 60], c: [210, 0, 100, 60] });
  expect(resolveNavigation({ store, from: id('a'), intent: 'cycleNext', geometry })).toBe(id('b'));
  expect(layout).toHaveBeenCalledOnce();
  host.destroy();
});

it('uses a resting navigation layout when geometry explicitly clears the active drag', () => {
  const store = row(['tray', 'pane'], new Store({ collapsePolicy: collapse({ dragTo: 180 }) }));
  const root = id('z');
  const tray = id('tray');
  store.ensureContainer(tray, 'strip', {});
  store.updateContainerConfig(root, { fill: true, overflowMode: 'unplaced' });
  store.setHints(id('pane'), { minSize: { w: 100, h: 0 } });
  const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 220, h: 100 });
  host.setDrag({ ids: [id('pane')], accepts: (target) => target === tray });
  const geometry = rects({ pane: [0, 0, 220, 100] });
  expect(navigableLeaves(store, { ...geometry, activeDrag: () => null })).toEqual([id('pane')]);
  host.destroy();
});

it('judges a collapsed pane by the strategy the caller supplied', () => {
  const store = row(['tray', 'pane'], new Store({ collapsePolicy: collapse({ to: 12 }) }));
  store.ensureContainer(id('tray'), 'strip', {});
  store.setStrategy(id('z'), 'mine');
  const { shownChildren: _, ...rest } = stripStrategy;
  const strategies = new Map([['mine', { ...rest, name: 'mine' } as never]]);
  const geometry = rects({ tray: [0, 0, 12, 100], pane: [12, 0, 100, 100] });
  const input = { store, geometry, strategies, from: id('pane') };
  expect(resolveNavigation({ ...input, intent: 'prev' })).toBeNull();
});

it('does not enter a replacement through the rectangle of the pane it replaced', () => {
  const clock = new FakeClock();
  const store = row(['a', 'b'], new Store({ throttle: { notifyMs: 100 }, clock }));
  store.flushNow();
  const geometry = rects({ a: [0, 0, 100, 60], b: [105, 0, 100, 60] });
  const next = () => resolveNavigation({ store, geometry, from: id('a'), intent: 'next' });
  expect(next()).toBe(id('b'));

  store.unregisterNode(id('b'));
  store.registerNode(createNode({ focus: true, id: id('b'), parentId: id('z') }));
  store.showNode(id('b'));
  expect(next()).toBeNull();

  store.flushNow();
  expect(next()).toBe(id('b'));
});

it('omits a strip pane fixed at zero from stale rectangles without a host', () => {
  const store = row(['a', 'b', 'c']);
  const geometry = rects({ a: [0, 0, 100, 60], b: [105, 0, 100, 60], c: [210, 0, 100, 60] });
  expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('b'), id('c')]);
  store.patchPlacement(id('b'), { size: { w: 0 } });
  expect(navigableLeaves(store, geometry)).toEqual([id('a'), id('c')]);
});

it('enters a pane a headless layout opened for its drag, until it lays out without one', () => {
  const store = row(
    ['editor', 'tray', 'search'],
    new Store({ collapsePolicy: collapse({ to: 0, dragTo: 80 }) }),
  );
  const tray = id('tray');
  store.ensureContainer(tray, 'strip', {});
  store.updateContainerConfig(id('z'), { fill: true });
  const draw = (drag?: CollapseDrag) => {
    const { placements } = runStrategyForContainer(
      store,
      id('z'),
      { w: 400, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      drag,
    );
    return { rectOf: (pane: NodeId) => placements.get(pane) ?? null };
  };
  const ids = [id('search')];
  class Drag implements CollapseDrag {
    constructor(
      readonly ids: NodeId[],
      readonly target: NodeId,
    ) {}
    accepts(target: NodeId) {
      return this.target === target;
    }
  }
  const opened = draw(new Drag(ids, tray));
  // The note keeps the drag it was drawn with, not the caller's live list.
  ids.length = 0;
  expect(opened.rectOf(tray)?.w).toBe(80);
  const right = (geometry: GeometrySource) =>
    resolveNavigation({ store, from: id('editor'), intent: 'right', geometry });
  expect(right(opened)).toBe(tray);
  expect(navigableLeaves(store, opened)).toContain(tray);
  expect(right({ ...opened, activeDrag: () => null })).toBe(id('search'));

  expect(chooseSuccessor(store.truth, id('editor'), true)).toBe(id('search'));

  expect(right(draw())).toBe(id('search'));
  expect(right(opened)).toBe(id('search'));
});

it('cannot arrow from a pane on the previous page using its stale rectangle', () => {
  const store = row(['first', 'second']);
  const root = id('z');
  const strategy = pageStrategy(stripStrategy);
  store.setStrategy(root, 'page');
  store.updateContainerConfig(root, { inner: { fill: true } });
  store.patchPlacement(id('second'), { page: 1 });
  store.focusNode(id('first'));
  runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, { page: 0, inner: undefined });
  store.setContainerState(root, { page: 1, inner: undefined });
  store.flushNow();

  const geometry = rects({ first: [0, 0, 100, 60], second: [105, 0, 100, 60] });
  const input = { store, from: store.truth.focusedId, geometry };
  expect(input.from).toBe(id('first'));
  expect(resolveNavigation({ ...input, intent: 'next' })).toBe(id('second'));
  expect(resolveNavigation({ ...input, intent: 'right' })).toBeNull();
});

it('can arrow away from a collapsed pane with a rectangle', () => {
  const store = row(['tray', 'pane'], new Store({ collapsePolicy: collapse({ to: 12 }) }));
  store.ensureContainer(id('tray'), 'strip', {});
  const geometry = rects({ tray: [0, 0, 12, 100], pane: [12, 0, 100, 100] });
  expect(resolveNavigation({ store, from: id('tray'), intent: 'right', geometry })).toBe(
    id('pane'),
  );
});

it.each([
  [undefined, 'unplaced'],
  [true, 'unplaced'],
  [false, 'unplaced'],
  [undefined, 'zero-width'],
  [true, 'zero-width'],
  [false, 'zero-width'],
])(
  'uses ancestor placement currency %s while walking leaves of an ancestor measured %s',
  (current, measured) => {
    const store = row(['a']);
    store.setStrategy(id('z'), 'stack');
    store.ensureContainer(id('a'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), parentId: id('a'), focus: true }));
    store.showNode(id('child'));
    const geometry = {
      ...rects({
        child: [0, 0, 100, 100],
        ...(measured === 'zero-width' ? { a: [0, 0, 0, 100] as const } : {}),
      }),
      isPlaced: (pane: NodeId) => (pane === id('a') && measured === 'unplaced' ? false : undefined),
      ...(current === undefined ? {} : { isCurrent: () => current }),
    };
    expect(navigableLeaves(store, geometry)).toEqual(current === false ? [id('child')] : []);
  },
);

it.each([
  ['strip', pageStrategy(stripStrategy)],
  ['grid', pageStrategy(gridStrategy)],
])(
  'keeps panes off the shown page out of navigation for a store-registered pager of a %s',
  (_name, pager) => {
    const strategies = { page: pager as never };
    const store = row(['a', 'b', 'c'], new Store({ strategies }));
    const root = id('z');
    store.setStrategy(root, 'page');
    store.updateContainerConfig(root, { inner: { fill: true } });
    store.patchPlacement(id('b'), { page: 1 });
    store.patchPlacement(id('c'), { page: 1 });
    store.setContainerState(root, { page: 1, inner: undefined });
    const geometry = rects({ a: [0, 0, 100, 60], b: [0, 0, 50, 60], c: [50, 0, 50, 60] });
    const input = { store, from: id('c'), geometry };
    expect(resolveNavigation({ ...input, intent: 'next' })).toBeNull();
    expect(resolveNavigation({ ...input, intent: 'cycleNext' })).toBe(id('b'));
  },
);

it('leaves a viewport-dependent grid the store registers to geometry', () => {
  const strategies = { grid: gridStrategy as never };
  const store = row(['a', 'b'], new Store({ strategies }));
  store.setStrategy(id('z'), 'grid');
  store.updateContainerConfig(id('z'), { cell: { w: 80 } });
  expect(hasCurrentFocusLayout(store, store.truth.getNode(id('z'))!)).toBe(false);
});

it('rejects a measured leaf inside a subpixel ancestor', () => {
  const store = row(['group', 'outside']);
  store.ensureContainer(id('group'), 'strip', {});
  store.registerNode(createNode({ id: id('leaf'), parentId: id('group'), focus: true }));
  store.showNode(id('leaf'));
  const geometry = rects({ group: [0, 0, 0.5, 100], leaf: [0, 0, 100, 100] });
  expect(hasReachableRect(store, geometry, id('leaf'))).toBe(false);
  const preview = rects({ group: [0, 0, 0.5, 100] });
  expect(hasReachableRect(store, preview, id('leaf'), undefined, 'mounted-wrapper')).toBe(false);
});

it('can navigate to an open pane whose old rectangle is zero-width', () => {
  const store = row(['a', 'b']);
  store.updateContainerConfig(id('z'), { fill: true });
  runStrategyForContainer(store, id('z'), { w: 400, h: 100 }, stripStrategy, undefined);
  const geometry = {
    ...rects({ a: [0, 0, 100, 100], b: [100, 0, 0, 100] }),
    isCurrent: (child: NodeId) => child !== id('b'),
  };
  expect(resolveNavigation({ store, geometry, from: id('a'), intent: 'next' })).toBe(id('b'));
});

function drawMeasuredContent() {
  const store = row(['search']);
  store.setHints(id('search'), { sizing: { w: 'content' } });
  const size = { w: 40, h: 40 };
  runStrategyForContainer(
    store,
    id('z'),
    { w: 100, h: 100 },
    stripStrategy,
    undefined,
    undefined,
    new Map([[id('search'), size]]),
  );
  return { store, size };
}

it('keeps the natural size used by the last draw when a caller updates its measurements', () => {
  const { store, size } = drawMeasuredContent();
  size.w = 120;
  expect(notedNaturalSizes(store, id('z'))?.get(id('search'))).toEqual({ w: 40, h: 40 });
});

it('keeps the headless natural size when a detached host measures a pane', () => {
  const { store } = drawMeasuredContent();
  const detached = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]), {
    detached: true,
  });
  detached.setNaturalSize(id('search'), { w: 120, h: 40 });
  expect(notedNaturalSizes(store, id('z'))?.get(id('search'))).toEqual({ w: 40, h: 40 });
  detached.destroy();
});

it.each([false, true, undefined])(
  'checks mounted preview collapse against geometry currency (%s)',
  (currency) => {
    const store = row(['a', 'b']);
    store.updateContainerConfig(id('z'), { fill: true });
    const geometry: GeometrySource = {
      rectOf: () => null,
      isCollapsed: (node) => node === id('b'),
      isCurrent: () => currency,
    };
    expect(hasReachableRect(store, geometry, id('b'), undefined, 'mounted-wrapper')).toBe(
      currency === false,
    );
  },
);

it('does not stamp a throttled draw with a reinstalled strategy', () => {
  const store = row(['a', 'b'], new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }));
  const parent = id('z');
  store.flushNow();
  store.transact(() => {
    store.setStrategy(parent, 'page');
    store.setStrategy(parent, 'strip');
    runStrategyForContainer(store, parent, { w: 100, h: 100 }, stripStrategy, undefined);
  });
  expect(focusLayoutInputs(store, store.truth.getNode(parent)!).drawn).toBe(false);
  store.flushNow();
  runStrategyForContainer(store, parent, { w: 100, h: 100 }, stripStrategy, undefined);
  expect(focusLayoutInputs(store, store.truth.getNode(parent)!).drawn).toBe(true);
});

it('forgets measured content when another registration reuses the child ID', () => {
  const { store, size } = drawMeasuredContent();
  const child = id('search');
  const stop = new Error('abort removal');
  expect(() =>
    store.transact(() => {
      store.unregisterNode(child);
      throw stop;
    }),
  ).toThrow(stop);
  expect(notedNaturalSizes(store, id('z'))?.get(child)).toEqual(size);
  store.unregisterNode(child);
  store.registerNode(
    createNode({
      id: child,
      parentId: id('z'),
      focus: true,
      hints: { sizing: { w: 'content' } },
    }),
  );
  store.showNode(child);
  expect(notedNaturalSizes(store, id('z'))?.get(child)).toBeUndefined();
  expect(
    focusLayoutInputs(store, store.truth.getNode(id('z'))!).natural?.get(child),
  ).toBeUndefined();
});
