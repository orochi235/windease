import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import {
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  PinIndexError,
} from './errors.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);

function strip(count: number): { s: Store; z: NodeId } {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: {} },
      id: id('z'),
    }),
  );
  for (let i = 0; i < count; i++) {
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id(`p${i}`),
        parentId: id('z'),
      }),
    );
  }
  return { s, z: id('z') };
}

const order = (s: Store, z: NodeId) => s.getContainerView(z)?.childOrder;

it('requires a store pin operation after registration', () => {
  const store = new Store();
  const root = asNodeId('root');
  const first = asNodeId('first');
  const second = asNodeId('second');
  store.registerNode(createNode({ id: root, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: first, parentId: root }));
  const forged = createNode({ id: second, parentId: root });
  const membership = { ...forged.membership!, placement: { pinned: 0 } };
  expect(() => store.registerNode({ ...forged, membership })).toThrow(/use setPinned/);
  expect(store.truth.getNode(second)).toBeUndefined();
  store.registerNode(createNode({ id: second, parentId: root }));
  store.setPinned(second);
  expect(store.getPinnedIndex(second)).toBe(1);
});
describe('Store — setPinned', () => {
  it('does not set a pin after a reorder observer disables pinning', () => {
    const { s, z } = strip(2);
    const pane = id('p1');
    s.events.on('node.reordered', ({ id }) => {
      if (id === pane) s.setAllowsPinning(z, false);
    });

    s.setPinned(pane, 0);

    expect(s.getContainerView(z)?.allowsPinning).toBe(false);
    expect(s.getPinnedIndex(pane)).toBeNull();
    expect(order(s, z)).toEqual(['p1', 'p0']);
  });

  it('keeps the destination pin slot when a reorder observer moves the newly pinned pane', () => {
    const { s, z } = strip(2);
    const pane = id('p1');
    const other = id('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'strip', config: {} } }));
    const existing = id('existing');
    s.registerNode(createNode({ id: existing, parentId: other }));
    s.events.on('node.reordered', ({ id }) => {
      if (id === pane) s.moveNode(pane, other);
    });

    s.setPinned(pane, 0);

    expect(order(s, other)).toEqual([existing, pane]);
    expect(order(s, z)).toEqual(['p0']);
    expect(s.getPinnedIndex(pane)).toBe(1);
  });
  it('reports the first pin with its reordered slot and keeps an observer’s unpin', () => {
    const { s, z } = strip(2);
    const pane = id('p1');
    const observed = vi.fn();
    s.events.on('node.reordered', ({ id }) => {
      if (id !== pane) return;
      observed(order(s, z), s.getPinnedIndex(pane));
      s.unpin(pane);
    });

    s.setPinned(pane, 0);

    expect(observed).toHaveBeenCalledExactlyOnceWith([pane, id('p0')], 0);
    expect(order(s, z)).toEqual([pane, id('p0')]);
    expect(s.getPinnedIndex(pane)).toBeNull();
  });

  it('pins to the current index by default and does not move the node', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p2'));
    expect(order(s, z)).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect(s.getPinnedIndex(id('p2'))).toBe(2);
  });

  it('pins to an explicit index, moving the node there', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p3'), 0);
    expect(order(s, z)).toEqual(['p3', 'p0', 'p1', 'p2']);
    expect(s.getPinnedIndex(id('p3'))).toBe(0);
  });

  it('throws PinIndexError for an index past the end', () => {
    const { s } = strip(4);
    expect(() => s.setPinned(id('p0'), 7)).toThrow(PinIndexError);
  });

  it('throws PinIndexError for a negative index', () => {
    const { s } = strip(4);
    expect(() => s.setPinned(id('p0'), -1)).toThrow(PinIndexError);
  });

  it('emits node.pinnedChanged', () => {
    const { s } = strip(4);
    const spy = vi.fn();
    s.events.on('node.pinnedChanged', spy);
    s.setPinned(id('p1'));
    expect(spy).toHaveBeenCalledWith({ id: 'p1', from: null, to: 1 });
  });

  it('unpins', () => {
    const { s } = strip(4);
    s.setPinned(id('p1'));
    s.unpin(id('p1'));
    expect(s.getPinnedIndex(id('p1'))).toBeNull();
  });

  it('respects a synchronous unpin of a child being repinned at a new slot', () => {
    const { s } = strip(3);
    const child = id('p0');
    s.setPinned(child, 0);
    const slots: (number | null)[] = [];
    s.events.on('node.reordered', ({ id: changed }) => {
      if (changed !== child) return;
      slots.push(s.getPinnedIndex(child));
      s.unpin(child);
      slots.push(s.getPinnedIndex(child));
    });

    s.setPinned(child, 1);

    expect(slots).toEqual([1, null]);
    expect(s.getPinnedIndex(child)).toBeNull();
  });

  it('does not promote a pinned node to the front', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p2'));
    s.setPinned(id('p3'));
    expect(order(s, z)).toEqual(['p0', 'p1', 'p2', 'p3']);
  });

  it('records the actual landed index on a slot collision, not the requested one', () => {
    const { s, z } = strip(5);
    s.setPinned(id('p1'), 2);
    s.setPinned(id('p3'), 2);
    expect(order(s, z)).toEqual(['p0', 'p2', 'p1', 'p3', 'p4']);
    expect(s.getPinnedIndex(id('p1'))).toBe(2);
    expect(s.getPinnedIndex(id('p3'))).toBe(3);
    const childOrder = order(s, z) ?? [];
    for (const nid of [id('p1'), id('p3')]) {
      expect(childOrder[s.getPinnedIndex(nid) as number]).toBe(nid);
    }
  });

  it('does not emit node.pinnedChanged when already pinned at the target index', () => {
    const { s } = strip(4);
    s.setPinned(id('p2'));
    const spy = vi.fn();
    s.events.on('node.pinnedChanged', spy);
    s.setPinned(id('p2'));
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('Store — pinned displacement', () => {
  it('restores a held index that survives the removal of a preceding sibling', () => {
    const { s, z } = strip(3);
    s.setPinned(id('p1'));
    s.unregisterNode(id('p0'));
    expect(order(s, z)).toEqual(['p2', 'p1']);
    expect(s.getPinnedIndex(id('p1'))).toBe(1);
  });

  it('reports an explicit reorder of a pinned child as a reorder, not a pin', () => {
    const { s } = strip(4);
    const pane = id('p2');
    s.setPinned(pane);
    const changes = recordEvents(s, 'node.pinnedChanged', 'node.reordered');
    s.reorderInParent(pane, 0);
    s.setPinned(pane, 1);
    expect(changes.log.map(({ name }) => name)).toEqual(['node.reordered', 'node.reordered']);
    expect(changes.of('node.reordered')).toMatchObject([
      { id: pane, fromIndex: 2, toIndex: 0 },
      { id: pane, fromIndex: 0, toIndex: 1 },
    ]);
  });

  it('does not disable pinning through a parent arrange lock', () => {
    const { s, z } = strip(2);
    s.setPinned(id('p1'));
    s.setLock(z, { arrange: true });
    expect(() => s.setAllowsPinning(z, false)).toThrow(LockedError);
    expect(s.getPinnedIndex(id('p1'))).toBe(1);
    s.setAllowsPinning(z, false, { force: true });
    expect(s.getPinnedIndex(id('p1'))).toBeNull();
  });

  it('routes a third-party reorder around a held slot', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p2'));
    s.reorderInParent(id('p3'), 2);
    expect(order(s, z)).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect(s.getPinnedIndex(id('p2'))).toBe(2);
  });

  it('clamps held indices when a sibling is removed', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p3'), 3);
    s.unregisterNode(id('p0'));
    expect(order(s, z)).toEqual(['p1', 'p2', 'p3']);
    expect(s.getPinnedIndex(id('p3'))).toBe(2);
  });

  it('does not throw when a removal invalidates a held index', () => {
    const { s } = strip(2);
    s.setPinned(id('p1'), 1);
    expect(() => s.unregisterNode(id('p0'))).not.toThrow();
  });

  it('lets an explicit reorder of the pinned node itself move it', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p2'));
    s.reorderInParent(id('p2'), 0);
    expect(order(s, z)).toEqual(['p2', 'p0', 'p1', 'p3']);
    expect(s.getPinnedIndex(id('p2'))).toBe(0);
  });
});

describe('Store — setPinned/unpin arrange lock', () => {
  it('setPinned throws LockedError when parent is arrange-locked', () => {
    const { s, z } = strip(4);
    s.setLock(z, { arrange: true });
    expect(() => s.setPinned(id('p1'))).toThrow(LockedError);
  });

  it('setPinned bypasses the arrange lock with force: true', () => {
    const { s, z } = strip(4);
    s.setLock(z, { arrange: true });
    expect(() => s.setPinned(id('p1'), undefined, { force: true })).not.toThrow();
    expect(s.getPinnedIndex(id('p1'))).toBe(1);
  });

  it('unpin throws LockedError when parent is arrange-locked', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p1'));
    s.setLock(z, { arrange: true });
    expect(() => s.unpin(id('p1'))).toThrow(LockedError);
  });

  it('unpin bypasses the arrange lock with force: true', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p1'));
    s.setLock(z, { arrange: true });
    expect(() => s.unpin(id('p1'), { force: true })).not.toThrow();
    expect(s.getPinnedIndex(id('p1'))).toBeNull();
  });

  it('unpin throws LockedError for an already-unpinned node in an arrange-locked container', () => {
    const { s, z } = strip(4);
    s.setLock(z, { arrange: true });
    expect(() => s.unpin(id('p1'))).toThrow(LockedError);
  });
});

describe('Store — unpin existence check', () => {
  it('throws NodeNotFoundError for an unregistered id', () => {
    const { s } = strip(4);
    expect(() => s.unpin(id('ghost'))).toThrow(NodeNotFoundError);
  });
});

describe('Store — setPinned/unpin and allowsPinning', () => {
  function stripNoPinning(count: number): { s: Store; z: NodeId } {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {}, allowsPinning: false },
        id: id('z'),
      }),
    );
    for (let i = 0; i < count; i++) {
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: id(`p${i}`),
          parentId: id('z'),
        }),
      );
    }
    return { s, z: id('z') };
  }

  it('setPinned throws when the parent has allowsPinning: false', () => {
    const { s } = stripNoPinning(4);
    expect(() => s.setPinned(id('p1'))).toThrow(InvariantViolationError);
  });

  it('moveNode drops a carried pin in a parent with allowsPinning: false, and later inserts ignore it', () => {
    const { s, z } = stripNoPinning(2);
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('src') }),
    );
    s.registerNode(createNode({ kind: 'panel', id: id('m'), parentId: id('src') }));
    s.setPinned(id('m'));
    const changed = vi.fn();
    s.events.on('node.pinnedChanged', changed);

    s.moveNode(id('m'), z, 0);
    expect(s.getPinnedIndex(id('m'))).toBeNull();
    expect(changed).toHaveBeenCalledWith({ id: id('m'), from: 0, to: null });

    s.registerNode(createNode({ kind: 'panel', id: id('n'), parentId: id('src') }));
    s.moveNode(id('n'), z, 0);
    expect(order(s, z)).toEqual(['n', 'm', 'p0', 'p1']);
  });

  it('unpin still works when the parent has allowsPinning: false', () => {
    const { s, z } = strip(4);
    s.setPinned(id('p1'));
    s.setAllowsPinning(z, false);
    expect(() => s.unpin(id('p1'))).not.toThrow();
  });
});

describe('Store — patchPlacement rejects direct pinned writes', () => {
  it('throws when patch sets pinned', () => {
    const { s } = strip(4);
    expect(() => s.patchPlacement(id('p1'), { pinned: 2 })).toThrow(InvariantViolationError);
  });

  it('throws when patch clears pinned', () => {
    const { s } = strip(4);
    s.setPinned(id('p1'));
    expect(() => s.patchPlacement(id('p1'), { pinned: undefined })).toThrow(
      InvariantViolationError,
    );
  });

  it('setPinned itself still works (does not route through patchPlacement)', () => {
    const { s } = strip(4);
    expect(() => s.setPinned(id('p1'))).not.toThrow();
    expect(s.getPinnedIndex(id('p1'))).toBe(1);
  });
});

describe('Store — moveNode pinned displacement', () => {
  it('routes a newcomer past a held slot in the destination', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('src'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('dst'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('m'),
        parentId: id('src'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('d0'),
        parentId: id('dst'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('d1'),
        parentId: id('dst'),
      }),
    );
    s.setPinned(id('d0'), 0);

    s.moveNode(id('m'), id('dst'), 0);
    expect(order(s, id('dst'))).toEqual(['d0', 'm', 'd1']);
    expect(s.getPinnedIndex(id('d0'))).toBe(0);
  });
});

it('applies a pending listener’s reorder, placement included, after the one it heard of', () => {
  const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
  const parent = id('grid');
  const pane = id('pane');
  const sibling = id('sibling');
  store.registerNode(createNode({ id: parent, container: { strategyId: 'grid', config: {} } }));
  for (const child of [pane, sibling])
    store.registerNode(createNode({ id: child, parentId: parent }));
  store.flushNow();
  const changes = recordEvents(store, 'node.reordered');
  store.events.on('throttle.pending', ({ id }) => {
    if (id === parent)
      store.reorderInParent(pane, 0, { arrivalPlacement: { cell: { col: 2, row: 1 } } });
  });

  store.reorderInParent(pane, 1, { arrivalPlacement: { cell: { col: 1, row: 0 } } });

  expect(store.truth.getNode(parent)?.container?.childOrder).toEqual([pane, sibling]);
  expect(store.getPlacement(pane)?.cell).toEqual({ col: 2, row: 1 });
  expect(changes.of('node.reordered').map(({ id, toIndex }) => [id, toIndex])).toEqual([
    [pane, 1],
    [pane, 0],
  ]);
});

it('reports a pin clear even when a policy observer moves that pane', () => {
  const store = new Store();
  const left = asNodeId('left');
  const right = asNodeId('right');
  const pane = asNodeId('pane');
  for (const id of [left, right]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  }
  store.registerNode(createNode({ id: pane, parentId: left }));
  store.showNode(pane);
  store.setPinned(pane, 0);
  const cleared: unknown[] = [];
  store.events.on('node.pinnedChanged', (event) => cleared.push(event));
  store.events.on('container.allowsPinningChanged', ({ id, to }) => {
    if (id === left && !to) store.moveNode(pane, right);
  });
  store.setAllowsPinning(left, false);
  expect(store.truth.getNode(pane)?.membership?.parentId).toBe(right);
  expect(cleared).toEqual([{ id: pane, from: 0, to: null }]);
});
