import { CycleError, InvariantViolationError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  clampIndex,
  isDescendantOf,
  replaceContainer,
  replaceMembership,
  replaceNode,
  requireNode,
  runStoreCallback,
  type StoreCore,
} from '../core.js';
import {
  APPLY_DOCK_METADATA,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  type WrapperMoveOptions,
} from '../options.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { reorderInParent } from './reorder.js';
import { fallback, settle, showArrival } from './settle.js';

export function moveNode(
  c: StoreCore,
  id: NodeId,
  newParentId: NodeId,
  at?: number,
  opts?: WrapperMoveOptions,
): void {
  const from = c.nodes.get(id)?.membership?.parentId;
  const source = from === undefined ? undefined : c.nodes.get(from)?.container;
  if (from !== newParentId && (source?.autoPrune || source?.autoUnsplit)) {
    c.store.transact(() => moveOne(c, id, newParentId, at, opts), 'moveNode');
    return;
  }
  moveOne(c, id, newParentId, at, opts);
}

function moveOne(
  c: StoreCore,
  id: NodeId,
  newParentId: NodeId,
  at: number | undefined,
  opts: WrapperMoveOptions | undefined,
): void {
  const node = requireNode(c, id);
  if (!node.membership) {
    throw new InvariantViolationError('move-unparented', `cannot move unparented node ${id}`, {
      id,
    });
  }
  assertMoveUnlocked(c, id, node.membership.parentId, newParentId, 'moveNode', opts);
  const newParent = requireNode(c, newParentId);
  if (id === newParentId || isDescendantOf(c, newParentId, id)) {
    throw new CycleError(id, newParentId);
  }
  if (!newParent.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `target ${newParentId} has no container capability`,
      { newParentId, id },
    );
  }

  const fromParentId = node.membership.parentId;
  const fromContainer = c.nodes.get(fromParentId)?.container;
  if (!fromContainer) {
    throw new InvariantViolationError(
      'orphan-source',
      `node ${id} reports parent ${fromParentId} which is not a container`,
      { id, fromParentId },
    );
  }
  const arrival = opts?.arrivalPlacement && { ...opts.arrivalPlacement };
  if (arrival) assertPlacementPatch(c, id, arrival, opts);
  if (fromParentId === newParentId) {
    // Same-parent moves keep their existing move permissions.
    const index = at ?? fromContainer.childOrder.length - 1;
    reorderInParent(c, id, index, { ...opts, force: true });
    opts?.[APPLY_DOCK_METADATA]?.(id);
    return;
  }
  const events = c.store.events;

  // Transit: idle → releasing
  const transit = node.membership.transit;
  const transitPrev = transit.state;
  runStoreCallback(c, () => transit.send('beginRelease'));
  replaceNode(c, id);
  events.emit('node.transitioned', {
    id,
    machine: 'transit',
    from: transitPrev,
    to: transit.state,
  });

  const sourceOrder = c.nodes.get(fromParentId)?.container?.childOrder ?? fromContainer.childOrder;
  const fromIndex = sourceOrder.indexOf(id);
  // Remove from old parent
  replaceContainer(c, fromParentId, (cap) => ({
    ...cap,
    childOrder: cap.childOrder.filter((cid) => cid !== id),
  }));

  // Complete both parent links before a claiming observer reads the tree.
  replaceMembership(c, id, (s) => ({ ...s, parentId: newParentId }));
  c.publisher.markDirty(fromParentId, { bypass: true });
  c.publisher.markDirty(newParentId, { bypass: true });
  const insertIndex = clampIndex(at, newParent.container.childOrder.length);
  replaceContainer(c, newParentId, (cap) => {
    const spliced = [...cap.childOrder];
    spliced.splice(insertIndex, 0, id);
    return {
      ...cap,
      childOrder: placeRespectingPins(spliced, id, insertIndex, c.pinnedIndexOf),
    };
  });
  c.publisher.joinStructuralChanges([id, fromParentId, newParentId]);

  // Transit: releasing → claiming
  runStoreCallback(c, () => transit.send('beginClaim'));
  replaceNode(c, id);
  events.emit('node.transitioned', {
    id,
    machine: 'transit',
    from: 'releasing',
    to: 'claiming',
  });

  const toIndex = c.nodes.get(newParentId)?.container?.childOrder.indexOf(id) ?? insertIndex;
  if (!(arrival && 'cell' in arrival)) releaseCell(c, id);
  if (arrival) applyPlacementPatch(c, id, arrival);
  opts?.[APPLY_DOCK_METADATA]?.(id);

  events.emit('node.moved', { id, fromParentId, toParentId: newParentId, fromIndex, toIndex });
  trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);

  // Transit: claiming → idle
  runStoreCallback(c, () => transit.send('settle'));
  replaceNode(c, id);
  c.publisher.markDirty(id, { machine: 'transit', bypass: true });
  events.emit('node.transitioned', {
    id,
    machine: 'transit',
    from: 'claiming',
    to: transit.state,
  });

  fallback(c, fromParentId, id, sourceOrder, 'moved');
  settle(c, {
    removedFrom: [fromParentId],
    addedTo: [newParentId],
    moved: [id],
    keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
  });
  showArrival(c, newParentId, id);
}

/** The locks `moveNode` honors. Not the parent's `arrange`, even within one
 *  parent: freezing drag-reordering is `lock.move` on the children. */
export function assertMoveUnlocked(
  c: StoreCore,
  id: NodeId,
  fromParentId: NodeId,
  toParentId: NodeId,
  operation: string,
  opts?: WrapperMoveOptions,
): void {
  assertUnlocked(c, id, 'move', operation, opts);
  if (opts?.[FILL_NEW_WRAPPER] !== toParentId) {
    assertUnlocked(c, toParentId, 'accept', operation, opts);
  }
  assertUnlocked(c, fromParentId, 'dragOut', operation, opts);
}
