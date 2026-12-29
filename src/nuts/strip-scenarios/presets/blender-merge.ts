import { placementOf } from '../../../layout/placement-of.js';
import type { StripConfig } from '../../../layout/strip/config.js';
import { explicitAxis, shareAxis, withShare } from '../../../layout/strip/extent.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import type { Store } from '../../../store/index.js';

/** Settle the splits after areas merge or a zoom stops holding a split in place. */
export function followBlenderMerges(store: Store, rootId: NodeId): () => void {
  const settle = () => store.transact(() => settleSplit(store, rootId, rootId), 'blender-merge');
  const unregistered = store.events.on('node.unregistered', settle);
  const moved = store.events.on('node.moved', settle);
  const configChanged = store.events.on('container.configChanged', ({ from, to }) => {
    const zoom = (strategyOptions(from) as StripConfig).zoom;
    if (zoom !== undefined && zoom !== (strategyOptions(to) as StripConfig).zoom) settle();
  });
  return () => {
    unregistered();
    moved();
    configChanged();
  };
}

function splitConfig(node: Node): StripConfig | undefined {
  if (node.container?.strategyId === 'strip') return strategyOptions(node.container.config);
}

/** Settle descendants first, then remove or flatten the split their changes left behind. */
function settleSplit(store: Store, id: NodeId, rootId: NodeId): void {
  const node = store.truth.getNode(id);
  if (!node?.container || !splitConfig(node)) return;
  for (const child of node.container.childOrder) settleSplit(store, child, rootId);
  if (id !== rootId) settleSlot(store, id);
}

function settleSlot(store: Store, id: NodeId): void {
  const node = store.truth.getNode(id);
  if (!node?.container) return;
  const config = splitConfig(node);
  const parentId = node.membership?.parentId;
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  const parentConfig = parent && splitConfig(parent);
  if (!config || !parentConfig) return;
  const children = node.container.childOrder;
  // Its destroy lock prevents a gesture from burying the split and its editors.
  if (children.length === 0) {
    store.unregisterNode(id, { force: true });
  } else if (children.length === 1) {
    const survivor = children[0]!;
    store.unsplit(id, { force: true });
    settleSlot(store, survivor);
  } else if (
    (config.axis ?? 'x') === (parentConfig.axis ?? 'x') &&
    parentConfig.zoom !== id &&
    !children.some((child) => child === config.zoom)
  ) {
    flatten(store, node, children, config.axis ?? 'x', config.gap ?? 0);
  }
}

/** Pass the split's slot to its children in the units in which it was saved. */
function flatten(
  store: Store,
  node: Node,
  children: readonly NodeId[],
  axis: 'x' | 'y',
  gap: number,
): void {
  const slot = nodeToLayoutItem(node);
  const fixed = explicitAxis(slot, axis);
  const key = axis === 'x' ? 'w' : 'h';
  let remaining =
    fixed === undefined ? (shareAxis(slot, axis) ?? 1) : fixed - gap * (children.length - 1);
  let total = 0;
  const flexible: { id: NodeId; weight: number; placement: ReturnType<typeof placementOf> }[] = [];
  for (const id of children) {
    const child = store.truth.getNode(id);
    if (!child) continue;
    const item = nodeToLayoutItem(child);
    const pixels = explicitAxis(item, axis);
    if (pixels !== undefined) {
      if (fixed !== undefined) remaining -= pixels;
    } else {
      const weight = shareAxis(item, axis) ?? 1;
      total += weight;
      flexible.push({ id, weight, placement: placementOf(item) });
    }
  }
  for (const { id, weight, placement } of flexible) {
    const extent = Math.max(0, remaining) * (weight / total);
    const patch =
      fixed === undefined
        ? { share: withShare(placement.share, axis, extent) }
        : { size: { ...placement.size, [key]: extent } };
    store.patchPlacement(id, patch, { force: true });
  }
  store.unsplit(node.id, { force: true });
}
