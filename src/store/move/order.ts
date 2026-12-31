import type { NodeId } from '../../node.js';
import { type Arrangement, arrangeOrder } from '../../pinning.js';
import { focusedChildOf, type StoreCore } from '../core.js';
import { emitReordered, peerRecords } from '../events.js';
import { isPinned } from '../reads.js';
import { markDirty } from '../transaction.js';
import { writeNode } from '../write.js';

export interface Arranged {
  readonly before: readonly NodeId[];
  readonly after: readonly NodeId[];
}

/**
 * Change which children a container has, or their order. The only writer of
 * `childOrder` on a container that exists (`scripts/one-order-writer.grit`):
 * a pin holds whatever slot it had in the order this replaces, so nothing
 * else has to keep the two in step.
 *
 * Reports each child the change displaced. Where a `run` landed is the
 * caller's to report, since only it knows whether that was a move.
 */
export function arrange(c: StoreCore, parentId: NodeId, change: Arrangement): Arranged {
  const node = c.nodes.get(parentId);
  if (!node?.container) return { before: [], after: [] };
  const before = node.container.childOrder;
  const after = arrangeOrder(before, change, (id) => isPinned(c.nodes, id));
  if (after.length === before.length && after.every((id, index) => id === before[index])) {
    return { before, after: before };
  }
  c.captureRecentTab(node);
  c.captureParentRecentTab(node.membership?.parentId);
  const container = { ...node.container, childOrder: after };
  if ('remove' in change && container.recentIds)
    container.recentIds = container.recentIds.filter((id) => !change.remove.has(id));
  writeNode(c, parentId, { ...node, container });
  markDirty(c, parentId, { bypass: true });
  if ('remove' in change) {
    const left = before.filter((id) => !change.remove.has(id));
    // Compaction alone is implicit for unpinned children. A pin reports its
    // actual slot, even if its position in the compacted order stayed put.
    emitOrderChanges(
      c,
      parentId,
      before,
      after,
      (id, index) => left[index] !== id || isPinned(c.nodes, id),
    );
  } else if ('exact' in change || 'replacement' in change) {
    emitOrderChanges(c, parentId, before, after);
  }
  return { before, after };
}

/** Report each child whose index differs between two orders. */
function emitOrderChanges(
  c: StoreCore,
  parentId: NodeId,
  before: readonly NodeId[],
  after: readonly NodeId[],
  reports: (id: NodeId, index: number) => boolean = () => true,
): void {
  const focusedBefore = focusedChildOf(c, parentId);
  const peers = focusedBefore ? peerRecords(c.nodes, before) : undefined;
  const previous = new Map(before.map((id, index) => [id, index]));
  for (const [toIndex, id] of after.entries()) {
    const fromIndex = previous.get(id);
    if (fromIndex !== undefined && fromIndex !== toIndex && reports(id, toIndex)) {
      emitReordered(c.store.events, { parentId, id, fromIndex, toIndex }, before, {
        focusedBefore,
        peers,
      });
    }
  }
}
