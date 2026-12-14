import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { shelfStrategy } from './layout/shelf.js';
import { stripStrategy } from './layout/strip.js';
import { runStrategyForContainer } from './layout-node-adapter.js';
import { asNodeId } from './node.js';
import { Store } from './store.js';

describe('runStrategyForContainer — preview', () => {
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
    const shelf = asNodeId('shelf');
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: origin, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: shelf, container: { strategyId: 'shelf', config: {} } }));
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
      shelf,
      { w: 200, h: 100 },
      shelfStrategy,
      undefined,
      {
        insertId: pane,
        cursor: { x: 20, y: 20 },
      },
    );
    expect(result.placements.get(pane)).toMatchObject({ w: 70, h: 20 });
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
