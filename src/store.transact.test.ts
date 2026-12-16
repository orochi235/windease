import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store } from './index.js';

describe('Store.transact', () => {
  it('emits one begin/end pair around the callback', () => {
    const store = new Store();
    const seen: string[] = [];
    store.events.on('transaction.begin', () => seen.push('begin'));
    store.events.on('transaction.end', () => seen.push('end'));

    store.transact(() => {
      store.registerNode(
        createNode({
          kind: 'zone',
          container: { strategyId: 'strip', config: {} },
          id: asNodeId('z'),
        }),
      );
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('a'),
          parentId: asNodeId('z'),
        }),
      );
    });

    expect(seen).toEqual(['begin', 'end']);
  });

  it('emits only for the outermost frame when nested', () => {
    const store = new Store();
    const seen: string[] = [];
    store.events.on('transaction.begin', () => seen.push('begin'));
    store.events.on('transaction.end', () => seen.push('end'));

    store.transact(() => {
      store.transact(() => {
        store.transact(() => {});
      });
    });

    expect(seen).toEqual(['begin', 'end']);
  });

  it('carries the label on both events', () => {
    const store = new Store();
    const begin = vi.fn();
    const end = vi.fn();
    store.events.on('transaction.begin', begin);
    store.events.on('transaction.end', end);

    store.transact(() => {}, 'split');

    expect(begin).toHaveBeenCalledWith({ label: 'split' });
    expect(end).toHaveBeenCalledWith({ label: 'split' });
  });

  it('rethrows without emitting a pair when the callback throws', () => {
    const store = new Store();
    const heard = vi.fn();
    store.events.on('transaction.begin', heard);
    store.events.on('transaction.end', heard);

    expect(() =>
      store.transact(() => {
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(heard).not.toHaveBeenCalled();
  });

  it('emits a pair for the transaction after one that threw', () => {
    const store = new Store();
    const begin = vi.fn();
    store.events.on('transaction.begin', begin);

    expect(() =>
      store.transact(() => {
        throw new Error('boom');
      }),
    ).toThrow();
    store.transact(() => {});

    expect(begin).toHaveBeenCalledTimes(1);
  });

  it('undoes mutations made before a throw, and reports none', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('z'),
      }),
    );
    const registered = vi.fn();
    store.events.on('node.registered', registered);

    expect(() =>
      store.transact(() => {
        store.registerNode(
          createNode({
            kind: 'panel',
            focus: true,
            id: asNodeId('a'),
            parentId: asNodeId('z'),
          }),
        );
        throw new Error('boom');
      }),
    ).toThrow();

    expect(store.getNode(asNodeId('a'))).toBeUndefined();
    expect(store.getChildren(asNodeId('z'))).toEqual([]);
    expect(registered).not.toHaveBeenCalled();
  });

  it('emits no pair when a nested throw escapes', () => {
    const store = new Store();
    const seen: string[] = [];
    store.events.on('transaction.begin', () => seen.push('begin'));
    store.events.on('transaction.end', () => seen.push('end'));

    expect(() =>
      store.transact(() => {
        store.transact(() => {
          throw new Error('inner');
        });
      }),
    ).toThrow('inner');

    expect(seen).toEqual([]);
  });

  it('re-entrancy: calling transact from begin listener still emits one pair', () => {
    const store = new Store();
    const seen: string[] = [];
    store.events.on('transaction.begin', () => {
      seen.push('begin');
      store.transact(() => {});
    });
    store.events.on('transaction.end', () => seen.push('end'));

    store.transact(() => {});

    expect(seen).toEqual(['begin', 'end']);
  });

  it('N mutations inside transact produce one subscriber notification', async () => {
    const store = new Store();
    let notificationCount = 0;
    store.subscribe(() => {
      notificationCount += 1;
    });

    store.transact(() => {
      store.registerNode(
        createNode({
          kind: 'zone',
          container: { strategyId: 'strip', config: {} },
          id: asNodeId('z1'),
        }),
      );
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('a1'),
          parentId: asNodeId('z1'),
        }),
      );
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('b1'),
          parentId: asNodeId('z1'),
        }),
      );
    });

    await Promise.resolve();

    expect(notificationCount).toBe(1);
  });
});

it('drains the older blur before a registration listener starts a new transaction', () => {
  const s = new Store();
  const a = asNodeId('a');
  const b = asNodeId('b');
  s.registerNode(createNode({ id: a, focus: true }));
  s.showNode(a);
  s.focusNode(a);
  const seen: string[] = [];
  s.events.on('node.transitioned', ({ id, machine, to }) => {
    if (id === a && machine === 'focus') seen.push(to);
  });
  s.events.on('node.registered', ({ id }) => {
    if (id === b) s.transact(() => s.focusNode(a));
  });
  const incoming = createNode({ id: b, focus: true });
  incoming.focus?.send('focus');
  s.registerNode(incoming);
  expect(seen).toEqual(['blurred', 'focused']);
  expect(s.focusedId).toBe(a);
});
