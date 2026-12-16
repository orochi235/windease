import { describe, expect, it } from 'vitest';
import { collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { gridStrategy } from './layout/grid/index.js';
import { stripStrategy } from './layout/strip/index.js';
import { asNodeId, type NodeId } from './node.js';
import { Store } from './store/index.js';

const ROOT = asNodeId('root');
const GROUP = asNodeId('group');
const PANE = asNodeId('pane');
const OTHER = asNodeId('other');
const OUTSIDE = asNodeId('outside');
const REGISTRY = new Map([
  ['grid', gridStrategy as never],
  ['strip', stripStrategy as never],
]);

function pane(store: Store, id: NodeId, parentId: NodeId, width = 80) {
  store.registerNode(createNode({ id, parentId, hints: { preferredSize: { w: width, h: 50 } } }));
  store.showNode(id);
}

function preview(host: ContainerHost, insertIndex: number) {
  host.setPreview({ insertId: PANE, insertIndex, cursor: { x: 0, y: 0 } });
}

function host(store: Store) {
  const h = new ContainerHost(store, ROOT, REGISTRY);
  h.setViewport({ w: 600, h: 400 });
  return h;
}

function registerOutside(store: Store) {
  store.registerNode(createNode({ id: OUTSIDE, container: { strategyId: 'strip', config: {} } }));
  pane(store, PANE, OUTSIDE);
}

describe('ContainerHost insertion previews', () => {
  it.each([false, true])(
    'checks an incoming filter against the landing membership (fast: %s)',
    (fast) => {
      const store = new Store();
      store.registerNode(
        createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 2 } } }),
      );
      pane(store, OTHER, ROOT);
      registerOutside(store);
      store.patchPlacement(PANE, { cell: { col: 0, row: 0 } });
      const { getDropPreview: _preview, ...full } = gridStrategy;
      const h = new ContainerHost(
        store,
        ROOT,
        new Map([['grid', (fast ? gridStrategy : full) as never]]),
        {
          includeChild: (child) =>
            child.membership?.parentId === ROOT && !child.membership.placement.cell,
        },
      );
      h.setViewport({ w: 600, h: 400 });
      preview(h, 1);
      const projected = h.layout();
      expect(projected.isPreview).toBe(true);
      expect(projected.placements.has(PANE)).toBe(true);

      store.moveNode(PANE, ROOT, 1, { clearCell: true });
      h.setPreview(null);
      expect(h.layout().placements).toEqual(projected.placements);
      h.destroy();
    },
  );

  it('collapses a grid row when departure replaces an unsplit group with a hidden child', () => {
    const store = new Store({ collapsePolicy: collapse() });
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 1 } } }),
    );
    store.registerNode(
      createNode({ id: GROUP, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(
      createNode({
        id: inner,
        parentId: GROUP,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.showNode(GROUP);
    store.showNode(inner);
    pane(store, PANE, inner);
    pane(store, OTHER, inner);
    store.hideNode(OTHER);
    const h = host(store);
    expect(h.layout().placements.get(GROUP)?.h).toBeGreaterThan(0);
    preview(h, 1);
    const projected = h.layout();
    expect(projected.placements.get(GROUP)).toMatchObject({ h: 0, collapsed: true });
    store.moveNode(PANE, ROOT, 1);
    h.setPreview(null);
    expect(h.layout().placements).toEqual(projected.placements);
    h.destroy();
  });

  it('settles an insertion around a pinned child excluded by the host filter', () => {
    const store = new Store();
    const pinned = asNodeId('pinned');
    const tail = asNodeId('tail');
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 4 } } }),
    );
    for (const id of [PANE, OTHER, pinned, tail]) pane(store, id, ROOT);
    store.setPinned(pinned, 2);
    const h = new ContainerHost(store, ROOT, REGISTRY, { includeChild: ({ id }) => id !== pinned });
    h.setViewport({ w: 600, h: 400 });
    preview(h, 2);

    expect([...h.layout().placements.keys()]).toEqual([OTHER, tail, PANE]);
    h.destroy();
  });

  it('ignores irrelevant insertion order for a grid cell preview at capacity', () => {
    const store = new Store();
    const extra = asNodeId('extra');
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 3 } } }),
    );
    for (const id of [PANE, OTHER, extra]) pane(store, id, ROOT);
    store.updateContainerConfig(ROOT, { maxItems: 2 });
    const h = host(store);
    const request = { insertId: PANE, cursor: { x: 0, y: 0 }, cell: { col: 2, row: 0 } };
    h.setPreview(request);
    const plain = h.layout();
    h.setPreview({ ...request, insertOrder: [PANE, OTHER, extra] });
    const withOrder = h.layout();

    expect(withOrder.placements).toEqual(plain.placements);
    expect(withOrder.isPreview).toBe(plain.isPreview);
    expect(withOrder.unplaced).toEqual(plain.unplaced);
    h.destroy();
  });

  it('keeps an occupied grid slot pinned when a raw seam points before it', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 2 } } }),
    );
    pane(store, OTHER, ROOT);
    registerOutside(store);
    store.setPinned(OTHER, 0);
    const h = host(store);
    const initial = h.layout().placements.get(OTHER);
    preview(h, 0);
    const projected = h.layout();
    expect(projected.isPreview).toBe(true);
    expect(projected.placements.get(OTHER)).toEqual(initial);
    expect(projected.placements.get(PANE)?.x).toBeGreaterThan(initial!.x);
    store.moveNode(PANE, ROOT, 0);
    h.setPreview(null);
    expect(h.layout().placements).toEqual(projected.placements);
    h.destroy();
  });

  it('refreshes the layout when a caller reuses the insertion request', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 2 } } }),
    );
    pane(store, OTHER, ROOT);
    registerOutside(store);
    const h = host(store);
    const request = { insertId: PANE, insertIndex: 0, cursor: { x: 0, y: 0 } };
    h.setPreview(request);
    const before = h.layout();
    expect(before.placements.get(PANE)!.x).toBeLessThan(before.placements.get(OTHER)!.x);

    request.insertIndex = 1;
    h.setPreview(request);
    const after = h.layout();
    expect(after.placements.get(PANE)!.x).toBeGreaterThan(after.placements.get(OTHER)!.x);
    h.destroy();
  });

  it('refreshes the geometry when a reused request changes a nested insertion hint', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: ROOT,
        container: { strategyId: 'strip', config: { axis: 'x', fill: false } },
      }),
    );
    pane(store, OTHER, ROOT);
    registerOutside(store);
    const h = host(store);
    const insertItem = { id: PANE, hints: { preferredSize: { w: 80, h: 50 } } };
    const request = { insertId: PANE, insertIndex: 0, insertItem, cursor: { x: 0, y: 0 } };
    h.setPreview(request);
    const before = h.layout();
    expect(before.placements.get(PANE)?.w).toBe(80);

    insertItem.hints.preferredSize.w = 120;
    expect(h.layout()).toBe(before);
    h.setPreview(request);
    const after = h.layout();
    expect(after.placements.get(PANE)?.w).toBe(120);

    h.setPreview(request);
    expect(h.layout()).toBe(after);
    h.destroy();
  });

  it('collapses the grid row of a retained group that departure empties', () => {
    const store = new Store({ collapsePolicy: collapse() });
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 1 } } }),
    );
    store.registerNode(
      createNode({ id: GROUP, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(GROUP);
    pane(store, PANE, GROUP);
    const h = host(store);
    expect(h.layout().placements.get(GROUP)?.h).toBeGreaterThan(0);
    preview(h, 1);
    const projected = h.layout();
    expect(projected.placements.get(GROUP)).toMatchObject({ h: 0, collapsed: true });
    store.moveNode(PANE, ROOT, 1);
    h.setPreview(null);
    expect(h.layout().placements).toEqual(projected.placements);
    h.destroy();
  });

  it('clears an incoming placement when its external source hides', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'grid', config: { cols: 2 } } }),
    );
    pane(store, OTHER, ROOT);
    registerOutside(store);
    const h = host(store);
    preview(h, 0);
    expect(h.layout().placements.has(PANE)).toBe(true);
    store.hideNode(PANE);
    expect(h.layout().placements.has(PANE)).toBe(false);
    expect(h.layout().isPreview).toBe(false);
    h.destroy();
  });

  it('rebuilds a settled departure when the source group gains a child', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ROOT, container: { strategyId: 'strip', config: { axis: 'x' } } }),
    );
    store.registerNode(
      createNode({
        id: GROUP,
        parentId: ROOT,
        hints: { preferredSize: { w: 240, h: 100 } },
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.showNode(GROUP);
    pane(store, PANE, GROUP);
    pane(store, OTHER, GROUP, 160);
    const h = host(store);
    preview(h, 1);
    expect(h.layout().placements.get(GROUP)?.w).toBe(160);
    store.setHints(OTHER, { preferredSize: { w: 200, h: 50 } });
    expect(h.layout().placements.get(GROUP)?.w).toBe(200);
    pane(store, asNodeId('third'), GROUP);
    expect(h.layout().placements.get(GROUP)?.w).toBe(240);
    h.destroy();
  });
});
