import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { WindeaseError } from './errors.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { coreOf } from './store/core.js';
import { tapStoreEmissions } from './store/events.js';
import { Store } from './store/index.js';
import { registerParticipant } from './store/participants.js';
import { BEFORE_WRITE } from './store/write.js';
import { floatContext, floatNode } from './tear.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { captureStoreContents, captureStoreMachineIdentities } from './test-utils/store-state.js';

const REGISTRY = new Map<string, LayoutStrategy<unknown>>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
]);
const Z = asNodeId('z');
const Y = asNodeId('y');
const [A, B, C] = [asNodeId('a'), asNodeId('b'), asNodeId('c')];

function build(): Store {
  const store = new Store();
  for (const id of [Z, Y])
    store.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'strip', config: {} } }),
    );
  for (const id of [A, B, C]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  store.focusNode(B);
  return store;
}

function heard(store: Store): string[] {
  const names: string[] = [];
  tapStoreEmissions(store.events, (name) => names.push(name));
  return names;
}

const boom = (): never => {
  throw new Error('boom');
};

describe('a throw', () => {
  it('leaves the store as it was and tells nobody, through a nested transact', () => {
    const store = build();
    const before = captureStoreContents(store);
    const identities = captureStoreMachineIdentities(store);
    const names = heard(store);
    const subscribed = vi.fn();
    store.truth.getNode(A)?.lifecycle.subscribe(subscribed);
    expect(() =>
      store.transact(() => {
        store.hideNode(A);
        store.transact(() => {
          store.unregisterNode(B);
          store.moveNode(C, Y);
          boom();
        });
      }),
    ).toThrow('boom');
    expect(captureStoreContents(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(identities);
    expect(names).toEqual([]);
    expect(subscribed).not.toHaveBeenCalled();
  });

  it('puts a removed node back so it still answers to its store', () => {
    const store = build();
    expect(() =>
      store.transact(() => {
        store.unregisterNode(B);
        boom();
      }),
    ).toThrow('boom');
    const names = heard(store);
    store.truth.getNode(B)?.lifecycle.send('hide');
    expect(names.filter((name) => name === 'node.transitioned')).toHaveLength(3);
    expect(store.focusedId).not.toBe(B);
  });

  it('in a follow-up to a raw send takes the send back', () => {
    const store = build();
    const before = captureStoreContents(store);
    const { lifecycle } = store.truth.getNode(B)!;
    coreOf(store).journal[BEFORE_WRITE] = failOn(3);
    expect(() => lifecycle.send('hide')).toThrow('write 3 failed');
    coreOf(store).journal[BEFORE_WRITE] = undefined;
    expect(lifecycle.state).toBe('visible');
    expect(captureStoreContents(store)).toEqual(before);
    expect(lifecycle.send('show')).toBe(false);
  });

  it('caught inside a transaction undoes only what it was thrown from', () => {
    const run = (attempt: boolean) => {
      const store = build();
      const names = heard(store);
      const before = captureStoreContents(store).populating;
      store.transact(() => {
        store.setMeta(A, { title: 'kept' });
        if (attempt) {
          expect(() =>
            store.transact(() => {
              store.unregisterNode(B);
              boom();
            }),
          ).toThrow('boom');
        }
        store.setMeta(C, { title: 'later' });
      });
      const { populating, ...state } = captureStoreContents(store);
      expect(populating).toEqual(before);
      return { state, names };
    };
    expect(run(true)).toEqual(run(false));
  });

  it('caught inside a transaction withholds nothing it undid', () => {
    const store = new Store({ throttle: { notifyMs: 10 }, clock: new FakeClock() });
    for (const id of [A, B]) store.registerNode(createNode({ kind: 'panel', id }));
    store.flushNow();
    const names = heard(store);
    store.transact(() => {
      store.setMeta(A, { title: 'kept' });
      expect(() =>
        store.transact(() => {
          store.setMeta(B, { title: 'undone' });
          boom();
        }),
      ).toThrow('boom');
    });
    expect(store.getPending(A)).not.toBeNull();
    expect(store.getPending(B)).toBeNull();
    expect(names.filter((name) => name === 'throttle.pending')).toHaveLength(1);
  });

  it('forgets a float it undid', () => {
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'floating', config: {} } }),
    );
    store.registerNode(
      createNode({ kind: 'zone', id: Y, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ kind: 'panel', id: A, parentId: Y }));
    store.showNode(A);
    const float = () =>
      floatNode(store, floatingStrategy(stripStrategy) as never, A, Z, { at: { x: 1, y: 2 } });
    expect(() =>
      store.transact(() => {
        float();
        boom();
      }),
    ).toThrow('boom');
    store.moveNode(A, Z);
    expect(floatContext(store.truth, A)).toBeUndefined();
    float();
    expect(floatContext(store.truth, A)).toBeDefined();
  });

  it('drops a layout a host read before the undo', () => {
    const store = build();
    const host = new ContainerHost(store, Z, REGISTRY);
    host.setViewport({ w: 300, h: 100 });
    const shown = () => [...host.layout().placements.keys()];
    expect(() =>
      store.transact(() => {
        store.hideNode(A);
        expect(shown()).toEqual([B, C]);
        boom();
      }),
    ).toThrow('boom');
    expect(shown()).toEqual([A, B, C]);
    host.destroy();
  });

  it.each(['depart', 'land', 'raised'] as const)(
    'from a host’s %s loses its own writes, and the operation stands',
    (hook) => {
      const store = build();
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      const fail = (parentId: NodeId) => () => {
        store.setContainerState(parentId, { half: 'done' });
        boom();
      };
      for (const parentId of [Z, Y]) {
        registerParticipant(store, parentId, {
          answers: (asked) => (asked === hook ? ({} as never) : undefined),
          depart: fail(parentId),
          land: fail(parentId),
          raised: fail(parentId),
        });
      }
      if (hook === 'raised') store.raise(A);
      else store.moveNode(A, Y);
      expect(store.truth.getParent(A)?.id).toBe(hook === 'raised' ? Z : Y);
      if (hook === 'raised') expect(store.truth.getContainerView(Z)?.childOrder).toEqual([B, C, A]);
      expect(store.getContainerState(Z)).toBeUndefined();
      expect(store.getContainerState(Y)).toBeUndefined();
      expect(logged).toHaveBeenCalled();
      logged.mockRestore();
    },
  );
});

/** A repeatable source of choices. */
function random(seed: number) {
  let s = seed * 2654435761 + 1;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n: number) => Math.floor(next() * n);
  return { below, pick: <T>(from: readonly T[]): T => from[below(from.length)]!, chance: next };
}
type Random = ReturnType<typeof random>;

function failOn(n: number): () => void {
  let writes = 0;
  return () => {
    writes += 1;
    if (writes === n) throw new Error(`write ${n} failed`);
  };
}

let fresh = 0;
const newId = () => asNodeId(`new${fresh++}`);

function randomTree(r: Random, throttled: boolean): Store {
  const store = new Store(
    throttled
      ? { throttle: { notifyMs: 10, dwell: { lifecycle: 50 } }, clock: new FakeClock() }
      : {},
  );
  const containers: NodeId[] = [];
  const add = (parentId: NodeId | undefined, holds: boolean) => {
    const id = newId();
    const strategyId = r.pick(['strip', 'stack', 'grid']);
    store.registerNode(
      createNode({
        kind: holds ? 'group' : 'panel',
        id,
        focus: true,
        ...(parentId ? { parentId } : {}),
        ...(holds
          ? {
              container: {
                strategyId,
                autoUnsplit: r.chance() < 0.3,
                autoPrune: r.chance() < 0.3,
                config: r.pick([
                  {},
                  { raise: 'focus' },
                  { fallback: 'next', show: 'dropped' },
                  { fallback: 'recent', show: 'dropped' },
                ]),
              },
            }
          : {}),
      }),
    );
    if (r.chance() < 0.85) store.showNode(id);
    if (holds) containers.push(id);
  };
  add(undefined, true);
  add(undefined, true);
  for (let i = 0; i < 4; i++) add(r.pick(containers), true);
  for (let i = 0; i < 10; i++) add(r.pick(containers), false);
  return store;
}

/** One operation on nodes picked at random. It may be refused, as any caller's may. */
function randomOperation(store: Store, r: Random): void {
  const ids = [...store.truth.nodes.keys()];
  if (ids.length === 0) return;
  const id = r.pick(ids);
  const other = r.pick(ids);
  const holder = r.pick(ids.filter((each) => store.isContainer(each)).concat(id));
  const operations: (() => unknown)[] = [
    () => store.setMeta(id, { title: r.below(5) }),
    () => store.setActivity(id, { busy: r.below(3) }),
    () => store.setHints(id, { minSize: { w: r.below(9), h: 1 } }),
    () => store.setKind(id, `kind${r.below(3)}`),
    () => store.setLock(id, r.pick([true, false, { destroy: true }, { move: true }])),
    () => store.patchPlacement(id, { size: { w: r.below(200) } }),
    () => store.showNode(id),
    () => store.hideNode(id),
    () => store.focusNode(id),
    () => store.blurAll(),
    () => store.raise(id),
    () => store.setPinned(id, r.chance() < 0.5 ? undefined : r.below(3)),
    () => store.unpin(id),
    () => store.moveNode(id, holder, r.below(4)),
    () => store.moveNodes([id, other], holder, r.below(4)),
    () => store.reorderInParent(id, r.below(4)),
    () => {
      const order = store.truth.getContainerView(holder)?.childOrder ?? [];
      store.setChildOrder(holder, [...order].reverse());
    },
    () => store.unregisterNode(id),
    () => store.unregisterNode(id, { rehome: holder }),
    () =>
      store.registerNode(createNode({ kind: 'panel', id: newId(), parentId: holder, focus: true })),
    () => store.split(id, { direction: r.pick(['x', 'y']), groupId: newId(), newIds: [newId()] }),
    () => store.unsplit(holder),
    () => store.stackNodes(id, other, { id: newId() }),
    () => store.splitInto(id, other, { id: newId(), axis: 'x', edge: r.pick(['start', 'end']) }),
    () => store.setStrategy(holder, r.pick(['strip', 'stack', 'grid'])),
    () => store.setContainerState(holder, { n: r.below(5) }),
    () => store.updateContainerConfig(holder, { gap: r.below(5) }),
    () => store.setAllowsPinning(holder, r.chance() < 0.5),
    () => store.setAutoUnsplit(holder, r.chance() < 0.5),
    () => store.ensureContainer(id, 'strip', {}),
    () => store.removeContainer(id),
    () => store.turnTo(id, r.below(360), { ms: r.pick([0, 100]) }),
    () => store.tick(r.below(200)),
    () => store.truth.getNode(id)?.lifecycle.send(r.pick(['hide', 'show', 'destroy'])),
    () => store.truth.getNode(id)?.focus?.send(r.pick(['focus', 'blur'])),
    () => store.flushNow(),
  ];
  try {
    r.pick(operations)();
  } catch (error) {
    if (!(error instanceof WindeaseError)) throw error;
  }
}

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe('generated', () => {
  it('a write that fails anywhere in a transaction leaves the store as it was', () => {
    let failed = 0;
    for (const seed of seeds(500)) {
      const r = random(seed);
      const store = randomTree(r, seed % 3 === 0);
      const hosts = [...store.truth.nodes.values()]
        .filter((node) => node.container)
        .map((node) => new ContainerHost(store, node.id, REGISTRY));
      for (const host of hosts) host.setViewport({ w: 600, h: 400 });
      const layouts = () => hosts.map((host) => host.layout());
      const before = captureStoreContents(store);
      const identities = captureStoreMachineIdentities(store);
      const laidOut = layouts();
      const names = heard(store);
      const { journal } = coreOf(store);
      const operations = 1 + r.below(12);
      journal[BEFORE_WRITE] = failOn(1 + r.below(operations * 5));
      let threw = false;
      try {
        store.transact(() => {
          for (let i = 0; i < operations; i++) {
            randomOperation(store, r);
            if (r.chance() < 0.3) layouts();
          }
          throw new Error('the last write failed');
        });
      } catch (error) {
        threw = /failed/.test((error as Error).message);
        if (!threw) throw new Error(`seed ${seed}`, { cause: error });
      } finally {
        journal[BEFORE_WRITE] = undefined;
      }
      failed += Number(threw);
      expect(captureStoreContents(store), `seed ${seed}`).toEqual(before);
      expect(captureStoreMachineIdentities(store), `seed ${seed}`).toEqual(identities);
      expect(layouts(), `seed ${seed}`).toEqual(laidOut);
      expect(names, `seed ${seed}`).toEqual([]);
      for (const host of hosts) host.destroy();
    }
    expect(failed).toBe(500);
  }, 60_000);

  it('an operation a transaction catches leaves it as if never called', () => {
    for (const seed of seeds(200)) {
      const r = random(seed);
      const store = randomTree(r, seed % 3 === 0);
      store.transact(() => {
        for (let i = 0; i < 3; i++) randomOperation(store, r);
        const before = captureStoreContents(store);
        const identities = captureStoreMachineIdentities(store);
        const { journal } = coreOf(store);
        journal[BEFORE_WRITE] = failOn(1 + r.below(20));
        try {
          store.transact(() => {
            for (let i = 0; i < 5; i++) randomOperation(store, r);
            boom();
          });
        } catch {
          // The inner transaction is undone either way.
        } finally {
          journal[BEFORE_WRITE] = undefined;
        }
        expect(captureStoreContents(store), `seed ${seed}`).toEqual(before);
        expect(captureStoreMachineIdentities(store), `seed ${seed}`).toEqual(identities);
      });
    }
  }, 60_000);

  it('every listener hears the same events in the same order, whatever listeners change', () => {
    for (const seed of seeds(200)) {
      const r = random(seed);
      const store = randomTree(r, seed % 3 === 0);
      const logs: string[][] = [[], [], []];
      let budget = 20;
      const names = [
        'node.registered',
        'node.unregistered',
        'node.transitioned',
        'node.moved',
        'node.reordered',
        'node.metaChanged',
        'node.placementChanged',
        'container.configChanged',
        'focus.successor',
        'throttle.pending',
        'throttle.published',
        'transaction.begin',
        'transaction.end',
      ] as const;
      for (const log of logs)
        for (const name of names)
          store.events.on(name, (payload) => {
            log.push(`${name} ${JSON.stringify(payload)}`);
            if (budget > 0 && r.chance() < 0.2) {
              budget -= 1;
              randomOperation(store, r);
            }
          });
      for (let i = 0; i < 5; i++) randomOperation(store, r);
      expect(logs[1], `seed ${seed}`).toEqual(logs[0]);
      expect(logs[2], `seed ${seed}`).toEqual(logs[0]);
    }
  }, 60_000);
});
