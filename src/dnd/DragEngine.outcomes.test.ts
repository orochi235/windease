import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, type LayoutStrategy, Store } from '../index.js';
import { DragEngine } from './DragEngine/index.js';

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
});
