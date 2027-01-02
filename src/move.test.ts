import { describe, expect, it, vi } from 'vitest';
import { type CollapseDrag, collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { storeOrderCommit } from './dnd/controlledOrder.js';
import type { AcceptPolicy } from './drag-engine/types.js';
import type { GeometrySource } from './focus/types.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy, Rect } from './layout-types.js';
import { applyMove, resolveMove } from './move.js';
import { asNodeId, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

type Rects = Record<string, Rect>;

function geometryOf(map: Rects): GeometrySource {
  return { rectOf: (nid) => map[nid] ?? null };
}

/** One strip zone holding a b c left to right. */
function row(parent = 'z', store = new Store()): { store: Store; geometry: GeometrySource } {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id(parent) }),
  );
  store.showNode(id(parent));
  for (const c of ['a', 'b', 'c']) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id(parent) }));
    store.showNode(id(c));
  }
  return {
    store,
    geometry: geometryOf({
      a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      b: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      c: { x: 200, y: 0, z: 0, w: 100, h: 100 },
    }),
  };
}

/** Two strip zones side by side: z1 holds a b, z2 holds c d. */
function twoZones(store = new Store()): { store: Store; geometry: GeometrySource } {
  for (const z of ['z1', 'z2']) {
    store.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id(z) }),
    );
    store.showNode(id(z));
  }
  const pairs: [string, string][] = [
    ['a', 'z1'],
    ['b', 'z1'],
    ['c', 'z2'],
    ['d', 'z2'],
  ];
  for (const [c, z] of pairs) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id(z) }));
    store.showNode(id(c));
  }
  return {
    store,
    geometry: geometryOf({
      a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      b: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      c: { x: 300, y: 0, z: 0, w: 100, h: 100 },
      d: { x: 400, y: 0, z: 0, w: 100, h: 100 },
    }),
  };
}

const order = (store: Store, parent: string) =>
  store.getNode(id(parent))?.container?.childOrder.map(String);

describe('controlled directional moves', () => {
  it.each([false, true])('proposes a reorder without writing to the Store (bound: %s)', (bind) => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry });
    const commit = vi.fn();

    applyMove(store, plan!, {
      orderControlFor: (parent) => {
        if (parent !== id('z')) return undefined;
        return bind ? (order, change) => commit(order, change) : commit;
      },
    });

    expect(commit).toHaveBeenCalledWith([id('b'), id('a'), id('c')], {
      movedId: id('a'),
      fromParentId: id('z'),
      toParentId: id('z'),
      insertIndex: 1,
    });
    expect(store.getContainerView(id('z'))?.childOrder).toEqual([id('a'), id('b'), id('c')]);
  });

  it('refuses a transfer whose departure would prune a controlled ancestor slot', () => {
    const { store, geometry } = twoZones();
    store.registerNode(
      createNode({
        id: id('group'),
        parentId: id('z1'),
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.showNode(id('group'));
    store.moveNode(id('b'), id('group'));
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    expect(resolveMove(input)).toMatchObject({ kind: 'reparent', parentId: id('z2') });
    const controlled = vi.fn();
    expect(
      resolveMove({
        ...input,
        orderControlFor: (parent) => (parent === id('z1') ? controlled : undefined),
      }),
    ).toBeNull();
    expect(controlled).not.toHaveBeenCalled();
  });

  it.each(['z1', 'z2'] as const)(
    'proposes a transfer without writing when only %s is controlled',
    (controlled) => {
      const { store, geometry } = twoZones();
      const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
      const commit = vi.fn();

      applyMove(store, plan!, {
        orderControlFor: (parent) => (parent === id(controlled) ? commit : undefined),
      });

      expect(commit).toHaveBeenCalledWith(
        controlled === 'z1' ? [id('a')] : [id('b'), id('c'), id('d')],
        {
          movedId: id('b'),
          fromParentId: id('z1'),
          toParentId: id('z2'),
          insertIndex: 0,
          toOrder: [id('b'), id('c'), id('d')],
        },
      );
      expect(store.truth.getParent(id('b'))?.id).toBe(id('z1'));
      expect(store.getContainerView(id('z2'))?.childOrder).toEqual([id('c'), id('d')]);
    },
  );
});

it('moves into a pane an unmeasured headless strip draws open', () => {
  const { store, geometry: rects } = row('z', new Store({ collapsePolicy: collapse({ to: 0 }) }));
  store.ensureContainer(id('b'), 'strip', {});
  const geometry: GeometrySource = {
    ...rects,
    isCollapsed: (pane) => (pane === id('b') ? false : undefined),
  };
  const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
  expect(plan).toMatchObject({ kind: 'reorder', occupant: id('b') });
  applyMove(store, plan, { geometry });
  expect(order(store, 'z')).toEqual(['b', 'a', 'c']);
});

it.each(['geometry', 'explicit'])('uses the %s drag for navigation and admission', (source) => {
  const store = new Store({ collapsePolicy: collapse({ to: 0, dragTo: 80 }) });
  for (const zone of ['z1', 'z2'])
    store.registerNode(
      createNode({ id: id(zone), container: { strategyId: 'strip', config: { fill: true } } }),
    );
  store.registerNode(createNode({ id: id('editor'), focus: true, parentId: id('z1') }));
  for (const pane of ['tray', 'search'])
    store.registerNode(createNode({ id: id(pane), focus: true, parentId: id('z2') }));
  store.ensureContainer(id('tray'), 'strip', {});
  for (const pane of ['z1', 'z2', 'editor', 'tray', 'search']) store.showNode(id(pane));
  let drag: CollapseDrag | null = { ids: [id('search')], accepts: (at) => at === id('tray') };
  const activeDrag = () => drag;
  runStrategyForContainer(store, id('z2'), { w: 400, h: 100 }, stripStrategy, undefined);
  const geometry = {
    ...geometryOf({
      editor: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      tray: { x: 100, y: 0, z: 0, w: 80, h: 100 },
      search: { x: 180, y: 0, z: 0, w: 320, h: 100 },
    }),
    ...(source === 'geometry' ? { activeDrag } : {}),
  };
  const acceptance = {
    ...(source === 'geometry' ? { geometry } : { activeDrag }),
    acceptPolicyFor: () =>
      (({ items }) =>
        items.find((item) => item.id === 'tray')?.collapse?.extent === 80) as AcceptPolicy,
  };
  const plan = resolveMove({
    store,
    from: id('editor'),
    direction: 'right',
    geometry,
    acceptPolicyFor: acceptance.acceptPolicyFor,
    ...(source === 'explicit' ? { activeDrag } : {}),
  })!;
  expect(plan).toMatchObject({ kind: 'reparent', parentId: id('z2'), occupant: id('tray') });
  const opened = drag;
  drag = null;
  applyMove(store, plan, acceptance);
  expect(order(store, 'z2')).toEqual(['tray', 'search']);
  drag = opened;
  applyMove(store, plan, acceptance);
  expect(order(store, 'z2')).toEqual(['editor', 'tray', 'search']);
});

describe('a focused pane moved into a stack', () => {
  const stacks = {
    stack: { strategy: stackStrategy, wrap: (bag: object) => bag },
    paged: { strategy: pageStrategy(stackStrategy), wrap: (inner: object) => ({ inner }) },
  };
  /** Moves `b` from z1 onto the stack's selected tab `d`, and returns the stack's options. */
  function moveOntoTab(
    kind: keyof typeof stacks,
    { focus = true, commit }: { focus?: boolean; commit?: () => void } = {},
  ) {
    const { strategy, wrap } = stacks[kind];
    const { store, geometry } = twoZones(new Store({ strategies: { [kind]: strategy as never } }));
    store.setStrategy(id('z2'), kind);
    store.updateContainerConfig(id('z2'), wrap({ activeId: 'd' }));
    if (focus) store.focusNode(id('b'));
    const input = {
      store,
      from: id('b'),
      direction: 'right' as const,
      geometry: { rectOf: (pane: NodeId) => (pane === 'c' ? null : geometry.rectOf(pane)) },
    };
    const acceptance = commit
      ? { orderControlFor: (at: NodeId) => (at === id('z2') ? commit : undefined) }
      : {};
    applyMove(store, resolveMove({ ...input, ...acceptance })!, acceptance);
    const config = store.truth.getNode(id('z2'))?.container?.config as { inner?: object };
    return { store, active: ((config.inner ?? config) as { activeId?: string }).activeId };
  }

  it.each(['stack', 'paged'] as const)('is the tab a %s shows', (kind) => {
    const { store, active } = moveOntoTab(kind);
    expect(order(store, 'z2')).toContain('b');
    expect(active).toBe('b');
    expect(store.focusedId).toBe('b');
  });

  it('refuses a focused transfer routed by a pin onto a different flowed page', () => {
    const strategy = pageStrategy(gridStrategy);
    const { store, geometry } = twoZones(new Store({ strategies: { pager: strategy } }));
    store.unregisterNode(id('d'));
    store.setStrategy(id('z2'), 'pager');
    store.updateContainerConfig(id('z2'), {
      mode: 'flowed',
      inner: { cols: 1, cell: { w: 100, h: 100 } },
    });
    const host = new ContainerHost(store, id('z2'), new Map([['pager', strategy]]));
    host.setViewport({ w: 100, h: 132 });
    store.setPinned(id('c'), 0);
    store.focusNode(id('b'));
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    expect(resolveMove(input)).toBeNull();
    applyMove(store, {
      kind: 'reparent',
      id: id('b'),
      fromParentId: id('z1'),
      parentId: id('z2'),
      at: 0,
    });
    expect(order(store, 'z1')).toContain('b');
    expect(store.focusedId).toBe('b');
    host.destroy();
  });

  it('leaves the selected tab alone for a pane without focus', () => {
    const { store, active } = moveOntoTab('stack', { focus: false });
    expect(order(store, 'z2')).toContain('b');
    expect(active).toBe('d');
  });

  it('writes no selection where a host owns the order', () => {
    const commit = vi.fn();
    const { store, active } = moveOntoTab('stack', { commit });
    expect(commit).toHaveBeenCalledOnce();
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    expect(active).toBe('d');
  });
});

describe('a transfer settles where its plan said', () => {
  const right = { from: id('b'), direction: 'right' as const };
  /** `z2` drawn by a strip whose `land` hook also writes through the store. */
  function landing(land: (store: Store) => void) {
    const { store, geometry } = twoZones();
    store.updateContainerConfig(id('z2'), { fill: true });
    const strategies = new Map([
      [
        'strip',
        {
          ...stripStrategy,
          land: ({ state, store }: { state: unknown; store: Store }) => {
            land(store);
            return state;
          },
        } as never,
      ],
    ]);
    const host = new ContainerHost(store, id('z2'), strategies);
    host.setViewport({ w: 400, h: 100 });
    return { store, geometry, host };
  }

  it('names the redirected parent and refuses another parent at the same slot', () => {
    let destination = id('third');
    const { store, geometry, host } = landing((s) => s.moveNode(id('b'), destination, 0));
    for (const parent of ['third', 'fourth']) {
      store.registerNode(
        createNode({ id: id(parent), container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id(parent));
    }
    const plan = resolveMove({ store, geometry, ...right })!;
    expect(plan).toMatchObject({ parentId: id('third'), at: 0, anchorParentId: id('z2') });
    destination = id('fourth');
    applyMove(store, plan);
    expect(order(store, 'z1')).toEqual(['a', 'b']);
    destination = id('third');
    applyMove(store, plan);
    expect(order(store, 'third')).toEqual(['b']);
    host.destroy();
  });

  it('refuses a new same-slot redirect after resolving an ordinary transfer', () => {
    let redirect = false;
    const { store, geometry, host } = landing((s) => {
      if (redirect) s.moveNode(id('b'), id('third'), 0);
    });
    store.registerNode(
      createNode({ id: id('third'), container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(id('third'));
    const plan = resolveMove({ store, geometry, ...right })!;
    expect(plan).toMatchObject({ parentId: id('z2'), at: 0 });
    redirect = true;
    applyMove(store, plan);
    expect(order(store, 'z1')).toEqual(['a', 'b']);
    host.destroy();
  });

  it('names the slot a landing hook gives the arrival', () => {
    let last = true;
    const { store, geometry, host } = landing((s) => {
      s.setChildOrder(id('z2'), (last ? ['c', 'd', 'b'] : ['c', 'b', 'd']).map(id));
    });
    const plan = resolveMove({ store, geometry, ...right })!;
    expect(plan).toMatchObject({ at: 2, occupant: id('c'), anchorAt: 0 });
    // The hook now lands arrivals elsewhere, so the saved plan is stale.
    last = false;
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    last = true;
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'd', 'b']);
    host.destroy();
  });

  it('leaves a third container’s controlled order to its owner', () => {
    const { store, geometry, host } = landing((s) =>
      s.setChildOrder(id('overview'), ['y', 'x'].map(id)),
    );
    store.registerNode(
      createNode({ id: id('overview'), container: { strategyId: 'strip', config: {} } }),
    );
    for (const pane of ['x', 'y'])
      store.registerNode(createNode({ id: id(pane), parentId: id('overview') }));
    const plan = resolveMove({ store, geometry, ...right })!;
    expect(plan.kind).toBe('reparent');
    const commit = vi.fn();
    const orderControlFor = (parent: NodeId) => (parent === id('overview') ? commit : undefined);
    expect(resolveMove({ store, geometry, ...right, orderControlFor })).toBeNull();
    applyMove(store, plan, { orderControlFor });
    expect(order(store, 'overview')).toEqual(['x', 'y']);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    expect(commit).not.toHaveBeenCalled();
    host.destroy();
  });

  it('asks the destination about the order a store-backed commit leaves', () => {
    const { store, geometry } = twoZones();
    store.setPinned(id('c'), 0);
    store.setPinned(id('d'), 1);
    let first = true;
    const commit = storeOrderCommit((next, { movedId }) => {
      store.moveNode(movedId, id('z2'));
      if (first) store.setChildOrder(id('z2'), [movedId, ...next.filter((n) => n !== movedId)]);
    });
    const acceptance = {
      orderControlFor: (parent: NodeId) => (parent === id('z2') ? commit : undefined),
      acceptPolicyFor: () => (({ items }) => items.at(-1)?.id === 'b') as AcceptPolicy,
    };
    const input = { store, geometry, ...right };
    expect(resolveMove({ ...input, ...acceptance })).toBeNull();
    applyMove(store, resolveMove(input)!, acceptance);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    first = false;
    const plan = resolveMove({ ...input, ...acceptance })!;
    expect(plan).toMatchObject({ at: 2 });
    applyMove(store, plan, acceptance);
    expect(order(store, 'z2')).toEqual(['c', 'd', 'b']);
  });

  it('reports the slot asked for, not the one pins route it to', () => {
    const { store, geometry } = twoZones();
    store.setPinned(id('c'), 0);
    const commit = vi.fn();
    const orderControlFor = (parent: NodeId) => (parent === id('z2') ? commit : undefined);
    const plan = resolveMove({ store, geometry, ...right, orderControlFor })!;
    expect(plan).toMatchObject({ at: 1, anchorAt: 0 });
    applyMove(store, plan, { orderControlFor });
    expect(commit).toHaveBeenCalledWith(
      ['c', 'b', 'd'],
      expect.objectContaining({ insertIndex: 0, toOrder: ['c', 'b', 'd'] }),
    );
  });
});

describe('resolveMove — within one parent', () => {
  it('reports a store order owner’s settled slot and refuses an inert reorder', () => {
    const { store, geometry } = row();
    let required = id('b');
    const commit = storeOrderCommit((next) =>
      store.setChildOrder(id('z'), [required, ...next.filter((pane) => pane !== required)]),
    );
    const acceptance = { orderControlFor: () => commit };
    const input = { store, geometry, from: id('a'), direction: 'right' as const, ...acceptance };
    required = id('a');
    expect(resolveMove(input)).toBeNull();
    required = id('b');
    required = id('c');
    const plan = resolveMove(input)!;
    expect(plan).toMatchObject({ at: 2, anchorAt: 1 });
    required = id('a');
    applyMove(store, plan, acceptance);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
    required = id('c');
    applyMove(store, plan, acceptance);
    expect(order(store, 'z')).toEqual(['c', 'b', 'a']);
  });

  it('right takes the index of the node it passes', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    expect(plan).toEqual({
      kind: 'reorder',
      id: id('b'),
      parentId: id('z'),
      fromAt: 1,
      at: 2,
      occupant: id('c'),
    });
  });

  it('left takes the index of the node it passes', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('b'), direction: 'left', geometry });
    expect(plan).toEqual({
      kind: 'reorder',
      id: id('b'),
      parentId: id('z'),
      fromAt: 1,
      at: 0,
      occupant: id('a'),
    });
  });

  it('returns null at the edge rather than wrapping', () => {
    const { store, geometry } = row();
    expect(resolveMove({ store, from: id('c'), direction: 'right', geometry })).toBeNull();
  });

  it('reorders children of an empty-string parent id', () => {
    const { store, geometry } = row('');
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    expect(plan).toEqual({
      kind: 'reorder',
      id: id('b'),
      parentId: id(''),
      fromAt: 1,
      at: 2,
      occupant: id('c'),
    });
  });

  it('moves past the same pin in either direction', () => {
    const { store, geometry } = row();
    store.setPinned(id('b'), 1);
    const right = resolveMove({ store, from: id('a'), direction: 'right', geometry });
    expect(right).not.toBeNull();
    applyMove(store, right!);
    expect(order(store, 'z')).toEqual(['c', 'b', 'a']);

    const reversed = geometryOf({
      c: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      b: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      a: { x: 200, y: 0, z: 0, w: 100, h: 100 },
    });
    const left = resolveMove({ store, from: id('a'), direction: 'left', geometry: reversed });
    expect(left).not.toBeNull();
    applyMove(store, left!);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('ignores a saved reorder once the pane has left its planned parent', () => {
    const { store, geometry } = twoZones();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry });
    expect(plan?.kind).toBe('reorder');
    store.moveNode(id('a'), id('z2'));
    applyMove(store, plan!);
    expect(order(store, 'z2')).toEqual(['c', 'd', 'a']);
  });

  it.each(['a', 'b'])('ignores a delayed reorder after %s hides', (hidden) => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reorder', occupant: id('b') });
    store.hideNode(id(hidden));
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('checks the original navigation target when pins route a reorder past it', () => {
    const { store, geometry } = row();
    store.setPinned(id('b'), 1);
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reorder', occupant: id('c'), target: id('b') });
    store.hideNode(id('b'));
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('expires a reorder when the source moved to the other side of its anchor', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ fromAt: 0, at: 1, occupant: id('b') });
    store.setChildOrder(id('z'), ['c', 'b', 'a'].map(id));
    const commit = vi.fn();
    applyMove(store, plan, { orderControlFor: () => commit });
    applyMove(store, plan);
    expect(commit).not.toHaveBeenCalled();
    expect(order(store, 'z')).toEqual(['c', 'b', 'a']);
  });

  it('expires a pin-routed reorder when releasing the pin opens the earlier slot', () => {
    const { store, geometry } = row();
    const input = { store, from: id('a'), direction: 'right' as const, geometry };
    store.setPinned(id('b'), 1);
    const plan = resolveMove(input)!;
    expect(plan).toMatchObject({ fromAt: 0, at: 2, target: id('b') });
    store.unpin(id('b'));
    expect(resolveMove(input)).toMatchObject({ at: 1 });
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('rechecks live sibling order policy before applying a saved reorder', () => {
    const { store, geometry } = row();
    let allows = true;
    const allowsSiblingReorder = () => allows;
    const plan = resolveMove({
      store,
      from: id('a'),
      direction: 'right',
      geometry,
      allowsSiblingReorder,
    })!;
    expect(plan.kind).toBe('reorder');
    allows = false;
    const controlled = vi.fn();
    applyMove(store, plan, { allowsSiblingReorder, orderControlFor: () => controlled });
    applyMove(store, plan, { allowsSiblingReorder });
    expect(controlled).not.toHaveBeenCalled();
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('applies a saved user reorder after its parent is arrange-locked', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry });
    expect(plan?.kind).toBe('reorder');
    store.setLock(id('z'), { arrange: true });
    expect(() => applyMove(store, plan!)).not.toThrow();
    expect(order(store, 'z')).toEqual(['b', 'a', 'c']);
  });

  it.each(['accept', 'dragOut'] as const)(
    'refuses sibling moves under the parent %s lock',
    (axis) => {
      const { store, geometry } = row();
      const input = { store, from: id('a'), direction: 'right' as const, geometry };
      const plan = resolveMove(input)!;
      expect(plan.kind).toBe('reorder');
      store.setLock(id('z'), { [axis]: true });
      expect(resolveMove(input)).toBeNull();
      applyMove(store, plan);
      expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
    },
  );

  it('ignores a saved reorder after another child takes the displayed destination', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ occupant: id('b'), at: 1 });
    store.setChildOrder(id('z'), ['a', 'c', 'b'].map(id));
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'c', 'b']);
  });

  it('waits for the published order after a directional move', () => {
    const { store, geometry } = row('z', new Store({ throttle: { notifyMs: 1000 } }));
    store.flushNow();
    const input = { store, from: id('a'), direction: 'right' as const, geometry };
    applyMove(store, resolveMove(input)!);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
    expect(store.truth.getNode(id('z'))?.container?.childOrder).toEqual(['b', 'a', 'c']);
    expect(resolveMove(input)).toBeNull();
    store.flushNow();
    const refreshed = geometryOf({
      b: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      a: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      c: { x: 200, y: 0, z: 0, w: 100, h: 100 },
    });
    expect(resolveMove({ ...input, geometry: refreshed })).toMatchObject({
      at: 2,
      occupant: id('c'),
    });
  });

  it('does not propose a reorder that would leave the pane in its slot', () => {
    const { store, geometry } = row();
    store.unregisterNode(id('c'));
    store.setPinned(id('b'), 1);
    expect(resolveMove({ store, from: id('a'), direction: 'right', geometry })).toBeNull();
  });

  it('defers an arrow move when its visible target just reparented at truth', () => {
    const { store, geometry } = row('z', new Store({ throttle: { notifyMs: 1000 } }));
    const below = id('below');
    store.registerNode(createNode({ id: below, container: { strategyId: 'strip', config: {} } }));
    store.showNode(below);
    store.flushNow();
    store.moveNode(id('b'), below);
    expect(store.getNode(id('b'))?.membership?.parentId).toBe(id('z'));
    expect(store.truth.getNode(id('b'))?.membership?.parentId).toBe(below);
    expect(resolveMove({ store, from: id('a'), direction: 'right', geometry })).toBeNull();
  });

  it('applying a reorder rewrites childOrder', () => {
    const { store, geometry } = row();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    if (plan) applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'c', 'b']);
  });
});

describe('resolveMove — across parents', () => {
  it.each(['reparent', 'reorder'])(
    'defers a transfer after an unpublished ancestor %s',
    (change) => {
      const { store, geometry } = twoZones(new Store({ throttle: { notifyMs: 1000 } }));
      const group = id('group');
      store.registerNode(
        createNode({
          id: group,
          parentId: id('z2'),
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.showNode(group);
      store.moveNode(id('c'), group);
      store.flushNow();
      const input = { store, from: id('b'), direction: 'right' as const, geometry };
      expect(resolveMove(input)).toMatchObject({ parentId: group });
      if (change === 'reparent') store.moveNode(group, id('z1'));
      else store.setChildOrder(id('z2'), [group, id('d')]);
      expect(resolveMove(input)).toBeNull();
      store.flushNow();
      expect(resolveMove(input)).toMatchObject({ parentId: group });
    },
  );

  it('reparents into the container the target leaf lives in', () => {
    const { store, geometry } = twoZones();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    expect(plan).toEqual({
      kind: 'reparent',
      id: id('b'),
      fromParentId: id('z1'),
      parentId: id('z2'),
      at: 0,
      occupant: id('c'),
    });
  });

  it('reports the actual insertion slot after a pinned navigation target', () => {
    const { store, geometry } = twoZones();
    store.setPinned(id('c'), 0);
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ at: 1, occupant: id('c'), anchorAt: 0 });
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'b', 'd']);
  });

  it('ignores a delayed transfer when its anchor moves or pin routing changes', () => {
    const { store, geometry } = twoZones();
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    const plan = resolveMove(input)!;
    store.setChildOrder(id('z2'), ['d', 'c'].map(id));
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['d', 'c']);
    store.setChildOrder(id('z2'), ['c', 'd'].map(id));
    store.setPinned(id('c'), 0);
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
  });

  it('applying a reparent moves the node between containers', () => {
    const { store, geometry } = twoZones();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    if (plan) applyMove(store, plan);
    expect(order(store, 'z1')).toEqual(['a']);
    expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
  });

  it.each([false, true])(
    'refuses an occupant-free transfer into a hidden branch (ancestor: %s)',
    (ancestor) => {
      const { store } = twoZones();
      const stack = id('stack');
      store.registerNode(
        createNode({
          id: stack,
          parentId: id('z2'),
          container: { strategyId: 'stack', config: {} },
        }),
      );
      store.showNode(stack);
      store.hideNode(ancestor ? id('z2') : stack);
      applyMove(store, {
        kind: 'reparent',
        id: id('b'),
        fromParentId: id('z1'),
        parentId: stack,
        at: 0,
      });
      expect(store.truth.getParent(id('b'))?.id).toBe(id('z1'));
    },
  );

  it('ignores a deferred transfer if the previewed destination was hidden', () => {
    const { store, geometry } = twoZones();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reparent', occupant: id('c'), at: 0 });
    store.hideNode(id('c'));
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    applyMove(store, plan);
    expect(store.truth.getParent(id('b'))?.id).toBe(id('z1'));
  });

  it('ignores a deferred transfer after its source hides', () => {
    const { store, geometry } = twoZones();
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan.kind).toBe('reparent');
    store.hideNode(id('b'));
    applyMove(store, plan);
    expect(store.truth.getParent(id('b'))?.id).toBe(id('z1'));
  });

  it('ignores a deferred transfer after the source group hides', () => {
    const { store, geometry } = twoZones();
    store.registerNode(
      createNode({
        id: id('group'),
        parentId: id('z1'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('group'));
    store.moveNode(id('b'), id('group'));
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reparent', parentId: id('z2') });
    store.hideNode(id('group'));
    expect(store.truth.getNode(id('b'))?.lifecycle.state).toBe('visible');
    applyMove(store, plan);
    expect(store.truth.getParent(id('b'))?.id).toBe(id('group'));
  });

  it('ignores a deferred transfer after its destination stack shows a different tab', () => {
    const { store, geometry } = twoZones();
    store.setStrategy(id('z2'), 'stack');
    store.setActiveChild(id('z2'), id('c'));
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reparent', occupant: id('c') });
    store.setActiveChild(id('z2'), id('d'));
    expect(store.truth.getNode(id('c'))?.lifecycle.state).toBe('visible');
    applyMove(store, plan);
    expect(store.truth.getParent(id('b'))?.id).toBe(id('z1'));
  });

  describe('with a supplied strategy nothing has drawn', () => {
    const tabs: LayoutStrategy = {
      name: 'tabs',
      layout: () => ({ placements: new Map(), affordances: [] }),
      shownChildren: ({ options }) => (options as { shown: string[] }).shown,
    };
    const setup = (strategy: LayoutStrategy, ...shown: string[]) => {
      const { store, geometry } = twoZones();
      const custom = shown.includes('c') ? 'z2' : 'z1';
      store.setStrategy(id(custom), 'tabs');
      store.updateContainerConfig(id(custom), { shown });
      const strategies = new Map([['tabs', strategy as never]]);
      return { store, geometry, strategies, custom: id(custom) };
    };

    it('ignores a transfer whose target tab was withheld after it resolved', () => {
      const { store, geometry, strategies, custom } = setup(tabs, 'c');
      const input = { store, geometry, strategies, from: id('b'), direction: 'right' as const };
      const plan = resolveMove(input)!;
      expect(plan).toMatchObject({ kind: 'reparent', occupant: id('c') });
      store.updateContainerConfig(custom, { shown: ['d'] });
      applyMove(store, plan, { strategies });
      expect(order(store, 'z1')).toEqual(['a', 'b']);
      store.updateContainerConfig(custom, { shown: ['c'] });
      applyMove(store, plan, { strategies });
      expect(order(store, 'z1')).toEqual(['a']);
    });

    it('ignores a transfer whose source was withheld after it resolved', () => {
      const { store, geometry, strategies, custom } = setup(tabs, 'b');
      const input = { store, geometry, strategies, from: id('b'), direction: 'right' as const };
      const plan = resolveMove(input)!;
      expect(plan).toMatchObject({ kind: 'reparent', occupant: id('c') });
      store.updateContainerConfig(custom, { shown: ['a'] });
      applyMove(store, plan, { strategies });
      expect(order(store, 'z1')).toEqual(['a', 'b']);
      expect(resolveMove(input)).toBeNull();
    });

    it('ignores a reorder whose neighbor was withheld after it resolved', () => {
      const { store, geometry, strategies, custom } = setup(tabs, 'a', 'b');
      const input = { store, geometry, strategies, from: id('a'), direction: 'right' as const };
      const plan = resolveMove(input)!;
      expect(plan).toMatchObject({ kind: 'reorder', occupant: id('b') });
      store.updateContainerConfig(custom, { shown: ['a'] });
      applyMove(store, plan, { strategies });
      expect(order(store, 'z1')).toEqual(['a', 'b']);
    });

    it('moves toward a pane whose strategy cannot say what it shows', () => {
      const { shownChildren: _, ...silent } = tabs;
      const { store, geometry, strategies } = setup(silent, 'c');
      const plan = resolveMove({
        store,
        geometry,
        strategies,
        from: id('b'),
        direction: 'right',
      })!;
      applyMove(store, plan, { strategies });
      expect(order(store, 'z1')).toEqual(['a']);
    });
  });

  it('advertises the final transfer slot after the source group prunes', () => {
    const { store, geometry } = row();
    store.registerNode(
      createNode({
        id: id('group'),
        parentId: id('z'),
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.showNode(id('group'));
    store.moveNode(id('b'), id('group'));
    store.setChildOrder(id('z'), ['group', 'a', 'c'].map(id));
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reparent', at: 1, anchorAt: 2, occupant: id('c') });
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
    expect(store.truth.getNode(id('group'))).toBeUndefined();
  });

  it('does not consult a dormant strategy when moving into a CSS-flow zone', () => {
    const { store, geometry } = twoZones();
    store.updateContainerConfig(id('z2'), { maxItems: 2 });
    const input = {
      store,
      from: id('b'),
      direction: 'right' as const,
      geometry,
      strategies: new Map([['strip', stripStrategy]]),
    };
    expect(resolveMove(input)).toBeNull();
    store.setHints(id('z2'), { render: 'flow' });
    const plan = resolveMove(input)!;
    expect(plan.kind).toBe('reparent');
    store.updateContainerConfig(id('z2'), { accepts: { max: 2 } });
    applyMove(store, plan, input);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    store.updateContainerConfig(id('z2'), { accepts: undefined });
    applyMove(store, plan, input);
    expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
  });

  it('rechecks the same acceptance policy before applying a transfer', () => {
    const { store, geometry } = twoZones();
    let capacity = 3;
    const acceptPolicyFor =
      (parentId: NodeId) =>
      ({ items }: { items: readonly unknown[] }) =>
        parentId === id('z2') && items.length > capacity ? false : undefined;
    const input = { store, from: id('b'), direction: 'right' as const, geometry, acceptPolicyFor };
    const plan = resolveMove(input);
    expect(plan?.kind).toBe('reparent');
    if (!plan) throw new Error('Expected a valid transfer before the cap changed');

    capacity = 2;
    expect(resolveMove(input)).toBeNull();
    applyMove(store, plan, { acceptPolicyFor });
    expect(order(store, 'z2')).toEqual(['c', 'd']);
  });

  it('checks the planned insertion slot at resolve time and again before committing', () => {
    const { store, geometry } = twoZones();
    const acceptPolicyFor =
      () =>
      ({ items }: { items: readonly { id: NodeId }[] }) =>
        items.at(-1)?.id === id('d');
    const plan = resolveMove({
      store,
      from: id('b'),
      direction: 'right',
      geometry,
      acceptPolicyFor,
    });
    expect(plan?.kind).toBe('reparent');
    applyMove(store, plan!, { acceptPolicyFor });
    expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
  });

  it('rechecks destination locks and natural size when applying a keyboard transfer', () => {
    const { store, geometry } = twoZones();
    store.setHints(id('b'), { sizing: { w: 'content' } });
    let width = 80;
    const acceptance = {
      naturalSizeOf: () => ({ w: width, h: 50 }),
      acceptPolicyFor:
        () =>
        ({ items }: { items: readonly { id: string; natural?: { w: number } }[] }) =>
          (items.find(({ id }) => id === 'b')?.natural?.w ?? Infinity) <= 100,
    };
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry, ...acceptance });
    expect(plan?.kind).toBe('reparent');
    width = 120;
    applyMove(store, plan!, acceptance);
    expect(order(store, 'z1')).toEqual(['a', 'b']);
    width = 80;
    store.setLock(id('z2'), { accept: true });
    expect(() => applyMove(store, plan!, acceptance)).not.toThrow();
    expect(order(store, 'z1')).toEqual(['a', 'b']);
    store.setLock(id('z2'), { accept: false });
    applyMove(store, plan!, acceptance);
    expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
  });

  it('honors declarative target capacity even without a controller', () => {
    const { store, geometry } = twoZones();
    store.updateContainerConfig(id('z2'), { accepts: { max: 2 } });
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toBeNull();
  });

  it('uses the attached host’s content measurement without a DragProvider', () => {
    const { store, geometry } = twoZones();
    store.setHints(id('b'), { sizing: { w: 'content' } });
    const measured = new ContainerHost(
      store,
      id('z1'),
      new Map([['strip', stripStrategy as never]]),
    );
    const destination = new ContainerHost(
      store,
      id('z2'),
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            canAccept: (items: readonly { id: string; natural?: { w: number } }[]) =>
              (items.find(({ id }) => id === 'b')?.natural?.w ?? Infinity) <= 100,
          } as never,
        ],
      ]),
    );
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    try {
      measured.setNaturalSize(id('b'), { w: 80, h: 40 });
      const plan = resolveMove(input);
      expect(plan?.kind).toBe('reparent');
      measured.setNaturalSize(id('b'), { w: 110, h: 40 });
      applyMove(store, plan!);
      expect(order(store, 'z1')).toEqual(['a', 'b']);
      measured.setNaturalSize(id('b'), { w: 90, h: 40 });
      applyMove(store, plan!);
      expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
    } finally {
      destination.destroy();
      measured.destroy();
    }
  });

  describe('with sizes only a headless layout was given', () => {
    type Measured = { id: string; natural?: { w: number } };
    const draw = (store: Store, zone: string, sizes: Record<string, number>, most?: number) =>
      runStrategyForContainer(
        store,
        id(zone),
        { w: 400, h: 100 },
        most === undefined
          ? stripStrategy
          : {
              ...stripStrategy,
              canAccept: (items: Measured[]) =>
                items.reduce((sum, item) => sum + (item.natural?.w ?? Infinity), 0) <= most,
            },
        undefined,
        undefined,
        new Map(Object.entries(sizes).map(([pane, w]) => [pane, { w, h: 40 }])),
      );
    const content = (store: Store, ...panes: string[]) => {
      for (const pane of panes) store.setHints(id(pane), { sizing: { w: 'content' } });
    };

    it.each([
      { from: 'the arriving pane', sizes: { a: 10, b: 200 }, grown: { c: 40, d: 40 } },
      { from: 'a resident', sizes: { a: 10, b: 40 }, grown: { c: 200, d: 40 } },
    ])('counts what $from measured', ({ sizes, grown }) => {
      const { store, geometry } = twoZones();
      content(store, 'b', 'c', 'd');
      const input = { store, from: id('b'), direction: 'right' as const, geometry };
      draw(store, 'z1', { a: 10, b: 40 });
      draw(store, 'z2', { c: 40, d: 40 }, 150);
      const plan = resolveMove(input)!;
      expect(plan?.kind).toBe('reparent');

      draw(store, 'z1', sizes);
      draw(store, 'z2', grown, 150);
      expect(resolveMove(input)).toBeNull();
      applyMove(store, plan);
      expect(order(store, 'z1')).toEqual(['a', 'b']);

      draw(store, 'z1', { a: 10, b: 40 });
      draw(store, 'z2', { c: 40, d: 40 }, 150);
      applyMove(store, plan);
      expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
    });

    it.each(['leaves', 'is promoted'])('counts a pane that %s as its group prunes', (how) => {
      const { store, geometry } = row();
      const promotes = how === 'is promoted';
      store.registerNode(
        createNode({
          id: id('group'),
          parentId: id('z'),
          container: {
            strategyId: 'strip',
            config: {},
            ...(promotes ? { autoUnsplit: true } : { autoPrune: true }),
          },
        }),
      );
      store.showNode(id('group'));
      if (promotes) store.moveNode(id('a'), id('group'));
      store.moveNode(id('b'), id('group'));
      store.setChildOrder(id('z'), (promotes ? ['group', 'c'] : ['group', 'a', 'c']).map(id));
      content(store, 'a', 'b', 'c');
      const residents = promotes ? { c: 40 } : { a: 40, c: 40 };
      draw(store, 'z', residents, 120);
      draw(store, 'group', { a: 40, b: 40 });
      const input = { store, from: id('b'), direction: 'right' as const, geometry };
      const plan = resolveMove(input)!;
      expect(plan).toMatchObject({ kind: 'reparent', parentId: id('z') });

      draw(store, 'group', promotes ? { a: 90, b: 40 } : { b: 90 });
      expect(resolveMove(input)).toBeNull();
      applyMove(store, plan);
      expect(store.truth.getParent(id('b'))?.id).toBe(id('group'));

      draw(store, 'group', { a: 40, b: 40 });
      applyMove(store, plan);
      expect(store.truth.getParent(id('b'))?.id).toBe(id('z'));
      expect(store.truth.getNode(id('group'))).toBeUndefined();
    });
  });

  it('delivers release listeners after the admitted keyboard transfer is committed', () => {
    const { store, geometry } = twoZones();
    const arrival = id('e');
    const target = id('z2');
    const source = id('b');
    store.registerNode(createNode({ id: arrival, parentId: target }));
    store.showNode(arrival);
    store.hideNode(arrival);
    store.updateContainerConfig(target, { accepts: { max: 3 } });
    const seen: Array<NodeId | undefined> = [];
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id !== source || machine !== 'transit' || to !== 'releasing') return;
      seen.push(store.truth.getNode(source)?.membership?.parentId);
      store.showNode(arrival);
    });
    const plan = resolveMove({ store, from: source, direction: 'right', geometry });
    expect(plan?.kind).toBe('reparent');
    applyMove(store, plan!);
    expect(seen).toEqual([target]);
    expect(store.truth.getNode(arrival)?.lifecycle.state).toBe('visible');
  });

  it('a reparent is one undo step', () => {
    const { store, geometry } = twoZones();
    const seen: string[] = [];
    store.events.on('node.moved', () => seen.push('moved'));
    const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
    if (plan) applyMove(store, plan);
    expect(seen).toEqual(['moved']);
  });
});

describe('resolveMove — refusals', () => {
  it('refuses a node with no parent', () => {
    const { store, geometry } = row();
    expect(resolveMove({ store, from: id('z'), direction: 'right', geometry })).toBeNull();
  });

  it('refuses when the node is move-locked', () => {
    const { store, geometry } = row();
    store.setLock(id('b'), { move: true });
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toBeNull();
  });

  it('refuses when the destination will not accept', () => {
    const { store, geometry } = twoZones();
    store.setLock(id('z2'), { accept: true });
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toBeNull();
  });

  it('refuses when the source will not let go', () => {
    const { store, geometry } = twoZones();
    store.setLock(id('z1'), { dragOut: true });
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toBeNull();
  });

  it('resolves a user reorder while the parent arrangement is locked', () => {
    const { store, geometry } = row();
    store.setLock(id('z'), { arrange: true });
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toMatchObject({
      kind: 'reorder',
      at: 2,
    });
  });

  it('honors the same suspended locks as the move itself', () => {
    const { store, geometry } = row();
    store.setLock(id('b'), { move: true });
    store.withLocksSuspended(() => {
      const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry });
      expect(plan?.kind).toBe('reorder');
      if (plan) applyMove(store, plan);
    });
    expect(order(store, 'z')).toEqual(['a', 'c', 'b']);
  });

  it('reads the live source parent when the published membership still lags', () => {
    const store = new Store({ throttle: { notifyMs: 1000 } });
    const { geometry } = row('z', store);
    const held = id('held');
    store.registerNode(
      createNode({
        id: held,
        lock: { dragOut: true },
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.flushNow();
    store.moveNode(id('b'), held);
    expect(store.getNode(id('b'))?.membership?.parentId).toBe(id('z'));
    expect(resolveMove({ store, from: id('b'), direction: 'right', geometry })).toBeNull();
  });

  it('refuses to move a node inside its own subtree', () => {
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    store.showNode(id('z'));
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('g'),
        parentId: id('z'),
      }),
    );
    store.showNode(id('g'));
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id('x'), parentId: id('g') }));
    store.showNode(id('x'));
    const geometry = geometryOf({
      g: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      x: { x: 100, y: 0, z: 0, w: 100, h: 100 },
    });
    expect(resolveMove({ store, from: id('g'), direction: 'right', geometry })).toBeNull();
  });
});

describe('resolveMove — pins', () => {
  it.each(['left', 'right'] as const)(
    'ignores a pinned fallback across a hidden slot to the %s',
    (direction) => {
      const { store, geometry } = row();
      const from = id(direction === 'right' ? 'a' : 'c');
      const target = id(direction === 'right' ? 'c' : 'a');
      store.setPinned(target, direction === 'right' ? 2 : 0);
      store.hideNode(id('b'));
      expect(resolveMove({ store, from, direction, geometry })).toBeNull();
    },
  );

  it('ignores an invisible pinned fallback slot in a filtered strip', () => {
    const { store, geometry } = row();
    const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy]]), {
      includeChild: (node) => node.id !== id('b'),
    });
    host.setViewport({ w: 300, h: 100 });
    store.setPinned(id('c'), 2);
    expect(resolveMove({ store, from: id('a'), direction: 'right', geometry })).toBeNull();
    host.destroy();
  });

  it('passes a pinned pane when a hidden slot still allows a visible move', () => {
    const { store, geometry } = row();
    store.setPinned(id('b'), 1);
    store.hideNode(id('c'));
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reorder', at: 2, target: id('b') });
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['c', 'b', 'a']);
  });

  it('keeps the order when a pinned fallback slot becomes hidden before commit', () => {
    const { store } = row();
    store.setPinned(id('c'), 2);
    const geometry = geometryOf({
      a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      c: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      b: { x: 0, y: 120, z: 0, w: 100, h: 100 },
    });
    const plan = resolveMove({ store, from: id('a'), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind: 'reorder', at: 1, target: id('c') });
    store.hideNode(id('b'));
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('a pinned neighbor keeps its index when passed', () => {
    const { store, geometry } = row();
    store.setPinned(id('a'), 0);
    const plan = resolveMove({ store, from: id('b'), direction: 'left', geometry });
    if (plan) applyMove(store, plan);
    expect(order(store, 'z')?.[0]).toBe('a');
  });
});

describe('live keyboard move admission', () => {
  it.each([false, true])('refuses an in-place cell reorder (wrapped: %s)', (wrapped) => {
    const strategy = wrapped ? pageStrategy(gridStrategy) : gridStrategy;
    const { store, geometry } = row();
    store.unregisterNode(id('c'));
    store.setStrategy(id('z'), 'grid');
    const options = { cols: 2, cell: { w: 100, h: 100 } };
    store.updateContainerConfig(id('z'), wrapped ? { inner: options } : options);
    const host = new ContainerHost(store, id('z'), new Map([['grid', strategy]]));
    host.setViewport({ w: 200, h: 160 });
    store.patchPlacement(id('b'), { cell: { col: 1, row: 0 } });
    expect(resolveMove({ store, from: id('a'), direction: 'right', geometry })).toBeNull();
    applyMove(store, {
      kind: 'reorder',
      id: id('a'),
      parentId: id('z'),
      fromAt: 0,
      at: 1,
      occupant: id('b'),
    });
    expect(order(store, 'z')).toEqual(['a', 'b']);
    host.destroy();
  });

  it('checks sibling acceptance at both resolution and commit', () => {
    const { store, geometry } = row();
    const input = { store, from: id('a'), direction: 'right' as const, geometry };
    const plan = resolveMove(input)!;
    store.updateContainerConfig(id('z'), { accepts: false });
    expect(resolveMove(input)).toBeNull();
    applyMove(store, plan);
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
    store.updateContainerConfig(id('z'), { accepts: undefined });
    const acceptPolicyFor =
      () =>
      ({ items }: { items: readonly { id: string }[] }) =>
        items[0]?.id !== 'b';
    expect(resolveMove({ ...input, acceptPolicyFor })).toBeNull();
    applyMove(store, plan, { acceptPolicyFor });
    expect(order(store, 'z')).toEqual(['a', 'b', 'c']);
  });

  it('seeds a new strategy before checking admission for a keyboard transfer', () => {
    const strategy: LayoutStrategy<{ capacity: number }> = {
      name: 'capacity',
      layout: (input) => stripStrategy.layout({ ...input, state: undefined }),
      initialState: () => ({ capacity: 3 }),
      canAccept: (items, _options, context) => items.length <= context!.state!.capacity,
    };
    const { store, geometry } = twoZones(new Store({ strategies: { capacity: strategy } }));
    store.setStrategy(id('z2'), 'capacity');
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    const plan = resolveMove(input);
    expect(plan).toMatchObject({ parentId: id('z2') });
    applyMove(store, plan!);
    expect(order(store, 'z2')).toEqual(['b', 'c', 'd']);
  });

  it('uses the attached destination host strategy when no registry is passed', () => {
    const { store, geometry } = twoZones();
    const registry = new Map([['strip', stripStrategy as never]]);
    store.updateContainerConfig(id('z2'), { axis: 'x', fill: true });
    const destination = new ContainerHost(store, id('z2'), registry);
    destination.setViewport({ w: 200, h: 100 });
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    const plan = resolveMove(input)!;
    store.updateContainerConfig(id('z2'), { maxItems: 2 });
    expect(resolveMove(input)).toBeNull();
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
    destination.destroy();
  });

  it('uses a headless destination’s known acceptance strategy at hover and commit', () => {
    const { store, geometry } = twoZones();
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    const plan = resolveMove(input)!;
    runStrategyForContainer(
      store,
      id('z2'),
      { w: 200, h: 100 },
      { ...stripStrategy, canAccept: () => false },
      undefined,
    );
    expect(resolveMove(input)).toBeNull();
    applyMove(store, plan);
    expect(order(store, 'z2')).toEqual(['c', 'd']);
  });

  it.each(['order', 'acceptance'] as const)(
    'finishes a transfer before its begin listener changes the %s of the destination',
    (change) => {
      const { store, geometry } = twoZones();
      const plan = resolveMove({ store, from: id('b'), direction: 'right', geometry })!;
      store.events.on('transaction.begin', ({ label }) => {
        if (label !== 'moveNode') return;
        if (change === 'order') store.setChildOrder(id('z2'), [id('d'), id('c'), id('b')]);
        else store.updateContainerConfig(id('z2'), { accepts: false });
      });
      applyMove(store, plan);
      expect(order(store, 'z1')).toEqual(['a']);
      if (change === 'order') expect(order(store, 'z2')).toEqual(['d', 'c', 'b']);
      else {
        expect([...order(store, 'z2')!].sort()).toEqual(['b', 'c', 'd']);
        expect(resolveMove({ store, from: id('a'), direction: 'right', geometry })).toBeNull();
      }
    },
  );

  it('rejects a previous tab under throttled selection with stale geometry', () => {
    const store = new Store({ throttle: { notifyMs: 400 } });
    for (const z of ['z1', 'z2']) {
      store.registerNode(
        createNode({
          id: id(z),
          container: {
            strategyId: z === 'z2' ? 'stack' : 'strip',
            config: z === 'z2' ? { activeId: id('c') } : {},
          },
        }),
      );
      store.showNode(id(z));
    }
    for (const [pane, parent] of [
      ['b', 'z1'],
      ['c', 'z2'],
      ['d', 'z2'],
    ] as const) {
      store.registerNode(createNode({ id: id(pane), parentId: id(parent), focus: true }));
      store.showNode(id(pane));
    }
    store.flushNow();
    const geometry = geometryOf({
      b: { x: 0, y: 0, w: 100, h: 100, z: 0 },
      c: { x: 150, y: 0, w: 100, h: 100, z: 0 },
    });
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    expect(resolveMove(input)).toMatchObject({ occupant: id('c') });
    store.updateContainerConfig(id('z2'), { activeId: id('d') });
    expect(resolveMove(input)).toBeNull();
  });

  it('does not offer a move from a tab that has lost selection in live state', () => {
    const { store, geometry } = twoZones(new Store({ throttle: { notifyMs: 400 } }));
    const source = id('z1');
    store.setStrategy(source, 'stack');
    store.updateContainerConfig(source, { activeId: id('b') });
    store.flushNow();
    const input = { store, from: id('b'), direction: 'right' as const, geometry };
    expect(resolveMove(input)?.kind).toBe('reparent');
    store.setActiveChild(source, id('a'));
    expect(store.getNode(source)?.container?.config).toMatchObject({ activeId: id('b') });
    expect(resolveMove(input)).toBeNull();
  });
});

it.each([
  { setup: row, from: 'a', target: 'b', parent: 'z', kind: 'reorder' },
  { setup: twoZones, from: 'b', target: 'c', parent: 'z2', kind: 'reparent' },
] as const)(
  'rechecks focus scope before a delayed $kind',
  ({ setup, from, target, parent, kind }) => {
    const { store, geometry: rects } = setup();
    let inScope = true;
    const geometry = { ...rects, isInFocusScope: (pane: NodeId) => pane !== id(target) || inScope };
    const plan = resolveMove({ store, from: id(from), direction: 'right', geometry })!;
    expect(plan).toMatchObject({ kind, occupant: id(target) });
    const before = order(store, parent);
    inScope = false;
    applyMove(store, plan, { geometry });
    expect(order(store, parent)).toEqual(before);
    inScope = true;
    applyMove(store, plan, { geometry });
    expect(order(store, parent)).not.toEqual(before);
  },
);
