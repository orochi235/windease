import type { NodeId } from '../../node.js';
import type { StoreCore } from '../core.js';
import { emitReordered } from '../events.js';
import { markDirty } from '../transaction.js';
import { writeNode } from '../write.js';

/** Write an order without reporting it: `emitOrderChanges` names each child that moved. */
export function writeChildOrder(c: StoreCore, parentId: NodeId, childOrder: NodeId[]): void {
  const node = c.nodes.get(parentId);
  if (!node?.container) return;
  writeNode(c, parentId, { ...node, container: { ...node.container, childOrder } });
  markDirty(c, parentId, { bypass: true });
}

/** Report each child whose index differs between two orders. */
export function emitOrderChanges(
  c: StoreCore,
  parentId: NodeId,
  before: readonly NodeId[],
  after: readonly NodeId[],
): void {
  const previous = new Map(before.map((id, index) => [id, index]));
  for (const [toIndex, id] of after.entries()) {
    const fromIndex = previous.get(id);
    if (fromIndex !== undefined && fromIndex !== toIndex) {
      emitReordered(c.store.events, { parentId, id, fromIndex, toIndex }, before, {
        focusedId: c.focusedId,
      });
    }
  }
}
