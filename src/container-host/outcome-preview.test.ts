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
const inputs = { viewport, registry };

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
  const preview = layoutOutcome(outcomeTree(store, trial.reader), parentId, inputs);
  expect(applyDrop(world(store), plan, admits)).toBe(true);
  await Promise.resolve();
  const after = layoutOutcome(publishedTree(store), parentId, inputs);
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
    const [z, o, a, b, p] = ['z', 'o', 'a', 'b', 'p'].map(asNodeId);
    container(store, z);
    container(store, o);
    // `a` second, so the wrapper that replaces it is offset from `z`'s origin.
    pane(store, b, z);
    pane(store, a, z);
    pane(store, p, o);
    return { store, z, a, b, p };
  }

  /** Where the commit puts each of wrapper `w`'s placed children, in `z`'s coordinates. */
  function insideWrapper(store: Store, z: NodeId) {
    const w = asNodeId('w');
    const outer = layoutOutcome(publishedTree(store), z, inputs).placements.get(w)!;
    const inner = layoutOutcome(publishedTree(store), w, { viewport: outer, registry }).placements;
    return new Map(
      [...inner].map(([id, r]) => [id, { x: outer.x + r.x, y: outer.y + r.y, w: r.w, h: r.h }]),
    );
  }

  /** The untouched sibling `b` keeps the rect the commit gives it. */
  function expectSibling(store: Store, z: NodeId, b: NodeId, preview: Map<NodeId, unknown>) {
    const after = layoutOutcome(publishedTree(store), z, inputs).placements.get(b);
    expect(after).toBeDefined();
    expect(preview.get(b)).toEqual(after);
  }

  it('places a split wrapper’s panes where the commit puts them', async () => {
    const { store, z, a, b, p } = sideBySide();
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
    const preview = previewPlacements(store, trial, { ...inputs, sourceId: p, parentId: z });
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const inside = insideWrapper(store, z);
    expect([...inside.keys()].sort()).toEqual([a, p]);
    expect(preview.has(asNodeId('w'))).toBe(false);
    for (const [id, rect] of inside) expect(preview.get(id)).toMatchObject(rect);
    expectSibling(store, z, b, preview);
  });

  it('places a new stack’s active tab in its body, below the header', async () => {
    const { store, z, a, b, p } = sideBySide();
    const plan = {
      kind: 'stack',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      config: { headerSize: 20 },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, { ...inputs, sourceId: p, parentId: z });
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const [[active, rect], ...rest] = insideWrapper(store, z);
    expect(rest).toEqual([]);
    expect(rect.y).toBe(20);
    expect(preview.get(active)).toMatchObject(rect);
    expect(preview.has(asNodeId('w'))).toBe(false);
    expectSibling(store, z, b, preview);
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
    // The survivor's own width replaces the group's share, so the drop moves `z`'s seam.
    store.setHints(s, { preferredSize: { w: 100, h: 100 } });
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewPlacements(store, trial, { ...inputs, sourceId: p, parentId: z });
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(publishedTree(store), z, inputs).placements;
    expect(after.get(s)?.w).toBe(100);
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
    const preview = previewPlacements(store, trial, { ...inputs, sourceId: p, parentId: z });
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(publishedTree(store), z, inputs).placements;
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
