import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  CapabilityMissingError,
  desktopStrategy,
  InvariantViolationError,
  LockedError,
  type NodeId,
  pageStrategy,
  Store,
} from './index.js';
import { floatingStrategy } from './layout/floating.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import { limitHints } from './layout-node-adapter.js';
import { serialize } from './snapshot/index.js';
import { floatNode } from './tear.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);

/** zone `z` › panels `a`, `b`, `c`. */
function seeded(strategies?: ConstructorParameters<typeof Store>[0]): {
  s: Store;
  z: NodeId;
  a: NodeId;
  b: NodeId;
  c: NodeId;
} {
  const s = new Store(strategies);
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  for (const p of ['a', 'b', 'c']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('z') }));
    s.showNode(id(p));
  }
  return { s, z: id('z'), a: id('a'), b: id('b'), c: id('c') };
}

const order = (s: Store, parent: NodeId) => s.getContainerView(parent)?.childOrder ?? [];

describe('Store.stackNodes', () => {
  it('adds a tab to an existing stack registered under an alias', () => {
    const { s, z, a, b } = seeded();
    const target = id('target');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: target, container: { strategyId: 'tabs', config: {} } }));
    s.moveNode(b, target);
    const host = new ContainerHost(s, target, new Map([['tabs', stackStrategy as never]]));

    s.stackNodes(a, b, { id: wrapper });

    expect(order(s, target)).toEqual([b, a]);
    expect(order(s, z)).not.toContain(a);
    expect(s.getContainerView(target)?.config).toMatchObject({ activeId: a });
    expect(s.truth.getNode(wrapper)).toBeUndefined();
    host.destroy();
  });

  it('adds the tab before a release listener switches the stack’s strategy', () => {
    const { s, a, b } = seeded();
    const stack = id('stack');
    s.registerNode(createNode({ id: stack, container: { strategyId: 'stack', config: {} } }));
    s.moveNode(b, stack);
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing') s.setStrategy(stack, 'strip');
    });

    s.stackNodes(a, b, { id: id('wrapper') });

    expect(order(s, stack)).toEqual([b, a]);
    expect(s.truth.getNode(stack)?.container?.strategyId).toBe('strip');
    expect(s.truth.getNode(a)?.membership?.transit.state).toBe('idle');
  });

  it('keeps an existing stack that cannot unsplit into its destroyed parent', () => {
    const { s, z, a, b } = seeded();
    const stack = id('stack');
    const group = id('group');
    s.registerNode(
      createNode({
        id: stack,
        parentId: z,
        container: { strategyId: 'stack', config: {}, autoUnsplit: true },
      }),
    );
    s.registerNode(
      createNode({
        id: group,
        parentId: stack,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    s.showNode(stack);
    s.showNode(group);
    s.moveNode(a, group);
    s.truth.getNode(z)?.lifecycle.send('destroy');

    s.stackNodes(a, group, { id: b });

    expect(order(s, stack)).toEqual([a]);
    expect(s.truth.getParent(a)?.id).toBe(stack);
    expect(s.truth.getNode(group)).toBeUndefined();
  });

  it('keeps an explicitly cleared stack selection during the wrap', () => {
    const { s, a, b } = seeded();
    const wrapper = id('stack');
    s.events.on('node.moved', ({ id, toParentId }) => {
      if (id !== a || toParentId !== wrapper) return;
      s.setActiveChild(wrapper, b);
      s.updateContainerConfig(wrapper, { activeId: undefined });
    });

    s.stackNodes(a, b, { id: wrapper, config: { show: 'dropped' } });

    expect(order(s, wrapper)).toEqual([b, a]);
    expect(s.getContainerView(wrapper)?.config).toEqual({ show: 'dropped' });
  });

  it('seeds a stack with its requested onto pane active', () => {
    const { s, a, b } = seeded();
    const stack = id('stack');

    s.stackNodes(a, b, { id: stack, config: { activeId: b } });

    expect(order(s, stack)).toEqual([b, a]);
    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
  });

  it('leaves a replacement source where a begin listener registers it', () => {
    const { s, z, a, b } = seeded();
    const stack = id('stack');
    s.registerNode(
      createNode({ id: stack, parentId: z, container: { strategyId: 'stack', config: {} } }),
    );
    s.moveNode(b, stack);
    const prior = s.truth.getNode(a)?.lifecycle;
    s.events.on('transaction.begin', ({ label }) => {
      if (label !== 'stackNodes') return;
      s.unregisterNode(a);
      s.registerNode(createNode({ id: a, parentId: z }));
    });

    s.stackNodes(a, b, { id: id('unused') });

    expect(s.truth.getNode(a)?.lifecycle).not.toBe(prior);
    expect(s.truth.getParent(a)?.id).toBe(z);
    expect(order(s, stack)).toEqual([b]);
  });

  it('reports the wrapper’s slot, then the order a listener gives it', () => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('wrapper');
    s.setPinned(a, 0);
    const reported: [NodeId, number, number][] = [];
    s.events.on('node.reordered', ({ id: moved, fromIndex, toIndex }) => {
      reported.push([moved, fromIndex, toIndex]);
      if (moved === wrapper && toIndex === 0) s.setChildOrder(z, [c, wrapper]);
    });

    s.stackNodes(b, a, { id: wrapper });

    expect(order(s, z)).toEqual([c, wrapper]);
    expect(s.getPinnedIndex(wrapper)).toBe(1);
    expect(reported).toEqual([
      [wrapper, 1, 0],
      [c, 0, 1],
      [c, 1, 0],
      [wrapper, 0, 1],
    ]);
  });

  it('sets the wrapper and tail pins together when taking a held slot', () => {
    const { s, z, a, c } = seeded();
    const tail = id('tail');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: tail, parentId: z }));
    s.setPinned(c, 2);
    s.setPinned(tail, 3);
    const pins: (number | null)[][] = [];
    s.events.on('node.pinnedChanged', ({ id: changed }) => {
      if (changed === wrapper) pins.push([s.getPinnedIndex(tail), s.getPinnedIndex(wrapper)]);
    });
    s.stackNodes(a, c, { id: wrapper });
    expect(order(s, z)).toEqual([id('b'), tail, wrapper]);
    expect(pins).toEqual([[1, 2]]);
  });

  it('keeps the dropped pane active when it leaves the target subtree first', () => {
    const { s, z, a, b } = seeded();
    const group = id('group');
    const wrapper = id('stack');
    s.registerNode(
      createNode({ id: group, parentId: z, container: { strategyId: 'strip', config: {} } }),
    );
    s.showNode(group);
    s.moveNodes([a, b], group);

    s.stackNodes(a, group, { id: wrapper, config: { show: 'dropped' } });

    expect(order(s, wrapper)).toEqual([group, a]);
    expect(order(s, group)).toEqual([b]);
    expect(s.getContainerView(wrapper)?.config).toMatchObject({ activeId: a });
  });
  it('stacks with the target tab before a begin listener moves that tab away', () => {
    const { s, z, a, b, c } = seeded();
    const first = id('first');
    const next = id('next');
    s.stackNodes(a, b, { id: first });
    s.registerNode(
      createNode({ id: next, parentId: z, container: { strategyId: 'stack', config: {} } }),
    );
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'stackNodes') s.moveNode(b, next);
    });

    s.stackNodes(c, b, { id: id('unused') });

    expect([...order(s, first)].sort()).toEqual([a, c]);
    expect(order(s, next)).toEqual([b]);
    expect(s.getContainerView(first)?.config).toMatchObject({ activeId: c });
  });

  it('promotes a pane into its destroy-locked stack under lock suspension', () => {
    const { s, z, a } = seeded();
    const stack = id('stack');
    const group = id('group');
    s.registerNode(
      createNode({
        id: stack,
        parentId: z,
        lock: { destroy: true },
        container: { strategyId: 'stack', config: {}, autoUnsplit: true },
      }),
    );
    s.registerNode(
      createNode({
        id: group,
        parentId: stack,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    s.moveNode(a, group);

    s.withLocksSuspended(() => s.stackNodes(a, group, { id: id('unused') }));

    expect(order(s, stack)).toEqual([a]);
    expect(s.truth.getNode(group)).toBeUndefined();
  });

  it('keeps the zoomed slot when a strip child is wrapped into a stack', () => {
    const { s, z, a, b } = seeded();
    const wrapper = id('stack');
    s.updateContainerConfig(z, { zoom: b });
    s.stackNodes(a, b, { id: wrapper });
    expect(s.getContainerView(z)?.config).toMatchObject({ zoom: wrapper });
  });
  it('keeps zoom dormant when wrapping a hidden strip child', () => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('stack');
    s.updateContainerConfig(z, { zoom: b });
    s.hideNode(b);

    s.stackNodes(a, b, { id: wrapper });

    expect(order(s, z)).toEqual([wrapper, c]);
    expect(s.getContainerView(z)?.config).toMatchObject({ zoom: b });
  });

  it('wraps both nodes in a stack at the onto-child slot', () => {
    const { s, z, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    expect(order(s, z)).toEqual([id('s1'), c]);
    expect(order(s, id('s1'))).toEqual([b, a]);
    expect(s.getNode(id('s1'))?.container?.strategyId).toBe('stack');
  });

  it('keeps the onto-child index rather than appending', () => {
    const { s, z, a, c } = seeded();
    s.stackNodes(a, c, { id: id('s1') });
    expect(order(s, z)).toEqual([id('b'), id('s1')]);
  });

  it('gives the stack the placement the onto-child was carrying', () => {
    const { s, a, b } = seeded();
    s.patchPlacement(b, { size: { w: 120 } });
    s.stackNodes(a, b, { id: id('s1') });
    expect(s.getNode(id('s1'))?.membership?.placement).toMatchObject({ size: { w: 120 } });
  });

  it('keeps the survivor of a dissolved neighbor ahead of the new stack', () => {
    const { s, z, a, b, c } = seeded();
    const oldStack = id('old-stack');
    const newStack = id('new-stack');
    s.stackNodes(b, a, { id: oldStack });

    s.stackNodes(a, c, { id: newStack });

    expect(order(s, z)).toEqual([b, newStack]);
    expect(s.truth.getNode(oldStack)).toBeUndefined();
  });

  it('keeps the inherited pin when the trailing pin must shrink', () => {
    const { s, z, a, c } = seeded();
    const tail = id('tail');
    const stack = id('stack');
    s.registerNode(createNode({ id: tail, parentId: z }));
    s.setPinned(c, 2);
    s.setPinned(tail, 3);

    s.stackNodes(a, c, { id: stack });

    expect(order(s, z).at(2)).toBe(stack);
    expect(s.getPinnedIndex(stack)).toBe(2);
    expect(s.getPinnedIndex(tail)).toBe(order(s, z).indexOf(tail));
  });

  it('takes a pinned cell without displacing its pinned neighbor', () => {
    const { s, z, a, b, c } = seeded();
    const source = id('source');
    s.registerNode(createNode({ id: id('other'), container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ id: source, parentId: id('other') }));
    s.setPinned(a);
    s.setPinned(b);
    const cell = { col: 2, row: 0 };
    s.patchPlacement(a, { cell });
    s.stackNodes(source, a, { id: id('stack') });
    expect(order(s, z)).toEqual([id('stack'), b, c]);
    expect(s.getPinnedIndex(b)).toBe(1);
    expect(s.getPinnedIndex(id('stack'))).toBe(0);
    expect(s.truth.getNode(id('stack'))?.membership?.placement?.cell).toEqual(cell);
  });

  it('refuses to stack a pane onto its parent when the move would prune that parent', () => {
    const { s, z } = seeded();
    const pane = id('pane');
    const own = id('own');
    s.registerNode(
      createNode({
        id: own,
        parentId: z,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    s.registerNode(createNode({ id: pane, parentId: own }));
    const before = serialize(s);
    expect(() => s.stackNodes(pane, own, { id: id('stack') })).toThrow('would dissolve');
    expect(serialize(s)).toEqual(before);
  });

  it('appends into an existing stack instead of nesting a second one', () => {
    const { s, z, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.stackNodes(c, b, { id: id('s2') });
    expect(order(s, id('s1'))).toEqual([b, a, c]);
    expect(s.getNode(id('s2'))).toBeUndefined();
    expect(order(s, z)).toEqual([id('s1')]);
  });

  it.each([undefined, 'dropped'])(
    'falls back to the previous tab when a listener hides the arrival (show %s)',
    (show) => {
      const { s, a, b, c } = seeded();
      const stack = id('stack');
      s.stackNodes(b, a, { id: stack, config: { show, fallback: 'prev' } });
      s.events.on('node.moved', ({ id: moved, toParentId }) => {
        if (moved === c && toParentId === stack) s.hideNode(c);
      });

      s.stackNodes(c, b, { id: id('unused') });

      expect(s.truth.getNode(c)?.lifecycle.state).toBe('hidden');
      expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
    },
  );

  it('honors a dropped-tab observer’s selection in an existing stack', () => {
    const { s, a, b, c } = seeded();
    const stack = id('stack');
    s.stackNodes(b, a, { id: stack, config: { show: 'dropped' } });
    let activations = 0;
    s.events.on('container.configChanged', ({ id: changed, to }) => {
      if (changed === stack && (to as { activeId?: NodeId }).activeId === c) {
        if (++activations === 1) s.setActiveChild(stack, a);
      }
    });

    s.stackNodes(c, b, { id: id('unused') });

    expect(activations).toBe(1);
    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: a });
  });

  it('offers the new stack’s dropped selection only once, after the panes arrive', () => {
    const { s, a, b } = seeded();
    const stack = id('stack');
    const activations: Array<readonly NodeId[]> = [];
    s.events.on('container.configChanged', ({ id: changed, to }) => {
      if (changed === stack && (to as { activeId?: NodeId }).activeId === a) {
        activations.push(order(s, stack));
        if (activations.length === 1) s.setActiveChild(stack, b);
      }
    });

    s.stackNodes(a, b, { id: stack, config: { show: 'dropped' } });

    expect(activations).toEqual([[b, a]]);
    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
  });

  it('keeps an explicit new-stack tab chosen by the source’s depart hook', () => {
    const { s, z, a, b } = seeded();
    const stack = id('stack');
    s.setContainerState(z, {});
    const host = new ContainerHost(
      s,
      z,
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            depart: (leaving: string, state: unknown) => {
              if (leaving === a) s.setActiveChild(stack, b);
              return state;
            },
          } as never,
        ],
      ]),
    );
    try {
      s.stackNodes(a, b, { id: stack, config: { show: 'dropped' } });
      expect(order(s, stack)).toEqual([b, a]);
      expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
    } finally {
      host.destroy();
    }
  });

  it.each([undefined, 'dropped'])(
    'keeps a selection made by a node.moved observer (show %s)',
    (show) => {
      const { s, a, b, c } = seeded();
      const stack = id('stack');
      s.stackNodes(a, b, { id: stack, config: { show } });
      s.events.on('node.moved', ({ id: moved, toParentId }) => {
        if (moved === c && toParentId === stack) s.setActiveChild(stack, b);
      });

      s.stackNodes(c, a, { id: id('unused') });

      expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
    },
  );

  it('keeps the tab a node.moved observer selects in the new stack', () => {
    const { s, a, b } = seeded();
    const stack = id('stack');
    s.events.on('node.moved', ({ id: moved, toParentId }) => {
      if (moved === a && toParentId === stack) s.setActiveChild(stack, b);
    });

    s.stackNodes(a, b, { id: stack, config: { show: 'dropped' } });

    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
  });

  it('keeps the visible active tab when a source starts hidden', () => {
    const { s, a, b, c } = seeded();
    const stack = id('stack');
    s.stackNodes(b, a, { id: stack });
    s.hideNode(c);
    s.stackNodes(c, a, { id: id('unused') });

    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
  });

  it('is one transaction, so one undo step', () => {
    const { s, a, b } = seeded();
    const rec = recordEvents(s, 'transaction.begin', 'transaction.end');
    s.stackNodes(a, b, { id: id('s1') });
    expect(rec.of('transaction.begin')).toHaveLength(1);
    expect(rec.of('transaction.end')).toHaveLength(1);
    rec.stop();
  });

  it('refuses to stack a node onto itself, writing nothing', () => {
    const { s, a } = seeded();
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(a, a, { id: id('s1') })).toThrow();
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses to stack a node onto its own descendant, writing nothing', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('g'),
        parentId: id('z'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: id('a'), parentId: id('g') }));
    s.showNode(id('a'));
    // `a` sits under `g`, and `g`'s parent is a strip — so this reaches the
    // wrap path, where the new stack would land inside `g` and then swallow it.
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(id('g'), id('a'), { id: id('s1') })).toThrow();
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses a move-locked onto-child, writing nothing', () => {
    const { s, a, b } = seeded();
    s.setLock(b, { move: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(a, b, { id: id('s1') })).toThrow(LockedError);
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses an arrange-locked parent, writing nothing', () => {
    const { s, z, a, b } = seeded();
    s.setLock(z, { arrange: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(a, b, { id: id('s1') })).toThrow(LockedError);
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it.each([
    ['source move', 'a', { move: true }],
    ['onto move', 'b', { move: true }],
    ['parent arrange', 'z', { arrange: true }],
    ['parent accept', 'z', { accept: true }],
    ['parent dragOut', 'z', { dragOut: true }],
  ] as const)('stacks under force past a %s lock', (_, target, lock) => {
    const { s, z, a, b, c } = seeded();
    s.setPinned(c);
    s.setLock(id(target), lock);
    s.stackNodes(a, b, { id: id('s1'), force: true });
    expect(order(s, z)).toEqual([id('s1'), c]);
    expect(order(s, id('s1'))).toEqual([b, a]);
  });

  it('adds to an arrange-locked existing stack and shows the new tab', () => {
    const { s, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.setLock(id('s1'), { arrange: true });
    s.stackNodes(c, b, { id: id('s2') });
    expect(order(s, id('s1'))).toEqual([b, a, c]);
    expect(s.getNode(id('s1'))?.container?.config).toMatchObject({ activeId: c });
  });

  it('refuses a move-locked source into an existing stack, writing nothing', () => {
    const { s, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.setLock(c, { move: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(c, b, { id: id('s2') })).toThrow(LockedError);
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses an accept-locked existing stack, writing nothing', () => {
    const { s, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.setLock(id('s1'), { accept: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.stackNodes(c, b, { id: id('s2') })).toThrow(LockedError);
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('sets autoUnsplit, so dragging the last tab out dissolves the stack', () => {
    const { s, z, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.moveNode(a, z);
    expect(s.getNode(id('s1'))).toBeUndefined();
    expect(order(s, z)).toEqual([b, c, a]);
  });

  it('shows the node that was stacked, not the one stacked onto', () => {
    const { s, a, b } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    expect(s.getNode(id('s1'))?.container?.config).toMatchObject({ activeId: a });
  });

  it('shows the node appended to an existing stack', () => {
    const { s, a, b, c } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    s.stackNodes(c, b, { id: id('s2') });
    expect(s.getNode(id('s1'))?.container?.config).toMatchObject({ activeId: c });
  });

  it('makes the new stack visible, so it renders', () => {
    const { s, a, b } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    expect(s.getNode(id('s1'))?.lifecycle.state).toBe('visible');
  });

  it('traces the wrap it performed', () => {
    const { s, a, b } = seeded();
    const cap = captureTrace('store');
    s.stackNodes(a, b, { id: id('s1') });
    expect(cap.matching(/stack: a onto b in new s1@1/)).toHaveLength(1);
    cap.stop();
  });

  it.each([false, true])(
    'keeps a window floating in a new desktop stack (locked: %s)',
    (locked) => {
      const desktop = desktopStrategy();
      const { s, a, b } = seeded({
        strategies: { stack: desktopStrategy(stackStrategy) as never },
      });
      const desk = id('desk');
      s.registerNode(createNode({ id: desk, container: { strategyId: 'desktop', config: {} } }));
      s.setHints(a, { preferredSize: { w: 80, h: 60 } });
      floatNode(s, desktop as never, a, desk, { at: { x: 40, y: 50 }, size: { w: 120, h: 100 } });
      if (locked) s.setLock(a, { resize: true });
      const before = s.getPlacement(a);
      s.stackNodes(a, b, { id: id('wrapper') });
      expect(s.getPlacement(a)).toEqual(before);
      expect(s.getNode(a)?.hints?.preferredSize).toEqual({ w: 120, h: 100 });
    },
  );

  it.each([
    [stackStrategy, { activeId: id('b') }, { activeId: id('b') }],
    [floatingStrategy(stackStrategy), { activeId: id('b') }, { activeId: id('b') }],
    [
      pageStrategy(stackStrategy),
      { inner: { activeId: id('b') } },
      { inner: { activeId: id('b') } },
    ],
    [
      pageStrategy(stackStrategy),
      { inner: { activeId: id('c') } },
      { inner: { activeId: id('a') } },
    ],
  ])(
    'uses the new stack strategy to resolve explicit selection %#',
    (strategy, config, expected) => {
      const { s, a, b } = seeded({ strategies: { stack: strategy as never } });
      const wrapper = id('wrapper');
      s.stackNodes(a, b, { id: wrapper, config });
      expect(s.getNode(wrapper)?.container?.config).toMatchObject(expected);
    },
  );

  it('passes its config through to the new container', () => {
    const { s, a, b } = seeded();
    s.stackNodes(a, b, { id: id('s1'), config: { headerSize: 28 } });
    expect(s.getNode(id('s1'))?.container?.config).toMatchObject({ headerSize: 28 });
  });

  it.each([
    [{ headerSize: 28 }, { w: 80, h: 88 }],
    [
      { headerSize: 28, side: 'left' },
      { w: 108, h: 60 },
    ],
    [
      { tabs: 'stacked', tabSize: 20 },
      { w: 80, h: 100 },
    ],
  ])('adds the tab band %j reserves to the minimum its panes need', (config, minSize) => {
    const { s, a, b } = seeded();
    s.setHints(b, { minSize: { w: 80, h: 60 } });
    s.stackNodes(a, b, { id: id('s1'), config });
    expect(limitHints(s.truth, s.truth.getNode(id('s1'))!)?.minSize).toEqual(minSize);
  });
});

describe('Store.setActiveChild', () => {
  /** zone `z` › stack `s1` › panels `a`, `b`; `c` stays outside the stack. */
  function stacked(): { s: Store; st: NodeId } {
    const { s, a, b } = seeded();
    s.stackNodes(a, b, { id: id('s1') });
    return { s, st: id('s1') };
  }

  it('writes activeId into the container config', () => {
    const { s, st } = stacked();
    s.setActiveChild(st, id('a'));
    expect(s.getNode(st)?.container?.config).toMatchObject({ activeId: id('a') });
  });

  it('switches the active child on an arrange-locked stack', () => {
    const { s, st } = stacked();
    s.setLock(st, { arrange: true });
    s.setActiveChild(st, id('a'));
    expect(s.getNode(st)?.container?.config).toMatchObject({ activeId: id('a') });
  });

  it('refuses an id that is not a child of the container', () => {
    const { s, st } = stacked();
    expect(() => s.setActiveChild(st, id('c'))).toThrow(InvariantViolationError);
  });

  it('refuses a node with no container capability', () => {
    const { s } = stacked();
    expect(() => s.setActiveChild(id('a'), id('b'))).toThrow(CapabilityMissingError);
  });
});

it.each(['move', 'batch'] as const)(
  'keeps a newer stack selection after a deferred %s',
  (operation) => {
    const { s, z, a, b } = seeded();
    const stack = id('hook-stack');
    const first = id('first');
    const second = id('second');
    s.registerNode(
      createNode({
        id: stack,
        parentId: z,
        container: { strategyId: 'stack', config: { show: 'dropped' } },
      }),
    );
    for (const child of [first, second]) {
      s.registerNode(createNode({ id: child, parentId: stack }));
      s.showNode(child);
    }
    const attached = new ContainerHost(
      s,
      stack,
      new Map([
        [
          'stack',
          {
            ...stackStrategy,
            land: ({ ids }: { ids: readonly NodeId[] }) => {
              if (!ids.includes(a)) return;
              if (operation === 'move') s.moveNode(b, stack);
              else s.moveNodes([b], stack);
              s.stackNodes(first, second, { id: id('unused') });
            },
          } as never,
        ],
      ]),
    );
    try {
      s.moveNode(a, stack);
      expect(s.truth.getContainerView(stack)?.config).toMatchObject({ activeId: first });
    } finally {
      attached.destroy();
    }
  },
);

it('lets a land hook reset the destination selection with undefined', () => {
  const { s, z, a } = seeded();
  const stack = id('hook-stack');
  const first = id('first');
  s.registerNode(
    createNode({
      id: stack,
      parentId: z,
      container: { strategyId: 'stack', config: { show: 'dropped', activeId: first } },
    }),
  );
  s.registerNode(createNode({ id: first, parentId: stack }));
  s.showNode(first);
  const attached = new ContainerHost(
    s,
    stack,
    new Map([
      [
        'stack',
        {
          ...stackStrategy,
          land: () => {
            s.updateContainerConfig(stack, undefined);
            s.updateContainerConfig(stack, { show: 'dropped' });
          },
        } as never,
      ],
    ]),
  );

  s.moveNode(a, stack);

  expect(s.truth.getContainerView(stack)?.config).toEqual({ show: 'dropped' });
  attached.destroy();
});

it('keeps a nested stack’s build window through an ignored flat selection patch', () => {
  const store = new Store();
  const root = id('wrapped');
  const a = id('a');
  const b = id('b');
  store.registerNode(
    createNode({
      id: root,
      container: { strategyId: 'floating', config: { inner: { show: 'dropped', activeId: a } } },
    }),
  );
  const attached = new ContainerHost(
    store,
    root,
    new Map([['floating', floatingStrategy(stackStrategy) as never]]),
  );
  store.registerNode(createNode({ id: a, parentId: root }));
  store.showNode(a);
  store.updateContainerConfig(root, { activeId: a });
  store.registerNode(createNode({ id: b, parentId: root }));
  store.showNode(b);

  expect(store.truth.getContainerView(root)?.config).toMatchObject({ inner: { activeId: a } });
  attached.destroy();
});

it('gives a later stack its own microtask build deadline', async () => {
  const store = new Store();
  const early = id('early');
  const late = id('late');
  const first = id('first');
  const second = id('second');
  const register = (id: NodeId) => {
    store.registerNode(
      createNode({
        id,
        container: { strategyId: 'stack', config: { show: 'dropped', activeId: first } },
      }),
    );
  };
  queueMicrotask(() => {
    queueMicrotask(() => {
      for (const id of [first, second]) {
        store.registerNode(createNode({ id, parentId: late }));
        store.showNode(id);
      }
    });
    register(late);
  });
  register(early);

  await new Promise<void>((resolve) => queueMicrotask(resolve));
  expect(store.truth.getContainerView(late)?.config).toMatchObject({ activeId: first });
});

it('keeps the default tab selected when a move observer replaces the destination config', () => {
  const { s, z, a, b } = seeded();
  const stack = id('stack');
  const first = id('first');
  s.registerNode(
    createNode({
      id: stack,
      parentId: z,
      container: { strategyId: 'stack', config: { show: 'dropped', activeId: first } },
    }),
  );
  s.showNode(stack);
  s.registerNode(createNode({ id: first, parentId: stack }));
  s.showNode(first);
  s.moveNode(b, stack);
  s.updateContainerConfig(stack, { activeId: b });
  s.events.on('node.moved', ({ id: child }) => {
    if (child !== a) return;
    s.updateContainerConfig(stack, null);
    s.updateContainerConfig(stack, { show: 'dropped' });
  });
  s.moveNode(a, stack);
  expect(s.getContainerView(stack)?.config).toEqual({ show: 'dropped' });
  expect(order(s, stack)[0]).toBe(first);
});

describe('a selected child hidden outside a known stack', () => {
  const selecting = (strategies?: ConstructorParameters<typeof Store>[0]) => {
    const s = new Store(strategies);
    const config = { activeId: id('b'), fallback: 'next' };
    s.registerNode(createNode({ id: id('z'), container: { strategyId: 'custom', config } }));
    for (const child of ['a', 'b', 'c']) {
      s.registerNode(createNode({ id: id(child), parentId: id('z') }));
      s.showNode(id(child));
    }
    s.hideNode(id('b'));
    return s.getContainerView(id('z'))?.config;
  };

  it('moves the selection while only the renderer can name the strategy', () => {
    expect(selecting()).toMatchObject({ activeId: id('c') });
  });

  it('leaves the config of a strategy known not to be a stack alone', () => {
    const custom = { ...stripStrategy, name: 'custom' };
    expect(selecting({ strategies: { custom } as never })).toMatchObject({ activeId: id('b') });
  });
});
