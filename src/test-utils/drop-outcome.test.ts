import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { stripStrategy } from '../layout/strip/index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { commitDrop, planOf, withDropOutcome } from './drop-outcome.js';
import { captureStoreState } from './store-state.js';

describe('drop outcomes and commits', () => {
  const source = asNodeId('source');
  const from = asNodeId('from');
  const destination = asNodeId('destination');
  const request = { insertId: source, insertIndex: 0, cursor: { x: 10, y: 10 } };

  function fixture() {
    const store = new Store();
    for (const id of [from, destination]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
      store.showNode(id);
    }
    store.registerNode(createNode({ id: source, parentId: from }));
    store.showNode(source);
    return store;
  }

  it('rejects a hidden source before invoking the destination landing hook', () => {
    const store = fixture();
    const land = vi.fn(() => undefined);
    const registry = new Map([['strip', { ...stripStrategy, land }]]);
    const host = new ContainerHost(store, destination, registry);
    store.hideNode(source);
    expect(() => withDropOutcome(store, destination, request, registry)).toThrow('refused');
    expect(land).not.toHaveBeenCalled();
    expect(() => commitDrop(store, destination, request, registry)).toThrow('refused');
    expect(land).not.toHaveBeenCalled();
    host.destroy();
  });

  it('refuses to plan an ordinary insert for a move-locked source', () => {
    const store = fixture();
    store.setLock(source, { move: true });
    expect(() => planOf(store, destination, request)).toThrow('the drop of source is refused');
  });

  it.each(['hidden source', 'refusing destination'])(
    'declines the same %s in both helpers',
    (cause) => {
      const store = fixture();
      if (cause === 'hidden source') store.hideNode(source);
      else store.updateContainerConfig(destination, { accepts: false });
      const before = captureStoreState(store);
      expect(() => withDropOutcome(store, destination, request)).toThrow('refused');
      expect(() => commitDrop(store, destination, request)).toThrow('refused');
      expect(captureStoreState(store)).toEqual(before);
    },
  );
});
