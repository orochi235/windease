import { CycleError, InvariantViolationError } from '../../errors.js';
import type { Node, NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  assertUnlocked,
  clampIndex,
  isDescendantOf,
  replaceMembership,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitMoved } from '../events.js';
import {
  APPLY_DOCK_METADATA,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from '../options.js';
import { departFrom, landOn } from '../participants.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { linkChanges } from '../transaction.js';
import { writeChildOrder } from './order.js';
import { reorderInParent } from './reorder.js';
import { clampPins, fallback, settle, showArrival } from './settle.js';
import { assertMoveSource, release } from './transit.js';

export function moveNode(
  c: StoreCore,
  id: NodeId,
  newParentId: NodeId,
  at?: number,
  opts?: WrapperMoveOptions,
): void {
  const membership = c.nodes.get(id)?.membership;
  const from = membership?.parentId;
  // What a transfer cleans up behind it belongs to the same history step.
  if (membership && (from !== newParentId || (opts?.clearCell && 'cell' in membership.placement))) {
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
  assertMoveSource(node);
  assertMoveUnlocked(c, id, node.membership.parentId, newParentId, 'moveNode', opts);
  const newParent = requireNode(c, newParentId);
  if (id === newParentId || isDescendantOf(c, newParentId, id)) {
    throw new CycleError(id, newParentId);
  }
  assertMoveTarget(newParent, id);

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
    const keepsSelection = captureArrivalSelection(c, newParentId);
    reorderInParent(c, id, index, { ...opts, force: true });
    opts?.[APPLY_DOCK_METADATA]?.(id);
    if (opts?.[STACK_ARRIVAL] === true && keepsSelection()) {
      showArrival(c, newParentId, id, 'moved', true);
    }
    return;
  }
  const { transit, placement } = node.membership;
  release(transit);
  const keepsSelection = captureArrivalSelection(c, newParentId);
  const sourceOrder = fromContainer.childOrder;
  const fromIndex = sourceOrder.indexOf(id);
  const wasVisible = node.lifecycle.state === 'visible';
  writeChildOrder(
    c,
    fromParentId,
    sourceOrder.filter((cid) => cid !== id),
  );
  replaceMembership(c, id, (s) => ({ ...s, parentId: newParentId }));
  const spliced = [...(newParent.container?.childOrder ?? [])];
  const insertIndex = clampIndex(at, spliced.length);
  spliced.splice(insertIndex, 0, id);
  writeChildOrder(c, newParentId, placeRespectingPins(spliced, id, insertIndex, c.pinnedIndexOf));
  linkChanges(c, [id, fromParentId, newParentId]);
  clampPins(c, newParentId);
  clampPins(c, fromParentId, true);
  transit.send('beginClaim');

  if ('cell' in placement && !(arrival && 'cell' in arrival)) releaseCell(c, id);
  if (arrival) applyPlacementPatch(c, id, arrival);
  opts?.[APPLY_DOCK_METADATA]?.(id);

  const toIndex = c.nodes.get(newParentId)?.container?.childOrder.indexOf(id) ?? insertIndex;
  emitMoved(
    c.store.events,
    { id, fromParentId, toParentId: newParentId, fromIndex, toIndex },
    { order: sourceOrder, placements: new Map([[id, placement]]), focusedId: c.focusedId },
    () => departFrom(c, fromParentId, id),
  );
  trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);
  transit.send('settle');

  fallback(c, fromParentId, id, sourceOrder, 'moved', wasVisible);
  settle(c, {
    removedFrom: [fromParentId],
    addedTo: [newParentId],
    moved: [id],
    keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
  });
  landOn(c, newParentId, [id]);
  if (opts?.[STACK_ARRIVAL] !== false && keepsSelection()) {
    showArrival(c, newParentId, id, 'moved', opts?.[STACK_ARRIVAL]);
  }
}

/** Match the destination requirements of child registration and rehome. */
export function assertMoveTarget(target: Node, sourceId?: NodeId): void {
  const context = { newParentId: target.id, ...(sourceId === undefined ? {} : { id: sourceId }) };
  if (!target.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `target ${target.id} has no container capability`,
      context,
    );
  }
  if (target.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'move-destroyed-parent',
      `target ${target.id} is destroyed`,
      context,
    );
  }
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
