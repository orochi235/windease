import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  floatingStrategy,
  type NodeId,
  Store,
  stackStrategy,
} from '../index.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { effectiveStackActive } from '../store/fallback.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { DragEngine } from './DragEngine/index.js';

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

function startDock(engine: DragEngine) {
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
      runStrategyForContainer(store, stackId, bounds, strategy, undefined);

      if (entry === 'store') store.stackNodes(pane, first, { id: asNodeId('unused') });
      else {
        const engine = new DragEngine(store, { getStrategy: () => strategy as never });
        engine.addDropTarget(stackId, {
          bounds: () => bounds,
          getDropIntent: () => ({ kind: 'stack', ontoId: first }),
        });
        startDock(engine);
        engine.drop();
      }
      expect(store.truth.getParent(pane)?.id).toBe(stackId);
      expect(store.getPlacement(pane).floating).toBeUndefined();
      expect(store.getContainerView(stackId)?.childOrder).toEqual([first, pane]);
    },
  );

  it('keeps the selection a move observer made while a pane docked', () => {
    const { engine, store } = setup('stack');
    store.events.on('node.moved', ({ id, toParentId }) => {
      if (id === pane && toParentId === stackId) store.setActiveChild(stackId, second);
    });
    startDock(engine);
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
    startDock(engine);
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

    startDock(engine);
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

    startDock(engine);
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
