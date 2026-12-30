import { describe, expect, it, vi } from 'vitest';
import { collapse } from '../collapse.js';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy, Rect } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { resolveNavigation } from './resolve.js';
import { noteHeadlessStrategy } from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

function scene(
  navigate: NonNullable<LayoutStrategy['navigate']>,
  store = new Store(),
  parent = id('z'),
) {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'custom', config: {} }, id: parent }),
  );
  store.showNode(parent);
  for (const c of ['a', 'b']) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: parent }));
    store.showNode(id(c));
  }
  store.registerNode(createNode({ kind: 'panel', id: id('nofocus'), parentId: parent }));
  store.showNode(id('nofocus'));
  const map: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 110, y: 0, z: 0, w: 100, h: 100 },
  };
  const geometry: GeometrySource = { rectOf: (nid) => map[nid] ?? null };
  const strategy: LayoutStrategy = {
    name: 'custom',
    layout: () => ({ placements: new Map(), affordances: [] }),
    navigate,
  };
  const strategies = new Map([['custom', strategy]]);
  return { store, geometry, strategies };
}

describe('resolveNavigation — strategy override', () => {
  it('passes normalized options and accepts a reachable pane in a sibling group', () => {
    const navigate = vi.fn(({ options }) => (Object.keys(options).length === 0 ? 'nested' : null));
    const { store, geometry, strategies } = scene(navigate);
    store.updateContainerConfig(id('z'), false);
    store.ensureContainer(id('b'), 'strip', {});
    store.registerNode(createNode({ id: id('nested'), parentId: id('b'), focus: true }));
    store.showNode(id('nested'));
    const measured = {
      rectOf: (id: NodeId) =>
        id === 'nested' ? { x: 140, y: 0, z: 0, w: 50, h: 50 } : geometry.rectOf(id),
    };
    expect(
      resolveNavigation({ store, geometry: measured, strategies, intent: 'right', from: id('a') }),
    ).toBe(id('nested'));
    expect(navigate.mock.calls[0]?.[0].options).toEqual({});
  });

  it('uses the attached strategy when the caller omits its strategy map', () => {
    const { store, geometry, strategies } = scene(() => null);
    const host = new ContainerHost(store, id('z'), strategies);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry })).toBeNull();
    host.destroy();
  });

  it('passes only the attached host’s included children to the strategy', () => {
    const { store, geometry, strategies } = scene(
      ({ items, from }) => items[items.findIndex((item) => item.id === from) + 1]?.id,
    );
    store.registerNode(createNode({ id: id('filtered'), parentId: id('z'), focus: true }));
    store.showNode(id('filtered'));
    store.reorderInParent(id('filtered'), 1);
    store.registerNode(createNode({ id: id('closer'), focus: true }));
    store.showNode(id('closer'));
    const host = new ContainerHost(store, id('z'), strategies, {
      includeChild: (node) => node.id !== 'filtered',
    });
    const measured = {
      rectOf: (id: NodeId) =>
        id === 'closer' ? { x: 75, y: 0, z: 0, w: 100, h: 100 } : geometry.rectOf(id),
    };
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured })).toBe(
      id('b'),
    );
    host.destroy();
  });

  it('does not call the former strategy while source reparenting is unpublished', () => {
    const navigate = vi.fn(() => 'b');
    const { store, geometry, strategies } = scene(
      navigate,
      new Store({ clock: new FakeClock(), throttle: { notifyMs: 120 } }),
    );
    const to = id('to');
    store.registerNode(createNode({ id: to, container: { strategyId: 'strip', config: {} } }));
    store.showNode(to);
    store.flushNow();
    store.moveNode(id('a'), to);
    expect(store.getParent(id('a'))?.id).toBe(id('z'));
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies }),
    ).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('honors a strategy refusal from an empty-string parent id', () => {
    const { store, geometry, strategies } = scene(() => null, new Store(), id(''));
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies }),
    ).toBeNull();
  });

  it('uses measured geometry when the container switches to CSS flow', () => {
    const { store, geometry, strategies } = scene(() => null);
    store.setHints(id('z'), { render: 'flow' });
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('falls back if a strategy names a pane outside its input items', () => {
    const { store, geometry, strategies } = scene(() => 'c');
    store.registerNode(createNode({ id: id('c'), focus: true }));
    store.showNode(id('c'));
    const withExternalPane = {
      rectOf: (node: NodeId) =>
        node === 'c' ? { x: -110, y: 0, z: 0, w: 100, h: 100 } : geometry.rectOf(node),
    };
    expect(
      resolveNavigation({
        store,
        from: id('a'),
        intent: 'right',
        geometry: withExternalPane,
        strategies,
      }),
    ).toBe(id('b'));
  });

  it('ignores a measured but collapsed override', () => {
    const { store, geometry, strategies } = scene(() => 'a');
    const measured = { ...geometry, isCollapsed: (id: NodeId) => id === 'a' };
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured, strategies }),
    ).toBe(id('b'));
  });

  it('starts sibling traversal from a recursive pane with a navigable child', () => {
    const { store, geometry } = scene(() => undefined);
    store.ensureContainer(id('a'), 'strip', {});
    store.registerNode(createNode({ id: id('child'), focus: true, parentId: id('a') }));
    store.showNode(id('child'));
    const measured = {
      rectOf: (id: NodeId) =>
        id === 'child' ? geometry.rectOf(asNodeId('a')) : geometry.rectOf(id),
    };
    expect(resolveNavigation({ store, from: id('a'), intent: 'next', geometry: measured })).toBe(
      id('b'),
    );
  });
  it('an id returned by the strategy wins', () => {
    const { store, geometry, strategies } = scene(() => 'a');
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('a'),
    );
  });

  it('undefined falls through to geometry', () => {
    const { store, geometry, strategies } = scene(() => undefined);
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('null stops the search', () => {
    const { store, geometry, strategies } = scene(() => null);
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies }),
    ).toBeNull();
  });

  it('a node with no focus capability falls through to geometry', () => {
    const { store, geometry, strategies } = scene(() => 'nofocus');
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('does not send the strategy hidden children', () => {
    const { store, geometry, strategies } = scene(({ items }) => {
      expect(items.map(({ id }) => id)).toEqual(['a', 'c', 'nofocus']);
      return 'c';
    });
    store.hideNode(id('b'));
    store.registerNode(createNode({ id: id('c'), parentId: id('z'), focus: true }));
    store.showNode(id('c'));
    const measured = {
      rectOf: (id: NodeId) =>
        id === 'c' ? { x: 0, y: 110, z: 0, w: 100, h: 100 } : geometry.rectOf(id),
    };
    store.reorderInParent(id('c'), 2);
    expect(
      resolveNavigation({ store, from: id('a'), intent: 'right', geometry: measured, strategies }),
    ).toBe(id('c'));
  });

  it('projects empty-pane collapse using the active drag for strategy navigation', () => {
    const extents: (number | undefined)[] = [];
    const { store, geometry, strategies } = scene(
      ({ items }) => {
        extents.push(items.find(({ id }) => id === 'dock')?.collapse?.extent);
        return 'b';
      },
      new Store({ collapsePolicy: collapse({ to: 0, dragTo: 32 }) }),
    );
    store.registerNode(
      createNode({
        id: id('dock'),
        parentId: id('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('dock'));
    const input = { store, from: id('a'), intent: 'right', strategies } as const;
    resolveNavigation({ ...input, geometry });
    resolveNavigation({
      ...input,
      geometry: { ...geometry, activeDrag: () => ({ ids: [id('a')], accepts: () => true }) },
    });
    expect(extents).toEqual([0, 32]);
  });

  it('uses geometry when an override chose a focusable but unplaced pane', () => {
    const { store, geometry, strategies } = scene(() => 'c');
    store.registerNode(createNode({ id: id('c'), parentId: id('z'), focus: true }));
    store.showNode(id('c'));
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('an id naming no node falls through to geometry', () => {
    const { store, geometry, strategies } = scene(() => 'ghost');
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });

  it('a strategy that throws falls through to geometry', () => {
    const { store, geometry, strategies } = scene(() => {
      throw new Error('navigate exploded');
    });
    expect(resolveNavigation({ store, from: id('a'), intent: 'right', geometry, strategies })).toBe(
      id('b'),
    );
  });
});

it('asks the strategy the caller supplied over one only noted for the container', () => {
  const noted = vi.fn(() => null);
  const { store, geometry, strategies } = scene(() => 'b');
  noteHeadlessStrategy(store, store.truth.getNode(id('z'))!, {
    ...strategies.get('custom')!,
    navigate: noted,
  } as never);
  expect(resolveNavigation({ store, geometry, strategies, intent: 'right', from: id('a') })).toBe(
    id('b'),
  );
  expect(noted).not.toHaveBeenCalled();
});

it('skips strategy and geometry navigation from a pane its host leaves out', () => {
  const navigate = vi.fn(() => null);
  const { store, geometry, strategies } = scene(navigate);
  const host = new ContainerHost(store, id('z'), strategies as never, {
    includeChild: (node) => node.id !== 'a',
  });
  expect(resolveNavigation({ store, geometry, intent: 'right', from: id('a') })).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
  host.destroy();
});

it('honors strategy navigation to a pane the layout places before geometry arrives', () => {
  const { store, geometry } = scene(() => 'b');
  store.updateContainerConfig(id('z'), { fill: true });
  const strategy = { ...stripStrategy, navigate: () => 'b' };
  const strategies = new Map([['custom', strategy as LayoutStrategy]]);
  runStrategyForContainer(store, id('z'), { w: 400, h: 100 }, strategy, undefined);
  const input = { store, from: id('a'), intent: 'right', strategies } as const;
  const partial: GeometrySource = {
    rectOf: (child) => (child === id('b') ? null : geometry.rectOf(child)),
  };
  expect(resolveNavigation({ ...input, geometry: partial })).toBe(id('b'));
  expect(
    resolveNavigation({
      ...input,
      geometry: { ...partial, isPlaced: (child) => child !== id('b') },
    }),
  ).toBeNull();
});

it.each([false, true, undefined])(
  'checks withheld strategy targets against geometry currency (%s)',
  (current) => {
    const { store, geometry } = scene(() => 'b');
    store.updateContainerConfig(id('z'), { fill: true });
    const strategy = { ...stripStrategy, navigate: () => 'b' };
    const strategies = new Map([['custom', strategy as LayoutStrategy]]);
    runStrategyForContainer(store, id('z'), { w: 400, h: 100 }, strategy, undefined);
    expect(
      resolveNavigation({
        store,
        from: id('a'),
        intent: 'right',
        strategies,
        geometry: {
          rectOf: (node) => (node === id('b') ? null : geometry.rectOf(node)),
          isPlaced: (node) => node !== id('b'),
          isCurrent: () => current,
        },
      }),
    ).toBe(current === false ? id('b') : null);
  },
);

it.each(['source first', 'source last', 'source unmeasured'])(
  'checks an override against its own view: %s',
  (mount) => {
    const { store, geometry, strategies } = scene(() => 'c');
    store.registerNode(createNode({ id: id('c'), parentId: id('z'), focus: true }));
    store.showNode(id('c'));
    const custom = strategies.get('custom')!;
    const makeHost = (source: boolean) => {
      const strategy: LayoutStrategy = {
        ...custom,
        layout: ({ items }) => ({
          placements: new Map(
            items
              .filter(({ id }) => !source || id !== 'c')
              .map(({ id }, index) => [id, { x: index * 110, y: 0, z: 0, w: 100, h: 100 }]),
          ),
          affordances: [],
        }),
      };
      const host = new ContainerHost(store, id('z'), new Map([['custom', strategy]]));
      if (!source || mount !== 'source unmeasured') host.setViewport({ w: 400, h: 100 });
      return host;
    };
    const first = mount === 'source first';
    const a = makeHost(first);
    const b = makeHost(!first);
    expect(
      resolveNavigation({
        store,
        geometry,
        from: id('a'),
        intent: 'right',
        sourceHost: first ? a : b,
      }),
    ).toBe(id('b'));
    a.destroy();
    b.destroy();
  },
);
