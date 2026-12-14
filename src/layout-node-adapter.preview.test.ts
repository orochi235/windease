import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { stripStrategy } from './layout/strip/index.js';
import { runStrategyForContainer } from './layout-node-adapter.js';
import type { LayoutPreview } from './layout-types.js';
import { asNodeId } from './node.js';
import { Store } from './store/index.js';

describe('runStrategyForContainer — preview', () => {
  it('gives a previewed split the committed wrapper width and reflows the next sibling', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const origin = asNodeId('origin');
    const source = asNodeId('source');
    const target = asNodeId('target');
    const sibling = asNodeId('sibling');
    const wrapper = asNodeId('wrapper');
    const config = { axis: 'x', fill: false, defaultItemSize: 100 };
    for (const id of [parent, origin]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config } }));
    }
    store.registerNode(
      createNode({ id: target, parentId: parent, hints: { preferredSize: { w: 200, h: 30 } } }),
    );
    store.registerNode(createNode({ id: sibling, parentId: parent }));
    store.registerNode(createNode({ id: source, parentId: origin }));
    for (const id of [target, sibling, source]) store.showNode(id);
    const viewport = { w: 400, h: 100 };
    const split = { ontoId: target, axis: 'y', edge: 'start' } as const;
    const ordinary = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
    expect(ordinary.placements.get(sibling)?.x).toBe(200);

    const preview = runStrategyForContainer(
      store,
      parent,
      viewport,
      stripStrategy,
      undefined,
      { insertId: source, cursor: { x: 0, y: 0 }, split },
      undefined,
      undefined,
      undefined,
      stripStrategy,
    );
    store.splitInto(source, target, { ...split, id: wrapper });
    const committed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
    expect(committed.placements.get(wrapper)?.w).toBe(100);
    expect(preview.placements.get(target)?.w).toBe(100);
    expect(preview.placements.get(sibling)).toEqual(committed.placements.get(sibling));
  });

  it('uses the current group ID for the slot of a projected unsplit survivor', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const survivor = asNodeId('survivor');
    const target = asNodeId('target');
    const config = { axis: 'x', fill: true };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: parent,
        container: { strategyId: 'strip', config, autoUnsplit: true },
      }),
    );
    store.showNode(group);
    for (const [id, parentId] of [
      [source, group],
      [survivor, group],
      [target, parent],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }
    const layout = runStrategyForContainer(
      store,
      parent,
      { w: 300, h: 100 },
      stripStrategy,
      undefined,
      {
        insertId: source,
        cursor: { x: 0, y: 0 },
        split: { ontoId: target, axis: 'y', edge: 'start' },
      },
      undefined,
      undefined,
      undefined,
      stripStrategy,
    );
    expect(layout.isPreview).toBe(true);
    expect(layout.placements.get(group)?.w).toBeGreaterThan(0);
    expect(layout.placements.has(survivor)).toBe(false);
  });
  it.each(['pinned target', 'pruning source parent'] as const)(
    'keeps the split preview in the committed slot with a %s',
    (scenario) => {
      const store = new Store();
      const parent = asNodeId('parent');
      const group = asNodeId('group');
      const source = asNodeId('source');
      const target = asNodeId('target');
      const wrapper = asNodeId('wrapper');
      const config = { axis: 'x', fill: true, gap: 0 };
      const pruning = scenario === 'pruning source parent';
      store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config } }));
      if (pruning) {
        store.registerNode(
          createNode({ id: group, parentId: parent, container: { strategyId: 'strip', config } }),
        );
        store.showNode(group);
        store.setAutoPrune(group, true);
      }
      for (const id of [source, target, asNodeId('extra-a'), asNodeId('extra-b')]) {
        store.registerNode(createNode({ id, parentId: pruning && id === source ? group : parent }));
        store.showNode(id);
      }
      if (!pruning) store.setPinned(target, 1);
      const split = { ontoId: target, axis: 'y', edge: 'start' } as const;
      const viewport = { w: 300, h: 100 };
      const proposed = runStrategyForContainer(
        store,
        parent,
        viewport,
        stripStrategy,
        undefined,
        { insertId: source, cursor: { x: 0, y: 0 }, split },
        undefined,
        undefined,
        undefined,
        stripStrategy,
      );
      store.splitInto(source, target, { ...split, id: wrapper });
      const committed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
      const slot = committed.placements.get(wrapper);
      expect(proposed.isPreview).toBe(true);
      expect(proposed.placements.has(group)).toBe(false);
      expect(proposed.placements.get(target)).toMatchObject({ x: slot?.x, w: slot?.w });
    },
  );
  it('keeps the ordinary layout when no split strategy is supplied', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const source = asNodeId('source');
    const target = asNodeId('target');
    store.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      }),
    );
    for (const id of [target, source]) {
      store.registerNode(createNode({ id, parentId: parent }));
      store.showNode(id);
    }
    const preview: LayoutPreview = {
      insertId: source,
      cursor: { x: 0, y: 0 },
      split: { ontoId: target, axis: 'y', edge: 'start' },
    };
    const result = runStrategyForContainer(
      store,
      parent,
      { w: 200, h: 100 },
      stripStrategy,
      undefined,
      preview,
    );

    expect(result.isPreview).toBe(false);
    expect(result.placements.get(source)).toMatchObject({ x: 100, w: 100, h: 100 });
    const split = runStrategyForContainer(
      store,
      parent,
      { w: 200, h: 100 },
      stripStrategy,
      undefined,
      preview,
      undefined,
      undefined,
      undefined,
      stripStrategy,
    );
    expect(split.isPreview).toBe(true);
    expect(split.placements.get(source)).toMatchObject({ x: 0, w: 200, h: 50 });
  });

  it('splices the insertId at insertIndex when previewing', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    const result = runStrategyForContainer(
      store,
      asNodeId('z'),
      { w: 100, h: 300 },
      stripStrategy,
      undefined,
      {
        insertId: 'ghost',
        insertIndex: 1,
        cursor: { x: 50, y: 100 },
      },
    );
    // 3 placements: a, ghost, b (in that order)
    expect(Array.from(result.placements.keys())).toEqual(['a', 'ghost', 'b']);
  });

  it('appends the insertId when insertIndex is undefined', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    const result = runStrategyForContainer(
      store,
      asNodeId('z'),
      { w: 100, h: 200 },
      stripStrategy,
      undefined,
      {
        insertId: 'ghost',
        cursor: { x: 50, y: 50 },
      },
    );
    expect(Array.from(result.placements.keys())).toEqual(['a', 'ghost']);
  });

  it('carries a pane’s preferred size into a different container’s preview', () => {
    const store = new Store();
    const origin = asNodeId('origin');
    const target = asNodeId('target');
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: origin, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: target, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: pane,
        parentId: origin,
        hints: { preferredSize: { w: 70, h: 20 } },
        placement: { cell: { col: 4, row: 4 } },
      }),
    );
    store.showNode(pane);
    const result = runStrategyForContainer(
      store,
      target,
      { w: 200, h: 100 },
      stripStrategy,
      undefined,
      {
        insertId: pane,
        cursor: { x: 20, y: 20 },
      },
    );
    expect(result.placements.get(pane)?.w).toBe(70);
    expect(store.getPlacement(pane)?.cell).toEqual({ col: 4, row: 4 });
  });

  it('reorders existing source for same-parent preview', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('c'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    store.showNode(asNodeId('c'));
    const result = runStrategyForContainer(
      store,
      asNodeId('z'),
      { w: 100, h: 300 },
      stripStrategy,
      undefined,
      {
        insertId: 'a',
        insertIndex: 2,
        cursor: { x: 50, y: 200 },
      },
    );
    expect(Array.from(result.placements.keys())).toEqual(['b', 'c', 'a']);
  });
});
