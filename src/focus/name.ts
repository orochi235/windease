import type { NodeId } from '../node.js';
import type { StoreView } from '../store/view.js';

/**
 * The node's accessible name. `meta.title` is the reserved key for it; without
 * one, the node's kind plus its one-based position among siblings, and failing
 * that its id.
 *
 * Chrome names what it draws, from `store.published`. A structural event
 * announces synchronously, while publication may be pending, from `store.truth`.
 */
export function accessibleName(view: StoreView, id: NodeId): string {
  const node = view.getNode(id);
  if (!node) return String(id);
  const title = node.meta?.title;
  if (typeof title === 'string' && title.trim().length > 0) return title;
  if (!node.kind) return String(id);
  const parentId = node.membership?.parentId;
  const order =
    parentId === undefined ? view.rootIds : (view.getNode(parentId)?.container?.childOrder ?? []);
  const at = order.indexOf(id);
  return at >= 0 ? `${node.kind} ${at + 1}` : String(id);
}
