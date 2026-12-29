import { CycleError, InvariantViolationError } from '../../errors.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  assertParentStays,
  assertUnlocked,
  clampIndex,
  isDescendantOf,
  isSameRecord,
  replaceMembership,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitMoved } from '../events.js';
import {
  APPLY_DOCK_METADATA,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  PLACE_ARRIVAL,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from '../options.js';
import { captureDeparture, departFrom, landOn } from '../participants.js';
import { applyArrival, assertPlacementPatch } from '../patches.js';
import { release as releasePin } from '../pins.js';
import { linkChanges } from '../transaction.js';
import { arrange } from './order.js';
import { reorderInParent } from './reorder.js';
import { fallback, settle, showArrival, standingIn } from './settle.js';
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
  assertMoveTarget(c, newParent, id);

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
    opts?.[PLACE_ARRIVAL]?.(id);
    if (opts?.[STACK_ARRIVAL] === true && keepsSelection()) {
      showArrival(c, newParentId, id, 'moved', true);
    }
    return;
  }
  const containedFocus =
    c.focusedId !== null && (c.focusedId === id || isDescendantOf(c, c.focusedId, id));
  const { transit, placement } = node.membership;
  release(transit);
  const keepsSelection = captureArrivalSelection(c, newParentId);
  const sourceOrder = fromContainer.childOrder;
  const fromIndex = sourceOrder.indexOf(id);
  const departed = new Map([[id, standingIn(c.store.truth, requireNode(c, fromParentId), node)]]);
  const beforeDeparture = captureDeparture(c, fromParentId);
  // While the slot it reports is still the one it held.
  if (!newParent.container?.allowsPinning) releasePin(c, id);
  arrange(c, fromParentId, { remove: new Set([id]) });
  replaceMembership(c, id, (s) => ({ ...s, parentId: newParentId }));
  const insertIndex = clampIndex(at, newParent.container?.childOrder.length ?? 0);
  const { after: landed } = arrange(c, newParentId, { run: [id], at: insertIndex });
  linkChanges(c, [id, fromParentId, newParentId]);
  transit.send('beginClaim');

  applyArrival(c, id, arrival, true);
  opts?.[APPLY_DOCK_METADATA]?.(id);

  const toIndex = landed.indexOf(id);
  emitMoved(
    c.store.events,
    { id, fromParentId, toParentId: newParentId, fromIndex, toIndex },
    { order: sourceOrder, placements: new Map([[id, placement]]), containedFocus },
  );
  departFrom(c, fromParentId, id, beforeDeparture);
  trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);
  transit.send('settle');

  fallback(c, fromParentId, departed, sourceOrder, 'moved');
  settle(c, {
    removedFrom: [fromParentId],
    moved: [id],
    keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
  });
  const arrived = () => isSameRecord(c, id, node.lifecycle);
  if (!arrived()) return;
  opts?.[PLACE_ARRIVAL]?.(id);
  landOn(c, newParentId, [id]);
  if (opts?.[STACK_ARRIVAL] !== false && keepsSelection() && arrived()) {
    showArrival(c, newParentId, id, 'moved', opts?.[STACK_ARRIVAL]);
  }
}

/** Match the destination requirements of child registration and rehome. */
export function assertMoveTarget(c: StoreCore, target: Node, sourceId?: NodeId): void {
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
  assertParentStays(c, target.id, sourceId);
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
