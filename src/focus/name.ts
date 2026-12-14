import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';

/**
 * The node's accessible name. `meta.title` is the reserved key for it; without
 * one, the node's kind plus its one-based position among siblings, and failing
 * that its id.
 */
export function accessibleName(store: Store, id: NodeId): string {
  return nameIn(store, id, false);
}

/** Structural events announce synchronously, including while publication is pending. */
export function announcementName(store: Store, id: NodeId): string {
  return nameIn(store, id, true);
}

function nameIn(store: Store, id: NodeId, truth: boolean): string {
  const read = (id: NodeId) => (truth ? store.getNodeTruth(id) : store.getNode(id));
  const node = read(id);
  if (!node) return String(id);
  const title = node.meta?.title;
  if (typeof title === 'string' && title.trim().length > 0) return title;
  if (!node.kind) return String(id);
  const parentId = node.membership?.parentId;
  const order =
    parentId !== undefined
      ? (read(parentId)?.container?.childOrder ?? [])
      : truth
        ? store.rootIdsTruth
        : store.rootIds;
  const at = order.indexOf(id);
  return at >= 0 ? `${node.kind} ${at + 1}` : String(node.kind);
}
