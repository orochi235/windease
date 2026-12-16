import { CycleError, InvariantViolationError } from '../../errors.js';
import type { Node, NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  assertUnlocked,
  clampIndex,
  isDescendantOf,
  requireNode,
  type StoreCore,
  stageMembershipReplacement,
} from '../core.js';
import { emitAround } from '../events.js';
import {
  ADMIT_MOVE,
  APPLY_DOCK_METADATA,
  ASSERT_MOVE_DESTINATION,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from '../options.js';
import { departFrom, landOn } from '../participants.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { linkChanges } from '../transaction.js';
import { stageChildOrder } from './order.js';
import { reorderInParent } from './reorder.js';
import { fallback, settle, showArrival, stageClampedPins } from './settle.js';
import { advanceTransit, assertMoveSource, releaseForMove } from './transit.js';

export function moveNode(
  c: StoreCore,
  id: NodeId,
  newParentId: NodeId,
  at?: number,
  opts?: WrapperMoveOptions,
): void {
  const membership = c.nodes.get(id)?.membership;
  const from = membership?.parentId;
  // A move listener can enable coalescing before settle, so bracket every
  // transfer. The resulting cleanup belongs to the same history step.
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
  if (opts?.[ADMIT_MOVE]?.() === false) return;
  const node = requireNode(c, id);
  if (!node.membership) {
    throw new InvariantViolationError('move-unparented', `cannot move unparented node ${id}`, {
      id,
    });
  }
  assertMoveSource(c, node);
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
  const events = c.store.events;

  const transit = node.membership.transit;
  releaseForMove(c, [transit], () => {
    assertMoveTarget(requireNode(c, newParentId), id);
    opts?.[ASSERT_MOVE_DESTINATION]?.();
    assertMoveSource(c, node);
    assertMoveUnlocked(c, id, fromParentId, newParentId, 'moveNode', opts);
  });
  const keepsSelection = captureArrivalSelection(c, newParentId);

  const sourceOrder = c.nodes.get(fromParentId)?.container?.childOrder ?? fromContainer.childOrder;
  const fromIndex = sourceOrder.indexOf(id);
  const released = c.nodes.get(id);
  const wasVisible = released?.lifecycle.state === 'visible';
  const carriedCell = released?.membership?.placement.cell;
  // Remove from old parent
  const reportSource = stageChildOrder(
    c,
    fromParentId,
    sourceOrder.filter((cid) => cid !== id),
  );

  // Complete both parent links before a claiming observer reads the tree.
  const reportMember = stageMembershipReplacement(c, id, (s) => ({ ...s, parentId: newParentId }));
  const spliced = [...(c.nodes.get(newParentId)?.container?.childOrder ?? [])];
  const insertIndex = clampIndex(at, spliced.length);
  spliced.splice(insertIndex, 0, id);
  const order = placeRespectingPins(spliced, id, insertIndex, c.pinnedIndexOf);
  const reportTarget = stageChildOrder(c, newParentId, order);
  linkChanges(c, [id, fromParentId, newParentId]);
  const reportTargetPins = stageClampedPins(c, newParentId);
  const reportSourcePins = stageClampedPins(c, fromParentId, true);
  reportTargetPins?.();
  reportSourcePins?.();
  reportSource();
  reportMember();
  reportTarget();

  advanceTransit(c, transit, 'beginClaim');

  if (
    !(arrival && 'cell' in arrival) &&
    c.nodes.get(id)?.membership?.placement.cell === carriedCell
  ) {
    releaseCell(c, id);
  }
  if (arrival) applyPlacementPatch(c, id, arrival);
  opts?.[APPLY_DOCK_METADATA]?.(id);

  const toIndex = c.nodes.get(newParentId)?.container?.childOrder.indexOf(id) ?? insertIndex;
  emitAround(events, () => departFrom(c, fromParentId, id), 'node.moved', {
    id,
    fromParentId,
    toParentId: newParentId,
    fromIndex,
    toIndex,
  });
  trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);

  advanceTransit(c, transit, 'settle');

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
