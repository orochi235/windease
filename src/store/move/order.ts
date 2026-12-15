import type { NodeId } from '../../node.js';
import type { StoreCore } from '../core.js';
import { emitReordered } from '../events.js';

/** Write order before publishing it, so dependent memberships and pins can follow. */
export function stageChildOrder(c: StoreCore, parentId: NodeId, childOrder: NodeId[]): () => void {
  const node = c.nodes.get(parentId);
  if (!node?.container) return () => {};
  c.nodes.set(parentId, { ...node, container: { ...node.container, childOrder } });
  return c.publisher.stageDirty(parentId, { bypass: true });
}

/** Report an order only while that version is still the live order. */
export function emitOrderChanges(
  c: StoreCore,
  parentId: NodeId,
  before: readonly NodeId[],
  after: readonly NodeId[],
  explicit = false,
): void {
  const previous = new Map(before.map((id, index) => [id, index]));
  for (const [toIndex, id] of after.entries()) {
    if (c.nodes.get(parentId)?.container?.childOrder !== after) break;
    const fromIndex = previous.get(id);
    if (fromIndex !== undefined && fromIndex !== toIndex) {
      emitReordered(
        c.store.events,
        { parentId, id, fromIndex, toIndex },
        before,
        explicit ? { explicitOrder: after } : undefined,
      );
    }
  }
}
