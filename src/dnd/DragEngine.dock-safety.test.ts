import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  floatingStrategy,
  type NodeId,
  Store,
  stackStrategy,
  stripStrategy,
} from '../index.js';
import type { AnyLayoutStrategy } from '../layout-types.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { effectiveStackActive } from '../store/fallback.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { DragEngine } from './DragEngine/index.js';
import type { DropIntent } from './dropIntent.js';

const desktopId = asNodeId('desktop');
const stackId = asNodeId('stack');
const pane = asNodeId('pane');
const first = asNodeId('first');
const second = asNodeId('second');
const bounds = { x: 0, y: 0, z: 0, w: 200, h: 200 };

function setup(intent: 'insert' | 'stack') {
  const store = new Store();
  const desktop = desktopStrategy();
  store.registerNode(
    createNode({ id: desktopId, container: { strategyId: 'desktop', config: {} } }),
  );
  store.registerNode(
    createNode({ id: stackId, container: { strategyId: 'stack', config: { tear: 'float' } } }),
  );
  store.registerNode(createNode({ id: pane, parentId: desktopId, placement: { x: 12, y: 34 } }));
  for (const id of [first, second]) {
    store.registerNode(createNode({ id, parentId: stackId }));
    store.showNode(id);
  }
  store.showNode(pane);
  store.setActiveChild(stackId, first);
  const engine = new DragEngine(store, {
    getStrategy: (id) =>
      id === 'desktop' ? (desktop as never) : id === 'stack' ? (stackStrategy as never) : undefined,
  });
  engine.addDropTarget(stackId, {
    bounds: () => bounds,
    getDropIntent: () =>
      intent === 'stack' ? { kind: 'stack', ontoId: first } : { kind: 'insert', index: 0 },
  });
  return { engine, store };
}

function startDock(engine: DragEngine, store: Store) {
  // The desktop refuses a window with no size of its own.
  store.setHints(pane, { preferredSize: { w: 100, h: 50 } });
  expect(engine.tryBegin(pane)).toBe(true);
  engine.updateHoverByPoint(100, 100);
  expect(engine.state()?.hover).toMatchObject({ targetId: stackId, accepted: true });
}

describe('DragEngine — dock and controlled release', () => {
  it.each(['store', 'drag'] as const)(
    'docks a floating child in its current stack by %s',
    (entry) => {
      const store = new Store();
      const strategy = floatingStrategy(stackStrategy);
      store.registerNode(
        createNode({
          id: stackId,
          container: { strategyId: 'float-stack', config: { tear: 'float' } },
        }),
      );
      store.registerNode(createNode({ id: first, parentId: stackId }));
      store.registerNode(
        createNode({ id: pane, parentId: stackId, placement: { floating: true } }),
      );
      for (const id of [stackId, first, pane]) store.showNode(id);
      runStrategyForContainer(store, stackId, bounds, strategy, strategy.initialState([]));

      if (entry === 'store') store.stackNodes(pane, first, { id: asNodeId('unused') });
      else {
        const engine = new DragEngine(store, { getStrategy: () => strategy as never });
        engine.addDropTarget(stackId, {
          bounds: () => bounds,
          getDropIntent: () => ({ kind: 'stack', ontoId: first }),
        });
        startDock(engine, store);
        engine.drop();
      }
      expect(store.truth.getParent(pane)?.id).toBe(stackId);
      expect(store.getPlacement(pane).floating).toBeUndefined();
      expect(store.getContainerView(stackId)?.childOrder).toEqual([first, pane]);
    },
  );

  /** `pane` floats in `desktop` with a position; `stack` is drawn by `strategy` and tears. */
  function layered(strategy: AnyLayoutStrategy, wrap?: object) {
    const store = new Store();
    const desktop = desktopStrategy();
    const strategies: Record<string, unknown> = {
      desktop,
      strip: stripStrategy,
      layered: strategy,
    };
    const drop = wrap ? { drop: { split: true, wrap } } : {};
    const add = (id: NodeId, extra: object) => {
      store.registerNode(createNode({ id, ...extra }));
      store.showNode(id);
    };
    add(desktopId, { container: { strategyId: 'desktop', config: {} } });
    add(stackId, {
      container: wrap
        ? { strategyId: 'strip', config: drop }
        : { strategyId: 'layered', config: { tear: 'float' } },
    });
    add(pane, { parentId: desktopId, placement: { x: 12, y: 34 } });
    add(first, { parentId: stackId, placement: { icon: true } });
    add(second, { parentId: stackId, placement: { icon: true } });
    const engine = new DragEngine(store, { getStrategy: (id) => strategies[id] as never });
    const dropOn = (intent: DropIntent) => {
      engine.addDropTarget(stackId, { bounds: () => bounds, getDropIntent: () => intent });
      startDock(engine, store);
      engine.drop();
    };
    return { store, drop: dropOn };
  }

  const drops: Record<string, DropIntent> = {
    insert: { kind: 'insert', index: 1 },
    stack: { kind: 'stack', ontoId: first },
    split: { kind: 'split', ontoId: first, axis: 'x', edge: 'end' },
  };
  const wrapIn = { strategyId: 'layered', config: { tear: 'float' } };

  it.each(['insert', 'stack', 'split'])(
    'keeps the place of a window %s drops into a desktop',
    (kind) => {
      // The desktop hands its inner stack icons alone, so the window never becomes a tab.
      const strategy = desktopStrategy(stackStrategy);
      const { store, drop } = layered(strategy, kind === 'split' ? wrapIn : undefined);
      drop(drops[kind]!);
      expect(store.truth.getParent(pane)?.container?.strategyId).toBe('layered');
      expect(store.getPlacement(pane)).toMatchObject({ x: 12, y: 34 });
    },
  );

  it.each(['insert', 'stack', 'split'])(
    'docks a window %s drops among tabs that take it',
    (kind) => {
      const strategy = floatingStrategy(stackStrategy);
      const { store, drop } = layered(strategy, kind === 'split' ? wrapIn : undefined);
      drop(drops[kind]!);
      expect(store.truth.getParent(pane)?.container?.strategyId).toBe('layered');
      expect(store.getPlacement(pane)).not.toHaveProperty('x');
    },
  );

  it.each([true, false])(
    'drops a pane on a seam of its own tab strip (floating: %s)',
    (floating) => {
      const { store, drop } = layered(floatingStrategy(stackStrategy));
      store.moveNode(pane, stackId);
      store.patchPlacement(pane, { floating: floating || undefined });
      store.updateContainerConfig(stackId, { activeId: first });
      drop(drops.insert!);
      expect(store.getContainerView(stackId)?.childOrder).toEqual([first, pane, second]);
      expect(store.getPlacement(pane).floating).toBeUndefined();
      // A tab that only moved keeps what its placement held, and the strip its selection.
      expect(store.getPlacement(pane).x).toBe(12);
      expect(store.getContainerView(stackId)?.config).toMatchObject({
        activeId: floating ? pane : first,
      });
    },
  );

  it.each([true, false])('makes a new stack that takes the window as a tab (%s)', (takes) => {
    const strategy = takes ? floatingStrategy(stackStrategy) : desktopStrategy(stackStrategy);
    const store = new Store({ strategies: new Map([['stack', strategy as never]]) });
    for (const [id, placement] of [
      [first, {}],
      [pane, { x: 12, y: 34 }],
    ] as const) {
      const root = asNodeId(`${id}-root`);
      const strategyId = id === pane ? 'desktop' : 'strip';
      store.registerNode(createNode({ id: root, container: { strategyId, config: {} } }));
      store.registerNode(createNode({ id, parentId: root, placement }));
      store.showNode(id);
    }
    const engine = new DragEngine(store, { stackConfig: { tear: 'float' } });
    engine.addDropTarget(asNodeId('first-root'), {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'stack', ontoId: first }),
    });
    engine.tryBegin(pane);
    engine.updateHoverByPoint(100, 100);
    engine.drop();
    expect(store.truth.getParent(pane)?.id).toBe(store.truth.getParent(first)?.id);
    expect(store.getPlacement(pane)).toEqual(takes ? {} : { x: 12, y: 34 });
  });

  it('refreshes a wrap trial when its floating incumbent is measured at a new size', () => {
    const store = new Store();
    const desktop = desktopStrategy();
    const registry = new Map([
      ['desktop', desktop as never],
      ['strip', stripStrategy as never],
    ]);
    store.registerNode(
      createNode({ id: desktopId, container: { strategyId: 'desktop', config: {} } }),
    );
    store.registerNode(createNode({ id: stackId, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: pane, parentId: stackId }));
    store.registerNode(
      createNode({
        id: first,
        parentId: desktopId,
        placement: { x: 10, y: 20 },
        hints: { sizing: { w: 'content', h: 'content' } },
      }),
    );
    for (const id of [desktopId, stackId, pane, first]) store.showNode(id);
    const host = new ContainerHost(store, desktopId, registry);
    host.setViewport(bounds);
    host.setNaturalSize(first, { w: 90, h: 50 });
    const engine = new DragEngine(store, { getStrategy: (id) => registry.get(id) });
    engine.addDropTarget(desktopId, {
      bounds: () => bounds,
      getDropIntent: () => ({ kind: 'split', ontoId: first, axis: 'x', edge: 'start' }),
    });
    expect(engine.tryBegin(pane)).toBe(true);
    engine.updateHoverByPoint(100, 100);
    const wrapper = engine.splitWrapperId;
    expect(wrapper).toBeDefined();
    const read = () => engine.previewOutcome?.reader.getNode(wrapper!)?.hints?.preferredSize;
    expect(read()).toEqual({ w: 90, h: 50 });
    host.setNaturalSize(first, { w: 120, h: 65 });
    expect(read()).toEqual({ w: 120, h: 65 });
    engine.cancel();
    host.destroy();
  });

  it('keeps the selection a move observer made while a pane docked', () => {
    const { engine, store } = setup('stack');
    store.events.on('node.moved', ({ id, toParentId }) => {
      if (id === pane && toParentId === stackId) store.setActiveChild(stackId, second);
    });
    startDock(engine, store);
    engine.drop();

    expect(store.truth.getParent(pane)?.id).toBe(stackId);
    expect(store.getContainerView(stackId)?.config).toMatchObject({ activeId: second });
    expect(store.getPlacement(pane)).not.toHaveProperty('x');
  });

  it('shows the first tab again when a move observer hides the pane that docked', () => {
    const { engine, store } = setup('stack');
    store.events.on('node.moved', ({ id, toParentId }) => {
      if (id === pane && toParentId === stackId) store.hideNode(pane);
    });
    const traces = captureTrace('dnd');
    startDock(engine, store);
    engine.drop();

    expect(store.truth.getNode(pane)?.lifecycle.state).toBe('hidden');
    const stack = store.getContainerView(stackId);
    const visible = (id: NodeId) => store.truth.getNode(id)?.lifecycle.state === 'visible';
    expect(effectiveStackActive(stack?.config, stack?.childOrder ?? [], visible)).toBe(first);
    expect(traces.matching(/drop failed/)).toEqual([]);
  });

  it('docks an insertion before a transaction listener closes the stack', () => {
    const { engine, store } = setup('insert');
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'dockNode') store.updateContainerConfig(stackId, { accepts: false });
    });

    startDock(engine, store);
    engine.drop();

    expect(store.getContainerView(stackId)?.config).toMatchObject({ accepts: false });
    expect(store.getContainerView(stackId)?.childOrder).toEqual([pane, first, second]);
    expect(store.getPlacement(pane)).toEqual({});
  });

  it('ends a controlled drop without calling the source owner when the destination throws', () => {
    const { engine, store } = setup('insert');
    store.updateContainerConfig(stackId, { tear: undefined });
    const traces = captureTrace('dnd');
    const destination = vi.fn(() => {
      throw new Error('owner rejected the update');
    });
    const source = vi.fn();
    engine.registerOrderControl(stackId, destination);
    engine.registerOrderControl(desktopId, source);

    startDock(engine, store);
    expect(() => engine.drop()).not.toThrow();

    const change = {
      movedId: pane,
      fromParentId: desktopId,
      toParentId: stackId,
      insertIndex: 0,
      toOrder: [pane, first, second],
    };
    expect(destination).toHaveBeenCalledWith([pane, first, second], change);
    expect(source).not.toHaveBeenCalled();
    expect(store.truth.getParent(pane)?.id).toBe(desktopId);
    expect(engine.state()).toBeNull();
    expect(traces.matching(/drop failed: owner rejected the update/)).toHaveLength(1);
  });
});
