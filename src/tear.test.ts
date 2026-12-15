import { describe, expect, it } from 'vitest';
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
  stackStrategy,
  stripStrategy,
} from './index.js';
import { containerStateFor, dockNode, floatAncestor, floatNode } from './tear.js';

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
function makeStore(rootStrategy = 'floating-strip'): Store {
  const s = new Store();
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
    expect(containerStateFor(s, ROOT, strategy)).toEqual(inLayout);
    host.destroy();
  });
});

describe('floatNode', () => {
  it('leaves hints, placement and float state untouched when a move listener tries to float', () => {
    const s = makeStore();
    const a = id('a');
    const b = id('b');
    const preferred = { w: 75, h: 45 };
    s.setHints(b, { preferredSize: preferred });
    s.patchPlacement(b, { custom: 'keep' });
    const placement = s.getPlacement(b);
    let refused: unknown;
    s.events.on('node.moved', ({ id }) => {
      if (id !== a) return;
      try {
        floatNode(s, floating as never, b, ROOT, {
          at: { x: 40, y: 50 },
          size: { w: 120, h: 90 },
        });
      } catch (error) {
        refused = error;
      }
    });
    s.moveNode(a, ROOT);
    expect(refused).toMatchObject({ code: 'structural-reentrancy' });
    expect(s.getParent(b)?.id).toBe(STACK);
    expect(s.getNodeTruth(b)?.hints?.preferredSize).toEqual(preferred);
    expect(s.getPlacement(b)).toEqual(placement);
    expect(s.getContainerState(ROOT)).toBeUndefined();
  });

  it('preserves caller-owned sizeRecord through floating and docking with a preferred size', () => {
    const s = makeStore();
    const a = id('a');
    const sizeRecord = { unit: 'px' };
    const prior = { w: 80, h: 40 };
    const size = { w: 140, h: 120 };
    s.setHints(a, { preferredSize: prior });
    s.patchPlacement(a, { sizeRecord, size: { w: 80 } });
    floatNode(s, floating as never, a, ROOT, { at: { x: 10, y: 12 }, size });
    expect(s.getPlacement(a).sizeRecord).toEqual(sizeRecord);
    expect(s.getNodeTruth(a)?.hints?.preferredSize).toEqual(size);

    dockNode(s, a, STACK, { from: floating as never });
    expect(s.getPlacement(a)).toEqual({ sizeRecord, size: { w: 80 } });
    expect(s.getNodeTruth(a)?.hints?.preferredSize).toEqual(prior);
  });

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
      if (id === a) moved.push(s.getNodeTruth(a)?.membership);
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
    expect(s.getNodeTruth(a)?.hints?.preferredSize).toEqual({ w: 75, h: 55 });
    expect(s.getParent(a)?.id).toBe(STACK);
    expect(count()).toBe(0);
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
      containerStateFor(s, ROOT, strategy as never),
      undefined,
      natural,
    );
    expect(s.getPlacement(a).size).toBeUndefined();
    expect(result.placements.get(a)).toMatchObject({ w: 500, h: 320 });

    dockNode(s, a, STACK, { from: strategy as never });
    expect(s.getPlacement(a).size).toEqual({ w: 240, h: 160 });
    expect(s.getNodeTruth(a)?.hints?.preferredSize).toEqual({ w: 180, h: 120 });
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

  it('rechecks a lock written by transaction.begin before changing the floating pane', () => {
    const store = makeStore();
    const pane = id('a');
    store.patchPlacement(pane, { size: { w: 180, h: 120 } });
    const before = store.getPlacement(pane);
    store.events.on('transaction.begin', () => store.setLock(ROOT, { accept: true }));
    expect(() =>
      floatNode(store, floating as never, pane, ROOT, {
        at: { x: 5, y: 10 },
        size: { w: 200, h: 150 },
      }),
    ).toThrow(LockedError);
    expect(store.getParent(pane)?.id).toBe(STACK);
    expect(store.getPlacement(pane)).toEqual(before);
    expect(store.getNode(pane)?.hints?.preferredSize).toBeUndefined();
    expect(store.getContainerState(ROOT)).toBeUndefined();
  });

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
    expect(s.getNodeTruth(a)?.hints?.preferredSize).toEqual({ w: 100, h: 80 });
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

  it('rechecks dock cleanup before moving when a transaction listener adds a resize lock', () => {
    const s = makeStore('desktop');
    const a = id('a');
    s.patchPlacement(a, { size: { w: 90 } });
    floatNode(s, desktop as never, a, ROOT, { at: { x: 10, y: 20 }, size: { w: 200, h: 140 } });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockNode') s.setLock(a, { resize: true });
    });
    expect(() => dockNode(s, a, STACK, { from: desktop as never })).toThrow(LockedError);
    expect(s.getParent(a)?.id).toBe(ROOT);
    expect(s.getPlacement(a)).toMatchObject({ x: 10, y: 20, sizeRecord: expect.anything() });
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
          observations.push(ids, s.getPlacement(a), s.getNodeTruth(a)?.hints?.preferredSize);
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
