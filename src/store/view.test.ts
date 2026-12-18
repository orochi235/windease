import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { projectContainerChildren } from '../layout-node-adapter.js';
import { asNodeId } from '../node.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { Store } from './store.js';
import { runTrial } from './trial.js';
import type { StoreView } from './view.js';

const Z = asNodeId('z');
const Y = asNodeId('y');
const A = asNodeId('a');
const B = asNodeId('b');

function build(store: Store): Store {
  for (const id of [Z, Y])
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.setAllowsPinning(Z, true);
  for (const id of [A, B]) {
    store.registerNode(createNode({ id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  store.flushNow();
  return store;
}

const throttled = () => build(new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() }));

describe('store views', () => {
  it('read the same records when nothing is throttled', () => {
    const { truth, published } = build(new Store());
    expect(published.getNode(A)).toBe(truth.getNode(A));
    expect(published.getChildren(Z)).toEqual(truth.getChildren(Z));
    expect(published.rootIds).toEqual(truth.rootIds);
  });

  it('answer every read from their own tree', () => {
    const store = throttled();
    store.moveNode(A, Y);
    store.setPinned(B, 0);
    store.setMeta(B, { tag: 1 });
    store.setLock(B, { move: true });
    const read = (v: StoreView) => [
      v.getParent(A)?.id,
      v.getAncestors(A).map((n) => n.id),
      v.getRoot(A)?.id,
      v.getPinnedIndex(B),
      v.getPlacement(B).pinned,
      v.getMeta(B),
      v.isLocked(B, 'move'),
    ];
    expect(read(store.truth)).toEqual([Y, [Y, A], Y, 0, true, { tag: 1 }, true]);
    expect(read(store.published)).toEqual([Z, [Z, A], Z, null, undefined, {}, false]);
    store.flushNow();
    expect(read(store.published)).toEqual(read(store.truth));
  });

  it('ignore locks while they are suspended', () => {
    const store = build(new Store());
    store.setLock(A, { move: true });
    const trial = runTrial(store, () => store.setMeta(A, { tag: 1 }));
    for (const view of [store.truth, store.published, trial.reader]) {
      expect(view.store).toBe(store);
      if (view !== store.published) expect(view.isLocked(A, 'move')).toBe(true);
      expect(store.withLocksSuspended(() => view.isLocked(A, 'move'))).toBe(false);
    }
  });

  it('lay out a child a trial shows, whose live machine was taken back', () => {
    const store = build(new Store());
    store.hideNode(A);
    const trial = runTrial(store, () => store.showNode(A));
    const ids = (view: StoreView) => projectContainerChildren(view, Z).items.map(({ id }) => id);
    expect(ids(store.published)).toEqual([B]);
    expect(ids(trial.reader)).toEqual([A, B]);
  });
});
