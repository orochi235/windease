import { describe, expect, it } from 'vitest';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { asNodeId, createNode, Store, stackStrategy, stripStrategy } from '../index.js';
import { outcomeTree, publishedTree } from '../layout-tree.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { runTrial } from '../store/trial.js';
import { layoutOutcome, previewPlacements } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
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
      container: { strategyId: 'strip', config: { fill: true } },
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

describe('previewPlacements', () => {
  function sideBySide() {
    const store = new Store();
    const [z, o, a, p] = ['z', 'o', 'a', 'p'].map(asNodeId);
    container(store, z);
    container(store, o);
    // `a` second, so the wrapper that replaces it is offset from `z`'s origin.
    pane(store, asNodeId('b'), z);
    pane(store, a, z);
    pane(store, p, o);
    return { store, z, a, p };
  }

  /** Where the commit puts each of wrapper `w`'s placed children, in `z`'s coordinates. */
  function insideWrapper(store: Store, z: NodeId) {
    const w = asNodeId('w');
    const outer = layoutOutcome(publishedTree(store), z, viewport, registry).placements.get(w)!;
    const inner = layoutOutcome(publishedTree(store), w, outer, registry).placements;
    return new Map(
      [...inner].map(([id, r]) => [id, { x: outer.x + r.x, y: outer.y + r.y, w: r.w, h: r.h }]),
    );
  }

  it('places a split wrapper’s panes where the commit puts them', async () => {
    const { store, z, a, p } = sideBySide();
    const plan = {
      kind: 'split',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      axis: 'y',
      edge: 'start',
      config: { fill: true },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, p, z, viewport, registry);
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const inside = insideWrapper(store, z);
    expect([...inside.keys()].sort()).toEqual([a, p]);
    expect(preview.has(asNodeId('w'))).toBe(false);
    for (const [id, rect] of inside) expect(preview.get(id)).toMatchObject(rect);
  });

  it('places a new stack’s active tab in its body, below the header', async () => {
    const { store, z, a, p } = sideBySide();
    const plan = {
      kind: 'stack',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      config: { headerSize: 20 },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, p, z, viewport, registry);
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const [[active, rect], ...rest] = insideWrapper(store, z);
    expect(rest).toEqual([]);
    expect(rect.y).toBe(20);
    expect(preview.get(active)).toMatchObject(rect);
    expect(preview.has(asNodeId('w'))).toBe(false);
  });

  function column() {
    const store = new Store();
    const [z, o, g, p, s, t] = ['z', 'o', 'g', 'p', 's', 't'].map(asNodeId);
    container(store, z);
    container(store, o);
    container(store, g, z);
    store.setAutoUnsplit(g, true);
    pane(store, p, g);
    pane(store, s, g);
    pane(store, t, z);
    return { store, z, o, g, p, s, t };
  }

  it('gives a dissolving group the rect its survivor takes', async () => {
    const { store, z, o, g, p, s, t } = column();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, p, z, viewport, registry);
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(publishedTree(store), z, viewport, registry).placements;
    expect([...preview]).toEqual([
      [g, after.get(s)],
      [t, after.get(t)],
    ]);
  });

  it('keeps the source under its own id when its group dissolves into the target', async () => {
    const { store, z, g, p, s, t } = column();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 2,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, p, z, viewport, registry);
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(publishedTree(store), z, viewport, registry).placements;
    expect(after.has(p)).toBe(true);
    expect(new Map(preview)).toEqual(
      new Map([
        [g, after.get(s)],
        [t, after.get(t)],
        [p, after.get(p)],
      ]),
    );
  });
});
