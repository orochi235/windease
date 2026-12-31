import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  DuplicateNodeError,
  floatingStrategy,
  gridStrategy,
  LockedError,
  type NodeId,
  NoSpaceError,
  Store,
  shelfStrategy,
  stripStrategy,
} from './index.js';
import { stackStrategy } from './layout/stack.js';
import { serialize } from './snapshot/index.js';
import { SPLIT_SOURCE_WRAPPER } from './store/wrap.js';

const id = (s: string) => asNodeId(s);

/** zone `z` (horizontal strip) › panels `a`, `b`, `c`. */
function seeded(): { s: Store; z: NodeId; a: NodeId; b: NodeId; c: NodeId } {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x' } },
      id: id('z'),
    }),
  );
  for (const p of ['a', 'b', 'c']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('z') }));
    s.showNode(id(p));
  }
  return { s, z: id('z'), a: id('a'), b: id('b'), c: id('c') };
}

const order = (s: Store, parent: NodeId) => s.getContainerView(parent)?.childOrder ?? [];

describe('Store.splitInto', () => {
  it('splits before a begin listener destroys the target', () => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('wrapper');
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'splitInto') s.truth.getNode(b)?.lifecycle.send('destroy');
    });

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });

    expect(order(s, z)).toEqual([wrapper, c]);
    expect(order(s, wrapper)).toEqual([a, b]);
    expect(s.truth.getNode(b)?.lifecycle.state).toBe('destroyed');
  });

  it('transfers a selected alias stack slot to the split that replaces it', () => {
    const { s, z, a, b, c } = seeded();
    const target = id('target');
    const wrapper = id('wrapper');
    s.registerNode(
      createNode({
        id: target,
        container: { strategyId: 'tabs', config: { activeId: b, fallback: 'next' } },
      }),
    );
    s.moveNodes([b, c], target);
    const host = new ContainerHost(s, target, new Map([['tabs', stackStrategy as never]]));

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'end' });

    expect(order(s, z)).toEqual([]);
    expect(order(s, target)).toEqual([wrapper, c]);
    expect(s.getContainerView(target)?.config).toMatchObject({ activeId: wrapper });
    host.destroy();
  });

  it('leaves an explicitly selected hidden tab selected when a fallback is replaced', () => {
    const { s, a, b, c } = seeded();
    const stack = id('stack');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: stack, container: { strategyId: 'stack', config: {} } }));
    s.moveNodes([b, c], stack);
    s.showNode(stack);
    s.hideNode(c);
    s.setActiveChild(stack, c);
    const host = new ContainerHost(s, stack, new Map([['stack', stackStrategy as never]]));
    host.setViewport({ w: 400, h: 300 });
    expect([...host.layout().placements.keys()]).toEqual([b]);

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'end' });
    s.showNode(c);

    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: c });
    expect([...host.layout().placements.keys()]).toEqual([c]);
    host.destroy();
  });

  it('transfers nested zoom from a tiled pane to the split that replaces it', () => {
    const { s, a, b, c } = seeded();
    const target = id('target');
    const wrapper = id('wrapper');
    s.registerNode(
      createNode({
        id: target,
        container: { strategyId: 'floats', config: { inner: { zoom: b, axis: 'x' } } },
      }),
    );
    const strategy = floatingStrategy(stripStrategy);
    const host = new ContainerHost(s, target, new Map([['floats', strategy as never]]));
    s.moveNodes([b, c], target);

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'end' });

    expect(s.getContainerView(target)?.config).toEqual({ inner: { zoom: wrapper, axis: 'x' } });
    host.destroy();
  });

  it('splits by the floors it was asked with, then takes the floor a registration listener sets', () => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('split');
    s.setHints(a, { minSize: { w: 50, h: 0 } });
    s.setHints(b, { minSize: { w: 50, h: 0 } });
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setHints(a, { minSize: { w: 100, h: 0 } });
    });

    s.splitInto(a, b, {
      id: wrapper,
      axis: 'x',
      edge: 'start',
      strict: { size: { w: 120, h: 100 } },
    });

    expect(order(s, z)).toEqual([wrapper, c]);
    expect(order(s, wrapper)).toEqual([a, b]);
    expect(s.truth.getNode(a)?.hints?.minSize).toEqual({ w: 100, h: 0 });
  });

  it('puts a pinned descendant on the requested ending edge', () => {
    const { s, z, a, b } = seeded();
    const group = id('group');
    const wrapper = id('split');
    s.registerNode(
      createNode({
        id: group,
        parentId: z,
        container: { strategyId: 'strip', config: {}, allowsPinning: true },
      }),
    );
    s.moveNodes([a, b], group);
    s.setPinned(a, 0);

    s.splitInto(a, group, { id: wrapper, axis: 'x', edge: 'end' });

    expect(order(s, wrapper)).toEqual([group, a]);
    expect(order(s, group)).toEqual([b]);
    expect(s.getPinnedIndex(a)).toBeNull();
  });
  it('keeps both the target and its parent when a listener enables pruning during the split', () => {
    const { s, z, a } = seeded();
    const outer = id('outer');
    const target = id('target');
    const wrapper = id('split');
    s.registerNode(
      createNode({
        id: outer,
        parentId: z,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.registerNode(
      createNode({
        id: target,
        parentId: outer,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.moveNode(a, target);
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setAutoPrune(target, true);
    });

    s.splitInto(a, target, { id: wrapper, axis: 'x', edge: 'end' });

    expect(order(s, outer)).toEqual([wrapper]);
    expect(order(s, wrapper)).toEqual([target, a]);
    expect(s.truth.getNode(target)?.container?.autoPrune).toBe(true);
    expect(order(s, target)).toEqual([]);
  });

  it('keeps the active tab and zoom chosen by a departure listener', () => {
    const { s, a, b, c } = seeded();
    const stack = id('stack');
    const wrapper = id('split');
    s.stackNodes(c, b, { id: stack, config: { fallback: 'next', zoom: c } });
    s.events.on('node.moved', ({ id: moved, fromParentId }) => {
      if (moved === c && fromParentId === stack) {
        s.setActiveChild(stack, b);
        s.updateContainerConfig(stack, { zoom: undefined });
      }
    });

    s.splitInto(a, c, { id: wrapper, axis: 'x', edge: 'start' });

    expect(s.getContainerView(stack)?.config).toMatchObject({ activeId: b });
    expect(s.getContainerView(stack)?.config).not.toHaveProperty('zoom');
  });

  it.each(['start', 'end'] as const)(
    'can force a wrap at the %s when the outer arrange lock preserves the target',
    (edge) => {
      const { s, z, a, b } = seeded();
      const group = id('group');
      const wrapper = id('split');
      s.registerNode(
        createNode({
          id: group,
          parentId: z,
          container: { strategyId: 'strip', config: {}, autoUnsplit: true },
        }),
      );
      s.moveNodes([a, b], group);
      s.setLock(z, { arrange: true });

      s.splitInto(a, group, { id: wrapper, axis: 'x', edge, force: true });

      expect(order(s, wrapper)).toEqual(edge === 'start' ? [a, group] : [group, a]);
      expect(order(s, group)).toEqual([b]);
    },
  );

  it('reports the sibling reorder that restores an inherited pin', () => {
    const { s, z, a, b, c } = seeded();
    const tail = id('tail');
    const wrapper = id('split');
    s.registerNode(createNode({ id: tail, parentId: z }));
    s.setPinned(c, 2);
    s.setPinned(tail, 3);
    const tailSlots: Array<[number, number]> = [];
    s.events.on('node.reordered', ({ id: moved, fromIndex, toIndex }) => {
      if (moved === tail) tailSlots.push([fromIndex, toIndex]);
    });

    s.splitInto(a, c, { id: wrapper, axis: 'x', edge: 'start' });

    expect(order(s, z)).toEqual([b, tail, wrapper]);
    expect(tailSlots.at(-1)).toEqual([2, 1]);
  });

  it('finishes a split when the former zoomed parent auto-unsplits', () => {
    const { s, z, a, b } = seeded();
    const nested = id('nested');
    const wrapper = id('split');
    s.registerNode(
      createNode({
        id: nested,
        parentId: z,
        container: { strategyId: 'strip', config: { zoom: b }, autoUnsplit: true },
      }),
    );
    s.showNode(nested);
    s.moveNodes([a, b], nested);
    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });
    expect(s.truth.getNode(nested)).toBeUndefined();
    expect(s.truth.getNode(wrapper)?.membership?.parentId).toBe(z);
    expect(order(s, wrapper)).toEqual([a, b]);
  });

  it('gives a new wrapper auto-unsplit before registration observers lock it', () => {
    const { s, a, b } = seeded();
    const wrapper = id('split');
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setLock(id, { arrange: true });
    });
    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });
    expect(s.truth.getNode(wrapper)?.container?.autoUnsplit).toBe(true);
    expect(order(s, wrapper)).toEqual([a, b]);
  });
  it('wraps both nodes in a strip at the onto-child slot', () => {
    const { s, z, a, b, c } = seeded();
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(order(s, z)).toEqual([id('g1'), c]);
    expect(order(s, id('g1'))).toEqual([a, b]);
    expect(s.getNode(id('g1'))?.container?.strategyId).toBe('strip');
  });

  it('puts the source last when the edge is the end', () => {
    const { s, a, b } = seeded();
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'end' });
    expect(order(s, id('g1'))).toEqual([b, a]);
  });

  it('gives the group the requested axis and fills it', () => {
    const { s, a, b } = seeded();
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start', config: { axis: 'x' } });
    expect(s.getNode(id('g1'))?.container?.config).toMatchObject({ axis: 'y', fill: true });
  });

  it('clamps an inherited pin to the remaining parent slots', () => {
    const { s, z, a, b, c } = seeded();
    s.unregisterNode(c);
    s.setPinned(b);
    s.splitInto(a, b, { id: id('group'), axis: 'x', edge: 'start' });
    expect(order(s, z)).toEqual([id('group')]);
    expect(s.getPinnedIndex(id('group'))).toBe(0);
  });

  it('replaces a pinned cell without moving a pinned neighbor', () => {
    const { s, z, a, b, c } = seeded();
    const source = id('source');
    s.registerNode(createNode({ id: id('other'), container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ id: source, parentId: id('other') }));
    s.setPinned(b);
    s.setPinned(c);
    const cell = { col: 1, row: 0 };
    s.patchPlacement(b, { cell });
    s.splitInto(source, b, { id: id('group'), axis: 'x', edge: 'start' });
    expect(order(s, z)).toEqual([a, id('group'), c]);
    expect(s.getPinnedIndex(c)).toBe(2);
    expect(s.getPinnedIndex(id('group'))).toBe(1);
    expect(s.truth.getNode(id('group'))?.membership?.placement?.cell).toEqual(cell);
  });

  it('refuses a split that would prune the target during the move', () => {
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
    expect(() => s.splitInto(pane, own, { id: id('group'), axis: 'x', edge: 'start' })).toThrow(
      'would dissolve',
    );
    expect(serialize(s)).toEqual(before);
  });

  it('merges caller config over the defaults', () => {
    const { s, a, b } = seeded();
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start', config: { gap: 8 } });
    expect(s.getNode(id('g1'))?.container?.config).toMatchObject({ axis: 'y', fill: true, gap: 8 });
  });

  it('keeps the onto-child index rather than appending', () => {
    const { s, z, a, c } = seeded();
    s.splitInto(a, c, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(order(s, z)).toEqual([id('b'), id('g1')]);
  });

  it.each(['split', 'stack'] as const)(
    'keeps the unpinned %s replacement ahead of its trailing sibling',
    (kind) => {
      const { s, z, a: source, b: before, c: pinned } = seeded();
      const target = id('target');
      const after = id('after');
      for (const pane of [target, after]) {
        s.registerNode(createNode({ id: pane, parentId: z }));
        s.showNode(pane);
      }
      s.setPinned(pinned, 2);
      const wrapper = id('wrapper');

      if (kind === 'split') s.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'start' });
      else s.stackNodes(source, target, { id: wrapper });

      expect(order(s, z)).toEqual([before, wrapper, pinned, after]);
      expect(s.getPinnedIndex(pinned)).toBe(2);
      expect(s.getPinnedIndex(wrapper)).toBeNull();
    },
  );

  it('keeps surviving pins in order when a replacement inherits the last held slot', () => {
    const { s, z, a: source, b: first, c: free } = seeded();
    const middle = id('middle');
    const last = id('last');
    const onto = id('onto');
    const wrapper = id('wrapper');
    for (const pane of [middle, last, onto]) {
      s.registerNode(createNode({ id: pane, parentId: z }));
      s.showNode(pane);
    }
    for (const [pane, pin] of [
      [first, 1],
      [middle, 3],
      [last, 4],
      [onto, 5],
    ] as const)
      s.setPinned(pane, pin);

    s.stackNodes(source, onto, { id: wrapper });

    expect(order(s, z)).toEqual([free, first, middle, last, wrapper]);
    expect([first, middle, last, wrapper].map((pane) => s.getPinnedIndex(pane))).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it('keeps the implicitly selected tab when a split replaces its held slot', () => {
    const { s, z, a: target, b: neighbor, c: source } = seeded();
    const outside = id('outside');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: outside, container: { strategyId: 'strip', config: {} } }));
    s.moveNode(source, outside);
    s.setStrategy(z, 'stack');
    s.updateContainerConfig(z, { fallback: 'next' });
    s.setPinned(target, 0);

    s.splitInto(source, target, { id: wrapper, axis: 'x', edge: 'start' });

    expect(order(s, z)).toEqual([wrapper, neighbor]);
    expect(s.getPinnedIndex(wrapper)).toBe(0);
    expect(s.getContainerView(z)?.config).toMatchObject({ activeId: wrapper });
  });

  it('completes a split without promoting a survivor into a destroyed ancestor', () => {
    const { s, a: source, b: survivor, c: target, z } = seeded();
    const root = id('source-root');
    const group = id('group');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: root, container: { strategyId: 'strip', config: {} } }));
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.moveNodes([source, survivor], group);
    s.truth.getNode(root)?.lifecycle.send('destroy');
    expect(s.truth.getNode(root)?.lifecycle.state).toBe('destroyed');

    s.splitInto(source, target, { id: wrapper, axis: 'y', edge: 'start' });

    expect(order(s, wrapper)).toEqual([source, target]);
    expect(s.truth.getParent(wrapper)?.id).toBe(z);
    expect(s.truth.getParent(survivor)?.id).toBe(group);
    expect(order(s, group)).toEqual([survivor]);
  });

  it.each([
    ['shelf', 'split'],
    ['shelf', 'stack'],
    ['floating-grid', 'split'],
    ['floating-grid', 'stack'],
  ] as const)('keeps the replaced %s slot sized when wrapping with %s', (strategy, kind) => {
    const { s, z, a, b } = seeded();
    s.setStrategy(z, strategy);
    s.setHints(b, { preferredSize: { w: 240, h: 160 } });
    if (strategy === 'floating-grid') s.patchPlacement(b, { floating: true, at: { x: 20, y: 30 } });
    const registry = new Map([
      [strategy, (strategy === 'shelf' ? shelfStrategy : floatingStrategy(gridStrategy)) as never],
    ]);
    const host = new ContainerHost(s, z, registry);
    host.setViewport({ w: 480, h: 320 });
    try {
      expect(host.layout().placements.get(b)).toMatchObject({ w: 240, h: 160 });
      const wrapper = id('wrapper');

      if (kind === 'split') s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });
      else s.stackNodes(a, b, { id: wrapper });

      expect(host.layout().placements.get(wrapper)).toMatchObject({ w: 240, h: 160 });
    } finally {
      host.destroy();
    }
  });

  it.each([false, true])(
    'keeps the width that made a strict splitInto fit (measured: %s)',
    (measured) => {
      const { s, z, a: source, b: target, c: sibling } = seeded();
      const dock = id('dock');
      const wrapper = id('wrapper');
      s.registerNode(createNode({ id: dock, container: { strategyId: 'strip', config: {} } }));
      s.moveNode(source, dock);
      s.updateContainerConfig(z, { fill: !measured });
      const natural = { w: 500, h: 140 };
      if (measured) {
        s.setHints(target, { sizing: { w: 'content' } });
        s.setHints(sibling, { preferredSize: { w: 300, h: 140 } });
      } else {
        s.setHints(target, { preferredSize: natural });
      }
      const registry = new Map([['strip', stripStrategy as never]]);
      const parent = new ContainerHost(s, z, registry);
      parent.setViewport({ w: 800, h: 140 });
      if (measured) parent.setNaturalSize(target, natural);
      const slot = parent.layout().placements.get(target)!;
      expect(slot.w).toBe(500);
      expect(parent.layout().placements.get(sibling)?.w).toBe(300);
      s.splitInto(source, target, {
        id: wrapper,
        axis: 'x',
        edge: 'start',
        strict: {
          size: { w: slot.w, h: slot.h },
          minSize: { w: 220, h: 0 },
          ...(measured ? { naturalSizes: new Map([[target, natural]]) } : {}),
        },
      });
      expect(s.truth.getNode(wrapper)?.hints?.preferredSize?.w).toBe(500);
      const replacement = parent.layout().placements.get(wrapper)!;
      expect(replacement.w).toBe(500);
      const inner = new ContainerHost(s, wrapper, registry);
      inner.setViewport({ w: replacement.w, h: replacement.h });
      expect(inner.layout().overflow?.w ?? 0).toBe(0);
      expect(inner.layout().placements.get(source)!.w).toBeGreaterThanOrEqual(220);
      expect(inner.layout().placements.get(target)!.w).toBeGreaterThanOrEqual(220);
      inner.destroy();
      parent.destroy();
    },
  );

  it('clears old sizing before arrival listeners size the new split', () => {
    const { s, a, b } = seeded();
    const wrapper = id('split');
    s.patchPlacement(a, { size: { w: 200 } });
    s.patchPlacement(b, { share: 0.75 });
    const arrivals: unknown[] = [];
    s.events.on('node.moved', ({ id: pane, toParentId }) => {
      if (toParentId !== wrapper) return;
      const { size, share } = s.getPlacement(pane);
      arrivals.push({ size, share });
      s.patchPlacement(pane, { size: { w: 140 } });
    });

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });

    expect(arrivals).toEqual([
      { size: undefined, share: undefined },
      { size: undefined, share: undefined },
    ]);
    expect(s.getPlacement(a).size).toEqual({ w: 140 });
    expect(s.getPlacement(b).size).toEqual({ w: 140 });
  });

  it('rejects a strict split that would put an impossible minimum on a hidden pane', () => {
    const { s, a, b } = seeded();
    s.setHints(a, { maxSize: { w: 100, h: 200 } });
    s.hideNode(a);
    const before = serialize(s);

    expect(() =>
      s.splitInto(a, b, {
        id: id('wrapper'),
        axis: 'x',
        edge: 'start',
        strict: { size: { w: 300, h: 200 }, minSize: { w: 150, h: 0 } },
      }),
    ).toThrow(NoSpaceError);
    expect(serialize(s)).toEqual(before);
  });

  it.each(['split', 'stack'] as const)(
    'keeps the zoom a listener sets once the %s wrapper has taken the slot',
    (kind) => {
      const { s, z, a, b, c } = seeded();
      const wrapper = id('wrapper');
      s.updateContainerConfig(z, { zoom: a });
      s.events.on('node.registered', ({ id }) => {
        if (id === wrapper) s.updateContainerConfig(z, { zoom: s.truth.getParent(b)?.id });
      });

      if (kind === 'split') s.splitInto(c, b, { id: wrapper, axis: 'x', edge: 'start' });
      else s.stackNodes(c, b, { id: wrapper });

      expect(order(s, z)).toEqual([a, wrapper]);
      expect(s.getContainerView(z)?.config).toMatchObject({ zoom: wrapper });
    },
  );

  it.each([
    ['split', 'registered'],
    ['split', 'shown'],
    ['stack', 'registered'],
    ['stack', 'shown'],
  ] as const)('fills a %s wrapper before a listener destroys it as %s', (kind, phase) => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('wrapper');
    if (kind === 'split') s.setStrategy(z, 'stack');
    s.updateContainerConfig(z, { show: 'dropped', fallback: 'next', activeId: c });
    if (phase === 'registered') {
      s.events.on('node.registered', ({ id }) => {
        if (id === wrapper) s.truth.getNode(id)?.lifecycle.send('destroy');
      });
    } else {
      s.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === wrapper && machine === 'lifecycle' && to === 'visible')
          s.truth.getNode(id)?.lifecycle.send('destroy');
      });
    }

    if (kind === 'split') s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });
    else s.stackNodes(a, b, { id: wrapper });

    expect(s.truth.getNode(wrapper)?.lifecycle.state).toBe('destroyed');
    expect(order(s, z)).toEqual([wrapper, c]);
    expect([...order(s, wrapper)].sort()).toEqual([a, b]);
    expect(s.getContainerView(z)?.config).toMatchObject({ activeId: c });
  });

  it.each(['explicit selection', 'automatic fallback'] as const)(
    'resolves split arrival against an %s',
    (selection) => {
      const { s, z, a, b, c } = seeded();
      const wrapper = id('wrapper');
      s.setStrategy(z, 'stack');
      s.setChildOrder(z, [b, a, c]);
      const keepBackground = selection === 'explicit selection';
      const active = keepBackground ? c : a;
      s.updateContainerConfig(z, { show: 'dropped', fallback: 'next', activeId: active });
      s.events.on('node.registered', ({ id }) => {
        if (keepBackground && id === wrapper) s.setActiveChild(z, active);
      });

      s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'end' });

      expect(s.getContainerView(z)?.config).toMatchObject({
        activeId: keepBackground ? active : wrapper,
      });
    },
  );

  it('selects a completed split as the new tab when the destination shows drops', () => {
    const { s, z, a, b, c } = seeded();
    const wrapper = id('wrapper');
    s.setStrategy(z, 'stack');
    s.updateContainerConfig(z, { show: 'dropped', activeId: c });

    s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'start' });

    expect(s.getContainerView(z)?.config).toMatchObject({ activeId: wrapper });
    expect(order(s, wrapper)).toEqual([a, b]);
  });

  it.each([0, 24])(
    'checks strict split collapse against the new parent with extent %s',
    (extent) => {
      const sidebar = id('sidebar');
      const root = id('root');
      const source = id('empty');
      const editor = id('editor');
      const wrapper = id('wrapper');
      const parents: unknown[] = [];
      const store = new Store({
        collapsePolicy: ({ id, parentId, getNode }) => {
          if (id !== source) return null;
          const parent = parentId && getNode(parentId);
          parents.push({
            parentId,
            childOrder: parent?.container?.childOrder,
            strategy: parent?.container?.strategyId,
            sourceParent: getNode(source)?.membership?.parentId,
          });
          return parentId === sidebar ? { extent: 24 } : extent === 0 ? { extent: 0 } : null;
        },
      });
      const container = { strategyId: 'strip', config: { fill: true } };
      store.registerNode(createNode({ id: sidebar, container }));
      store.registerNode(createNode({ id: root, container }));
      store.registerNode(createNode({ id: source, parentId: sidebar, container }));
      store.registerNode(createNode({ id: editor, parentId: root }));
      store.showNode(source);
      store.showNode(editor);

      store.splitInto(source, editor, {
        id: wrapper,
        axis: 'x',
        edge: 'start',
        strict: {
          size: { w: extent === 0 ? 100 : 300, h: 100 },
          minSize: { w: extent === 0 ? 0 : 80, h: 40 },
        },
      });

      expect(store.truth.getParent(source)?.id).toBe(wrapper);
      expect(parents).toEqual([
        {
          parentId: wrapper,
          childOrder: [source, editor],
          strategy: 'strip',
          sourceParent: wrapper,
        },
      ]);
    },
  );

  it('gives the group the placement the onto-child was carrying', () => {
    const { s, a, b } = seeded();
    s.patchPlacement(b, { size: { w: 300 } });
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(s.getNode(id('g1'))?.membership?.placement).toMatchObject({ size: { w: 300 } });
  });

  it('clears a stale size from both children', () => {
    const { s, a, b } = seeded();
    s.patchPlacement(b, { size: { w: 300 } });
    s.patchPlacement(a, { size: { w: 120 } });
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(s.getNode(a)?.membership?.placement?.size).toBeUndefined();
    expect(s.getNode(b)?.membership?.placement?.size).toBeUndefined();
  });

  it('clears a stale share from both children', () => {
    const { s, a, b } = seeded();
    s.patchPlacement(b, { share: 0.6 });
    s.patchPlacement(a, { share: 0.4 });
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(s.getNode(id('g1'))?.membership?.placement).toMatchObject({ share: 0.6 });
    expect(s.getNode(a)?.membership?.placement?.share).toBeUndefined();
    expect(s.getNode(b)?.membership?.placement?.share).toBeUndefined();
  });

  it('moves a pin from the onto-child to the group', () => {
    const { s, a, b } = seeded();
    s.setPinned(b, 0);
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(s.getPinnedIndex(id('g1'))).toBe(0);
    expect(s.getPinnedIndex(b)).toBeNull();
  });

  it("drops the source's own pin, which indexed the parent it left", () => {
    const { s, a, b } = seeded();
    s.setPinned(a, 0);
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(s.getPinnedIndex(a)).toBeNull();
  });

  it('sets autoUnsplit so dragging one child out dissolves the group', () => {
    const { s, z, a, b, c } = seeded();
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    s.moveNode(a, z);
    expect(s.getNode(id('g1'))).toBeUndefined();
    expect(order(s, z)).toEqual([b, c, a]);
  });

  it('refuses to split a node onto itself and leaves the tree untouched', () => {
    const { s, a } = seeded();
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(a, a, { id: id('g1'), axis: 'y', edge: 'start' })).toThrow();
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses to split onto its own descendant and leaves the tree untouched', () => {
    const { s, a, b } = seeded();
    s.splitInto(b, a, { id: id('g1'), axis: 'y', edge: 'start' });
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(id('g1'), b, { id: id('g2'), axis: 'x', edge: 'start' })).toThrow();
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  // Asserting the tree is untouched would pass without the pre-transaction
  // guard too: `registerNode` throws as the transaction's first statement, so
  // nothing has mutated yet either way. What the guard actually buys is that no
  // transaction opens at all, which is what a history integration sees.
  it('refuses a duplicate group id without opening a transaction', () => {
    const { s, a, b, c } = seeded();
    let begins = 0;
    s.events.on('transaction.begin', () => {
      begins += 1;
    });
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(a, b, { id: c, axis: 'y', edge: 'start' })).toThrow(
      DuplicateNodeError,
    );
    expect(begins).toBe(0);
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses when the onto-child is move-locked, before mutating anything', () => {
    const { s, a, b } = seeded();
    s.setLock(b, { move: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' })).toThrow(
      LockedError,
    );
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('refuses when the parent is arrange-locked, before mutating anything', () => {
    const { s, z, a, b } = seeded();
    s.setLock(z, { arrange: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' })).toThrow(
      LockedError,
    );
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it.each([false, true])('keeps a configured source wrapper pane extent (locked: %s)', (locked) => {
    const { s, a, b } = seeded();
    s.patchPlacement(a, { size: 200 });
    s.patchPlacement(b, { size: 100 });
    if (locked) s.setLock(a, { resize: true });
    s.splitInto(a, b, {
      id: id('split'),
      axis: 'x',
      edge: 'start',
      [SPLIT_SOURCE_WRAPPER]: { id: id('source-group'), strategyId: 'strip', hints: {} },
    });
    expect(s.getPlacement(a).size).toBe(200);
    expect(s.getPlacement(b).size).toBeUndefined();
  });

  it('refuses a resize-locked node whose size it would clear, before mutating anything', () => {
    const { s, a, b } = seeded();
    s.patchPlacement(a, { size: 200 });
    s.setLock(a, { resize: true });
    const before = JSON.stringify(serialize(s));
    expect(() => s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' })).toThrow(
      LockedError,
    );
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it.each([
    ['source move', 'a', { move: true }],
    ['onto move', 'b', { move: true }],
    ['parent arrange', 'z', { arrange: true }],
    ['parent accept', 'z', { accept: true }],
    ['parent dragOut', 'z', { dragOut: true }],
    ['source resize', 'a', { resize: true }],
  ] as const)('splits under force past a %s lock', (_, target, lock) => {
    const { s, z, a, b, c } = seeded();
    s.patchPlacement(a, { size: 200 });
    s.setPinned(b);
    s.setLock(id(target), lock);
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'end', force: true });
    expect(order(s, z)).toEqual([c, id('g1')]);
    expect(order(s, id('g1'))).toEqual([b, a]);
    expect(s.getPinnedIndex(id('g1'))).toBe(1);
  });

  it.each(['a', 'b'])('refuses to clear the fill of a resize-locked %s', (locked) => {
    const { s, z, a, b, c } = seeded();
    s.patchPlacement(id(locked), { fill: true });
    s.setLock(id(locked), { resize: true });

    expect(() => s.splitInto(a, b, { id: id('g'), axis: 'x', edge: 'end' })).toThrow(LockedError);
    expect(order(s, z)).toEqual([a, b, c]);
    expect(s.getPlacement(id(locked)).fill).toBe(true);
  });

  it('splits a resize-locked node that carries no size', () => {
    const { s, a, b } = seeded();
    s.setLock(a, { resize: true });
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(order(s, id('g1'))).toEqual([a, b]);
  });

  it('does not re-pin into the grandparent when the outer group dissolves mid-split', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
    );
    s.registerNode(
      createNode({
        kind: 'group',
        container: { strategyId: 'strip', config: {} },
        id: id('G'),
        parentId: id('z'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('c'), parentId: id('z') }));
    for (const p of ['b', 'a']) {
      s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('G') }));
    }
    s.setAutoUnsplit(id('G'), true);
    s.setPinned(id('a'), 1);

    s.splitInto(id('b'), id('a'), { id: id('g1'), axis: 'y', edge: 'end' });

    expect(s.getNode(id('G'))).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('g1'), id('c')]);
    expect(order(s, id('g1'))).toEqual([id('a'), id('b')]);
    expect(s.getPinnedIndex(id('g1'))).toBeNull();
  });

  it('is one undo step', () => {
    const { s, a, b } = seeded();
    let begins = 0;
    let ends = 0;
    s.events.on('transaction.begin', () => {
      begins += 1;
    });
    s.events.on('transaction.end', () => {
      ends += 1;
    });
    s.splitInto(a, b, { id: id('g1'), axis: 'y', edge: 'start' });
    expect(begins).toBe(1);
    expect(ends).toBe(1);
  });

  it.each(['split', 'stack'] as const)(
    'keeps a one-child parent when %s replaces its only slot',
    (kind) => {
      const { s, z, a, b } = seeded();
      const parent = id('parent');
      const wrapper = id('wrapper');
      s.registerNode(
        createNode({
          id: parent,
          parentId: z,
          container: { strategyId: 'strip', config: {}, autoUnsplit: true },
        }),
      );
      s.moveNode(b, parent);

      if (kind === 'split') s.splitInto(a, b, { id: wrapper, axis: 'x', edge: 'end' });
      else s.stackNodes(a, b, { id: wrapper });

      expect(order(s, parent)).toEqual([wrapper]);
      expect(order(s, wrapper)).toEqual([b, a]);
    },
  );

  it('does not restore an inherited pin after a reorder observer disables pinning', () => {
    const { s, z, a, b } = seeded();
    const wrapper = id('wrapper');
    s.setPinned(a, 0);
    s.events.on('node.reordered', ({ id: moved, parentId }) => {
      if (moved === wrapper && parentId === z) s.setAllowsPinning(z, false);
    });

    s.stackNodes(b, a, { id: wrapper });

    expect(s.getContainerView(z)?.allowsPinning).toBe(false);
    expect(s.getPinnedIndex(wrapper)).toBeNull();
    expect(order(s, z)[0]).toBe(wrapper);
  });
});
