import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId, type Node, type NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { strategyInstallations } from '../store/installation.js';
import { beginTurnTick, writePopulating, writeSubscription } from '../store/write.js';
import { cancelScheduled } from '../throttle/publisher/flush.js';
import type { PublisherState } from '../throttle/publisher/state.js';
import { FakeClock } from './fake-clock.js';
import {
  captureStoreContents,
  captureStoreMachineIdentities,
  captureStoreState,
} from './store-state.js';

const Z = asNodeId('z');
const A = asNodeId('a');
const B = asNodeId('b');

function build(store = new Store()): Store {
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'stack', config: {} } }),
  );
  for (const id of [A, B]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z, focus: true }));
    store.showNode(id);
  }
  return store;
}

describe('captureStoreState', () => {
  it('distinguishes a replacement node with equal machine states', () => {
    const store = build();
    const before = captureStoreMachineIdentities(store);
    store.unregisterNode(B);
    store.registerNode(createNode({ kind: 'panel', id: B, parentId: Z, focus: true }));
    store.showNode(B);
    expect(captureStoreMachineIdentities(store)).not.toEqual(before);
  });

  it.each([
    ['a registered pane', A],
    ['an absent node', asNodeId('absent')],
  ])('distinguishes a replaced attachment for %s, and matches once it is rolled back', (_, id) => {
    const store = build();
    const core = coreOf(store);
    const attach = () => () => {};
    if (id !== A) writeSubscription(core, id, attach);
    const before = captureStoreMachineIdentities(store);
    expect(() =>
      store.transact(() => {
        writeSubscription(core, id, attach);
        expect(captureStoreMachineIdentities(store)).not.toEqual(before);
        throw new Error('roll back');
      }),
    ).toThrow('roll back');
    expect(captureStoreMachineIdentities(store)).toEqual(before);
    writeSubscription(core, id, attach);
    expect(captureStoreMachineIdentities(store)).not.toEqual(before);
  });

  it('detects a leftover attachment for an absent node', () => {
    const store = build();
    const before = captureStoreState(store);
    writeSubscription(coreOf(store), asNodeId('absent'), () => () => {});
    expect(captureStoreState(store)).not.toEqual(before);
  });

  it('matches for a store nothing has changed, and is not changed by a later write', async () => {
    const store = build();
    await Promise.resolve();
    const before = captureStoreState(store);
    expect(captureStoreState(store)).toEqual(before);
    store.setMeta(A, { title: 'later' });
    store.setMeta(A, { title: undefined });
    store.focusNode(A);
    expect(captureStoreState(store)).not.toEqual(before);
    const duplicate = build();
    await Promise.resolve();
    expect(captureStoreState(duplicate)).toEqual(before);
  });

  it('restores the cache version as well as the records after a rollback', () => {
    const store = build();
    const core = coreOf(store);
    const contents = captureStoreContents(store);
    const before = captureStoreState(store);
    expect(before.version).toBe(core.version);
    expect(() =>
      store.transact(() => {
        store.setMeta(A, { title: 'temporary' });
        expect(captureStoreState(store).version).toBeGreaterThan(before.version);
        throw new Error('roll back');
      }),
    ).toThrow('roll back');
    expect(captureStoreContents(store)).toEqual(contents);
    expect(captureStoreState(store)).toEqual(before);
  });

  it('compares the turn generation even when no turn records change', () => {
    const store = build();
    const core = coreOf(store);
    const before = captureStoreContents(store);
    expect(() =>
      store.transact(() => {
        beginTurnTick(core);
        throw new Error('roll back');
      }),
    ).toThrow('roll back');
    expect(captureStoreContents(store)).toEqual(before);
    beginTurnTick(core);
    expect(captureStoreContents(store)).not.toEqual(before);
  });

  it('detects a strategy token leaked by a rolled-back installation', () => {
    const store = build();
    const { lifecycle } = store.truth.getNode(Z)!;
    const before = captureStoreMachineIdentities(store);
    let replacement: object | undefined;
    expect(() =>
      store.transact(() => {
        store.setStrategy(Z, 'strip');
        replacement = strategyInstallations.get(lifecycle);
        throw new Error('roll back');
      }),
    ).toThrow('roll back');
    expect(captureStoreMachineIdentities(store)).toEqual(before);
    strategyInstallations.set(lifecycle, replacement!);
    expect(captureStoreMachineIdentities(store)).not.toEqual(before);
  });

  it('captures the open tab population window before its microtask runs', async () => {
    const store = build();
    store.updateContainerConfig(Z, { show: 'dropped' });
    const pending = captureStoreState(store);
    expect(pending.populating).toEqual([[Z, expect.any(Number)]]);
    expect(captureStoreState(store)).toEqual(pending);
    await Promise.resolve();
    expect(captureStoreState(store)).toMatchObject({ populating: [] });
  });

  it('distinguishes a new token under the same stack key and captures the original after rollback', () => {
    const store = build();
    const core = coreOf(store);
    store.updateContainerConfig(Z, { show: 'dropped' });
    const before = captureStoreState(store);
    expect(() =>
      store.transact(() => {
        writePopulating(core, Z, {});
        expect(captureStoreState(store).populating).not.toEqual(before.populating);
        throw new Error('undo token');
      }),
    ).toThrow('undo token');
    expect(captureStoreState(store)).toEqual(before);
  });

  it('keeps the values it captured when their objects are reused', () => {
    const store = build();
    const size = { w: 100 };
    const tags = ['draft'];
    store.patchPlacement(A, { size });
    store.setMeta(A, { info: { tags } });
    const before = captureStoreState(store);
    store.patchPlacement(A, { size: { w: 50 } });
    store.setMeta(A, { info: undefined });
    size.w = 200;
    tags.push('final');
    const record = expect.objectContaining({
      id: A,
      meta: { info: { tags: ['draft'] } },
      membership: expect.objectContaining({ placement: { size: { w: 100 } } }),
    });
    expect(before.nodes).toContainEqual(record);
    expect(before.published.nodes).toContainEqual(record);
  });

  it('copies collection entries and own properties through the same snapshot memo', () => {
    const store = build();
    const descriptor = { title: 'before' };
    const map = Object.assign(new Map([[descriptor, descriptor]]), { selected: descriptor });
    const set = Object.assign(new Set([descriptor]), { map });
    store.setMeta(A, { map, set });
    const pane = captureStoreState(store).nodes.find(({ id }) => id === A);
    const captured = pane!.meta as { map: typeof map; set: typeof set };
    const [key, value] = [...captured.map][0]!;
    descriptor.title = 'after';
    expect(key.title).toBe('before');
    expect(captured.map.get(value)).toBe(value);
    expect(captured.map.selected).toBe(value);
    expect(captured.set.has(value)).toBe(true);
    expect(captured.set.map).toBe(captured.map);
  });

  it('preserves null-prototype option bags in a snapshot', () => {
    const store = build();
    store.updateContainerConfig(Z, { inner: Object.assign(Object.create(null), { cols: 2 }) });
    const zone = captureStoreState(store).nodes.find(({ id }) => id === Z);
    const { config } = zone!.container as { config: { inner: object } };
    expect(Object.getPrototypeOf(config.inner)).toBeNull();
    expect('constructor' in config.inner).toBe(false);
  });

  it('captures in-memory metadata containing a callback', () => {
    const store = build();
    const onOpen = () => 'editor';
    store.setMeta(A, { onOpen });
    const before = captureStoreState(store);
    expect(captureStoreState(store)).toEqual(before);
    store.setMeta(A, { onOpen: () => 'other editor' });
    expect(captureStoreState(store)).not.toEqual(before);
    expect(before).toMatchObject({
      nodes: expect.arrayContaining([expect.objectContaining({ id: A, meta: { onOpen } })]),
    });
  });

  const changes: Record<string, (store: Store) => void> = {
    'a meta write': (store) => store.setMeta(A, { title: 'x' }),
    'two map entries swapped': (store) => {
      const nodes = store.truth.nodes as Map<NodeId, Node>;
      const a = nodes.get(A)!;
      const b = nodes.get(B)!;
      nodes.delete(A);
      nodes.delete(B);
      nodes.set(B, b);
      nodes.set(A, a);
    },
    'a raw transit send': (store) => {
      expect(store.truth.getNode(A)!.membership!.transit.send('beginClaim')).toBe(true);
    },
    'a pending turn': (store) => store.turnTo(A, 90, { ms: 100 }),
  };

  it.each(Object.entries(changes))('differs after %s', (_name, change) => {
    const store = build();
    const before = captureStoreState(store);
    change(store);
    expect(captureStoreState(store)).not.toEqual(before);
  });

  it('differs once a pending turn has been ticked, though no angle moved', () => {
    const store = build();
    store.turnTo(A, 90, { ms: 100 });
    const before = captureStoreState(store);
    store.tick(0);
    expect(captureStoreState(store)).not.toEqual(before);
  });

  it('preserves the order of pending turns independently of node order', () => {
    const first = build(new Store({ clock: new FakeClock() }));
    const second = build(new Store({ clock: new FakeClock() }));
    first.turnTo(A, 90, { ms: 100 });
    first.turnTo(B, 90, { ms: 100 });
    second.turnTo(B, 90, { ms: 100 });
    second.turnTo(A, 90, { ms: 100 });

    expect(captureStoreState(first)).not.toEqual(captureStoreState(second));
  });

  it('captures pending publication for an unregistered node', () => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    store.flushNow();
    store.unregisterNode(B);

    expect(store.truth.getNode(B)).toBeUndefined();
    const pending = store.getPending(B);
    expect(pending).not.toBeNull();
    expect(captureStoreState(store)).toMatchObject({
      published: { pending: expect.arrayContaining([[B, pending]]) },
    });
  });

  it('distinguishes a structural publication group from independent episodes with equal gates', () => {
    const store = build(
      new Store({
        clock: new FakeClock(),
        throttle: { notifyMs: 100, stagger: { batch: 1, ms: 10 } },
      }),
    );
    store.flushNow();
    store.setMeta(A, { title: 'first' });
    store.setMeta(B, { title: 'second' });
    const before = captureStoreState(store);
    expect(before.published.pending.map(([id]) => id)).toEqual([A, B]);
    coreOf(store).publisher.joinStructuralChanges([A, B]);
    const after = captureStoreState(store);
    expect(after.published.pending).toEqual(before.published.pending);
    expect(after.published.schedule).toEqual(before.published.schedule);
    expect(after).not.toEqual(before);
  });

  it('distinguishes a canceled flush from a scheduled one with the same nodes pending', () => {
    const clock = new FakeClock();
    const store = build(new Store({ clock, throttle: { notifyMs: 100 } }));
    store.flushNow();
    store.setMeta(A, { title: 'pending' });
    const before = captureStoreState(store);
    expect(before.published.schedule?.scheduled).toEqual({
      kind: 'notify',
      at: 100,
      hasTimer: true,
    });
    // Nothing cancels a flush and keeps its episodes, so reach past the publisher's own methods.
    cancelScheduled((coreOf(store).publisher as unknown as { state: PublisherState }).state);
    const after = captureStoreState(store);
    expect(after.published.pending).toEqual(before.published.pending);
    expect(after).not.toEqual(before);
  });
});
