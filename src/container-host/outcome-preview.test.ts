import { describe, expect, it, vi } from 'vitest';
import type { CollapsePolicy } from '../collapse.js';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { asNodeId, createNode, type Node, Store, stackStrategy, stripStrategy } from '../index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { withPreviewItem } from '../layout/preview-items.js';
import { outcomeTree, publishedTree } from '../layout-tree.js';
import type { LayoutPreview, LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { runTrial } from '../store/trial.js';
import { ContainerHost } from './host.js';
import { layoutOutcome, previewLayout } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
]);
const world = (store: Store) => ({
  store,
  getStrategy: (id: string) => registry.get(id),
  newStackConfig: undefined,
  orderControlFor: () => undefined,
});
const admits = { admits: () => true };
const ids = <const T extends readonly string[]>(...names: T) =>
  names.map(asNodeId) as { [K in keyof T]: NodeId };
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
    const [z, o, p] = ids('z', 'o', 'p');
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
    const [z, o, g, p, s] = ids('z', 'o', 'g', 'p', 's');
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

describe('previewLayout', () => {
  function sideBySide() {
    const store = new Store();
    const [z, o, a, b, p] = ids('z', 'o', 'a', 'b', 'p');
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
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z }).placements;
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
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z }).placements;
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const [placed, ...rest] = insideWrapper(store, z);
    expect(rest).toEqual([]);
    const [active, rect] = placed!;
    expect(rect.y).toBe(20);
    expect(preview.get(active)).toMatchObject(rect);
    expect(preview.has(asNodeId('w'))).toBe(false);
    expectSibling(store, z, b, preview);
  });

  function column() {
    const store = new Store();
    const [z, o, g, p, s, t] = ids('z', 'o', 'g', 'p', 's', 't');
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
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z }).placements;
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
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z }).placements;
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

/** A stack whose fast hook lays out the spliced items with the options it is handed. */
const fastStack: LayoutStrategy<unknown, string, unknown> = {
  ...(stackStrategy as LayoutStrategy<unknown, string, unknown>),
  getDropPreview({ items, container, options, state, insertId, insertIndex, insertItem }) {
    const spliced = withPreviewItem(items, {
      insertId,
      ...(insertIndex !== undefined ? { insertIndex } : {}),
      ...(insertItem ? { insertItem } : {}),
    });
    const { placements } = stackStrategy.layout({
      items: spliced,
      container,
      options,
      state: state as void,
    });
    return { placements, affordances: [], accepted: true };
  },
};

describe('a host previewing a drop from its trial outcome', () => {
  /**
   * The host's layout of `request` with `plan`'s trial attached, and its layout
   * once `plan` commits.
   */
  async function hostPreviewAndCommit(
    store: Store,
    plan: DropPlan,
    request: Omit<LayoutPreview, 'outcome'>,
    parentId: NodeId,
    host = new ContainerHost(store, parentId, registry),
  ) {
    host.setViewport(viewport);
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const targetId = plan.kind === 'stack' || plan.kind === 'split' ? plan.parentId : plan.targetId;
    host.setPreview({
      ...request,
      outcome: { ...trial, targetId, hoveredId: targetId },
    });
    const preview = host.layout();
    expect(applyDrop(world(store), plan, admits)).toBe(true);
    host.setPreview(null);
    await Promise.resolve();
    const after = host.layout();
    host.destroy();
    return { preview, after };
  }

  it('holds collapse extents at the child order after the drop (container-host_1 D103)', async () => {
    const [z, o, u, p] = ids('z', 'o', 'u', 'p');
    // An empty utility pane stays open first in its parent and shrinks anywhere else.
    const policy: CollapsePolicy = ({ id, parentId, getNode }) => {
      if (id !== u || parentId === undefined) return undefined;
      return getNode(parentId)?.container?.childOrder[0] === u ? null : { extent: 24 };
    };
    const store = new Store({ collapsePolicy: policy });
    store.registerNode(
      createNode({ id: z, container: { strategyId: 'grid', config: { cols: 1 } } }),
    );
    container(store, o);
    store.registerNode(
      createNode({ id: u, parentId: z, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(u);
    pane(store, p, o);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 0,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 0, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z);
    expect(after.placements.get(u)?.h).toBe(24);
    expect(preview.isPreview).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('shows the arriving tab of a show-dropped stack (container-host_1 D112)', async () => {
    const [z, o, a, p] = ids('z', 'o', 'a', 'p');
    const store = new Store();
    store.registerNode(
      createNode({
        id: z,
        container: { strategyId: 'stack', config: { show: 'dropped', activeId: a } },
      }),
    );
    container(store, o);
    pane(store, a, z);
    pane(store, p, o);
    const host = new ContainerHost(store, z, new Map([...registry, ['stack', fastStack]]));
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 1, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z, host);
    expect([...after.placements.keys()]).toEqual([p]);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('sizes an arriving empty group from the order after the drop (container-host_1 D113)', async () => {
    const [z, o, g, b] = ids('z', 'o', 'g', 'b');
    const policy: CollapsePolicy = ({ id, parentId, getNode }) =>
      id === g && parentId !== undefined && getNode(parentId)?.container?.childOrder.includes(g)
        ? { extent: 24 }
        : undefined;
    const store = new Store({ collapsePolicy: policy });
    container(store, z);
    container(store, o);
    container(store, g, o);
    pane(store, b, z);
    const plan = {
      kind: 'insert',
      draggingId: g,
      targetId: z,
      index: 0,
      clearCell: false,
    } as const;
    const request = { insertId: g, insertIndex: 0, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z);
    expect(after.placements.get(g)?.w).toBe(24);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('filters the dragged child on the cell the drop writes (container-host_1 D115)', async () => {
    const [z, a, p] = ids('z', 'a', 'p');
    const store = new Store();
    store.registerNode(
      createNode({ id: z, container: { strategyId: 'grid', config: { cols: 2, rows: 2 } } }),
    );
    pane(store, a, z);
    pane(store, p, z);
    const uncelled = (node: Node) => node.membership?.placement?.cell === undefined;
    const host = new ContainerHost(store, z, registry, { includeChild: uncelled });
    const cell = { col: 1, row: 1 };
    const plan = { kind: 'cell', draggingId: p, targetId: z, cell } as const;
    const request = { insertId: p, cell, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z, host);
    expect(after.placements.has(p)).toBe(false);
    expect([...preview.placements]).toEqual([...after.placements]);
  });
});

describe('which hosts lay out a trial outcome', () => {
  /** Strip `z` holding `a`, and `o` holding the dragged `p`. */
  function scene() {
    const store = new Store();
    const [z, o, a, p] = ids('z', 'o', 'a', 'p');
    container(store, z);
    container(store, o);
    pane(store, a, z);
    pane(store, p, o);
    return { store, z, o, a, p };
  }

  /** A copy of `strategy` that records what each layout is handed. */
  function spied(strategy: LayoutStrategy<unknown, string, unknown>) {
    const layout = vi.fn(strategy.layout);
    return { strategy: { ...strategy, layout }, layout };
  }

  function outcomeOf(store: Store, plan: DropPlan, targetId: NodeId) {
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    return { ...trial, targetId, hoveredId: targetId };
  }

  const cursor = { x: 0, y: 0 };

  it('projects again once a write leaves the outcome behind the store', () => {
    const { store, z, a, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const host = new ContainerHost(store, z, registry);
    host.setViewport(viewport);
    host.setPreview({ insertId: p, insertIndex: 1, cursor, outcome: outcomeOf(store, plan, z) });
    expect([...host.layout().placements.keys()]).toEqual([a, p]);
    const n = asNodeId('n');
    pane(store, n, z);
    expect([...host.layout().placements.keys()].sort()).toEqual([a, n, p]);
    host.destroy();
  });

  it('leaves a host off the destination side as it was', () => {
    const { store, z, o, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 1, cursor };
    const host = new ContainerHost(store, o, registry);
    host.setViewport(viewport);
    host.setPreview(request);
    const without = host.layout();
    host.setPreview({ ...request, outcome: outcomeOf(store, plan, z) });
    expect(host.layout()).toEqual(without);
    host.destroy();
  });

  it('hands a strategy no trial when it falls back to projecting', () => {
    const { store, z, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const { strategy, layout } = spied(stripStrategy as never);
    store.setStrategy(z, 'spy');
    const host = new ContainerHost(store, z, new Map([['spy', strategy]]));
    host.setViewport(viewport);
    host.setPreview({ insertId: p, insertIndex: 1, cursor, outcome: outcomeOf(store, plan, z) });
    // A write leaves the outcome stale, so the host projects the request.
    store.setHints(p, { preferredSize: { w: 50, h: 50 } });
    layout.mockClear();
    expect(host.layout().placements.has(p)).toBe(true);
    const previews = layout.mock.calls.flatMap(([input]) => (input.preview ? [input.preview] : []));
    expect(previews.length).toBeGreaterThan(0);
    for (const preview of previews) expect(preview).not.toHaveProperty('outcome');
    host.destroy();
  });

  it('withholds the marker when the host filters the dragged child out', () => {
    const { store, z, a, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const { strategy, layout } = spied(stripStrategy as never);
    store.setStrategy(z, 'spy');
    const host = new ContainerHost(store, z, new Map([['spy', strategy]]), {
      includeChild: (node) => node.id !== p,
    });
    host.setViewport(viewport);
    host.setPreview({ insertId: p, insertIndex: 1, cursor, outcome: outcomeOf(store, plan, z) });
    expect([...host.layout().placements.keys()]).toEqual([a]);
    expect(layout.mock.lastCall?.[0].preview).toBeUndefined();
    host.destroy();
  });
});
