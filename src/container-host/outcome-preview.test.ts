import { describe, expect, it } from 'vitest';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { outcomeTree, publishedTree } from '../layout-tree.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { runTrial } from '../store/trial.js';
import { layoutOutcome } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
  ['strip', stripStrategy as never],
]);
const world = (store: Store) => ({
  store,
  getStrategy: (id: string) => registry.get(id),
  newStackConfig: undefined,
  orderControlFor: () => undefined,
});
const admits = { admits: () => true };

function container(store: Store, id: NodeId, parentId?: NodeId): void {
  store.registerNode(
    createNode({
      id,
      ...(parentId ? { parentId } : {}),
      container: { strategyId: 'strip', config: {} },
    }),
  );
  if (parentId) store.showNode(id);
}

function pane(store: Store, id: NodeId, parentId: NodeId): void {
  store.registerNode(createNode({ id, parentId }));
  store.showNode(id);
}

/** Lay out `parentId` over the trial of `plan`, then after committing it. */
async function previewAndCommit(store: Store, plan: DropPlan, parentId: NodeId) {
  const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
  const preview = layoutOutcome(outcomeTree(store, trial.reader), parentId, viewport, registry);
  expect(applyDrop(world(store), plan, admits)).toBe(true);
  await Promise.resolve();
  const after = layoutOutcome(publishedTree(store), parentId, viewport, registry);
  return { trial, preview, after };
}

describe('layoutOutcome', () => {
  it('places an insert among pins where the commit leaves it', async () => {
    const store = new Store();
    const [z, o, p] = ['z', 'o', 'p'].map(asNodeId);
    container(store, z);
    container(store, o);
    for (const id of ['a', 'b', 'c']) pane(store, asNodeId(id), z);
    store.setPinned(asNodeId('b'), 1);
    pane(store, p, o);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const { preview, after } = await previewAndCommit(store, plan, z);
    expect(after.placements.has(p)).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('places the survivor of an unsplit group where the commit leaves it', async () => {
    const store = new Store();
    const [z, o, g, p, s] = ['z', 'o', 'g', 'p', 's'].map(asNodeId);
    container(store, z);
    container(store, o);
    container(store, g, z);
    store.setAutoUnsplit(g, true);
    pane(store, p, g);
    pane(store, s, g);
    pane(store, asNodeId('t'), z);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const { preview, after } = await previewAndCommit(store, plan, z);
    expect(after.placements.has(s)).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });
});
