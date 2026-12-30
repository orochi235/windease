import { InvariantViolationError } from '../../errors.js';
import { observeTransitions } from '../../fsm.js';
import type { Node, NodeId, TransitCap } from '../../node.js';
import type { StoreCore } from '../core.js';
import { markDirty } from '../transaction.js';
import { writeNode } from '../write.js';

/** Begin a move's transit, from wherever an earlier one left off. */
export function release(transit: TransitCap): void {
  if (transit.state !== 'idle') transit.send('settle');
  transit.send('beginRelease');
}

export function assertMoveSource(source: Node): void {
  if (source.lifecycle.state !== 'destroyed') return;
  throw new InvariantViolationError('move-source-unavailable', `source ${source.id} is destroyed`, {
    id: source.id,
  });
}

/** What a move, reorder or new order needs of the parent: one being destroyed takes no arrangement. */
export function assertParentLives(parent: Node, sourceId?: NodeId): void {
  if (parent.lifecycle.state !== 'destroyed') return;
  throw new InvariantViolationError('move-destroyed-parent', `target ${parent.id} is destroyed`, {
    newParentId: parent.id,
    ...(sourceId === undefined ? {} : { id: sourceId }),
  });
}

export function observeTransit(
  c: StoreCore,
  id: NodeId,
  transit: TransitCap,
  isCurrent: () => boolean,
): () => void {
  return observeTransitions(transit, (to, from, event) => {
    if (!isCurrent()) return;
    const live = c.nodes.get(id);
    if (live?.membership?.transit !== transit) return;
    writeNode(c, id, { ...live });
    markDirty(c, id, {
      machine: { name: 'transit', machine: transit, from },
      bypass: event === 'settle',
    });
    c.store.events.emit('node.transitioned', { id, machine: 'transit', from, to });
  });
}
