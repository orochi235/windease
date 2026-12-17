import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type LayoutStrategy, Store } from '../index.js';
import { checkAccept } from './DragEngine/accept/check.js';
import { DropTrials } from './DragEngine/accept/outcomes.js';
import { DragEngine } from './DragEngine/index.js';
import type { DropTarget, DropWorld } from './DragEngine/types.js';

const BOUNDS = { x: 0, y: 0, z: 0, w: 100, h: 100 };

function scene() {
  const store = new Store();
  for (const [id, strategyId] of [
    ['z1', 'counted'],
    ['z2', 'counted'],
  ] as const) {
    store.registerNode(
      createNode({ kind: 'zone', id: asNodeId(id), container: { strategyId, config: {} } }),
    );
  }
  store.registerNode(createNode({ kind: 'panel', id: asNodeId('p'), parentId: asNodeId('z1') }));
  store.showNode(asNodeId('p'));
  let trials = 0;
  const counted: LayoutStrategy<unknown, string, unknown> = {
    name: 'counted',
    canAccept: () => {
      trials += 1;
      return true;
    },
    layout: () => ({ placements: new Map(), affordances: [] }),
  };
  const engine = new DragEngine(store, { getStrategy: () => counted });
  engine.addDropTarget(asNodeId('z2'), { bounds: () => BOUNDS });
  engine.tryBegin(asNodeId('p'));
  return { store, engine, trials: () => trials };
}

/** A drop world without an engine, so `checkAccept` can be called repeatedly in one drag. */
function worldOf(
  store: Store,
  strategy: LayoutStrategy<unknown, string, unknown>,
  targets: Map<string, DropTarget>,
) {
  const world: DropWorld = {
    rejectTraces: new Set(),
    store,
    getStrategy: () => strategy,
    dropTargets: new Map([...targets].map(([id, t]) => [asNodeId(id), t])),
    orderControls: new Map(),
    newStackConfig: undefined,
    readTearSize: () => undefined,
    trials: new DropTrials(store),
  };
  return world;
}

describe('trial outcomes', () => {
  it('runs one trial for samples that plan the same drop', () => {
    const { engine, trials } = scene();
    engine.updateHoverByPoint(50, 50);
    const after = trials();
    expect(after).toBeGreaterThan(0);
    engine.updateHoverByPoint(60, 50);
    expect(trials()).toBe(after);
  });

  it('runs a fresh trial once the store changes', () => {
    const { store, engine, trials } = scene();
    engine.updateHoverByPoint(50, 50);
    const after = trials();
    store.patchPlacement(asNodeId('p'), { tag: 1 });
    engine.updateHoverByPoint(60, 50);
    expect(trials()).toBeGreaterThan(after);
  });

  it('does not cache a host error: every sample surfaces it', () => {
    const { store } = scene();
    let calls = 0;
    const throwing: LayoutStrategy<unknown, string, unknown> = {
      name: 'counted',
      canAccept: () => {
        calls += 1;
        throw new Error('boom');
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const world = worldOf(store, throwing, new Map());
    const drop = { targetId: asNodeId('z2'), insertIndex: 0 };
    expect(() => checkAccept(world, asNodeId('p'), drop)).toThrow('boom');
    expect(() => checkAccept(world, asNodeId('p'), drop)).toThrow('boom');
    expect(calls).toBe(2);
  });

  it('gives each hovered container its own verdict for one plan', () => {
    const { store } = scene();
    store.registerNode(
      createNode({
        kind: 'zone',
        id: asNodeId('outer'),
        container: { strategyId: 'counted', config: {} },
      }),
    );
    store.registerNode(
      createNode({
        kind: 'zone',
        id: asNodeId('inner'),
        parentId: asNodeId('outer'),
        container: { strategyId: 'counted', config: {} },
      }),
    );
    store.registerNode(
      createNode({ kind: 'panel', id: asNodeId('b'), parentId: asNodeId('inner') }),
    );
    store.showNode(asNodeId('inner'));
    store.showNode(asNodeId('b'));
    const counted: LayoutStrategy<unknown, string, unknown> = {
      name: 'counted',
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const world = worldOf(
      store,
      counted,
      new Map([['outer', { bounds: () => BOUNDS, acceptPolicy: () => false }]]),
    );
    const intent = { kind: 'stack', ontoId: 'b' } as const;
    const viaInner = checkAccept(world, asNodeId('p'), { targetId: asNodeId('inner'), intent });
    const viaOuter = checkAccept(world, asNodeId('p'), { targetId: asNodeId('outer'), intent });
    expect(viaInner).toBe(true);
    expect(viaOuter).toBe(false);
  });
});
