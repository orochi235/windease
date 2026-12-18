import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId, type NodeId } from './node.js';
import { deserialize, serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { recordEvents } from './test-utils/record-events.js';

const Z = asNodeId('z');
const Y = asNodeId('y');
const kid = (name: string) => asNodeId(name);

function build(names: readonly string[]): Store {
  const store = new Store();
  for (const id of [Z, Y])
    store.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'strip', config: {} } }),
    );
  for (const name of names) {
    store.registerNode(createNode({ kind: 'panel', id: kid(name), parentId: Z }));
    store.showNode(kid(name));
  }
  return store;
}

const order = (store: Store, id: NodeId = Z) => store.truth.getNode(id)?.container?.childOrder;

describe('a pin is a flag', () => {
  it('whose slot is its place in the order', () => {
    const store = build(['a', 'b', 'c']);
    store.setPinned(kid('c'));
    expect(store.getPlacement(kid('c'))).toEqual({ pinned: true });
    expect(store.getPinnedIndex(kid('c'))).toBe(2);
    store.setChildOrder(Z, [kid('c'), kid('a'), kid('b')]);
    expect(store.getPlacement(kid('c'))).toEqual({ pinned: true });
    expect(store.getPinnedIndex(kid('c'))).toBe(0);
    store.unpin(kid('c'));
    expect(store.getPlacement(kid('c'))).toEqual({});
    expect(store.getPinnedIndex(kid('c'))).toBeNull();
  });

  it('that reports only pinning and unpinning; a slot that shifts is a reorder', () => {
    const store = build(['a', 'b', 'c']);
    const events = recordEvents(store, 'node.pinnedChanged', 'node.reordered');
    store.setPinned(kid('c'), 1);
    store.reorderInParent(kid('c'), 0);
    store.unpin(kid('c'));
    expect(events.of('node.pinnedChanged')).toEqual([
      { id: 'c', from: null, to: 1 },
      { id: 'c', from: 0, to: null },
    ]);
    expect(events.of('node.reordered')).toEqual([
      { parentId: 'z', id: 'c', fromIndex: 2, toIndex: 1 },
      { parentId: 'z', id: 'c', fromIndex: 1, toIndex: 0 },
    ]);
  });

  it('that a removal does not rewrite', () => {
    const store = build(['a', 'b', 'c']);
    store.setPinned(kid('c'));
    const record = store.truth.getNode(kid('c'));
    store.unregisterNode(kid('a'));
    expect(order(store)).toEqual(['b', 'c']);
    expect(store.truth.getNode(kid('c'))).toBe(record);
    expect(store.getPinnedIndex(kid('c'))).toBe(1);
  });

  it('dropped, with the slot it left, when its new parent allows none', () => {
    const store = build(['a', 'b', 'c']);
    store.setAllowsPinning(Y, false);
    store.setPinned(kid('b'));
    const events = recordEvents(store, 'node.pinnedChanged');
    store.moveNode(kid('b'), Y);
    expect(store.getPlacement(kid('b'))).toEqual({});
    expect(events.of('node.pinnedChanged')).toEqual([{ id: 'b', from: 1, to: null }]);
  });
});

describe('snapshot version 6', () => {
  it('saves the flag, and reads a version 5 number as one', () => {
    const store = build(['a', 'b']);
    store.setPinned(kid('b'));
    const snap = serialize(store);
    expect(snap.version).toBe(6);
    const saved = snap.nodes.find(({ id }) => id === 'b');
    expect(saved?.membership?.placement).toEqual({ pinned: true });

    const old = structuredClone(snap) as unknown as { version: number; nodes: typeof snap.nodes };
    old.version = 5;
    old.nodes.find(({ id }) => id === 'b')!.membership!.placement.pinned = 1;
    const restored = deserialize(old);
    expect(restored.getPlacement(kid('b'))).toEqual({ pinned: true });
    expect(restored.getPinnedIndex(kid('b'))).toBe(1);
    expect(serialize(restored)).toEqual(snap);
  });
});

describe('random operations', () => {
  it('keep each pinned sibling in its slot while the rest of the list makes room', () => {
    let seed = 7;
    const random = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    for (let round = 0; round < 200; round++) {
      const store = build(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
      for (let step = 0; step < 12; step++) {
        const before = order(store)!;
        if (before.length < 2) break;
        const id = before[random(before.length)]!;
        const held = new Map(
          before
            .filter((child) => child !== id && store.getPinnedIndex(child) !== null)
            .map((child) => [child, before.indexOf(child)]),
        );
        const what = random(5);
        if (what === 0) store.setPinned(id, random(before.length));
        else if (what === 1) store.unpin(id);
        else if (what === 2) store.reorderInParent(id, random(before.length));
        else if (what === 3) store.unregisterNode(id);
        else {
          store.moveNode(id, Y);
          store.moveNode(id, Z, random(before.length));
        }
        const after = order(store)!;
        expect(new Set(after).size).toBe(after.length);
        // A slot is given up only when the list is too short to hold it.
        const pinned = [...held.keys()];
        const least = what === 3 || what === 4 ? before.length - 1 : after.length;
        for (const [at, child] of pinned.entries()) {
          const fits = Math.min(held.get(child)!, least - pinned.length + at);
          expect(after.indexOf(child)).toBe(fits);
          expect(store.getPinnedIndex(child)).toBe(fits);
        }
      }
    }
  });
});
