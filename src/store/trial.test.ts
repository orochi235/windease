import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { AcceptVerdicts } from '../dnd/DragEngine/accept/verdicts.js';
import { LockedError } from '../errors.js';
import type { Node } from '../node.js';
import { asNodeId, type NodeId } from '../node.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { captureStoreMachineIdentities, captureStoreState } from '../test-utils/store-state.js';
import { watchStoreChanges } from './changes.js';
import { coreOf } from './core.js';
import { tapStoreEmissions } from './events.js';
import { Store } from './store.js';
import { askPolicy } from './transaction.js';
import { recordTrialInput, runTrial, withTrialInputChecks } from './trial.js';
import type { TruthView } from './view.js';
import { writeIdentity } from './write.js';

const id = asNodeId;
const [Z, G, A, B, Y, C, W] = ['z', 'g', 'a', 'b', 'y', 'c', 'w'].map(id) as [
  NodeId,
  NodeId,
  NodeId,
  NodeId,
  NodeId,
  NodeId,
  NodeId,
];

/** z › [g › [a, b], y › [c]]: g unsplits when it is down to one child, and y prunes when empty. */
function build(store = new Store()): Store {
  const strip = (axis: 'x' | 'y') => ({ strategyId: 'strip', config: { axis } });
  store.registerNode(createNode({ kind: 'zone', id: Z, container: strip('x') }));
  store.registerNode(createNode({ kind: 'group', id: G, parentId: Z, container: strip('y') }));
  store.registerNode(createNode({ kind: 'group', id: Y, parentId: Z, container: strip('y') }));
  store.setAutoUnsplit(G, true);
  store.setAutoPrune(Y, true);
  for (const [panel, parent] of [
    [A, G],
    [B, G],
    [C, Y],
  ] as const) {
    store.registerNode(createNode({ kind: 'panel', id: panel, parentId: parent, focus: true }));
    store.showNode(panel);
  }
  store.focusNode(A);
  store.flushNow();
  return store;
}

const operations: Record<string, (store: Store) => void> = {
  'a move that unsplits its group': (store) => store.moveNode(A, Z, 0),
  'a stack that prunes the source': (store) => store.stackNodes(C, B, { id: W }),
  'a split that prunes the source': (store) =>
    store.splitInto(C, A, { id: W, axis: 'x', edge: 'start' }),
};

/** A record as a value, with each machine replaced by the state the reader says it is in. */
function plain(node: Node, stateOf: (machine: { state: string }) => string): unknown {
  const { lifecycle, focus, membership, ...rest } = node;
  return {
    ...rest,
    lifecycle: stateOf(lifecycle),
    focus: focus && stateOf(focus),
    membership: membership && { ...membership, transit: stateOf(membership.transit) },
  };
}

function readAll(reader: TruthView): unknown {
  return {
    order: [...reader.nodes.keys()],
    nodes: [...reader.nodes.values()].map((node) => plain(node, (m) => reader.stateOf(m))),
    rootIds: reader.rootIds,
    focusedId: reader.focusedId,
  };
}

function committed(store: Store): unknown {
  return {
    order: [...store.truth.nodes.keys()],
    nodes: [...store.truth.nodes.values()].map((node) => plain(node, (m) => m.state)),
    rootIds: store.truth.rootIds,
    focusedId: store.truth.focusedId,
  };
}

describe('a trial', () => {
  for (const [name, operate] of Object.entries(operations)) {
    describe(name, () => {
      it('leaves the store as it was', () => {
        const store = build();
        const before = captureStoreState(store);
        const machines = captureStoreMachineIdentities(store);
        const outcome = runTrial(store, () => operate(store));
        expect(outcome.ok).toBe(true);
        expect(captureStoreState(store)).toEqual(before);
        expect(captureStoreMachineIdentities(store)).toEqual(machines);
      });

      it('leaves a throttled store’s published view and pending flushes as they were', () => {
        const clock = new FakeClock();
        const store = build(
          new Store({ throttle: { notifyMs: 50, dwell: { lifecycle: 50 } }, clock }),
        );
        store.setMeta(B, { title: 'pending' });
        store.hideNode(C);
        const before = captureStoreState(store);
        const machines = captureStoreMachineIdentities(store);
        runTrial(store, () => operate(store));
        expect(captureStoreState(store)).toEqual(before);
        expect(captureStoreMachineIdentities(store)).toEqual(machines);
        for (const pane of [B, C]) expect(store.getPending(pane)).not.toBeNull();
        clock.advance(50);
        for (const pane of [B, C]) expect(store.getPending(pane)).toBeNull();
        expect(store.getNode(B)?.meta?.title).toBe('pending');
      });

      it('reads as the store does once the operation commits', () => {
        const store = build();
        const { reader } = runTrial(store, () => operate(store));
        const read = readAll(reader);
        operate(store);
        expect(read).toEqual(committed(store));
      });

      it('delivers no event and calls no change handler or subscriber', async () => {
        const store = build();
        const heard: string[] = [];
        tapStoreEmissions(store.events, (name) => heard.push(name));
        const handler = { changed: vi.fn(), settled: vi.fn(), undone: vi.fn() };
        watchStoreChanges(store, handler);
        const subscriber = vi.fn();
        store.subscribe(subscriber);
        runTrial(store, () => operate(store));
        await Promise.resolve();
        expect(heard).toEqual([]);
        expect(handler.changed).not.toHaveBeenCalled();
        expect(handler.settled).not.toHaveBeenCalled();
        expect(handler.undone).not.toHaveBeenCalled();
        expect(subscriber).not.toHaveBeenCalled();
      });
    });
  }

  it('names the records it wrote, removed ones included', () => {
    const store = build();
    const { touched } = runTrial(store, () => store.moveNode(A, Z, 0));
    expect(touched).toEqual(new Set([A, B, G, Z]));
    expect(runTrial(store, () => store.moveNode(A, Z, 0)).reader.getNode(G)).toBeUndefined();
  });

  it('reads a record written twice as the second write left it', () => {
    const store = build();
    const { reader } = runTrial(store, () => {
      store.setMeta(A, { title: 'one' });
      store.setMeta(A, { title: 'two' });
    });
    expect(reader.getNode(A)?.meta?.title).toBe('two');
    expect(store.truth.getNode(A)?.meta?.title).toBeUndefined();
  });

  it('reports a refused operation, with the store as it was', () => {
    const store = build();
    store.setLock(A, { move: true });
    const before = captureStoreState(store);
    const machines = captureStoreMachineIdentities(store);
    const outcome = runTrial(store, () => store.moveNode(A, Z, 0));
    expect(outcome.ok).toBe(false);
    expect(!outcome.ok && outcome.refusal).toBeInstanceOf(LockedError);
    expect(outcome.reader.getNode(A)).toBe(store.truth.getNode(A));
    expect(captureStoreState(store)).toEqual(before);
    expect(captureStoreMachineIdentities(store)).toEqual(machines);
  });

  it('takes back what a module noted about a node, and queues no build window', async () => {
    const store = build();
    await Promise.resolve();
    const c = coreOf(store);
    const tokens = new WeakMap<object, object>();
    const kept = {};
    tokens.set(c, kept);
    const queue = vi.spyOn(globalThis, 'queueMicrotask');
    runTrial(store, () => {
      writeIdentity(c, tokens, c, {});
      store.registerNode(
        createNode({ id: id('new'), container: { strategyId: 'strip', config: {} } }),
      );
    });
    const queued = queue.mock.calls.length;
    queue.mockRestore();
    expect(tokens.get(c)).toBe(kept);
    expect(c.populating.size).toBe(0);
    expect(queued).toBe(0);
  });

  it('never reuses a speculative version, including versions from rolled back transactions', () => {
    const store = build();
    const base = coreOf(store).version;
    const speculative = [1, 2].map((marker) =>
      runTrial(store, () => {
        store.setMeta(A, { marker });
        return coreOf(store).version;
      }),
    );
    expect(speculative.every(({ ok }) => ok)).toBe(true);
    const versions = speculative.map((trial) => trial.ok && trial.result);
    expect(new Set(versions).size).toBe(2);
    expect(coreOf(store).version).toBe(base);
    const rolledBack = () => {
      store.setMeta(A, { marker: 3 });
      throw new Error('veto');
    };
    expect(() => store.transact(rolledBack)).toThrow('veto');
    expect(coreOf(store).version).toBe(base);
    store.transact(() => {
      store.setMeta(A, { marker: 4 });
      const outer = coreOf(store).version;
      expect(() => store.transact(rolledBack)).toThrow('veto');
      expect(coreOf(store).version).toBe(outer);
    });
  });

  it('keeps its live keys iterator moving when each attempted removal is vetoed', () => {
    const store = build();
    const before = [...store.truth.nodes.keys()];
    const visited = [];
    for (const id of store.truth.nodes.keys()) {
      visited.push(id);
      expect(visited.length).toBeLessThanOrEqual(before.length);
      expect(() =>
        store.transact(() => {
          store.unregisterNode(id);
          throw new Error('veto');
        }),
      ).toThrow('veto');
    }
    expect(visited).toEqual(before);
    expect([...store.truth.nodes.keys()]).toEqual(before);
  });

  it('exposes recorded machine states through every outcome record lookup', () => {
    const store = build();
    const outcome = runTrial(store, () => store.hideNode(A));
    expect(outcome.ok).toBe(true);
    const reader = outcome.reader;
    const hidden = reader.getNode(A)!;
    expect(hidden.lifecycle.state).toBe('hidden');
    expect(reader.stateOf(store.truth.getNode(A)!.lifecycle)).toBe('hidden');
    expect(reader.stateOf(hidden.lifecycle)).toBe('hidden');
    expect(reader.nodes.get(A)).toBe(hidden);
    expect(reader.getChildren(G).find(({ id }) => id === A)).toBe(hidden);
    expect(store.truth.getNode(A)?.lifecycle.state).toBe('visible');
  });

  it('leaves the version as it was, which a commit moves on', () => {
    const store = build();
    const { version } = coreOf(store);
    const outcome = runTrial(store, () => store.moveNode(A, Z, 0));
    expect(outcome.version).toBe(version);
    expect(coreOf(store).version).toBe(version);
    store.moveNode(A, Z, 0);
    expect(coreOf(store).version).toBeGreaterThan(version);
  });

  it('runs inside an operation on a savepoint, keeping the writes before it', () => {
    const store = build();
    let outcome: ReturnType<typeof runTrial> | undefined;
    store.transact(() => {
      store.patchPlacement(C, { tag: 1 });
      outcome = runTrial(store, () => store.moveNode(A, Z, 0));
    });
    expect(store.getPlacement(C)).toMatchObject({ tag: 1 });
    expect(store.truth.getParent(A)?.id).toBe(G);
    expect(outcome?.touched.has(C)).toBe(false);
    expect(outcome?.reader.getPlacement(C)).toMatchObject({ tag: 1 });
    expect(outcome?.reader.getParent(A)?.id).toBe(Z);
  });

  it('may run while a policy is asked, since it changes nothing', () => {
    const store = build();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const answer = askPolicy(
      store,
      () => runTrial(store, () => store.moveNode(A, Z, 0)).ok,
      () => false,
    );
    expect(answer).toBe(true);
    expect(error).not.toHaveBeenCalled();
    expect(store.truth.getParent(A)?.id).toBe(G);
    error.mockRestore();
  });
});

it.each([false, true])('checks both sides of a kept verdict cycle (current=%s)', (current) => {
  const store = new Store();
  const refreshed: NodeId[] = [];
  let inOperation = false;
  const measure = vi.fn(() => true);
  const verdicts: AcceptVerdicts = new AcceptVerdicts(
    store,
    () => inOperation,
    (target) => {
      refreshed.push(target);
      verdicts.answer(target, () => {
        read(target === A ? B : A);
        if (target === A) recordTrialInput(store, measure);
        return true;
      });
    },
  );
  const read = (...targets: NodeId[]) => {
    inOperation = true;
    try {
      return targets.map((target) => verdicts.answer(target, () => true));
    } finally {
      inOperation = false;
    }
  };
  // Each verdict is kept with the other's as an input, and A's with the measurement too.
  expect(verdicts.settle(() => read(A, B))).toEqual([true, true]);
  refreshed.length = 0;
  measure.mockClear();
  measure.mockReturnValue(current);
  verdicts.settle(() => withTrialInputChecks(store, () => read(A, B)));
  expect(refreshed).toEqual(current ? [] : [A, B]);
  if (current) expect(measure).toHaveBeenCalledOnce();
});
