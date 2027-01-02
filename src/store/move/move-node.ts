import { CycleError, InvariantViolationError } from '../../errors.js';
import { effectiveStack } from '../../focus/arrangement.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { captureArrivalSelection } from '../container.js';
import {
  arrivalVisit,
  arrived,
  assertParentStays,
  assertUnlocked,
  clampIndex,
  isDescendantOf,
  isLiveResident,
  recordArrival,
  replaceMembership,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitMoved, peerRecords } from '../events.js';
import {
  APPLY_DOCK_METADATA,
  DEPARTED,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  PLACE_ARRIVAL,
  RELEASE_INHERITED_PIN,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from '../options.js';
import { captureDeparture, departFrom, landOn } from '../participants.js';
import { applyArrival, assertPlacementPatch } from '../patches.js';
import { release as releasePin } from '../pins.js';
import { linkChanges } from '../transaction.js';
import { arrange } from './order.js';
import { reorderInParent } from './reorder.js';
import { captureStandings, fallback, settle, showArrival } from './settle.js';
import { assertMoveSource, assertParentLives, release } from './transit.js';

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
  const source = c.nodes.get(fromParentId);
  const fromContainer = source?.container;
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
    const beforePlacement = c.nodes.get(id);
    opts?.[APPLY_DOCK_METADATA]?.(id);
    if (isLiveResident(c, node, newParent)) opts?.[PLACE_ARRIVAL]?.(id);
    if (beforePlacement !== c.nodes.get(id) && isLiveResident(c, node, newParent))
      linkChanges(c, [id, newParentId]);
    if (opts?.[STACK_ARRIVAL] === true && isLiveResident(c, node, newParent)) {
      const parent = c.nodes.get(newParentId);
      const child = c.nodes.get(id);
      const stack = parent && effectiveStack(c.store.truth, parent);
      const visit = arrivalVisit(node.lifecycle);
      const select = (deferred: boolean) => {
        if (
          keepsSelection(deferred) &&
          isLiveResident(c, node, newParent) &&
          arrivalVisit(node.lifecycle) === visit
        )
          showArrival(c, newParentId, id, 'moved', true, keepsSelection);
      };
      if (stack && child && !stack.includes(child)) landOn(c, newParentId, [id], undefined, select);
      else select(false);
    }
    return;
  }
  const containedFocus =
    c.focusedId !== null && (c.focusedId === id || isDescendantOf(c, c.focusedId, id));
  const { transit } = node.membership;
  const keepsSelection = captureArrivalSelection(c, newParentId);
  const sourceOrder = fromContainer.childOrder;
  const fromIndex = sourceOrder.indexOf(id);
  const peers = containedFocus ? peerRecords(c.nodes, sourceOrder) : undefined;
  const departed = captureStandings(c.store.truth, source, [node]);
  const beforeDeparture = captureDeparture(c, fromParentId);
  release(transit);
  // While the slot it reports is still the one it held.
  if (opts?.[RELEASE_INHERITED_PIN] || !newParent.container?.allowsPinning) releasePin(c, id);
  arrange(c, fromParentId, { remove: new Set([id]) });
  replaceMembership(c, id, (s) => ({ ...s, parentId: newParentId }));
  const visit = recordArrival(c, node.lifecycle);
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
    {
      parent: source,
      node,
      order: sourceOrder,
      peers,
      containedFocus,
    },
  );
  departFrom(c, fromParentId, id, beforeDeparture, opts?.[DEPARTED]);
  trace('store', `move: ${id} ${fromParentId}@${fromIndex} → ${newParentId}@${toIndex}`);
  transit.send('settle');

  fallback(c, source, departed, sourceOrder, 'moved');
  settle(c, {
    removedFrom: isLiveResident(c, node, source) ? [] : [source],
    moved: [id],
    keepSource: opts?.[KEEP_REPLACED_SLOT_PARENT],
  });
  if (!arrived(c, node, newParent, visit)) return;
  opts?.[PLACE_ARRIVAL]?.(id);
  if (!arrived(c, node, newParent, visit)) return;
  landOn(c, newParentId, [id], undefined, (deferred) => {
    if (
      opts?.[STACK_ARRIVAL] !== false &&
      keepsSelection(deferred) &&
      arrived(c, node, newParent, visit)
    ) {
      showArrival(c, newParentId, id, 'moved', opts?.[STACK_ARRIVAL], keepsSelection);
    }
  });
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
  assertParentLives(target, sourceId);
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
