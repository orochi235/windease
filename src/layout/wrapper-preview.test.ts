import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { checkAccept, dropOutcomeFor } from '../dnd/DragEngine/accept/trial.js';
import { createDropWorld, hoverFor } from '../dnd/hand-preview.js';
import type { LayoutPreview, LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { commitDrop, withDropOutcome } from '../test-utils/drop-outcome.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';
import { pageStrategy } from './page.js';
import { stripStrategy } from './strip/index.js';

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

/**
 * The host's preview of `request` over `Z`, from the drop's trial, and its
 * layout once the drop commits. `arrival` starts in another zone.
 */
async function previewAndCommit(
  strategy: LayoutStrategy<never, string, unknown>,
  config: Record<string, unknown>,
  children: Child[],
  request: LayoutPreview,
  viewport = VIEWPORT,
) {
  const { h, store, registry } = withArrival(strategy, config, children, request.insertId);
  h.setViewport(viewport);
  h.setPreview(withDropOutcome(store, Z, request, registry));
  const preview = h.layout();
  h.setPreview(null);
  commitDrop(store, Z, request, registry);
  await Promise.resolve();
  const after = h.layout();
  h.destroy();
  return { preview, after };
}

/** {@link host}, with `arrivalId` in a strip zone of its own unless it is one of `children`. */
function withArrival(
  strategy: LayoutStrategy<never, string, unknown>,
  config: Record<string, unknown>,
  children: Child[],
  arrivalId: string,
) {
  const built = host({ config, children }, strategy);
  const registry: StrategyRegistry = new Map([
    ...built.registry,
    ['strip', stripStrategy as never],
  ]);
  if (!children.some(({ id }) => id === arrivalId)) {
    const from = asNodeId('from');
    built.store.registerNode(
      createNode({ kind: 'zone', id: from, container: { strategyId: 'strip', config: {} } }),
    );
    built.store.registerNode(
      createNode({ kind: 'panel', id: asNodeId(arrivalId), parentId: from }),
    );
    built.store.showNode(asNodeId(arrivalId));
  }
  built.h.destroy();
  return { h: new ContainerHost(built.store, Z, registry), store: built.store, registry };
}

describe('a drop previewed through a wrapper', () => {
  it('desktop previews an icon cell drop mirrored, as it commits', async () => {
    const config = { iconFrom: 'top-right', inner: { cols: 4, cell: { h: 50 } } };
    const request = {
      insertId: 'i0',
      insertIndex: 0,
      cursor: { x: 390, y: 60 },
      cell: { col: 0, row: 1 },
    };
    const { preview, after } = await previewAndCommit(
      desktopStrategy(gridStrategy) as never,
      config,
      [{ id: 'i0', placement: { icon: true } }],
      request,
    );
    expect(preview.isPreview).toBe(true);
    expect(preview.placements.get(asNodeId('i0'))).toMatchObject({ x: 300, y: 50, w: 100, h: 50 });
    expect(preview.placements).toEqual(after.placements);
  });

  it('page previews an arrival in a cell below its bar, as it commits', async () => {
    const config = { bar: 20, barSide: 'top', inner: { cols: 2, cell: { h: 40 } } };
    const request = {
      insertId: 'new',
      insertIndex: 1,
      cursor: { x: 150, y: 100 },
      cell: { col: 1, row: 1 },
    };
    const { preview, after } = await previewAndCommit(
      pageStrategy(gridStrategy) as never,
      config,
      [{ id: 'a' }],
      request,
      { w: 200, h: 200 },
    );
    expect(preview.isPreview).toBe(true);
    expect(preview.placements.get(asNodeId('new'))).toMatchObject({ x: 100, y: 60, w: 100, h: 40 });
    expect(preview.placements).toEqual(after.placements);
    expect(preview.channels).toEqual(after.channels);
  });

  it('floating over a full grid refuses a tile, so its host shows the incumbent', () => {
    const config = { inner: { cols: 1, maxItems: 1 } };
    const { h, store, registry } = withArrival(
      floatingStrategy(gridStrategy) as never,
      config,
      [{ id: 'incumbent' }],
      'newcomer',
    );
    h.setViewport({ w: 200, h: 100 });
    const request = { insertId: 'newcomer', insertIndex: 0, cursor: { x: 20, y: 30 } };
    const world = createDropWorld(store, registry);
    const hover = hoverFor(Z, request);
    expect(checkAccept(world, asNodeId('newcomer'), hover)).toBe(false);
    // As a drag does, the host gets a preview only with the accepted hover's outcome.
    const outcome = dropOutcomeFor(world, asNodeId('newcomer'), hover);
    if (outcome) h.setPreview({ ...request, outcome });
    const shown = h.layout();
    expect(shown.isPreview).toBe(false);
    expect([...shown.placements.keys()]).toEqual([asNodeId('incumbent')]);
    h.destroy();
  });
});
