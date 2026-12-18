import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId } from './node.js';
import { watchStoreChanges } from './store/changes.js';
import { departedNameOf, previousOrderOfReorder } from './store/events.js';
import { Store, type StoreEvents } from './store/index.js';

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

  it('settles a change only for the watch generations notified before the event', () => {
    const store = build();
    const changed = vi.fn();
    const settled = vi.fn();
    const newSettled = vi.fn();
    const handler = { changed, settled };
    const detach = watchStoreChanges(store, handler);
    const stop = store.events.on('node.metaChanged', () => {
      stop();
      detach();
      watchStoreChanges(store, handler);
      watchStoreChanges(store, { changed: vi.fn(), settled: newSettled });
    });

    store.setMeta(P, { title: 'first' });
    expect(changed).toHaveBeenCalledOnce();
    expect(settled).not.toHaveBeenCalled();
    expect(newSettled).not.toHaveBeenCalled();

    store.setMeta(P, { title: 'second' });
    expect(settled).toHaveBeenCalledOnce();
    expect(newSettled).toHaveBeenCalledOnce();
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
    expect(store.truth.getNode(P)?.meta?.title).toBe('new');
    expect(logged).toHaveBeenCalledWith('[windease] change handler threw', error);
    logged.mockRestore();
  });
});

describe('context an event carries', () => {
  const zone = asNodeId('zone');
  const [a, b] = [asNodeId('a'), asNodeId('b')];

  function row(config: Record<string, unknown> = {}): Store {
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: zone, container: { strategyId: 'strip', config } }),
    );
    for (const id of [a, b]) {
      store.registerNode(createNode({ kind: 'panel', id, parentId: zone, focus: true }));
      store.showNode(id);
    }
    return store;
  }

  it('keeps the order before a reorder after the emit returns', () => {
    const store = row();
    const heard: StoreEvents['node.reordered'][] = [];
    store.events.on('node.reordered', (event) => heard.push(event));

    store.setChildOrder(zone, [b, a]);

    expect(heard.map(previousOrderOfReorder)).toEqual([
      [a, b],
      [a, b],
    ]);
  });

  it.each([
    ['its title', { title: 'Editor' }, 'Editor'],
    ['its position before the successor raised', {}, 'panel 2'],
  ])('names a departed pane by %s once it is gone', (_what, meta, name) => {
    const store = row({ raise: 'focus' });
    store.setMeta(b, meta);
    store.focusNode(b);
    const heard: StoreEvents['focus.successor'][] = [];
    store.events.on('focus.successor', (event) => heard.push(event));

    store.unregisterNode(b);

    expect(store.truth.getNode(b)).toBeUndefined();
    expect(heard.map(departedNameOf)).toEqual([name]);
  });
});
