import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';
import { recordEvents } from './test-utils/record-events.js';

const parent = asNodeId('parent');
const first = asNodeId('first');
const second = asNodeId('second');

describe('Store container observers', () => {
  it('reports an arrival selection before a registration listener edits another config key', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'stack', config: { activeId: first, show: 'dropped' } },
      }),
    );
    store.registerNode(createNode({ id: first, parentId: parent }));
    store.setActiveChild(parent, first);
    const config = recordEvents(store, 'container.configChanged');
    store.events.on('node.registered', ({ id }) => {
      if (id === second) store.updateContainerConfig(parent, { headerSize: 44 });
    });

    store.registerNode(createNode({ id: second, parentId: parent }));

    expect(config.of('container.configChanged')).toEqual([
      {
        id: parent,
        from: { activeId: first, show: 'dropped' },
        to: { activeId: second, show: 'dropped' },
      },
      {
        id: parent,
        from: { activeId: second, show: 'dropped' },
        to: { activeId: second, show: 'dropped', headerSize: 44 },
      },
    ]);
  });

  it('discards state a listener prepared for an earlier installation of the same strategy', () => {
    const store = new Store();
    const previous = { extent: 12 };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.setContainerState(parent, previous);
    let installing = false;
    store.events.on('container.strategyChanged', ({ to }) => {
      if (to !== 'grid' || installing) return;
      installing = true;
      store.setContainerState(parent, { stale: true });
    });
    store.events.on('container.stateChanged', ({ from, to }) => {
      if (from !== previous || to !== undefined) return;
      store.setStrategy(parent, 'stack');
      store.setStrategy(parent, 'grid');
    });

    store.setStrategy(parent, 'grid');

    expect(store.truth.getNode(parent)?.container?.strategyId).toBe('grid');
    expect(store.getContainerState(parent)).toBeUndefined();
  });

  it('refuses a begin observer promoting the node its transaction unregistered', () => {
    const store = new Store();
    store.registerNode(createNode({ id: first }));
    const events = recordEvents(store, 'container.added');
    let refusal: unknown;
    store.events.on('transaction.begin', ({ label }) => {
      if (label !== 'unregisterNode') return;
      try {
        store.ensureContainer(first, 'strip', {}, { force: true });
      } catch (error) {
        refusal = error;
      }
    });

    store.unregisterNode(first);

    expect(refusal).toMatchObject({ code: 'unknown-node', id: first });
    expect(store.truth.getNode(first)).toBeUndefined();
    expect(events.of('container.added')).toEqual([]);
  });

  it('reports container lock removal before an observer sets an unrelated lock', () => {
    const store = new Store();
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config: {} } }));
    store.setLock(parent, { accept: true, dragOut: true });
    const events = recordEvents(store, 'node.lockChanged');
    store.events.on('container.removed', ({ id }) => store.setLock(id, { resize: true }));

    store.removeContainer(parent);

    expect(events.of('node.lockChanged')).toEqual([
      { id: parent, from: { accept: true, dragOut: true }, to: {} },
      { id: parent, from: {}, to: { resize: true } },
    ]);
    expect(store.truth.getNode(parent)?.lock).toEqual({ resize: true });
  });
});

it.each(['register', 'ensure'] as const)('merges a first plain config patch after %s', (how) => {
  const store = new Store();
  store.registerNode(
    createNode({
      id: parent,
      ...(how === 'register' ? { container: { strategyId: 'strip', config: undefined } } : {}),
    }),
  );
  if (how === 'ensure') store.ensureContainer(parent, 'strip', undefined);
  const config = recordEvents(store, 'container.configChanged');
  store.updateContainerConfig(parent, { gap: undefined });
  expect(config.of('container.configChanged')).toEqual([]);

  const patch = { gap: 4, padding: undefined };
  store.updateContainerConfig(parent, patch);
  patch.gap = 8;
  expect(store.truth.getNode(parent)?.container?.config).toEqual({ gap: 4 });
  store.updateContainerConfig(parent, patch);
  expect(config.of('container.configChanged')).toEqual([
    { id: parent, from: undefined, to: { gap: 4 } },
    { id: parent, from: { gap: 4 }, to: { gap: 8 } },
  ]);
});
