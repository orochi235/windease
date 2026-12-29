import { placementOf } from '../../../layout/placement-of.js';
import type { StripConfig } from '../../../layout/strip/config.js';
import { explicitAxis, shareAxis, withShare } from '../../../layout/strip/extent.js';
import { stripStrategy } from '../../../layout/strip/index.js';
import {
  layoutInput,
  layoutRow,
  nodeToLayoutItem,
  UNHOSTED,
} from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import type { Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import type { Store } from '../../../store/index.js';

/** Settle the splits after areas merge or a zoom stops holding a split in place. */
export function followBlenderMerges(
  store: Store,
  rootId: NodeId,
  viewport: () => Size,
): () => void {
  const settle = () =>
    store.transact(() => settleSplit(store, rootId, rootId, viewport), 'blender-merge');
  const unregistered = store.events.on('node.unregistered', settle);
  const moved = store.events.on('node.moved', settle);
  const shown = store.events.on('node.transitioned', ({ to }) => {
    if (to === 'visible') settle();
  });
  const configChanged = store.events.on('container.configChanged', ({ from, to }) => {
    const zoom = (strategyOptions(from) as StripConfig).zoom;
    if (zoom !== undefined && zoom !== (strategyOptions(to) as StripConfig).zoom) settle();
  });
  return () => {
    unregistered();
    moved();
    shown();
    configChanged();
  };
}

function splitConfig(node: Node): StripConfig | undefined {
  if (node.container?.strategyId === 'strip') return strategyOptions(node.container.config);
}

/** Settle descendants first, then remove or flatten the split their changes left behind. */
function settleSplit(store: Store, id: NodeId, rootId: NodeId, viewport: () => Size): void {
  const node = store.truth.getNode(id);
  if (!node?.container || !splitConfig(node)) return;
  for (const child of node.container.childOrder) settleSplit(store, child, rootId, viewport);
  if (id !== rootId) settleSlot(store, id, viewport);
}

function settleSlot(store: Store, id: NodeId, viewport: () => Size): void {
  const node = store.truth.getNode(id);
  if (!node?.container) return;
  const config = splitConfig(node);
  const parentId = node.membership?.parentId;
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  const parentConfig = parent && splitConfig(parent);
  if (!config || !parent || !parentConfig) return;
  const children = node.container.childOrder;
  // Its destroy lock prevents a gesture from burying the split and its editors.
  if (children.length === 0) {
    store.unregisterNode(id, { force: true });
  } else if (children.length === 1) {
    const survivor = children[0]!;
    store.unsplit(id, { force: true });
    settleSlot(store, survivor, viewport);
  } else if (
    (config.axis ?? 'x') === (parentConfig.axis ?? 'x') &&
    parentConfig.zoom !== id &&
    !children.some((child) => child === config.zoom)
  ) {
    flatten(store, node, parent, config.axis ?? 'x', viewport());
  }
}

function measure(store: Store, node: Node, container: Size) {
  const row = layoutRow(store.truth, node.id, UNHOSTED);
  const { zoom: _zoom, ...options } = splitConfig(node)!;
  return {
    ...row,
    placements: stripStrategy.layout(
      layoutInput(row, UNHOSTED, { container, options, state: undefined }),
    ).placements,
  };
}

function measureAt(store: Store, node: Node, viewport: Size): Size | undefined {
  const parent = store.truth.getParent(node.id);
  if (!parent) return viewport;
  if (!splitConfig(parent)) return undefined;
  const box = measureAt(store, parent, viewport);
  return box && measure(store, parent, box).placements.get(node.id);
}

/** Transfer resolved extents into the parent row, using a common unit for its shares. */
function flatten(store: Store, node: Node, parent: Node, axis: 'x' | 'y', viewport: Size): void {
  const parentBox = measureAt(store, parent, viewport);
  if (!parentBox) return;
  const outer = measure(store, parent, parentBox);
  const slot = outer.placements.get(node.id);
  // A hidden or unplaced split keeps its structure until there is a slot to measure.
  if (!slot) return;
  const inner = measure(store, node, slot);
  const key = axis === 'x' ? 'w' : 'h';
  const fixed = explicitAxis(nodeToLayoutItem(node), axis) !== undefined;
  const writeShare = (item: { id: string; placement?: unknown }, pixels: number) => {
    const { share } = store.truth.getPlacement(item.id as NodeId);
    store.patchPlacement(
      item.id as NodeId,
      { share: withShare(share as Parameters<typeof withShare>[0], axis, pixels) },
      { force: true },
    );
  };
  const rebase = (row: ReturnType<typeof measure>, excluded?: NodeId) => {
    let pixels = 0;
    let shares = 0;
    for (const item of row.items) {
      if (explicitAxis(item, axis) !== undefined) continue;
      const rect = row.placements.get(item.id);
      if (!rect) continue;
      pixels += rect[key];
      shares += shareAxis(item, axis) ?? 1;
      if (item.id !== excluded) writeShare(item, rect[key]);
    }
    if (shares === 0) return;
    for (const hidden of row.hidden) {
      const item = { id: hidden.id, placement: hidden.placement };
      if (explicitAxis(item, axis) === undefined)
        writeShare(item, ((shareAxis(item, axis) ?? 1) * pixels) / shares);
    }
  };
  if (!fixed) {
    rebase(outer, node.id);
    rebase(inner);
  }
  for (const item of inner.items) {
    const rect = inner.placements.get(item.id);
    if (rect && (fixed || explicitAxis(item, axis) !== undefined)) {
      store.patchPlacement(
        item.id as NodeId,
        { size: { ...placementOf(item).size, [key]: rect[key] } },
        { force: true },
      );
    }
  }
  store.unsplit(node.id, { force: true });
}
