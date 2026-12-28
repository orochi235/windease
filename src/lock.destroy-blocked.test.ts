import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { LockedError } from './errors.js';
import { destroyBlockedBy } from './lock.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';

/** root ─ group ─ leaf */
function tree(locks: { group?: boolean; leaf?: boolean } = {}) {
  const store = new Store();
  store.registerNode(
    createNode({ id: asNodeId('root'), container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(
    createNode({
      id: asNodeId('group'),
      container: { strategyId: 'strip', config: {} },
      parentId: asNodeId('root'),
      ...(locks.group ? { lock: { destroy: true } } : {}),
    }),
  );
  store.registerNode(
    createNode({
      id: asNodeId('leaf'),
      parentId: asNodeId('group'),
      ...(locks.leaf ? { lock: { destroy: true } } : {}),
    }),
  );
  return store;
}

describe('destroyBlockedBy', () => {
  it('requires an explicitly selected truth view', () => {
    const store = tree();
    const group = asNodeId('group');
    // @ts-expect-error a store mixes truth locks with published nodes
    expect(destroyBlockedBy(store, group)).toBeNull();
    // @ts-expect-error the published view cannot supply authoritative nodes
    expect(destroyBlockedBy(store.published, group)).toBeNull();
  });

  it('returns null for an unlocked subtree', () => {
    expect(destroyBlockedBy(tree().truth, asNodeId('group'))).toBeNull();
  });

  it('names the node itself when it is locked', () => {
    expect(destroyBlockedBy(tree({ group: true }).truth, asNodeId('group'))).toBe('group');
  });

  it('names a locked descendant, which unregisterNode would destroy silently', () => {
    expect(destroyBlockedBy(tree({ leaf: true }).truth, asNodeId('group'))).toBe('leaf');
  });

  it('returns null for a node that does not exist', () => {
    expect(destroyBlockedBy(tree().truth, asNodeId('nope'))).toBeNull();
  });

  it('reads truth, so a lock registered this tick on a throttled store still blocks', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    store.registerNode(
      createNode({ id: asNodeId('root'), container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(
      createNode({
        id: asNodeId('group'),
        container: { strategyId: 'strip', config: {} },
        parentId: asNodeId('root'),
      }),
    );
    store.registerNode(
      createNode({ id: asNodeId('leaf'), parentId: asNodeId('group'), lock: { destroy: true } }),
    );
    expect(destroyBlockedBy(store.truth, asNodeId('group'))).toBe('leaf');
    expect(() => store.unregisterNode(asNodeId('group'))).toThrow(LockedError);
  });

  it('ignores locks on other axes', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: asNodeId('root'), container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(
      createNode({
        id: asNodeId('pane'),
        parentId: asNodeId('root'),
        lock: { move: true, resize: true },
      }),
    );
    expect(destroyBlockedBy(store.truth, asNodeId('pane'))).toBeNull();
  });
});
