import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import type { LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { withDropOutcome } from '../test-utils/drop-outcome.js';
import { desktopStrategy } from './desktop/index.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';

interface Child {
  id: string;
  placement?: Record<string, unknown>;
  size?: { w: number; h: number };
}

interface Case {
  config: Record<string, unknown>;
  children: Child[];
  state?: unknown;
  pointer?: { x: number; y: number };
}

const VIEWPORT = { w: 400, h: 300 };
const Z = asNodeId('z');

function host(
  c: Case,
  strategy: LayoutStrategy<never, string, unknown>,
): { h: ContainerHost; store: Store; registry: StrategyRegistry } {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'x', config: c.config } }),
  );
  for (const child of c.children) {
    const id = asNodeId(child.id);
    store.registerNode(
      createNode({
        kind: 'panel',
        id,
        parentId: Z,
        ...(child.placement ? { placement: child.placement } : {}),
        ...(child.size ? { hints: { preferredSize: child.size } } : {}),
      }),
    );
    store.showNode(id);
  }
  const registry: StrategyRegistry = new Map([['x', strategy as never]]);
  const h = new ContainerHost(store, Z, registry);
  if (c.state !== undefined) {
    const seeded = strategy.initialState?.([], c.config) as Record<string, unknown> | undefined;
    store.setContainerState(Z, { ...seeded, ...(c.state as Record<string, unknown>) });
  }
  h.setViewport(VIEWPORT);
  if (c.pointer) h.setPointer(c.pointer);
  return { h, store, registry };
}

it('previews a same-grid cell drop in the committed compacting order', () => {
  const strategy = gridStrategy as LayoutStrategy<never, string, unknown>;
  const config = { cols: 2, rows: 2, compact: 'up' };
  const cell = { col: 0, row: 1 };
  const c: Case = {
    config,
    children: [
      { id: 'source', placement: { cell: { col: 1, row: 0 } } },
      { id: 'other', placement: { cell } },
    ],
  };
  const { h: view, store, registry } = host(c, strategy);
  const request = { insertId: 'source', insertIndex: 1, cursor: { x: 20, y: 75 }, cell };
  view.setPreview(withDropOutcome(store, Z, request, registry as never));
  const preview = view.layout();
  expect(preview.isPreview).toBe(true);
  const { h: committed } = host(
    {
      ...c,
      children: [{ id: 'source', placement: { cell } }, c.children[1]!],
    },
    strategy,
  );
  expect(preview.placements).toEqual(committed.layout().placements);
  expect(preview.placements.get(asNodeId('source'))?.y).toBe(0);
  view.destroy();
  committed.destroy();
});

describe('a cell drop through a wrapper lays out as the drop leaves it', () => {
  it('desktop places an icon in its inner grid mirrored', () => {
    const strategy = desktopStrategy(gridStrategy);
    const options = { iconFrom: 'top-right', inner: { cols: 4, cell: { h: 50 } } };
    const items = [{ id: 'i0', placement: { icon: true, cell: { col: 0, row: 1 } } }];
    const state = strategy.initialState?.(items, options);
    const r = strategy.layout({ items, container: { w: 400, h: 300 }, options, state });
    expect(r.placements.get('i0')).toMatchObject({ x: 300, y: 50, w: 100, h: 50 });
  });

  it('page places an arrival in its inner grid below its bar', () => {
    const strategy = pageStrategy(gridStrategy);
    const options = { bar: 20, barSide: 'top', inner: { cols: 2, cell: { h: 40 } } };
    const items = [{ id: 'a' }, { id: 'new', placement: { cell: { col: 1, row: 1 } } }];
    const r = strategy.layout({
      items,
      container: { w: 200, h: 200 },
      options,
      state: { page: 0, inner: undefined },
    });
    expect(r.placements.get('new')).toMatchObject({ x: 100, y: 60, w: 100, h: 40 });
  });
});
