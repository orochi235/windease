import { shareAxis, withShare } from '../../../layout/strip/extent.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import { blenderSplitFloor } from './blender.js';

/**
 * Keep a Blender preset's splits true to the areas they hold as its seams merge
 * areas away: a split left with one child gives that child its place, and the
 * others take the floor their remaining children need. Returns the unsubscribe.
 */
export function followBlenderMerges(store: Store, rootId: NodeId): () => void {
  return store.events.on('node.unregistered', () => {
    store.transact(() => settleSplit(store, rootId), 'blender-merge');
  });
}

const axisOf = (store: Store, id: NodeId) =>
  (store.truth.getNode(id)?.container?.config as { axis?: 'x' | 'y' } | undefined)?.axis ?? 'x';

/** Settle the splits inside `id`, then `id` itself. The root stays whatever it holds. */
function settleSplit(store: Store, id: NodeId): void {
  for (const child of [...(store.truth.getNode(id)?.container?.childOrder ?? [])]) {
    if (store.truth.getNode(child)?.container) settleSplit(store, child);
  }
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  if (!node?.container || parentId === undefined) return;
  const children = node.container.childOrder;
  const [survivor] = children;
  if (survivor !== undefined && children.length === 1) {
    // `force`: the split's destroy lock is there to stop a merge from taking its areas.
    store.unsplit(id, { force: true });
    if (
      store.truth.getNode(survivor)?.container &&
      axisOf(store, survivor) === axisOf(store, parentId)
    )
      flatten(store, survivor, axisOf(store, parentId));
    return;
  }
  const floors = children.map((c) => store.truth.getNode(c)?.hints?.minSize ?? { w: 0, h: 0 });
  store.setHints(id, { minSize: blenderSplitFloor(axisOf(store, id), floors) });
}

/** Replace a split by its children in a parent on the same axis, dividing its share among them. */
function flatten(store: Store, id: NodeId, axis: 'x' | 'y'): void {
  const shareOf = (child: NodeId) => {
    const node = store.truth.getNode(child);
    return (node && shareAxis(nodeToLayoutItem(node), axis)) ?? 1;
  };
  const children = store.truth.getNode(id)?.container?.childOrder ?? [];
  const unit = shareOf(id) / children.reduce((sum, child) => sum + shareOf(child), 0);
  for (const child of children) {
    const share = withShare(store.truth.getPlacement(child).share, axis, shareOf(child) * unit);
    store.patchPlacement(child, { share }, { force: true });
  }
  store.unsplit(id, { force: true });
}
