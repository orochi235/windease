import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId } from './node.js';
import { watchStoreChanges } from './store/changes.js';
import { Store } from './store/index.js';

const P = asNodeId('p');

function build(): Store {
  const store = new Store();
  store.registerNode(createNode({ kind: 'panel', id: P }));
  return store;
}

describe('watchStoreChanges', () => {
  it('hears a change before a listener registered first, and settles after it', () => {
    const store = build();
    const order: string[] = [];
    store.events.on('node.metaChanged', () => order.push('listener'));
    watchStoreChanges(store, {
      changed: ({ name, payload }) => {
        order.push(`changed ${name} ${'id' in payload ? payload.id : ''}`);
      },
      settled: () => order.push('settled'),
    });

    store.setMeta(P, { title: 'new' });

    expect(order).toEqual(['changed node.metaChanged p', 'listener', 'settled']);
  });

  it('stops hearing once unwatched, even while a change is delivered', () => {
    const store = build();
    const heard = vi.fn();
    let offSecond = () => {};
    watchStoreChanges(store, { changed: () => offSecond() });
    offSecond = watchStoreChanges(store, { changed: heard, settled: heard });

    store.setMeta(P, { title: 'new' });

    expect(heard).not.toHaveBeenCalled();
  });

  it('logs a throwing handler, and the other handlers and the change stand', () => {
    const store = build();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const heard = vi.fn();
    const error = new Error('handler');
    watchStoreChanges(store, {
      changed: () => {
        throw error;
      },
    });
    watchStoreChanges(store, { changed: heard });

    store.setMeta(P, { title: 'new' });

    expect(heard).toHaveBeenCalledOnce();
    expect(store.getNodeTruth(P)?.meta?.title).toBe('new');
    expect(logged).toHaveBeenCalledWith('[windease] change handler threw', error);
    logged.mockRestore();
  });
});
