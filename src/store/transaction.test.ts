import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { Machine } from '../fsm.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { LifecycleEvent, LifecycleState } from '../machines/lifecycle.js';
import { asNodeId, type NodeId } from '../node.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import type { StoreOptions } from '../throttle/index.js';
import { watchStoreChanges } from './changes.js';
import { tapStoreEmissions } from './events.js';
import { Store } from './store.js';

const Z = asNodeId('z');
const Y = asNodeId('y');
const A = asNodeId('a');
const B = asNodeId('b');

function build(options?: StoreOptions): Store {
  const store = new Store(options);
  for (const id of [Z, Y]) {
    store.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'strip', config: { axis: 'x' } } }),
    );
  }
  for (const id of [A, B]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  store.flushNow();
  return store;
}

/** Every event's name, in the order it was delivered. */
function heard(store: Store): string[] {
  const names: string[] = [];
  tapStoreEmissions(store.events, (name) => names.push(name));
  return names;
}

const title = (store: Store, id: NodeId) => store.truth.getNode(id)?.meta?.title;

describe('machine delivery across transaction boundaries', () => {
  it('keeps an aborted owned transition out of a standalone subscriber sweep', () => {
    const store = new Store();
    const node = createNode({ id: A });
    const received: LifecycleState[] = [];
    node.lifecycle.subscribe((state) => {
      if (state !== 'visible') return;
      store.registerNode(node);
      expect(() => {
        store.transact(() => {
          store.hideNode(A);
          throw new Error('abort');
        });
      }).toThrow('abort');
    });
    node.lifecycle.subscribe((state) => received.push(state));
    node.lifecycle.send('show');
    expect(received).toEqual(['visible']);
    expect(store.truth.getNode(A)?.lifecycle.state).toBe('visible');
  });

  it('enters the latest state once when a transaction visits it twice', () => {
    const store = new Store();
    const enter = vi.fn();
    const lifecycle = new Machine<LifecycleState, LifecycleEvent>({
      initial: 'mounted',
      transitions: {
        mounted: { show: 'visible' },
        visible: { hide: 'hidden' },
        hidden: { show: 'visible' },
      },
      onEnter: { visible: enter },
    });
    store.registerNode({ ...createNode({ id: A }), lifecycle });
    const received: LifecycleState[] = [];
    lifecycle.subscribe((state) => received.push(state));
    store.transact(() => {
      store.showNode(A);
      store.hideNode(A);
      store.showNode(A);
      expect(() =>
        store.transact(() => {
          store.hideNode(A);
          throw new Error('abort savepoint');
        }),
      ).toThrow('abort savepoint');
    });
    expect(enter).toHaveBeenCalledOnce();
    expect(received).toEqual(['visible', 'hidden', 'visible']);
  });

  it('retains the removed node’s machine ownership until rollback can no longer restore it', () => {
    const store = build();
    const focus = store.truth.getNode(A)!.focus!;
    const heard = vi.fn();
    focus.subscribe(heard);
    expect(() =>
      store.transact(() => {
        store.unregisterNode(A);
        expect(focus.send('focus')).toBe(true);
        expect(heard).not.toHaveBeenCalled();
        throw new Error('abort removal');
      }),
    ).toThrow('abort removal');
    expect(store.truth.getNode(A)?.focus).toBe(focus);
    expect(focus.state).toBe('blurred');
    expect(store.truth.focusedId).toBeNull();
    expect(heard).not.toHaveBeenCalled();
  });
});

describe('committing', () => {
  it('finishes the writes, tells the publisher, then delivers and closes the pair', () => {
    const store = build({ throttle: { notifyMs: 50 } });
    const order: string[] = [];
    tapStoreEmissions(store.events, (name) => {
      order.push(`${name} ${title(store, A)} ${store.getPending(A) ? 'pending' : 'published'}`);
    });
    store.subscribe(() => order.push('subscriber'));

    store.transact(() => {
      store.setMeta(A, { title: 'one' });
      store.flushNow();
      store.setMeta(A, { title: 'two' });
      expect(order).toEqual([]);
      expect(store.getNode(A)?.meta?.title).toBeUndefined();
    });

    expect(order).toEqual([
      'transaction.begin two published',
      'node.metaChanged two published',
      'node.metaChanged two published',
      'throttle.pending two published',
      'throttle.published two published',
      'transaction.end two published',
      'subscriber',
    ]);
  });

  it('keeps a listener’s change inside the pair, with no pair of its own', () => {
    const store = build();
    const names = heard(store);
    store.events.on('node.metaChanged', ({ id }) => {
      if (id === A) store.transact(() => store.setMeta(B, { title: 'answer' }), 'inner');
    });

    store.transact(() => store.setMeta(A, { title: 'one' }), 'outer');

    expect(names).toEqual([
      'transaction.begin',
      'node.metaChanged',
      'node.metaChanged',
      'transaction.end',
    ]);
  });

  it('opens a new pair for a change an end listener makes', () => {
    const store = build();
    const names = heard(store);
    const off = store.events.on('transaction.end', () => {
      off();
      store.transact(() => store.setMeta(B, { title: 'after' }));
    });

    store.transact(() => store.setMeta(A, { title: 'one' }));

    const pair = ['transaction.begin', 'node.metaChanged', 'transaction.end'];
    expect(names).toEqual([...pair, ...pair]);
  });

  it('takes the label of the outermost pair', () => {
    const store = build();
    const begun = vi.fn();
    store.events.on('transaction.begin', begun);
    store.transact(() => store.moveNode(A, Y), 'mine');
    expect(begun.mock.calls).toEqual([[{ label: 'mine' }]]);
  });

  it('emits no pair around a lone change', () => {
    const store = build();
    const names = heard(store);
    store.setMeta(A, { title: 'one' });
    expect(names).toEqual(['node.metaChanged']);
  });

  it('starts no dwell for a machine that ends where it began', () => {
    const store = build({ throttle: { dwell: { lifecycle: 100 } } });
    store.transact(() => {
      store.hideNode(A);
      store.showNode(A);
    });
    expect(store.getPending(A)?.dwellMs).toBe(0);
    store.hideNode(B);
    expect(store.getPending(B)?.dwellMs).toBe(100);
  });

  it('publishes a new root with the first child it was given', () => {
    const clock = new FakeClock();
    const store = new Store({ throttle: { notifyMs: 10, stagger: { batch: 1, ms: 5 } }, clock });
    store.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'strip', config: {} } }),
    );
    for (const id of [A, B]) store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    clock.advance(10);
    expect([...store.nodes.keys()]).toEqual([Z, A]);
    clock.advance(5);
    expect([...store.nodes.keys()]).toEqual([Z, A, B]);
  });

  it('counts a transaction once for each node it changed', () => {
    const store = build({ throttle: { notifyMs: 50 } });
    store.transact(() => {
      for (const t of ['one', 'two', 'three']) store.setMeta(A, { title: t });
    });
    expect(store.getPending(A)?.coalesced).toBe(0);
    store.transact(() => {
      for (const t of ['four', 'five']) store.setMeta(A, { title: t });
    });
    expect(store.getPending(A)?.coalesced).toBe(1);
  });
});

describe('listeners', () => {
  it('see the finished operation, and read their own change at once', () => {
    const store = build();
    const seen: unknown[] = [];
    store.events.on('node.moved', ({ id }) => {
      seen.push(store.truth.getNode(id)?.membership?.transit.state);
      store.setMeta(id, { title: 'moved' });
      seen.push(title(store, id));
    });
    store.moveNode(A, Y);
    expect(seen).toEqual(['idle', 'moved']);
  });

  it('all hear events in the order the changes were made', () => {
    const store = build();
    const first: unknown[] = [];
    const second: unknown[] = [];
    store.events.on('node.metaChanged', ({ changes }) => {
      first.push(changes.title?.to);
      if (changes.title?.to === 'one') store.setMeta(A, { title: 'two' });
    });
    store.events.on('node.metaChanged', ({ changes }) => second.push(changes.title?.to));
    store.setMeta(A, { title: 'one' });
    expect(first).toEqual(['one', 'two']);
    expect(second).toEqual(['one', 'two']);
  });

  it('hear a machine’s subscribers only after the operation commits', () => {
    const store = build();
    const { lifecycle } = store.truth.getNode(A)!;
    const seen: unknown[] = [];
    lifecycle.subscribe((to) => seen.push(to));
    store.transact(() => {
      lifecycle.send('hide');
      expect(seen).toEqual([]);
    });
    expect(seen).toEqual(['hidden']);
    expect(lifecycle.send('hide')).toBe(false);
  });

  it('run with locks in force inside withLocksSuspended', () => {
    const store = build();
    store.setLock(B, { hide: true });
    const locked: boolean[] = [];
    store.events.on('node.metaChanged', () => locked.push(store.isLocked(B, 'hide')));
    store.withLocksSuspended(() => {
      expect(store.isLocked(B, 'hide')).toBe(false);
      store.setMeta(A, { title: 'one' });
      expect(store.isLocked(B, 'hide')).toBe(false);
    });
    expect(locked).toEqual([true]);
  });

  it('keeps locks in force for subscribers after a deferred flush', () => {
    const store = build({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    store.setLock(B, { hide: true });
    store.flushNow();
    const seen: boolean[] = [];
    const refused: unknown[] = [];
    const off = store.subscribe(() => {
      seen.push(store.isLocked(B, 'hide'));
      try {
        store.hideNode(B);
      } catch (error) {
        refused.push(error);
      }
    });
    store.withLocksSuspended(() => {
      store.transact(() => {
        store.setMeta(A, { title: 'flush' });
        store.flushNow();
      });
      expect(store.isLocked(B, 'hide')).toBe(false);
    });
    off();
    expect(seen).toEqual([true]);
    expect(refused).toHaveLength(1);
    expect(store.truth.getNode(B)?.lifecycle.state).toBe('visible');
  });

  it('announces a turn frame’s pending episode before the listener’s own change', () => {
    const store = build({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    const seen: string[] = [];
    store.events.on('turn.frame', ({ id }) => {
      seen.push(`frame:${id}`);
      store.setMeta(B, { title: 'response' });
    });
    store.events.on('node.metaChanged', ({ id }) => seen.push(`meta:${id}`));
    store.events.on('throttle.pending', ({ id }) => seen.push(`pending:${id}`));
    store.turnTo(A, 90, { ms: 100 });
    store.tick(0);
    store.tick(50);
    expect(seen).toEqual(['frame:a', 'pending:a', 'meta:b', 'pending:b']);
  });
});

describe('a loop of listeners', () => {
  it('stops with an error, keeping what committed and delivering later changes', () => {
    const store = build();
    const count = (id: NodeId) => (store.truth.getNode(id)?.meta?.n as number | undefined) ?? 0;
    const off = [
      store.events.on('node.metaChanged', ({ id }) => {
        if (id === A) store.setMeta(B, { n: count(B) + 1 });
      }),
      store.events.on('node.metaChanged', ({ id }) => {
        if (id === B) store.setMeta(A, { n: count(A) + 1 });
      }),
    ];
    expect(() => store.setMeta(A, { n: 1 })).toThrow(
      expect.objectContaining({
        code: 'event-loop',
        message: expect.stringMatching(/metaChanged/),
      }),
    );
    expect(count(A) + count(B)).toBe(1002);
    for (const stop of off) stop();

    const names = heard(store);
    store.setMeta(A, { n: 0 });
    expect(names).toEqual(['node.metaChanged']);
  });

  it('closes the pair it stopped in, even when its end listener is the loop', () => {
    const store = build();
    let n = 0;
    const begun = vi.fn();
    const ended = vi.fn();
    store.events.on('transaction.begin', begun);
    store.events.on('transaction.end', () => {
      ended();
      store.transact(() => store.setMeta(A, { n: n++ }));
    });
    expect(() => store.transact(() => {})).toThrow(expect.objectContaining({ code: 'event-loop' }));
    expect(ended.mock.calls).toHaveLength(begun.mock.calls.length);
  });

  it('does not count bulk work', () => {
    const store = new Store();
    store.events.on('node.registered', ({ id }) => store.setMeta(id, { seen: true }));
    expect(() =>
      store.transact(() => {
        for (let i = 0; i < 10_000; i++)
          store.registerNode(createNode({ kind: 'zone', id: asNodeId(`n${i}`) }));
      }),
    ).not.toThrow();
    expect(store.truth.getNode(asNodeId('n9999'))?.meta?.seen).toBe(true);
  });
});

it('gives a host read inside a transaction the layout its writes made', () => {
  const registry = new Map<string, LayoutStrategy<unknown>>([['strip', stripStrategy as never]]);
  const store = build();
  const host = new ContainerHost(store, Z, registry);
  host.setViewport({ w: 400, h: 100 });
  const widths = () => [...host.layout().placements.values()].map(({ w }) => w);
  const before = widths();
  const notices: string[] = [];
  host.subscribe(() => notices.push('host'));
  store.transact(() => {
    store.hideNode(B);
    expect(widths()).not.toEqual(before);
    expect(notices).toEqual([]);
  });
  expect(notices.length).toBeGreaterThan(0);
  host.destroy();
});

it('tells the change channel of each write as it is made', () => {
  const store = build();
  const changed: string[] = [];
  watchStoreChanges(store, { changed: ({ name }) => changed.push(name) });
  store.transact(() => {
    store.setMeta(A, { title: 'one' });
    expect(changed).toEqual(['node.metaChanged']);
  });
});
