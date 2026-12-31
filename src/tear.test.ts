import { describe, expect, it, vi } from 'vitest';
import { dropStack } from './dnd/structuralDrop.js';
import {
  asNodeId,
  ContainerHost,
  CycleError,
  createNode,
  desktopStrategy,
  type FloatingState,
  floatingStrategy,
  InvariantViolationError,
  type LayoutStrategy,
  LockedError,
  type NodeId,
  runStrategyForContainer,
  Store,
  serialize,
  stackStrategy,
  stripStrategy,
} from './index.js';
import { dispatchControl } from './layout/desktop-controls.js';
import { pageStrategy } from './layout/page.js';
import { prepareDock } from './tear/dock.js';
import {
  containerStateFor,
  dockNode,
  floatAncestor,
  floatContext,
  floatNode,
  naturalSizeFromHosts,
  registerFloatHost,
} from './tear.js';
import { captureTrace } from './test-utils/capture-trace.js';

const floating = floatingStrategy(stripStrategy);
const desktop = desktopStrategy();
const STRATEGIES: Record<string, unknown> = {
  'floating-strip': floating,
  desktop,
  stack: stackStrategy,
  strip: stripStrategy,
};
const lookup = (id: string) => STRATEGIES[id] as never;

const id = asNodeId;
const ROOT = id('root');
const STACK = id('stack');

/** root (`rootStrategy`) → stack (tear) → a, b. */
function makeStore(rootStrategy = 'floating-strip', s = new Store()): Store {
  s.registerNode(
    createNode({ id: ROOT, kind: 'zone', container: { strategyId: rootStrategy, config: {} } }),
  );
  s.registerNode(
    createNode({
      id: STACK,
      kind: 'group',
      parentId: ROOT,
      container: { strategyId: 'stack', config: { tear: 'float', headerSize: 20 } },
    }),
  );
  s.showNode(STACK);
  for (const t of ['a', 'b']) {
    s.registerNode(createNode({ id: id(t), kind: 'panel', focus: true, parentId: STACK }));
    s.showNode(id(t));
  }
  return s;
}

function txnCount(s: Store): () => number {
  let n = 0;
  s.events.on('transaction.begin', () => {
    n += 1;
  });
  return () => n;
}

describe('effective container state', () => {
  it('uses the same placement-aware seed for a host layout and a tear', () => {
    const s = makeStore('custom');
    s.patchPlacement(STACK, { floating: true });
    let inLayout: unknown;
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'custom',
      initialState: (items) =>
        items.filter((item) => item.placement?.floating).map((item) => item.id),
      layout: ({ state }) => {
        inLayout = state;
        return { placements: new Map(), affordances: [] };
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    host.setViewport({ w: 400, h: 300 });
    host.layout();
    expect(inLayout).toEqual([STACK]);
    expect(containerStateFor(s.truth, ROOT, strategy)).toEqual(inLayout);
    host.destroy();
  });
});

describe('floatNode', () => {
  it('rolls back a same-parent reorder if its new float patch would resize a locked pane', () => {
    const s = makeStore('custom');
    const a = id('a');
    s.moveNode(a, ROOT, 0);
    s.setPinned(a, 0);
    s.setLock(a, { resize: true });
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x', 'size'],
        place: () => ({
          placement: s.getPinnedIndex(a) === 1 ? { x: 15, size: { w: 100 } } : { x: 15 },
        }),
      },
    };

    expect(() => floatNode(s, strategy, a, ROOT, { at: { x: 15, y: 10 } })).toThrow(LockedError);
    expect(s.truth.getNode(ROOT)?.container?.childOrder).toEqual([a, STACK]);
    expect(s.getPlacement(a)).toEqual({ pinned: true });
  });

  it('gives the commit the source measurement and mounted destination viewport', () => {
    const s = makeStore('custom');
    const a = id('a');
    const natural = { w: 210, h: 150 };
    const viewport = { w: 650, h: 420 };
    s.setHints(a, { sizing: { w: 'content', h: 'content' } });
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['sample'],
        place: ({ incoming, container }) => ({
          placement: { sample: [incoming?.natural, container] },
        }),
      },
    };
    const source = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    source.setNaturalSize(a, natural);
    const target = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    target.setViewport(viewport);
    const input = { at: { x: 30, y: 55 } };

    floatNode(s, strategy, a, ROOT, input);
    expect(s.getPlacement(a).sample).toEqual([natural, viewport]);

    source.destroy();
    target.destroy();
  });

  it('uses the measured destination host’s drag for residents and arrivals', () => {
    const a = id('a');
    const s = makeStore(
      'custom',
      new Store({
        collapsePolicy: ({ parentId, drag }) =>
          parentId === ROOT ? { extent: drag?.ids.includes(a) ? 60 : 20 } : null,
      }),
    );
    s.ensureContainer(a, 'strip', {});
    const resident = id('resident');
    s.registerNode(createNode({ id: resident, parentId: ROOT }));
    s.ensureContainer(resident, 'strip', {});
    s.showNode(resident);
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['sample'],
        place: ({ items, incoming }) => ({
          placement: {
            sample: [
              items?.find((item) => item.id === resident)?.collapse?.extent,
              incoming?.collapse?.extent,
            ],
          },
        }),
      },
    };
    const registry = new Map([['custom', strategy]]);
    const measured = new ContainerHost(s, ROOT, registry);
    const unmeasured = new ContainerHost(s, ROOT, registry);
    try {
      measured.setViewport({ w: 400, h: 300 });
      measured.setDrag({ ids: [a], accepts: () => true });
      floatNode(s, strategy, a, ROOT, { at: { x: 10, y: 10 } });
      expect(s.getPlacement(a).sample).toEqual([60, 60]);
    } finally {
      unmeasured.destroy();
      measured.destroy();
    }
  });

  it('positions a tear next to the promoted survivor using its old host measurement', () => {
    const s = makeStore('custom');
    const a = id('a');
    const b = id('b');
    const neighbor = id('neighbor');
    const natural = { w: 210, h: 150 };
    s.setAutoUnsplit(STACK, true);
    s.setHints(b, { sizing: { w: 'content', h: 'content' } });
    s.registerNode(createNode({ id: neighbor, parentId: ROOT }));
    s.showNode(neighbor);
    const source = new ContainerHost(s, STACK, new Map([['stack', stackStrategy as never]]));
    source.setNaturalSize(b, natural);
    const seen: { id: string; natural?: { w: number; h: number } }[][] = [];
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x'],
        place: ({ items }) => {
          seen.push((items ?? []).map(({ id, natural }) => (natural ? { id, natural } : { id })));
          return { placement: { x: items?.[0]?.natural?.w ?? 0 } };
        },
      },
    };
    floatNode(s, strategy, a, ROOT, { at: { x: 20, y: 20 } });

    const residents = [{ id: b, natural }, { id: neighbor }];
    expect(seen).toEqual([residents]);
    expect(s.getPlacement(a).x).toBe(natural.w);
    expect(s.getContainerView(ROOT)?.childOrder).toEqual([b, neighbor, a]);
    expect(s.truth.getNode(STACK)).toBeUndefined();
    source.destroy();
  });

  it('does not remember a floating strategy under an installation replaced during land', () => {
    const s = makeStore('custom');
    const a = id('a');
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: ['x'], place: () => ({ placement: { x: 25 } }) },
      land: ({ store }) => {
        store.setStrategy(ROOT, 'strip');
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    host.setViewport({ w: 600, h: 400 });
    floatNode(s, strategy, a, ROOT, { at: { x: 25, y: 10 } });
    host.destroy();

    expect(s.truth.getNode(ROOT)?.container?.strategyId).toBe('strip');
    expect(floatContext(s.truth, a)).toBeUndefined();
  });

  it('fails whole when leaving the source replaces the strategy it was planned for', () => {
    const s = makeStore('custom');
    const a = id('a');
    const place = vi.fn(() => ({ placement: { x: 25 }, state: { mine: true } }));
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: ['x'], place },
    };
    const tabs = {
      ...stackStrategy,
      depart: (_id: string, state: unknown) => {
        s.setStrategy(ROOT, 'strip');
        return state;
      },
    };
    const source = new ContainerHost(s, STACK, new Map([['stack', tabs as never]]));
    source.setViewport({ w: 600, h: 400 });
    s.setContainerState(STACK, { drawn: true });
    const before = serialize(s);

    expect(() => floatNode(s, strategy, a, ROOT, { at: { x: 25, y: 10 } })).toThrow(
      expect.objectContaining({ code: 'float-strategy-replaced' }),
    );
    source.destroy();
    expect(place).not.toHaveBeenCalled();
    expect(serialize(s)).toEqual(before);
  });

  it('publishes matching floating placement and state to a placement listener', () => {
    const s = makeStore('custom');
    const a = id('a');
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['slot'],
        place: ({ at, state }) => {
          const { next = 0 } = (state ?? {}) as { next?: number };
          return { placement: { slot: next }, state: { next: next + 1, [next]: at } };
        },
      },
    };
    const at = { x: 25, y: 40 };
    let observed: unknown;
    s.events.on('node.placementChanged', ({ id }) => {
      if (id !== a) return;
      const slot = s.getPlacement(a).slot as number;
      const state = s.getContainerState(ROOT) as Record<number, unknown> & { next: number };
      observed = state[slot];
      s.setContainerState(ROOT, { ...state, next: state.next + 1 });
    });

    floatNode(s, strategy, a, ROOT, { at });

    expect(observed).toEqual(at);
    expect(s.getContainerState(ROOT)).toEqual({ 0: at, next: 2 });
  });

  it('uses the mounted destination filter to identify residents for floating', () => {
    const s = makeStore('custom');
    const resident = id('resident');
    const auxiliary = id('auxiliary');
    for (const id of [resident, auxiliary]) {
      s.registerNode(createNode({ id, parentId: ROOT }));
      s.showNode(id);
    }
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      initialState: (items) => items.map(({ id }) => id),
      float: {
        keys: ['residents', 'seed'],
        place: ({ items, state }) => ({
          placement: { residents: items?.map(({ id }) => id), seed: state },
        }),
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]), {
      includeChild: ({ id }) => id !== auxiliary,
    });
    host.setViewport({ w: 600, h: 400 });
    const a = id('a');
    const input = { at: { x: 20, y: 30 } };
    const expected = { residents: [STACK, resident], seed: [STACK, resident] };

    floatNode(s, strategy, a, ROOT, input);
    expect(s.getPlacement(a)).toEqual(expected);
    host.destroy();
  });

  it('seeds from collapse extents just like the destination host', () => {
    const s = makeStore('custom', new Store({ collapsePolicy: () => ({ extent: 24 }) }));
    const empty = id('empty');
    s.registerNode(
      createNode({ id: empty, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
    );
    s.showNode(empty);
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'custom',
      initialState: (items) => items.find((item) => item.id === empty)?.collapse?.extent,
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: ['seed'], place: ({ state }) => ({ placement: { seed: state } }) },
    };
    floatNode(s, strategy, id('a'), ROOT, { at: { x: 0, y: 0 } });
    expect(s.getPlacement(id('a')).seed).toBe(24);
  });

  it('shares supplied measured items between state initialization and placement', () => {
    const s = makeStore('custom');
    const items = [{ id: STACK, natural: { w: 43, h: 29 } }];
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'custom',
      initialState: (seed) => seed,
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['measured'],
        place: ({ state, items: occupants }) => {
          expect(state).toBe(occupants);
          return { placement: { measured: occupants?.[0]?.natural } };
        },
      },
    };
    floatNode(s, strategy, id('a'), ROOT, { at: { x: 0, y: 0 }, items });
    expect(s.getPlacement(id('a')).measured).toEqual({ w: 43, h: 29 });
  });

  it('places a tear once, after the stack it emptied is pruned', () => {
    const s = makeStore('custom');
    s.unregisterNode(id('b'));
    s.setAutoPrune(STACK, true);
    const seen: string[][] = [];
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x'],
        place: ({ items }) => {
          seen.push((items ?? []).map((item) => item.id));
          return { placement: { x: 5 } };
        },
      },
    };
    floatNode(s, strategy, id('a'), ROOT, { at: { x: 20, y: 20 } });

    expect(seen).toEqual([[]]);
    expect(s.truth.getNode(STACK)).toBeUndefined();
    expect(s.getPlacement(id('a')).x).toBe(5);
  });

  it.each(['floatNode', 'dockNode'] as const)(
    'refuses a %s whose arrival would dissolve the destination',
    (operation) => {
      const s = makeStore('custom');
      const outer = id('outer');
      const a = id('a');
      const group = id('group');
      s.registerNode(
        createNode({ id: outer, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
      );
      s.registerNode(
        createNode({
          id: group,
          parentId: outer,
          container: { strategyId: 'desktop', config: {} },
        }),
      );
      s.showNode(group);
      s.unregisterNode(id('b'));
      s.moveNode(STACK, group);
      s.setAutoPrune(STACK, true);
      s.setAutoUnsplit(group, true);
      const before = serialize(s);

      expect(() => {
        if (operation === 'dockNode') dockNode(s, a, group);
        else floatNode(s, desktop as never, a, group, { at: { x: 1, y: 1 }, size: { w: 9, h: 4 } });
      }).toThrow(InvariantViolationError);

      expect(serialize(s)).toEqual(before);
    },
  );

  it('places a pane from the siblings as they were before a transaction observer patches one', () => {
    const s = makeStore('custom');
    s.patchPlacement(STACK, { x: 8 });
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x'],
        place: ({ items }) => ({ placement: { x: items?.[0]?.placement?.x } }),
      },
    };
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'floatNode') s.patchPlacement(STACK, { x: 24 });
    });
    floatNode(s, strategy, id('a'), ROOT, { at: { x: 0, y: 0 } });
    expect(s.getPlacement(id('a')).x).toBe(8);
    expect(s.getPlacement(STACK).x).toBe(24);
  });

  it('keeps the state a departure observer writes after the release', () => {
    const s = makeStore();
    const a = id('a');
    s.moveNode(a, ROOT, undefined, { arrivalPlacement: { floating: true } });
    s.setContainerState(ROOT, { at: {}, inner: 'original' });
    s.events.on('node.moved', ({ id }) => {
      if (id === a) s.setContainerState(ROOT, { at: { a: { x: 2, y: 3 } }, inner: 'retained' });
    });
    dockNode(s, a, STACK, { from: floating as never });
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    expect(s.getContainerState(ROOT)).toEqual({ at: { a: { x: 2, y: 3 } }, inner: 'retained' });
  });

  it('finishes a transfer before an observer switches the source to a different strategy', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const second = id('second');
    s.registerNode(
      createNode({ id: second, container: { strategyId: 'floating-strip', config: {} } }),
    );
    floatNode(s, desktop as never, a, ROOT, { at: { x: 10, y: 10 } });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'floatNode') {
        s.setStrategy(ROOT, 'custom');
        s.setContainerState(ROOT, { replacement: true });
      }
    });
    floatNode(s, floating as never, a, second, { at: { x: 20, y: 20 }, from: desktop as never });
    expect(s.truth.getParent(a)?.id).toBe(second);
    expect(s.getPlacement(a)).toEqual({ floating: true });
    expect(s.getContainerState(second)).toMatchObject({ at: { a: { x: 20, y: 20 } } });
    expect(s.getContainerState(ROOT)).toEqual({ replacement: true });
  });

  it('transfers a floated pane again when an observer sends it elsewhere', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const interim = id('interim');
    const final = id('final');
    for (const target of [interim, final]) {
      s.registerNode(
        createNode({ id: target, container: { strategyId: 'floating-strip', config: {} } }),
      );
    }
    floatNode(s, desktop as never, a, ROOT, { at: { x: 10, y: 10 } });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'floatNode') {
        floatNode(s, floating as never, a, interim, {
          at: { x: 32, y: 21 },
          from: floating as never,
        });
      }
    });
    floatNode(s, floating as never, a, final, { at: { x: 20, y: 20 }, from: desktop as never });
    expect(s.truth.getParent(a)?.id).toBe(interim);
    expect(s.getContainerState(interim)).toMatchObject({ at: { a: { x: 32, y: 21 } } });
    expect((s.getContainerState(final) as FloatingState).at).toEqual({});
  });

  it('floats a second pane from a move listener once the first has moved', () => {
    const s = makeStore();
    const a = id('a');
    const b = id('b');
    const size = { w: 120, h: 90 };
    s.patchPlacement(b, { custom: 'keep' });
    s.events.on('node.moved', ({ id }) => {
      if (id === a) floatNode(s, floating as never, b, ROOT, { at: { x: 40, y: 50 }, size });
    });
    s.moveNode(a, ROOT);
    expect(s.getContainerView(ROOT)?.childOrder).toEqual([STACK, a, b]);
    expect(s.getPlacement(a)).toEqual({});
    expect(s.getPlacement(b)).toMatchObject({ custom: 'keep', floating: true });
    expect(s.truth.getNode(b)?.hints?.preferredSize).toEqual(size);
    expect(s.getContainerState(ROOT)).toMatchObject({ at: { b: { x: 40, y: 50 } } });
  });

  it.each([{ unit: 'px' }, { prior: 'manual', priorPlacementSize: { w: 80 } }])(
    'preserves caller-owned sizeRecord through floating and docking with a preferred size (%j)',
    (sizeRecord) => {
      const s = makeStore();
      const a = id('a');
      const prior = { w: 80, h: 40 };
      const size = { w: 140, h: 120 };
      s.setHints(a, { preferredSize: prior });
      s.patchPlacement(a, { sizeRecord, size: { w: 80 } });
      floatNode(s, floating as never, a, ROOT, { at: { x: 10, y: 12 }, size });
      expect(s.getPlacement(a).sizeRecord).toEqual(sizeRecord);
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(size);

      dockNode(s, a, STACK, { from: floating as never });
      expect(s.getPlacement(a)).toEqual({ sizeRecord, size: { w: 80 } });
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(prior);
    },
  );

  it('floats a tab in a floating container at the point, keeping the position in state', () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, {
      at: { x: 40, y: 50 },
      size: { w: 120, h: 90 },
    });

    expect(s.getParent(id('a'))?.id).toBe(ROOT);
    expect(s.getPlacement(id('a')).floating).toBe(true);
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 120, h: 90 });
    const state = s.getContainerState(ROOT) as FloatingState;
    expect(state.at.a).toEqual({ x: 40, y: 50, anchor: null });

    const result = runStrategyForContainer(s, ROOT, { w: 400, h: 300 }, floating, state as never);
    expect(result.placements.get(id('a'))).toMatchObject({ x: 40, y: 50, w: 120, h: 90 });
  });

  it('seeds a cleared floating container before calling its place hook', () => {
    const s = makeStore();
    s.setContainerState(ROOT, null);
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 20, y: 30 } });
    expect((s.getContainerState(ROOT) as FloatingState).at.a).toMatchObject({ x: 20, y: 30 });
  });

  it('publishes the float hook’s cell in the new parent before the move event', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const cell = { row: 1, col: 2 };
    const strategy = {
      ...desktop,
      float: { keys: ['cell'], place: () => ({ placement: { cell } }) },
    };
    s.patchPlacement(a, { cell: { row: 4, col: 5 } });
    const moved: unknown[] = [];
    s.events.on('node.moved', ({ id }) => {
      if (id === a) moved.push(s.truth.getNode(a)?.membership);
    });

    floatNode(s, strategy as never, a, ROOT, { at: { x: 40, y: 50 } });

    expect(moved).toMatchObject([{ parentId: ROOT, placement: { cell } }]);
    expect(s.getPlacement(a).cell).toEqual(cell);
  });

  it('does not change hints for a rejected float placement', () => {
    const s = makeStore('desktop');
    const a = id('a');
    s.setHints(a, { preferredSize: { w: 75, h: 55 } });
    s.setLock(a, { resize: true });
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size: { w: 100, h: 80 } } }) },
    };
    const count = txnCount(s);
    expect(() =>
      floatNode(s, strategy as never, a, ROOT, {
        at: { x: 20, y: 30 },
        size: { w: 100, h: 80 },
      }),
    ).toThrow(LockedError);
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 75, h: 55 });
    expect(s.getParent(a)?.id).toBe(STACK);
    expect(count()).toBe(0);
  });

  it('takes back the prune when the placement it computes is refused', () => {
    const s = makeStore('custom');
    const a = id('a');
    s.unregisterNode(id('b'));
    s.setAutoPrune(STACK, true);
    s.setLock(a, { resize: true });
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: ['size'], place: () => ({ placement: { size: { w: 100 } } }) },
    };
    const before = JSON.stringify(serialize(s));
    expect(() => floatNode(s, strategy, a, ROOT, { at: { x: 0, y: 0 } })).toThrow(LockedError);
    expect(JSON.stringify(serialize(s))).toBe(before);
    expect(s.truth.getParent(a)?.id).toBe(STACK);
  });

  it('releases the previous container when transferring a floating child', () => {
    const s = makeStore();
    const a = id('a');
    const second = id('second');
    s.registerNode(
      createNode({ id: second, container: { strategyId: 'floating-strip', config: {} } }),
    );
    floatNode(s, floating as never, a, ROOT, { at: { x: 10, y: 10 } });
    floatNode(s, floating as never, a, second, { at: { x: 40, y: 30 }, from: floating as never });
    expect((s.getContainerState(ROOT) as FloatingState).at).not.toHaveProperty('a');
    expect((s.getContainerState(second) as FloatingState).at.a).toMatchObject({ x: 40, y: 30 });
  });

  it('clears position from the former float strategy during a transfer', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const second = id('second');
    s.registerNode(
      createNode({ id: second, container: { strategyId: 'floating-strip', config: {} } }),
    );
    floatNode(s, desktop as never, a, ROOT, { at: { x: 40, y: 50 } });
    floatNode(s, floating as never, a, second, { at: { x: 10, y: 20 }, from: desktop as never });
    expect(s.getPlacement(a)).toEqual({ floating: true });
    dockNode(s, a, STACK, { from: floating as never });
    expect(s.getPlacement(a)).toEqual({});
  });

  it('retains state cleanup that occurred during departure', () => {
    const s = makeStore();
    const a = id('a');
    const second = id('second');
    s.registerNode(
      createNode({ id: second, container: { strategyId: 'floating-strip', config: {} } }),
    );
    floatNode(s, floating as never, a, ROOT, { at: { x: 10, y: 10 } });
    const before = s.getContainerState(ROOT) as FloatingState;
    s.setContainerState(ROOT, { ...before, inner: 'stale' });
    s.events.on('node.moved', ({ id }) => {
      if (id === a) s.setContainerState(ROOT, { at: {}, inner: 'cleaned' });
    });
    floatNode(s, floating as never, a, second, { at: { x: 40, y: 30 }, from: floating as never });
    expect(s.getContainerState(ROOT)).toEqual({ at: {}, inner: 'cleaned' });
  });

  it('floats a tab in a desktop at placement x / y', () => {
    const s = makeStore('desktop');
    floatNode(s, desktop as never, id('a'), ROOT, {
      at: { x: 30, y: 60 },
      size: { w: 100, h: 80 },
    });

    expect(s.getPlacement(id('a'))).toMatchObject({ x: 30, y: 60 });
    expect(s.getContainerState(ROOT)).toBeUndefined();
    const result = runStrategyForContainer(s, ROOT, { w: 400, h: 300 }, desktop, {
      inner: undefined,
    });
    expect(result.placements.get(id('a'))).toMatchObject({ x: 30, y: 60, w: 100, h: 80 });
  });

  it.each([
    [desktop, 'desktop'],
    [floating, 'floating-strip'],
  ] as const)('honors tear size over fixed and measured sizes in %s', (strategy, strategyId) => {
    const s = makeStore(strategyId);
    const a = id('a');
    s.patchPlacement(a, { size: { w: 240, h: 160 } });
    s.setHints(a, { preferredSize: { w: 180, h: 120 }, sizing: { w: 'content' } });

    floatNode(s, strategy as never, a, ROOT, { at: { x: 0, y: 0 }, size: { w: 500, h: 320 } });

    const natural = new Map([[a, { w: 250, h: 140 }]]);
    const result = runStrategyForContainer(
      s,
      ROOT,
      { w: 600, h: 400 },
      strategy as never,
      containerStateFor(s.truth, ROOT, strategy as never),
      undefined,
      natural,
    );
    expect(s.getPlacement(a).size).toBeUndefined();
    expect(result.placements.get(a)).toMatchObject({ w: 500, h: 320 });

    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a).size).toEqual({ w: 240, h: 160 });
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 180, h: 120 });
  });

  it('is one transaction, with one move', () => {
    const s = makeStore();
    const txns = txnCount(s);
    let moves = 0;
    s.events.on('node.moved', () => {
      moves += 1;
    });
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 0, y: 0 } });
    expect(txns()).toBe(1);
    expect(moves).toBe(1);
  });

  it('leaves hints alone when no size is given', () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 0, y: 0 } });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toBeUndefined();
  });

  it('refuses a parent locked against arrange before writing anything', () => {
    const s = makeStore();
    s.setLock(ROOT, { arrange: true });
    expect(() => floatNode(s, floating as never, id('a'), ROOT, { at: { x: 5, y: 5 } })).toThrow(
      LockedError,
    );
    expect(s.getParent(id('a'))?.id).toBe(STACK);
    expect(s.getPlacement(id('a')).floating).toBeUndefined();
    expect(s.getContainerState(ROOT)).toBeUndefined();
  });

  it.each(['node.hintsChanged', 'container.stateChanged'] as const)(
    'finishes a float before the %s lock can affect another move',
    (event) => {
      const store = makeStore();
      const pane = id('a');
      const seen: Array<NodeId | undefined> = [];
      store.events.on(event, ({ id: changed }) => {
        if (event === 'node.hintsChanged' ? changed !== pane : changed !== ROOT) return;
        seen.push(store.truth.getParent(pane)?.id);
        store.setLock(ROOT, event === 'node.hintsChanged' ? { arrange: true } : { accept: true });
      });

      const size = { w: 200, h: 150 };
      floatNode(store, floating as never, pane, ROOT, { at: { x: 5, y: 10 }, size });

      expect(seen).toEqual([ROOT]);
      expect(store.truth.getParent(pane)?.id).toBe(ROOT);
      expect(store.truth.getNode(pane)?.hints?.preferredSize).toEqual(size);
      expect(store.getContainerState(ROOT)).toMatchObject({ at: { a: { x: 5, y: 10 } } });
      expect(() =>
        floatNode(store, floating as never, id('b'), ROOT, { at: { x: 20, y: 10 } }),
      ).toThrow(LockedError);
      expect(store.truth.getParent(id('b'))?.id).toBe(STACK);
      expect((store.getContainerState(ROOT) as FloatingState).at).not.toHaveProperty('b');
    },
  );

  it('refuses a strategy that does not float children', () => {
    const s = makeStore();
    expect(() =>
      floatNode(s, stripStrategy as never, id('a'), ROOT, { at: { x: 0, y: 0 } }),
    ).toThrow(InvariantViolationError);
  });

  it('refuses a move into the node itself', () => {
    const s = makeStore();
    expect(() => floatNode(s, floating as never, STACK, STACK, { at: { x: 0, y: 0 } })).toThrow(
      CycleError,
    );
  });
});

describe('dockNode', () => {
  it('moves a floating child into a stack and clears what floating wrote', () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 10, y: 10 } });
    dockNode(s, id('a'), STACK, { at: 0, from: floating as never });

    expect(s.getNode(STACK)?.container?.childOrder).toEqual(['a', 'b']);
    expect('floating' in s.getPlacement(id('a'))).toBe(false);
  });

  it('clears x / y after a desktop', () => {
    const s = makeStore('desktop');
    floatNode(s, desktop as never, id('a'), ROOT, { at: { x: 10, y: 20 } });
    dockNode(s, id('a'), STACK, { from: desktop as never });
    expect(s.getPlacement(id('a'))).toEqual({});
  });

  it("drops the child from the floating parent's saved positions", () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 10, y: 10 } });
    expect((s.getContainerState(ROOT) as FloatingState).at).toHaveProperty('a');
    dockNode(s, id('a'), STACK, { from: floating as never });
    expect((s.getContainerState(ROOT) as FloatingState).at).not.toHaveProperty('a');
  });

  it('restores the original size after resizing through repeated floats', () => {
    const s = makeStore();
    const a = id('a');
    s.setHints(a, { preferredSize: { w: 100, h: 80 } });
    floatNode(s, floating as never, a, ROOT, { at: { x: 0, y: 0 }, size: { w: 220, h: 100 } });
    floatNode(s, floating as never, a, ROOT, { at: { x: 20, y: 30 }, size: { w: 300, h: 200 } });
    dockNode(s, a, STACK, { from: floating as never });
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 100, h: 80 });
  });

  it('discards the hook size after an unsized float is resized and docked', () => {
    const s = makeStore('custom');
    const a = id('a');
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size: { w: 100, h: 80 } } }) },
    };
    floatNode(s, strategy as never, a, ROOT, { at: { x: 0, y: 0 } });
    floatNode(s, strategy as never, a, ROOT, {
      at: { x: 20, y: 30 },
      size: { w: 200, h: 160 },
    });
    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a).size).toBeUndefined();
  });

  it.each([undefined, { w: 165 }])(
    'docks after a float hook clears a fixed size (%j)',
    (newSize) => {
      const s = makeStore('custom');
      const a = id('a');
      const strategy = {
        ...desktop,
        float: { keys: ['size'], place: () => ({ placement: { size: undefined } }) },
      };
      const prior = { w: 80 };
      s.patchPlacement(a, { size: prior });
      floatNode(s, strategy as never, a, ROOT, { at: { x: 0, y: 0 } });
      expect(s.getPlacement(a).size).toBeUndefined();
      if (newSize) s.patchPlacement(a, { size: newSize });
      dockNode(s, a, STACK, { from: strategy as never });
      expect(s.getPlacement(a).size).toEqual(newSize ?? prior);
    },
  );

  it('preserves a newer explicit size when a custom float hook owns the size key', () => {
    const s = makeStore('custom');
    const a = id('a');
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size: { w: 100, h: 80 } } }) },
    };
    s.patchPlacement(a, { size: { w: 70, h: 50 } });
    floatNode(s, strategy as never, a, ROOT, {
      at: { x: 0, y: 0 },
      size: { w: 100, h: 80 },
    });
    expect(s.getPlacement(a).size).toBeUndefined();
    s.patchPlacement(a, { size: { w: 165, h: 95 } });
    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a)).toEqual({ size: { w: 165, h: 95 } });
  });

  it('cleans up a docked pane before an observer replaces the source strategy', () => {
    const s = makeStore('desktop');
    const a = id('a');
    floatNode(s, desktop as never, a, ROOT, { at: { x: 14, y: 23 } });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockNode') {
        s.setStrategy(ROOT, 'replacement');
        s.setContainerState(ROOT, { new: 'state' });
      }
    });
    dockNode(s, a, STACK, { from: desktop as never });
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    expect(s.getPlacement(a)).toEqual({});
    expect(s.getContainerState(ROOT)).toEqual({ new: 'state' });
  });

  it('does not move a child whose float placement cannot be cleared', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size: { w: 100, h: 80 } } }) },
    };
    floatNode(s, strategy as never, a, ROOT, { at: { x: 0, y: 0 } });
    s.setLock(a, { resize: true });
    const count = txnCount(s);
    expect(() => dockNode(s, a, STACK, { from: strategy as never })).toThrow(LockedError);
    expect(s.getParent(a)?.id).toBe(ROOT);
    expect(s.getPlacement(a).size).toEqual({ w: 100, h: 80 });
    expect(count()).toBe(0);
  });

  it('restores a docked size before a transaction listener’s resize lock applies', () => {
    const s = makeStore('desktop');
    const a = id('a');
    s.patchPlacement(a, { size: { w: 90 } });
    floatNode(s, desktop as never, a, ROOT, { at: { x: 10, y: 20 }, size: { w: 200, h: 140 } });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockNode') s.setLock(a, { resize: true });
    });
    dockNode(s, a, STACK, { from: desktop as never });
    expect(s.getParent(a)?.id).toBe(STACK);
    expect(s.getPlacement(a)).toEqual({ size: { w: 90 } });
    expect(() => s.patchPlacement(a, { size: { w: 120 } })).toThrow(LockedError);
  });

  it('refuses to give back a preferred size under a resize lock, however the pane docks', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const size = { w: 200, h: 140 };
    const wrapper = { id: id('wrapper') };
    floatNode(s, desktop as never, a, ROOT, { at: { x: 10, y: 20 }, size });
    s.setLock(a, { resize: true });
    const held = s.getPlacement(a);
    const before = serialize(s);

    expect(() => dockNode(s, a, STACK, { from: desktop as never })).toThrow(LockedError);
    expect(() => s.stackNodes(id('b'), a, wrapper)).toThrow(LockedError);
    expect(() => s.stackNodes(a, STACK, wrapper)).toThrow(LockedError);
    expect(() => s.splitInto(id('b'), a, { ...wrapper, axis: 'x', edge: 'end' })).toThrow(
      LockedError,
    );
    expect(serialize(s)).toEqual(before);
    expect(s.getPlacement(a)).toEqual(held);

    dockNode(s, a, STACK, { from: desktop as never }, { force: true });
    expect(s.truth.getNode(a)?.hints?.preferredSize).toBeUndefined();
  });

  it('uses a seeded source state and runs the release before a dock mutates the Store', () => {
    const s = makeStore('desktop');
    const a = id('a');
    const seed = { seeded: true };
    const released = { seeded: false };
    let before = false;
    const strategy = {
      ...desktop,
      initialState: () => seed,
      float: {
        keys: ['x'],
        place: () => ({ placement: { x: 4 } }),
        release: ({ state }: { state: unknown }) => {
          before = state === seed && s.getParent(a)?.id === ROOT && s.getPlacement(a).x === 4;
          return released;
        },
      },
    };
    floatNode(s, strategy as never, a, ROOT, { at: { x: 0, y: 0 } });
    expect(s.getContainerState(ROOT)).toBeUndefined();
    s.setLock(ROOT, { arrange: true });
    dockNode(s, a, STACK, { from: strategy as never }, { force: true });
    expect(before).toBe(true);
    expect(s.getContainerState(ROOT)).toBe(released);
  });

  it('clears every departed position from an arrange-locked headless floating parent', () => {
    const store = makeStore();
    const tabs = [id('a'), id('b')];
    for (const tab of tabs) {
      floatNode(store, floating as never, tab, ROOT, { at: { x: 20, y: 10 } });
    }
    store.setLock(ROOT, { arrange: true });
    for (const tab of tabs) dockNode(store, tab, STACK, { from: floating as never });

    expect((store.getContainerState(ROOT) as FloatingState).at).toEqual({});
    expect(store.truth.getNode(STACK)?.container?.childOrder).toEqual(tabs);
    expect(store.isLocked(ROOT, 'arrange')).toBe(true);
  });

  it.each([
    ['dock', true],
    ['dock', false],
    ['float', true],
    ['wrap', true],
  ] as const)('cleans a %s departure once when hosted is %s', (way, hosted) => {
    const store = makeStore();
    const pane = id('a');
    type State = FloatingState & { departures?: number };
    const forget = (child: string, state: State): State => {
      if (child !== pane) return state;
      const { [child]: _departing, ...at } = state.at;
      return { ...state, at, departures: (state.departures ?? 0) + 1 };
    };
    const strategy = {
      ...floating,
      depart: forget,
      float: {
        ...floating.float!,
        release: ({ id, state }: { id: string; state: State }) => forget(id, state),
      },
    };
    floatNode(store, strategy as never, pane, ROOT, { at: { x: 20, y: 10 } });
    const host = hosted
      ? new ContainerHost(store, ROOT, new Map([['floating-strip', strategy as never]]))
      : undefined;

    if (way === 'float') {
      floatNode(store, desktop as never, pane, STACK, {
        at: { x: 30, y: 15 },
        from: strategy as never,
      });
    } else if (way === 'wrap') {
      const onto = id('onto');
      store.registerNode(createNode({ id: onto, parentId: ROOT }));
      store.showNode(onto);
      store.stackNodes(pane, onto, { id: id('wrapper') });
    } else {
      dockNode(store, pane, STACK, { from: strategy as never });
    }

    expect(store.getContainerState(ROOT)).toMatchObject({ at: {}, departures: 1 });
    host?.destroy();
  });

  it('keeps the dock and traces a release that rejects a state changed during arrival', () => {
    const store = makeStore();
    const pane = id('a');
    const replacement = { version: 'new' };
    const strategy = {
      ...floating,
      float: {
        ...floating.float!,
        release: ({ state }: { state: unknown }) => {
          if (state === replacement) throw new Error('incompatible replacement');
          return { at: {}, inner: undefined };
        },
      },
    };
    floatNode(store, floating as never, pane, ROOT, { at: { x: 20, y: 10 } });
    const destination = {
      ...stackStrategy,
      land({ store, state }: Parameters<NonNullable<typeof stackStrategy.land>>[0]) {
        store.setContainerState(ROOT, replacement);
        return state;
      },
    };
    const host = new ContainerHost(store, STACK, new Map([['stack', destination as never]]));
    const capture = captureTrace('store');

    dockNode(store, pane, STACK, { from: strategy as never });

    expect(store.truth.getParent(pane)?.id).toBe(STACK);
    expect(store.getPlacement(pane)).not.toHaveProperty('floating');
    expect(store.getContainerState(ROOT)).toBe(replacement);
    expect(capture.matching(/float release:.*incompatible replacement/)).toHaveLength(1);
    host.destroy();
  });

  it.each(['stackNodes', 'dockNode', 'stack drop'] as const)(
    'keeps a new floated position written by a landing hook during %s',
    (operation) => {
      const store = makeStore();
      const pane = id('a');
      const destination = { x: 130, y: 75 };
      const source = new ContainerHost(
        store,
        ROOT,
        new Map([['floating-strip', floating as never]]),
      );
      const target = new ContainerHost(
        store,
        STACK,
        new Map([
          [
            'stack',
            {
              ...stackStrategy,
              land: ({ ids }: { ids: NodeId[] }) => {
                if (ids.includes(pane))
                  floatNode(store, floating as never, pane, ROOT, { at: destination });
              },
            } as never,
          ],
        ]),
      );
      floatNode(store, floating as never, pane, ROOT, { at: { x: 20, y: 10 } });
      if (operation === 'stackNodes') store.stackNodes(pane, id('b'), { id: id('unused') });
      else if (operation === 'dockNode') dockNode(store, pane, STACK, { from: floating as never });
      else dropStack(store, pane, id('b'), id('unused'), undefined, floating as never);
      expect(store.getParent(pane)?.id).toBe(ROOT);
      expect((store.getContainerState(ROOT) as FloatingState).at[pane]).toMatchObject(destination);
      target.destroy();
      source.destroy();
    },
  );

  it('keeps the parent and placement unchanged when a release throws', () => {
    const s = makeStore();
    const a = id('a');
    floatNode(s, floating as never, a, ROOT, { at: { x: 0, y: 0 } });
    const strategy = {
      ...floating,
      float: {
        keys: ['floating'],
        place: () => ({ placement: {} }),
        release: () => {
          throw new Error('incompatible state');
        },
      },
    };
    const before = s.getPlacement(a);
    const count = txnCount(s);
    expect(() => dockNode(s, a, STACK, { from: strategy as never })).toThrow('incompatible state');
    expect(s.getParent(a)?.id).toBe(ROOT);
    expect(s.getPlacement(a)).toEqual(before);
    expect(count()).toBe(0);
  });

  it('gives back the preferredSize the float replaced', () => {
    const s = makeStore();
    s.setHints(id('a'), { preferredSize: { w: 80, h: 60 } });
    floatNode(s, floating as never, id('a'), ROOT, {
      at: { x: 0, y: 0 },
      size: { w: 300, h: 200 },
    });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 300, h: 200 });
    dockNode(s, id('a'), STACK, { from: floating as never });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 80, h: 60 });
    expect(s.getPlacement(id('a'))).toEqual({});
  });

  it.each([false, true])(
    'docks the newest resize and exposes restored hints on arrival (refloat %s)',
    (refloat) => {
      const s = makeStore('desktop');
      const a = id('a');
      const resized = { w: 280, h: 180 };
      const original = { w: 100, h: 90 };
      s.setHints(a, { preferredSize: original });
      s.patchPlacement(a, { size: { w: 240 } });
      const tear = { at: { x: 0, y: 0 }, size: { w: 300, h: 200 } };
      floatNode(s, desktop as never, a, ROOT, tear);
      s.patchPlacement(a, { size: resized });
      if (refloat) floatNode(s, desktop as never, a, ROOT, tear);

      const observations: unknown[] = [];
      const strategy: LayoutStrategy<undefined> = {
        name: 'inspect arrival',
        layout: () => ({ placements: new Map(), affordances: [] }),
        land: ({ ids }) => {
          observations.push(ids, s.getPlacement(a), s.truth.getNode(a)?.hints?.preferredSize);
          return undefined;
        },
      };
      const host = new ContainerHost(s, STACK, new Map([['stack', strategy as never]]));
      dockNode(s, a, STACK, { from: desktop as never });

      expect(observations).toEqual([[a], { size: resized }, original]);
      host.destroy();
    },
  );

  it('clears a preferredSize the float wrote onto a child that had none', () => {
    const s = makeStore('desktop');
    floatNode(s, desktop as never, id('a'), ROOT, { at: { x: 0, y: 0 }, size: { w: 300, h: 200 } });
    dockNode(s, id('a'), STACK, { from: desktop as never });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toBeUndefined();
  });

  it('keeps a preferredSize the float never touched', () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 0, y: 0 } });
    s.setHints(id('a'), { preferredSize: { w: 90, h: 90 } });
    dockNode(s, id('a'), STACK, { from: floating as never });
    expect(s.getNode(id('a'))?.hints?.preferredSize).toEqual({ w: 90, h: 90 });
  });

  it('docks a pane into the stack its own container tiles', () => {
    const s = makeStore('tabs');
    const tabs = floatingStrategy(stackStrategy) as LayoutStrategy<unknown>;
    const a = id('a');
    const b = id('b');
    const prior = { w: 120, h: 90 };
    s.setHints(a, { preferredSize: prior });
    for (const pane of [a, b]) s.moveNode(pane, ROOT);
    const at = { x: 40, y: 50 };
    floatNode(s, tabs, a, ROOT, { at, size: { w: 200, h: 140 } });

    dockNode(s, a, ROOT, { at: 0 });
    expect(s.getPlacement(a).floating).toBe(true);

    dockNode(s, a, ROOT, { at: 1, from: tabs });
    expect(s.getPlacement(a)).toEqual({});
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(prior);
    expect((s.getContainerState(ROOT) as FloatingState).at).not.toHaveProperty(a);
    expect(s.truth.getNode(ROOT)?.container).toMatchObject({
      childOrder: [STACK, a, b],
      config: { activeId: a },
    });

    dockNode(s, a, ROOT, { at: 2, from: tabs });
    expect(s.truth.getNode(ROOT)?.container?.childOrder).toEqual([STACK, b, a]);
  });

  it('keeps a re-float interleaved with releasing an in-place dock', () => {
    const store = makeStore('tabs');
    const tabs = floatingStrategy(stackStrategy) as LayoutStrategy<unknown>;
    const pane = id('a');
    floatNode(store, tabs, pane, ROOT, { at: { x: 40, y: 50 } });
    const dock = prepareDock(store, pane, ROOT, tabs);
    expect(dock.inPlace).toBe(true);
    const destination = { x: 90, y: 120 };
    store.transact(() => {
      dock.applyMetadata(pane);
      floatNode(store, tabs, pane, ROOT, { at: destination });
      dock.release();
    });
    expect((store.getContainerState(ROOT) as FloatingState).at[pane]).toMatchObject(destination);
  });

  it('is a plain move without a strategy to clear for', () => {
    const s = makeStore();
    floatNode(s, floating as never, id('a'), ROOT, { at: { x: 10, y: 10 } });
    const txns = txnCount(s);
    dockNode(s, id('a'), STACK);
    expect(s.getPlacement(id('a')).floating).toBe(true);
    expect(txns()).toBe(1);
  });
});

describe('floatAncestor', () => {
  it('finds the nearest container whose strategy floats', () => {
    const s = makeStore();
    expect(floatAncestor(s, lookup, STACK)).toBe(ROOT);
    expect(floatAncestor(s, lookup, id('a'))).toBe(ROOT);
  });

  it('skips containers that tile', () => {
    const s = makeStore();
    const mid: NodeId = id('mid');
    s.registerNode(
      createNode({
        id: mid,
        kind: 'group',
        parentId: ROOT,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.moveNode(STACK, mid);
    expect(floatAncestor(s, lookup, STACK)).toBe(ROOT);
  });

  it('is null with no floating ancestor', () => {
    const s = makeStore('strip');
    expect(floatAncestor(s, lookup, STACK)).toBeNull();
  });
});

describe('float and dock planning across synchronous edits', () => {
  const a = id('a');
  const b = id('b');
  const custom: LayoutStrategy<unknown> = {
    name: 'custom',
    initialState: (items) =>
      Object.fromEntries(
        items.map((item) => [
          item.id,
          item.natural?.w ?? item.placement?.x ?? item.hints?.preferredSize?.w ?? 0,
        ]),
      ),
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: {
      keys: ['floating'],
      place: () => ({ placement: { floating: true } }),
      release({ id, state }) {
        expect(this.keys).toEqual(['floating']);
        const { [id]: _departing, ...next } = state as Record<string, unknown>;
        return next;
      },
    },
  };

  it('seeds a fresh release from measurement', () => {
    const s = makeStore('custom');
    s.moveNode(a, ROOT);
    s.moveNode(b, ROOT);
    s.setHints(b, { sizing: { w: 'content' }, preferredSize: { w: 60, h: 40 } });
    const host = new ContainerHost(s, ROOT, new Map([['custom', custom]]));
    host.setNaturalSize(b, { w: 200, h: 40 });
    expect(s.getContainerState(ROOT)).toBeUndefined();
    dockNode(s, a, STACK, { from: custom });

    expect(s.getContainerState(ROOT)).toEqual({ [STACK]: 0, [b]: 200 });
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    host.destroy();
  });

  it('seeds a release from the host that draws the container, as a float into it does', () => {
    const kept: LayoutStrategy<unknown> = {
      ...custom,
      float: { ...custom.float!, place: ({ state }) => ({ placement: {}, state }) },
    };
    const registry = new Map([['custom', kept]]);
    const seeded = [STACK, null].map((docksTo) => {
      const s = makeStore('custom');
      s.moveNode(b, ROOT);
      if (docksTo) s.moveNode(a, ROOT);
      s.setHints(b, { sizing: { w: 'content' }, preferredSize: { w: 60, h: 40 } });
      const drawing = new ContainerHost(s, ROOT, registry);
      drawing.setNaturalSize(b, { w: 210, h: 40 });
      drawing.setViewport({ w: 600, h: 400 });
      const undrawn = new ContainerHost(s, ROOT, registry);
      undrawn.setNaturalSize(b, { w: 55, h: 40 });
      if (docksTo) dockNode(s, a, docksTo, { from: kept });
      else floatNode(s, kept, a, ROOT, { at: { x: 0, y: 0 } });
      const state = s.getContainerState(ROOT) as Record<string, number>;
      drawing.destroy();
      undrawn.destroy();
      return state[b];
    });
    expect(seeded).toEqual([210, 210]);
  });

  it.each([
    ['dockNode', 'placement'],
    ['dockNode', 'measurement'],
    ['floatNode', 'placement'],
    ['floatNode', 'measurement'],
  ] as const)('seeds a %s release before an observer changes a resident %s', (action, change) => {
    const s = makeStore('custom');
    const destination = id('destination');
    s.registerNode(
      createNode({ id: destination, container: { strategyId: 'desktop', config: {} } }),
    );
    s.moveNode(a, ROOT);
    s.moveNode(b, ROOT);
    s.setHints(b, { sizing: { w: 'content' }, preferredSize: { w: 60, h: 40 } });
    const host = new ContainerHost(s, ROOT, new Map([['custom', custom]]));
    const set = (value: number) => {
      if (change === 'placement') s.patchPlacement(b, { x: value });
      else host.setNaturalSize(b, { w: value, h: 40 });
    };
    set(100);
    s.events.on('transaction.begin', ({ label }) => {
      if (label === action) set(200);
    });

    if (action === 'dockNode') dockNode(s, a, STACK, { from: custom });
    else floatNode(s, desktop as never, a, destination, { at: { x: 0, y: 0 }, from: custom });

    expect(s.truth.getParent(a)?.id).toBe(action === 'dockNode' ? STACK : destination);
    expect(s.getContainerState(ROOT)).toEqual({ [STACK]: 0, [b]: 100 });
    expect(change === 'placement' ? s.getPlacement(b).x : naturalSizeFromHosts(s, ROOT, b)?.w).toBe(
      200,
    );
    host.destroy();
  });

  it('uses the destination host’s measured natural size during imperative float', () => {
    const s = makeStore('custom');
    s.setHints(STACK, { sizing: { w: 'content' } });
    const strategy: LayoutStrategy<unknown> = {
      ...custom,
      float: {
        keys: ['x'],
        place({ state }) {
          return { placement: { x: (state as Record<string, number>)[STACK] } };
        },
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    host.setNaturalSize(STACK, { w: 210, h: 40 });

    floatNode(s, strategy, a, ROOT, { at: { x: 0, y: 0 } });

    expect(s.getPlacement(a).x).toBe(210);
    host.destroy();
  });

  it('keeps a preferred size an observer sets after a float, through the next dock', () => {
    const s = makeStore('desktop');
    const prior = { w: 120, h: 80 };
    const preferred = { w: 180, h: 90 };
    const floated = { w: 300, h: 200 };
    s.setHints(a, { preferredSize: prior });
    const off = s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing') {
        s.setHints(a, { preferredSize: preferred });
      }
    });

    floatNode(s, desktop as never, a, ROOT, { at: { x: 0, y: 0 }, size: floated });

    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(preferred);
    expect(s.getPlacement(a).sizeRecord).toMatchObject({ prior, wrote: floated });
    off();
    dockNode(s, a, STACK, { from: desktop as never });
    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(preferred);
  });

  it.each([undefined, { w: 240, h: 160 }])(
    'keeps a size an observer writes after a float, through the next dock (initial size: %j)',
    (initial) => {
      const s = makeStore('desktop');
      const resized = { w: 320, h: 200 };
      if (initial) s.patchPlacement(a, { size: initial });
      const off = s.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === a && machine === 'transit' && to === 'releasing')
          s.patchPlacement(a, { size: resized });
      });
      const size = { w: 280, h: 180 };

      floatNode(s, desktop as never, a, ROOT, { at: { x: 0, y: 0 }, size });

      expect(s.getPlacement(a).size).toEqual(resized);
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(size);
      off();
      dockNode(s, a, STACK, { from: desktop as never });
      expect(s.getPlacement(a)).toEqual({ size: resized });
      expect(s.truth.getNode(a)?.hints?.preferredSize).toBeUndefined();
    },
  );

  it('finishes a same-parent float before a reorder listener moves the pane away', () => {
    const s = makeStore();
    const size = { w: 300, h: 200 };
    s.moveNode(a, ROOT, 0);
    const seen: unknown[] = [];
    s.events.on('node.reordered', ({ id }) => {
      if (id !== a) return;
      seen.push(s.getContainerState(ROOT), s.truth.getNode(a)?.hints?.preferredSize);
      s.moveNode(a, STACK);
    });

    floatNode(s, floating as never, a, ROOT, { at: { x: 100, y: 20 }, size });

    expect(seen).toMatchObject([{ at: { [a]: { x: 100, y: 20 } } }, size]);
    expect(s.truth.getParent(a)?.id).toBe(STACK);
    expect(s.getContainerView(ROOT)?.childOrder).toEqual([STACK]);
  });

  it('floats onto the shown page before a listener lowers the page count', () => {
    const s = makeStore('page(desktop)');
    const strategy = pageStrategy(desktop);
    s.updateContainerConfig(ROOT, { pages: 3 });
    s.setContainerState(ROOT, { page: 2, inner: undefined });
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing') {
        s.updateContainerConfig(ROOT, { pages: 1 });
      }
    });

    floatNode(s, strategy, a, ROOT, { at: { x: 100, y: 20 } });

    expect(s.getPlacement(a).page).toBe(2);
    expect(s.getContainerView(ROOT)?.config).toMatchObject({ pages: 1 });
  });

  it('leaves the new host registered when an old cleanup is reused', () => {
    const s = makeStore();
    const host = (w: number) => ({
      registry: new Map(),
      viewport: () => null,
      natural: () => new Map([[a, { w, h: 30 }]]),
      drag: () => undefined,
      pointer: () => undefined,
      placements: () => undefined,
    });
    const off = registerFloatHost(s, ROOT, host(60));
    off();
    const remove = registerFloatHost(s, ROOT, host(200));
    off();
    expect(naturalSizeFromHosts(s, ROOT, a)).toEqual({ w: 200, h: 30 });
    remove();
  });

  it.each(['float', 'dock'] as const)(
    'finishes a %s before a strategy round trip clears the container state',
    (kind) => {
      const s = makeStore();
      if (kind === 'dock') floatNode(s, floating as never, a, ROOT, { at: { x: 100, y: 20 } });
      s.events.on('transaction.begin', ({ label }) => {
        if (label !== (kind === 'dock' ? 'dockNode' : 'floatNode')) return;
        s.setStrategy(ROOT, 'strip');
        s.setStrategy(ROOT, 'floating-strip');
      });

      if (kind === 'dock') dockNode(s, a, STACK, { from: floating as never });
      else floatNode(s, floating as never, a, ROOT, { at: { x: 100, y: 20 } });

      expect(s.truth.getParent(a)?.id).toBe(kind === 'dock' ? STACK : ROOT);
      expect(s.getPlacement(a)).toEqual(kind === 'dock' ? {} : { floating: true });
      expect(s.getContainerState(ROOT)).toBeUndefined();
    },
  );

  it.each(['releasing', 'claiming'] as const)(
    'can still dock at its former sizes after a %s observer drops the floating strategy',
    (phase) => {
      const s = makeStore();
      s.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === a && machine === 'transit' && to === phase) s.setStrategy(ROOT, 'strip');
      });

      const hints = { w: 100, h: 90 };
      const fixed = { w: 240, h: 160 };
      const size = { w: 300, h: 200 };
      s.setHints(a, { preferredSize: hints });
      s.patchPlacement(a, { size: fixed });
      floatNode(s, floating as never, a, ROOT, { at: { x: 100, y: 20 }, size });
      expect(s.truth.getParent(a)?.id).toBe(ROOT);
      expect(s.truth.getNode(a)?.membership?.transit.state).toBe('idle');
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(size);
      expect(s.truth.getNode(ROOT)?.container?.strategyId).toBe('strip');
      expect(s.getContainerState(ROOT)).toBeUndefined();

      dockNode(s, a, STACK, { from: floating as never });
      expect(s.getPlacement(a)).toEqual({ size: fixed });
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual(hints);
    },
  );

  it.each(['releasing', 'claiming'] as const)(
    'keeps destination state edited during %s',
    (phase) => {
      const s = makeStore();
      floatNode(s, floating as never, b, ROOT, { at: { x: 10, y: 20 } });
      s.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id !== a || machine !== 'transit' || to !== phase) return;
        const state = s.getContainerState(ROOT) as FloatingState;
        s.setContainerState(ROOT, {
          ...state,
          at: { ...state.at, [b]: { x: 400, y: 25, anchor: null } },
        });
      });

      floatNode(s, floating as never, a, ROOT, { at: { x: 100, y: 20 } });

      expect(s.getContainerState(ROOT)).toMatchObject({
        at: { [a]: { x: 100, y: 20 }, [b]: { x: 400, y: 25 } },
      });
    },
  );

  it('floats below the top bar as it was before a listener resizes it', () => {
    const s = makeStore('page(desktop)');
    const strategy = pageStrategy(desktop);
    s.updateContainerConfig(ROOT, { pages: 3, bar: 20, barSide: 'top' });
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing') {
        s.updateContainerConfig(ROOT, { bar: 40 });
      }
    });

    floatNode(s, strategy, a, ROOT, { at: { x: 100, y: 75 }, container: { w: 500, h: 400 } });

    expect(s.getPlacement(a)).toMatchObject({ x: 100, y: 55 });
    expect(s.getContainerView(ROOT)?.config).toMatchObject({ bar: 40 });
  });

  it('keeps a destination state edit triggered by writing the floated pane’s hints', () => {
    const s = makeStore();
    floatNode(s, floating as never, b, ROOT, { at: { x: 10, y: 20 } });
    s.events.on('node.hintsChanged', ({ id }) => {
      if (id !== a) return;
      const state = s.getContainerState(ROOT) as FloatingState;
      s.setContainerState(ROOT, {
        ...state,
        at: { ...state.at, [b]: { x: 400, y: 25, anchor: null } },
      });
    });

    floatNode(s, floating as never, a, ROOT, {
      at: { x: 100, y: 20 },
      size: { w: 300, h: 200 },
    });

    expect(s.getContainerState(ROOT)).toMatchObject({
      at: { [a]: { x: 100, y: 20 }, [b]: { x: 400, y: 25 } },
    });
  });

  it('normalizes non-record options for float placement and its initial state', () => {
    const s = makeStore('custom');
    const seen: unknown[] = [];
    s.updateContainerConfig(ROOT, [12]);
    const strategy: LayoutStrategy<unknown> = {
      ...custom,
      initialState(_items, options) {
        seen.push(options);
        return {};
      },
      float: {
        keys: ['x'],
        place({ options }) {
          seen.push(options);
          return { placement: { x: 12 } };
        },
      },
    };

    floatNode(s, strategy, a, ROOT, { at: { x: 0, y: 0 } });

    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen).toEqual(seen.map(() => ({})));
  });

  it('keeps a position set by a claiming observer during docking', () => {
    const s = makeStore('desktop');
    floatNode(s, desktop as never, a, ROOT, { at: { x: 5, y: 10 } });
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'claiming') {
        s.patchPlacement(a, { x: 30, y: 45 });
      }
    });

    dockNode(s, a, STACK, { from: desktop as never });

    expect(s.getPlacement(a)).toEqual({ x: 30, y: 45 });
  });

  it('makes the supplied size visible to the destination land hook', () => {
    const s = makeStore('custom');
    const size = { w: 300, h: 200 };
    s.setHints(a, { preferredSize: { w: 100, h: 90 } });
    const seen: unknown[] = [];
    const strategy: LayoutStrategy<unknown> = {
      ...custom,
      land({ store, ids, state }) {
        seen.push(store.truth.getNode(ids[0] as NodeId)?.hints?.preferredSize);
        return state;
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    floatNode(s, strategy, a, ROOT, { at: { x: 0, y: 0 }, size });
    expect(seen).toEqual([size]);
    host.destroy();
  });

  it.each(['desktop', 'floating-strip'] as const)(
    'preserves a same-parent %s position on dock',
    (mode) => {
      const s = makeStore(mode);
      const strategy = lookup(mode);
      floatNode(s, strategy, a, ROOT, { at: { x: 80, y: 50 }, size: { w: 140, h: 70 } });
      const placement = s.getPlacement(a);
      const state = s.getContainerState(ROOT);
      dockNode(s, a, ROOT, { at: 0, from: strategy });

      expect(s.getContainerView(ROOT)?.childOrder[0]).toBe(a);
      expect(s.getPlacement(a)).toEqual(placement);
      expect(s.getContainerState(ROOT)).toBe(state);
      expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 140, h: 70 });
    },
  );

  it('restores both former sizes before a releasing observer clears the record', () => {
    const s = makeStore('desktop');
    const floated = { w: 300, h: 200 };
    s.setHints(a, { preferredSize: { w: 120, h: 80 } });
    s.patchPlacement(a, { size: { w: 100 } });
    floatNode(s, desktop as never, a, ROOT, { at: { x: 0, y: 0 }, size: floated });
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing') {
        s.patchPlacement(a, { sizeRecord: undefined });
      }
    });

    dockNode(s, a, STACK, { from: desktop as never });

    expect(s.truth.getNode(a)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
    expect(s.getPlacement(a)).toEqual({ size: { w: 100 } });
  });

  it('keeps a size set by a releasing observer during docking', () => {
    const s = makeStore('desktop');
    const resized = { w: 320, h: 200 };
    s.patchPlacement(a, { size: { w: 240, h: 160 } });
    floatNode(s, desktop as never, a, ROOT, { at: { x: 0, y: 0 }, size: { w: 300, h: 180 } });
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === a && machine === 'transit' && to === 'releasing')
        s.patchPlacement(a, { size: resized });
    });
    dockNode(s, a, STACK, { from: desktop as never });
    expect(s.getPlacement(a)).toEqual({ size: resized });
  });
});

describe('floating replacement metadata', () => {
  const a = id('a');
  const b = id('b');

  it.each([
    'plain',
    'registration observer',
    'unmeasured host',
    'headless reposition',
    'no placement key',
    'hidden pane',
    'depart without release',
  ] as const)('places a new indexed slot with %s', (mode) => {
    type Point = { x: number; y: number };
    type Slots = Record<string, Point>;
    const s = makeStore('custom');
    const held = id('a');
    const wrapper = id('wrapper');
    const stateOnly = mode === 'no placement key' || mode === 'hidden pane';
    const forget = (id: string, state: Slots) => {
      if (!(id in state)) return state;
      const { [id]: _departing, ...next } = state;
      return next;
    };
    const strategy: LayoutStrategy<Slots> = {
      ...(mode === 'depart without release' ? { depart: forget } : {}),
      name: 'custom',
      initialState: () => ({}),
      layout: ({ items, state }) => ({
        placements: new Map(
          items.flatMap(({ id, placement }) => {
            const at = state[String(stateOnly ? id : placement?.slot)];
            return at ? [[id, { ...at, w: 100, h: 80, z: 0 }]] : [];
          }),
        ),
        affordances: [],
      }),
      float: {
        keys: ['slot'],
        place({ id, at: { x, y }, state, size, incumbent }) {
          if (id === wrapper) {
            expect(size).toEqual({ w: 100, h: 80 });
            expect(incumbent?.id).toBe(held);
          }
          return {
            placement: stateOnly ? {} : { slot: id },
            state: { ...state, [id]: { x, y } },
          };
        },
        ...(mode === 'depart without release'
          ? {}
          : { release: ({ id, state }) => forget(id, state) }),
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy as never]]));
    host.setViewport({ w: 700, h: 500 });
    const container = { w: 700, h: 500 };
    floatNode(s, strategy as never, held, ROOT, { at: { x: 130, y: 20 }, container });
    if (mode === 'headless reposition') {
      host.destroy();
      floatNode(s, strategy as never, held, ROOT, { at: { x: 120, y: 35 } });
    }
    const unmeasured =
      mode === 'unmeasured host'
        ? new ContainerHost(s, ROOT, new Map([['custom', strategy as never]]))
        : undefined;
    if (mode === 'registration observer') {
      s.events.on('node.registered', ({ id }) => {
        if (id === wrapper) s.setContainerState(ROOT, { [wrapper]: { x: 160, y: 25 } });
      });
    }

    if (mode === 'hidden pane') s.hideNode(held);
    s.stackNodes(id('b'), held, { id: wrapper });

    const point =
      mode === 'registration observer'
        ? { x: 160, y: 25 }
        : mode === 'headless reposition'
          ? { x: 120, y: 35 }
          : { x: 130, y: 20 };
    expect(s.getPlacement(wrapper).slot).toBe(stateOnly ? undefined : wrapper);
    expect(s.getContainerState(ROOT)).toEqual({ [wrapper]: point });
    if (mode !== 'headless reposition') {
      expect(host.layout().placements.get(wrapper)).toMatchObject(point);
      host.destroy();
    }
    unmeasured?.destroy();
  });

  it('keeps the position and natural size of an implicit desktop window when stacking', () => {
    const s = makeStore('desktop');
    const wrapper = id('wrapper');
    const natural = { w: 200, h: 100 };
    s.updateContainerConfig(ROOT, { cascade: 30 });
    s.moveNode(a, ROOT);
    s.moveNode(b, ROOT);
    s.setHints(a, { preferredSize: { w: 110, h: 70 } });
    s.setHints(b, { sizing: { w: 'content', h: 'content' } });
    const host = new ContainerHost(s, ROOT, new Map([['desktop', desktop as never]]));
    host.setViewport({ w: 700, h: 500 });
    host.setNaturalSize(b, natural);
    const previous = host.layout().placements.get(b);
    expect(previous?.x).toBeGreaterThan(0);

    s.stackNodes(a, b, { id: wrapper });

    expect(s.truth.getNode(wrapper)?.hints?.preferredSize).toEqual(natural);
    expect(host.layout().placements.get(wrapper)).toMatchObject({
      x: previous?.x,
      y: previous?.y,
      ...natural,
    });
    host.destroy();
  });

  it('keeps measured wrapper sizing when an implicit float needs no state replacement', () => {
    const s = makeStore('custom');
    const wrapper = id('wrapper');
    const natural = { w: 240, h: 160 };
    s.moveNode(a, ROOT);
    s.setHints(a, { sizing: { w: 'content', h: 'content' }, preferredSize: { w: 100, h: 80 } });
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: { keys: [], place: () => ({ placement: {} }) },
      renameChild: () => ({}),
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    host.setViewport({ w: 700, h: 500 });
    host.setNaturalSize(a, natural);

    s.stackNodes(b, a, { id: wrapper });

    expect(s.truth.getNode(wrapper)?.hints?.preferredSize).toEqual(natural);
    host.destroy();
  });

  it('lets a registration observer reset the float positions once a wrapper has its slot', () => {
    const s = makeStore();
    const held = a;
    const other = id('other');
    const wrapper = id('wrapper');
    s.registerNode(createNode({ id: other, parentId: ROOT }));
    s.showNode(other);
    floatNode(s, floating as never, held, ROOT, { at: { x: 130, y: 20 } });
    floatNode(s, floating as never, other, ROOT, { at: { x: 260, y: 55 } });
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setContainerState(ROOT, undefined);
    });

    s.stackNodes(b, held, { id: wrapper });

    expect(s.getContainerState(ROOT)).toBeUndefined();
    expect(containerStateFor(s.truth, ROOT, floating as never)).toHaveProperty(['at', other], {
      x: 0,
      y: 0,
      anchor: 'bottom-left',
    });
    expect(s.truth.getParent(held)?.id).toBe(wrapper);
  });

  it('uses a positive preferred width when the wrapped desktop content measures zero', () => {
    const s = makeStore('desktop');
    const wrapper = id('wrapper');
    const host = new ContainerHost(s, ROOT, new Map([['desktop', desktop as never]]));
    host.setViewport({ w: 700, h: 500 });
    s.setHints(a, { sizing: { w: 'content', h: 'content' }, preferredSize: { w: 120, h: 80 } });
    floatNode(s, desktop as never, a, ROOT, { at: { x: 30, y: 20 } });
    host.setNaturalSize(a, { w: 0, h: 80 });

    s.stackNodes(b, a, { id: wrapper });

    expect(s.truth.getNode(wrapper)?.hints?.preferredSize).toEqual({ w: 120, h: 80 });
    expect(host.layout().placements.get(wrapper)).toMatchObject({ w: 120, h: 80 });
    host.destroy();
  });

  it('preserves an explicit null reset when registering a float wrapper', () => {
    const s = makeStore('custom');
    const wrapper = id('wrapper');
    const strategy: LayoutStrategy<Record<string, boolean> | null> = {
      name: 'custom',
      initialState: () => ({}),
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: [],
        place: ({ id }) => ({ placement: {}, state: { [id]: true } }),
      },
      renameChild: ({ to, state }) => (state === null ? {} : { state: { ...state, [to]: true } }),
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy as never]]));
    floatNode(s, strategy as never, a, ROOT, { at: { x: 30, y: 20 } });
    s.events.on('node.registered', ({ id }) => {
      if (id === wrapper) s.setContainerState(ROOT, null);
    });

    s.stackNodes(b, a, { id: wrapper });

    expect(s.getContainerState(ROOT)).toBeNull();
    host.destroy();
  });

  it('keeps a sized tear bigger than its measured wrapper content and restores docking hints', () => {
    const s = makeStore();
    const held = id('a');
    const wrapper = id('wrapper');
    const preferred = { w: 110, h: 65 };
    const size = { w: 500, h: 320 };
    s.setHints(held, { preferredSize: preferred, sizing: { w: 'content', h: 'content' } });
    const host = new ContainerHost(s, ROOT, new Map([['floating-strip', floating as never]]));
    host.setViewport({ w: 700, h: 500 });
    floatNode(s, floating as never, held, ROOT, { at: { x: 30, y: 20 }, size });
    s.stackNodes(id('b'), held, { id: wrapper });
    host.setNaturalSize(wrapper, { w: 250, h: 140 });

    expect(host.layout().placements.get(wrapper)).toMatchObject(size);
    dockNode(s, wrapper, STACK, { from: floating as never });
    expect(s.truth.getNode(wrapper)?.hints?.preferredSize).toEqual(preferred);
    host.destroy();
  });
});

describe('Honor resize locks for explicit tear sizes', () => {
  const a = id('a');
  const at = { x: 30, y: 40 };
  const size = { w: 300, h: 200 };

  it('checks the resize lock for a tear size without fixed placement', () => {
    const s = makeStore('desktop');
    s.setHints(a, { preferredSize: { w: 100, h: 80 } });
    s.setLock(a, { resize: true });
    expect(() => floatNode(s, desktop as never, a, ROOT, { at, size })).toThrow(LockedError);
    expect(s.getParent(a)?.id).toBe(STACK);
  });
});

describe('Use available measurements for floating placement', () => {
  const a = id('a');
  const container = { w: 800, h: 600 };
  const at = { x: 30, y: 40 };
  const size = { w: 300, h: 200 };

  it('falls back to caller measurements for unmeasured float residents', () => {
    const s = makeStore('custom');
    s.setHints(STACK, { sizing: { w: 'content' } });
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x'],
        place({ items }) {
          return { placement: { x: items?.find(({ id }) => id === STACK)?.natural?.w } };
        },
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    floatNode(s, strategy, a, ROOT, { at, container, naturalSizeOf: () => size });
    expect(s.getPlacement(a).x).toBe(size.w);
    host.destroy();
  });

  it('uses a matching headless viewport while the host is unmeasured', () => {
    const s = makeStore('custom');
    const strategy: LayoutStrategy<unknown> = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['x'],
        place({ container }) {
          return { placement: { x: container?.w } };
        },
      },
    };
    runStrategyForContainer(s, ROOT, container, strategy, undefined);
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    floatNode(s, strategy, a, ROOT, { at });
    expect(s.getPlacement(a).x).toBe(container.w);
    host.destroy();
  });
});

describe('Resolve floating wrap through the active layout strategy', () => {
  const a = id('a');
  const b = id('b');
  const wrapper = id('wrapper');
  const container = { w: 800, h: 600 };
  const at = { x: 30, y: 40 };

  it.each(['desktop', 'strip'])('wraps using the active %s layout', (active) => {
    const s = makeStore('desktop');
    s.moveNode(a, ROOT);
    s.patchPlacement(a, at);
    const older =
      active === 'strip'
        ? new ContainerHost(s, ROOT, new Map([['desktop', desktop as never]]))
        : undefined;
    older?.setViewport(container);
    const newer =
      active === 'strip'
        ? new ContainerHost(s, ROOT, new Map([['desktop', stripStrategy as never]]))
        : undefined;
    newer?.setViewport(container);
    s.stackNodes(b, a, { id: wrapper });
    expect(s.getPlacement(a).x).toBe(active === 'strip' ? at.x : undefined);
    newer?.destroy();
    older?.destroy();
  });
});

describe('Restore pane sizes when refloating and docking', () => {
  const a = id('a');
  const container = { w: 800, h: 600 };
  const at = { x: 30, y: 40 };
  const size = { w: 300, h: 200 };

  it('restores the original size after an unsized refloat writes a strategy size', () => {
    const s = makeStore('custom');
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size } }) },
    };
    const prior = { w: 120, h: 90 };
    s.patchPlacement(a, { size: prior });
    floatNode(s, strategy as never, a, ROOT, { at, size });
    floatNode(s, strategy as never, a, ROOT, { at });
    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a)).toEqual({ size: prior });
  });

  it('restores the survivor size after promoting it into a floated slot', () => {
    const s = makeStore('custom');
    const strategy = {
      ...desktop,
      float: { keys: ['size'], place: () => ({ placement: { size } }) },
    };
    const group = id('group');
    const b = id('b');
    s.registerNode(
      createNode({
        id: group,
        parentId: ROOT,
        container: { strategyId: 'custom', config: {}, autoUnsplit: true },
      }),
    );
    s.showNode(group);
    s.moveNode(a, group);
    s.moveNode(b, group);
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy as never]]));
    host.setViewport(container);
    const prior = { w: 120, h: 90 };
    s.patchPlacement(a, { size: prior });
    floatNode(s, strategy as never, a, group, { at, size });
    floatNode(s, strategy as never, a, group, { at });
    floatNode(s, strategy as never, group, ROOT, { at, size });
    s.unregisterNode(b);
    expect(s.truth.getParent(a)?.id).toBe(ROOT);
    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a)).toEqual({ size: prior });
    host.destroy();
  });

  it.each(['refloat', 'dock'])(
    'restores the size when a zoomed window leaves zoom by %s',
    (action) => {
      const s = makeStore('desktop');
      const prior = { w: 120, h: 90 };
      s.patchPlacement(a, { size: prior });
      floatNode(s, desktop as never, a, ROOT, { at, size });
      const proposals = dispatchControl(
        s,
        'desktop:zoom:a',
        () => ({ ...at, ...size, z: 0 }),
        container,
      );
      expect(proposals).toHaveLength(1);
      s.patchPlacement(a, proposals![0]!.patch);
      if (action === 'dock') {
        dockNode(s, a, STACK, { from: desktop as never });
        expect(s.getPlacement(a)).toEqual({ size: prior });
      } else {
        floatNode(s, desktop as never, a, ROOT, { at: { x: 50, y: 60 } });
        expect(s.getPlacement(a)).toMatchObject({ x: 50, y: 60 });
        expect(s.getPlacement(a).size).toBeUndefined();
        expect(s.getPlacement(a).zoomRecord).toBeUndefined();
      }
    },
  );
});

describe('Carry the resized extent into floating wrappers', () => {
  const a = id('a');
  const b = id('b');
  const wrapper = id('wrapper');
  const at = { x: 30, y: 40 };
  const size = { w: 300, h: 200 };

  it('uses the latest fixed size as the automatic size of a float wrapper', () => {
    const s = makeStore('desktop');
    const resized = { w: 500, h: 300 };
    floatNode(s, desktop as never, a, ROOT, { at, size });
    s.patchPlacement(a, { size: resized });
    s.stackNodes(b, a, { id: wrapper });
    s.patchPlacement(wrapper, { size: undefined });
    expect(s.truth.getNode(wrapper)?.hints?.preferredSize).toEqual(resized);
  });
});
