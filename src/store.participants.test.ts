import { describe, expect, it, vi } from 'vitest';
import { projectedDepartureState } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { LockedError } from './errors.js';
import { desktopStrategy } from './layout/desktop/index.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';
import { projectedDepartures } from './store/participants.js';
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

  it('skips departure when the host has only seeded its state', () => {
    const store = build();
    store.setContainerState(FROM, undefined);
    const initialState = vi.fn(() => ({ held: [PANE, PEER] }));
    const depart = vi.fn((_id: string, state: unknown) => state);
    const mounted = host(store, FROM, holding({ initialState, depart }));
    mounted.setViewport({ w: 200, h: 100 });
    mounted.layout();
    expect(initialState).toHaveBeenCalled();
    store.moveNode(PANE, TO);
    expect(depart).not.toHaveBeenCalled();
    expect(store.truth.getContainerState(FROM)).toBeUndefined();
    mounted.destroy();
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

  it('asks nothing of a flow container, which runs no strategy', () => {
    const store = build();
    const depart = vi.fn(() => ({ held: [] }));
    host(store, FROM, holding({ depart }));
    store.setHints(FROM, { render: 'flow' });
    expect([...projectedDepartures(store, store.truth.getNode(FROM)!)]).toEqual([]);

    store.moveNode(PANE, TO);
    store.moveNodes([PEER], TO);

    expect(depart).not.toHaveBeenCalled();
    expect(heldBy(store, FROM)).toEqual([PANE, PEER]);
  });

  it('stops asking a destroyed host', () => {
    const store = build();
    host(store, FROM).destroy();

    store.moveNode(PANE, TO);

    expect(heldBy(store, FROM)).toEqual([PANE, PEER]);
  });
});

describe('Store departure hooks that change membership', () => {
  it.each(['register', 'move', 'batch'] as const)(
    'refuses to %s a child into a branch being cascaded',
    (operation) => {
      const store = build();
      const arrival = asNodeId('arrival');
      if (operation !== 'register') store.registerNode(createNode({ id: arrival, parentId: TO }));
      const depart = (id: string, state: unknown) => {
        if (id === PANE) {
          if (operation === 'register')
            store.registerNode(createNode({ id: arrival, parentId: FROM }));
          else if (operation === 'move') store.moveNode(arrival, FROM);
          else store.moveNodes([arrival], FROM);
        }
        return state;
      };
      const mounted = host(store, FROM, holding({ depart }));
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        store.unregisterNode(FROM);
        expect(logged).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({ code: 'removing-parent' }),
        );
        expect(store.truth.getNode(FROM)).toBeUndefined();
        expect(store.truth.getParent(arrival)?.id).toBe(operation === 'register' ? undefined : TO);
      } finally {
        logged.mockRestore();
        mounted.destroy();
      }
    },
  );

  it('reports a child removed by a sibling departure hook exactly once', () => {
    const store = build();
    const mounted = host(
      store,
      FROM,
      holding({
        depart: (id, state) => {
          if (id === PANE) store.unregisterNode(PEER);
          return state;
        },
      }),
    );
    const recorded = recordEvents(store, 'node.unregistered');
    store.unregisterNode(FROM);
    expect(recorded.of('node.unregistered').map(({ id }) => id)).toEqual([PEER, PANE, FROM]);
    mounted.destroy();
  });

  it('preserves a replacement record and slot created by its predecessor’s departure hook', () => {
    const store = build();
    const replacement = createNode({ id: PANE, parentId: FROM });
    const mounted = host(
      store,
      FROM,
      holding({
        depart: (id, state) => {
          if (id === PANE) {
            store.unregisterNode(PANE);
            store.registerNode(replacement);
          }
          return state;
        },
      }),
    );
    const recorded = recordEvents(store, 'node.unregistered');
    store.unregisterNode(PANE);

    expect(store.truth.getNode(PANE)?.lifecycle).toBe(replacement.lifecycle);
    expect(store.truth.getContainerView(FROM)?.childOrder).toEqual([PEER, PANE]);
    expect(recorded.of('node.unregistered')).toEqual([{ id: PANE }]);
    mounted.destroy();
  });

  it('cleans up a batch source after a sibling hook redirects its later pane', () => {
    const store = build();
    const onward = asNodeId('onward');
    store.registerNode(
      createNode({ id: onward, container: { strategyId: 'holding', config: {} } }),
    );
    const strategy = holding();
    const mounted = host(
      store,
      FROM,
      holding({
        depart: (id, state) => {
          if (id === PANE) store.moveNode(PEER, onward);
          return strategy.depart?.(id, state);
        },
      }),
    );
    const to = host(store, TO);
    store.setContainerState(TO, { held: [] });
    const recorded = recordEvents(store, 'node.moved');
    store.moveNodes([PANE, PEER], TO);

    expect(
      recorded.of('node.moved').map((move) => [move.id, move.fromParentId, move.toParentId]),
    ).toEqual([
      [PANE, FROM, TO],
      [PEER, FROM, TO],
      [PEER, TO, onward],
    ]);
    expect(heldBy(store, FROM)).toEqual([]);
    expect(heldBy(store, TO)).toEqual([PANE]);
    expect(store.truth.getParent(PEER)?.id).toBe(onward);
    mounted.destroy();
    to.destroy();
  });

  it.each(['move', 'batch'] as const)(
    'leaves a pane its hook registers under the ID of one that left on %s to itself',
    (operation) => {
      const store = build();
      const land = vi.fn(({ state }) => state);
      const replacement = createNode({ id: PEER, parentId: TO, focus: true });
      const transit = replacement.membership!.transit;
      store.setContainerState(TO, { held: [] });
      const source = host(
        store,
        FROM,
        holding({
          depart: (id, state) => {
            if (id === (operation === 'move' ? PEER : PANE)) {
              store.unregisterNode(PEER);
              store.registerNode(replacement);
              transit.send('beginRelease');
            }
            return state;
          },
        }),
      );
      const target = host(store, TO, holding({ land }));
      if (operation === 'move') store.moveNode(PEER, TO);
      else store.moveNodes([PANE, PEER], TO);

      expect(store.truth.getNode(PEER)?.lifecycle).toBe(replacement.lifecycle);
      expect(transit.state).toBe('releasing');
      expect(land.mock.calls.flatMap(([{ ids }]) => ids)).toEqual(
        operation === 'move' ? [] : [PANE],
      );
      source.destroy();
      target.destroy();
    },
  );

  it('keeps focus on a pane its hook registers under the ID of a destroyed one', () => {
    const store = build();
    const replacement = createNode({ id: PANE, parentId: FROM, focus: true });
    store.registerNode(createNode({ id: asNodeId('other'), parentId: FROM, focus: true }));
    store.showNode(asNodeId('other'));
    const mounted = host(
      store,
      FROM,
      holding({
        depart: (id, state) => {
          if (id === PANE && store.truth.getNode(PANE)?.lifecycle !== replacement.lifecycle) {
            store.unregisterNode(PANE);
            store.registerNode(replacement);
            store.showNode(PANE);
            store.focusNode(PANE);
          }
          return state;
        },
      }),
    );
    store.truth.getNode(PANE)?.lifecycle.send('destroy');

    expect(store.truth.getNode(PANE)?.lifecycle).toBe(replacement.lifecycle);
    expect(store.focusedId).toBe(PANE);
    mounted.destroy();
  });

  it('keeps a container a rehome hook registers under the ID of the one removed', () => {
    const store = build();
    const replacement = createNode({
      id: FROM,
      container: { strategyId: 'holding', config: {} },
    });
    const mounted = host(
      store,
      FROM,
      holding({
        depart: (id, state) => {
          if (id === PEER) {
            store.unregisterNode(FROM);
            store.registerNode(replacement);
          }
          return state;
        },
      }),
    );
    store.unregisterNode(FROM, { rehome: TO });

    expect(store.truth.getNode(FROM)?.lifecycle).toBe(replacement.lifecycle);
    expect(store.truth.getContainerView(TO)?.childOrder).toEqual([PANE, PEER]);
    mounted.destroy();
  });

  it.each(['destroy', 'move'] as const)(
    'respects a late arrival with a %s lock during rehome',
    (lock) => {
      const store = build();
      const locked = asNodeId('locked');
      store.registerNode(createNode({ id: locked, parentId: TO }));
      store.setLock(locked, { [lock]: true });
      const target = host(
        store,
        TO,
        holding({
          land: ({ ids, state }) => {
            if (ids.includes(PANE)) store.moveNode(locked, FROM, undefined, { force: true });
            return state;
          },
        }),
      );

      if (lock === 'move') {
        expect(() => store.unregisterNode(FROM, { rehome: TO })).toThrow(LockedError);
        expect(store.truth.getContainerView(FROM)?.childOrder).toEqual([PANE, PEER]);
        expect(store.truth.getContainerView(TO)?.childOrder).toEqual([locked]);
        target.destroy();
        return;
      }
      store.unregisterNode(FROM, { rehome: TO });

      expect(store.truth.getNode(FROM)).toBeUndefined();
      expect(store.truth.getContainerView(TO)?.childOrder).toEqual([PANE, PEER, locked]);
      target.destroy();
    },
  );

  it.each([
    ['root', 'move'],
    ['root', 'batch'],
    ['group', 'move'],
    ['group', 'batch'],
  ] as const)(
    'lets a hook take a pane out of an auto-unsplitting group while its %s is removed, by %s',
    (removed, how) => {
      const store = build();
      const group = asNodeId('group');
      const [a, b, last] = ['a', 'b', 'last'].map(asNodeId) as [NodeId, NodeId, NodeId];
      store.registerNode(
        createNode({
          id: group,
          parentId: FROM,
          container: { strategyId: 'holding', config: {}, autoUnsplit: true },
        }),
      );
      for (const id of [a, b, last]) store.registerNode(createNode({ id, parentId: group }));
      store.setContainerState(group, { held: [a, b, last] });
      const mounted = host(
        store,
        group,
        holding({
          depart: (id, state) => {
            if (id === a) {
              if (how === 'move') store.moveNode(b, TO);
              else store.moveNodes([b], TO);
            }
            return state;
          },
        }),
      );

      store.unregisterNode(removed === 'root' ? FROM : group);

      expect(store.truth.getParent(b)?.id).toBe(TO);
      for (const gone of [group, a, last]) expect(store.truth.getNode(gone)).toBeUndefined();
      expect(store.truth.getNode(FROM) === undefined).toBe(removed === 'root');
      mounted.destroy();
    },
  );

  it.each(['move', 'batch'] as const)(
    'skips %s landing after a hook destroys the pane',
    (operation) => {
      const store = build();
      const land = vi.fn();
      const source = host(
        store,
        FROM,
        holding({
          depart: (id, state) => {
            store.truth.getNode(asNodeId(id))?.lifecycle.send('destroy');
            return state;
          },
        }),
      );
      const target = host(store, TO, holding({ land }));
      store.setContainerState(TO, { held: [] });
      if (operation === 'move') store.moveNode(PANE, TO);
      else store.moveNodes([PANE], TO);

      expect(store.truth.getNode(PANE)?.lifecycle.state).toBe('destroyed');
      expect(land).not.toHaveBeenCalled();
      source.destroy();
      target.destroy();
    },
  );

  it('prunes an unrelated group emptied by the landing hook of an unsplit', () => {
    const store = build();
    const split = asNodeId('split');
    const prune = asNodeId('prune');
    const leaving = asNodeId('leaving');
    const staying = asNodeId('staying');
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({
        id: split,
        parentId: FROM,
        container: { strategyId: 'holding', config: {}, autoUnsplit: true },
      }),
    );
    store.registerNode(
      createNode({
        id: prune,
        parentId: TO,
        container: { strategyId: 'holding', config: {}, autoPrune: true },
      }),
    );
    for (const [id, parentId] of [
      [leaving, split],
      [staying, split],
      [inner, prune],
    ] as const)
      store.registerNode(createNode({ id, parentId }));
    const mounted = host(
      store,
      FROM,
      holding({
        land: ({ state, ids }) => {
          if (ids.includes(staying)) store.unregisterNode(inner);
          return state;
        },
      }),
    );
    store.unregisterNode(leaving);

    expect(store.truth.getParent(staying)?.id).toBe(FROM);
    expect(store.truth.getNode(split)).toBeUndefined();
    expect(store.truth.getNode(prune)).toBeUndefined();
    mounted.destroy();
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
  'chooses a surviving pane after overlapping removals with %s selection',
  (selection) => {
    const first = asNodeId('first');
    const last = asNodeId('last');
    const store = new Store({
      successorPolicy: ({ departing }) =>
        selection === 'policy' && departing === PANE ? PEER : undefined,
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
          if (id === PANE) store.unregisterNode(last);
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
        // Entries leave out the symbol that marks a desktop, whose raise reorders nothing.
        [
          'desktop',
          Object.fromEntries(
            Object.entries(desktopStrategy()),
          ) as unknown as LayoutStrategy<unknown>,
        ],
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

it('projects departure using the same participating host as a committed move', () => {
  const store = build();
  const strategy = holding({ depart: (_id, _state, layout) => layout?.container.w });
  const first = host(store, FROM, strategy);
  const second = host(store, FROM, strategy);
  first.setViewport({ w: 120, h: 100 });
  second.setViewport({ w: 340, h: 100 });
  const parent = store.truth.getNode(FROM)!;
  expect(projectedDepartureState(store.truth, parent, parent.container?.state, PANE)).toBe(120);
  store.moveNode(PANE, TO);
  expect(store.truth.getNode(FROM)?.container?.state).toBe(120);
  first.destroy();
  second.destroy();
});

it('captures the live drag when projecting a departing pane', () => {
  const dock = asNodeId('dock');
  const store = new Store({
    collapsePolicy: ({ id, drag }) => (id === dock ? { extent: drag ? 32 : 0 } : null),
  });
  store.registerNode(createNode({ id: FROM, container: { strategyId: 'holding', config: {} } }));
  store.registerNode(createNode({ id: TO, container: { strategyId: 'holding', config: {} } }));
  store.registerNode(
    createNode({ id: dock, parentId: FROM, container: { strategyId: 'holding', config: {} } }),
  );
  store.registerNode(createNode({ id: PANE, parentId: FROM }));
  store.showNode(dock);
  store.showNode(PANE);
  store.setContainerState(FROM, 0);
  const strategy = holding({
    depart: (_id, _state, layout) => layout?.items.find(({ id }) => id === dock)?.collapse?.extent,
  });
  const participant = host(store, FROM, strategy);
  participant.setViewport({ w: 120, h: 100 });
  participant.setDrag({ ids: [PANE], accepts: () => true });
  const parent = store.truth.getNode(FROM)!;
  expect(projectedDepartureState(store.truth, parent, parent.container?.state, PANE)).toBe(32);
  store.moveNode(PANE, TO);
  expect(store.truth.getNode(FROM)?.container?.state).toBe(32);
  participant.destroy();
});
