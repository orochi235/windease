import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { desktopStrategy } from './layout/desktop/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';
import { naturalSizeFromHosts } from './tear.js';
import { recordEvents } from './test-utils/record-events.js';

const FROM = asNodeId('from');
const TO = asNodeId('to');
const PANE = asNodeId('pane');
const PEER = asNodeId('peer');

type Held = { held: readonly NodeId[] };

/** Keeps the ids it holds in container state, so each hook's write is visible. */
function holding(overrides: Partial<LayoutStrategy<unknown>> = {}): LayoutStrategy<unknown> {
  return {
    name: 'holding',
    layout: () => ({ placements: new Map(), affordances: [], overflow: [] }),
    depart: (id, state) => ({ held: (state as Held).held.filter((held) => held !== id) }),
    land: ({ ids, state }) => ({ held: [...((state as Held | undefined)?.held ?? []), ...ids] }),
    ...overrides,
  } as LayoutStrategy<unknown>;
}

function build(): Store {
  const store = new Store();
  for (const id of [FROM, TO]) {
    store.registerNode(
      createNode({ kind: 'zone', id, container: { strategyId: 'holding', config: {} } }),
    );
  }
  for (const id of [PANE, PEER]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: FROM }));
    store.showNode(id);
  }
  store.setContainerState(FROM, { held: [PANE, PEER] });
  return store;
}

function host(store: Store, parentId: NodeId, strategy = holding()): ContainerHost {
  return new ContainerHost(store, parentId, new Map([['holding', strategy]]));
}

const heldBy = (store: Store, id: NodeId) =>
  (store.truth.getNode(id)?.container?.state as Held | undefined)?.held;

describe('container hosts taking part in a move', () => {
  it.each([
    ['moveNode', (store: Store) => store.moveNode(PANE, TO)],
    ['moveNodes', (store: Store) => store.moveNodes([PANE], TO)],
  ])('%s departs before a listener registered ahead of the host hears it', (_name, move) => {
    const store = build();
    const seen: unknown[] = [];
    store.events.on('node.moved', () => seen.push(heldBy(store, FROM)));
    host(store, FROM);

    move(store);

    expect(seen).toEqual([[PEER]]);
  });

  it('orders the move ahead of the state changes it causes', () => {
    const store = build();
    host(store, FROM);
    host(store, TO);
    const recorded = recordEvents(store, 'node.moved', 'container.stateChanged');

    store.moveNode(PANE, TO);

    expect(
      recorded.log.map(({ name, payload }) => [name, 'id' in payload ? payload.id : undefined]),
    ).toEqual([
      ['node.moved', PANE],
      ['container.stateChanged', FROM],
      ['container.stateChanged', TO],
    ]);
    expect(heldBy(store, TO)).toEqual([PANE]);
  });

  it('falls through to a host with another strategy when one throws, and the move stands', () => {
    const store = build();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('depart');
    const broken = holding({
      depart: () => {
        throw error;
      },
    });
    host(store, FROM, broken);
    host(store, FROM);

    store.moveNode(PANE, TO);

    expect(heldBy(store, FROM)).toEqual([PEER]);
    expect(store.truth.getNode(PANE)?.membership?.parentId).toBe(TO);
    expect(logged).toHaveBeenCalledExactlyOnceWith('[windease] container host threw', error);
    logged.mockRestore();
  });

  it('asks once for hosts that share a strategy, even when it throws', () => {
    const store = build();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const depart = vi.fn(() => {
      throw new Error('depart');
    });
    const shared = holding({ depart });
    host(store, FROM, shared);
    host(store, FROM, shared);

    store.moveNode(PANE, TO);

    expect(depart).toHaveBeenCalledOnce();
    logged.mockRestore();
  });

  it('departs on a raw lifecycle destroy', () => {
    const store = build();
    const seen: unknown[] = [];
    store.events.on('node.transitioned', ({ to }) => {
      if (to === 'destroyed') seen.push(heldBy(store, FROM));
    });
    host(store, FROM);

    store.truth.getNode(PANE)?.lifecycle.send('destroy');

    expect(seen).toEqual([[PEER]]);
  });

  it('stops asking a destroyed host', () => {
    const store = build();
    host(store, FROM).destroy();

    store.moveNode(PANE, TO);

    expect(heldBy(store, FROM)).toEqual([PANE, PEER]);
  });
});

it('leaves a newly attached host’s replacement placement control and natural size alone', () => {
  const store = build();
  const commit = vi.fn();
  let attached: ContainerHost | undefined;
  store.events.on('node.unregistered', ({ id }) => {
    if (id !== PANE) return;
    store.registerNode(createNode({ id, parentId: FROM, hints: { sizing: { h: 'content' } } }));
    store.showNode(id);
    attached = host(store, FROM);
    attached.registerPlacementControl(id, commit);
    attached.setNaturalSize(id, { w: 50, h: 90 });
  });

  store.unregisterNode(PANE);

  expect(naturalSizeFromHosts(store, FROM, PANE)).toEqual({ w: 50, h: 90 });
  attached!.writePlacement(PANE, { size: { h: 100 } }, 'resize');
  expect(commit).toHaveBeenCalledWith({ size: { h: 100 } }, expect.anything());
  expect(store.getPlacement(PANE).size).toBeUndefined();
  attached!.destroy();
});

it.each(['policy', 'built-in'] as const)(
  'skips a concurrent departure when the %s selects a focus successor',
  (selection) => {
    const first = asNodeId('first');
    const last = asNodeId('last');
    const store = new Store({
      successorPolicy: ({ departing }) =>
        selection === 'policy' && departing === last ? PEER : undefined,
    });
    const row = asNodeId('row');
    store.registerNode(
      createNode({
        id: row,
        container: { strategyId: 'flow', config: {} },
        hints: { render: 'flow' },
      }),
    );
    const survivor = asNodeId('survivor');
    store.registerNode(
      createNode({
        id: survivor,
        parentId: row,
        container: { strategyId: 'flow', config: {} },
        hints: { render: 'flow' },
      }),
    );
    store.registerNode(createNode({ id: first, parentId: survivor, focus: true }));
    store.registerNode(
      createNode({ id: FROM, parentId: row, container: { strategyId: 'holding', config: {} } }),
    );
    store.registerNode(createNode({ id: last, parentId: row, focus: true }));
    for (const id of [PANE, PEER]) {
      store.registerNode(createNode({ id, parentId: FROM, focus: true }));
    }
    for (const id of [row, survivor, first, FROM, last, PANE, PEER]) store.showNode(id);
    store.setContainerState(FROM, { held: [PANE, PEER] });
    const attached = host(
      store,
      FROM,
      holding({
        layout: ({ items }) => ({
          placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 50, h: 50 }])),
          affordances: [],
        }),
        depart: (id, state) => {
          if (id === PANE && store.truth.focusedId === last) store.unregisterNode(last);
          return state;
        },
      }),
    );
    attached.setViewport({ w: 100, h: 100 });
    store.focusNode(PANE);

    store.unregisterNode(FROM);

    expect(store.truth.getNode(last)).toBeUndefined();
    expect(store.truth.focusedId).toBe(first);
    attached.destroy();
  },
);

describe('container hosts taking part in a raise', () => {
  it('holds custom cascade positions before a reorder listener registered ahead of the host', () => {
    const store = new Store();
    const desk = asNodeId('desk');
    store.registerNode(
      createNode({ kind: 'desktop', id: desk, container: { strategyId: 'desktop', config: {} } }),
    );
    for (const id of [PANE, PEER]) {
      store.registerNode(
        createNode({
          kind: 'window',
          id,
          parentId: desk,
          hints: { preferredSize: { w: 100, h: 80 } },
        }),
      );
      store.showNode(id);
    }
    const positioned: boolean[] = [];
    store.events.on('node.reordered', () => {
      positioned.push('x' in (store.truth.getNode(PANE)?.membership?.placement ?? {}));
    });
    const host = new ContainerHost(
      store,
      desk,
      new Map([
        ['desktop', { ...desktopStrategy(), name: 'custom-cascade' } as LayoutStrategy<unknown>],
      ]),
    );
    host.setViewport({
      w: 800,
      h: 600,
    });

    store.raise(PANE);

    expect(positioned).toEqual([true]);
    host.destroy();
  });
});
