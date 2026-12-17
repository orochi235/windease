import { InvariantViolationError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import { assertUnlocked, clampIndex, requireNode, type StoreCore } from '../core.js';
import { emitReordered } from '../events.js';
import type { MoveOptions, MutateOptions } from '../options.js';
import { applyPlacementPatch, assertPlacementPatch } from '../patches.js';
import { changePins } from '../pins.js';
import { getPinnedIndex } from '../reads.js';
import { linkChanges } from '../transaction.js';
import { emitOrderChanges, writeChildOrder } from './order.js';
import { clampPins } from './settle.js';

interface ReorderOptions extends MoveOptions {
  /** Pin it at its resolved slot. */
  pinOnReorder?: boolean;
}

export function reorderInParent(
  c: StoreCore,
  id: NodeId,
  at: number,
  opts?: ReorderOptions,
  preserveCell = false,
): void {
  const node = requireNode(c, id);
  if (!node.membership) {
    throw new InvariantViolationError('reorder-unparented', `node ${id} not parented`, { id });
  }
  assertUnlocked(c, id, 'move', 'reorderInParent', opts);
  const parentId = node.membership.parentId;
  const parent = requireNode(c, parentId);
  if (!parent.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `parent ${parentId} has no container`,
      { parentId },
    );
  }
  assertUnlocked(c, parentId, 'arrange', 'reorderInParent', opts);
  const fromIndex = parent.container.childOrder.indexOf(id);
  if (fromIndex < 0) {
    throw new InvariantViolationError(
      'orphan-source',
      `node ${id} not found in parent ${parentId} childOrder`,
      { id, parentId },
    );
  }
  const arrival = opts?.arrivalPlacement && { ...opts.arrivalPlacement };
  if (arrival) assertPlacementPatch(c, id, arrival, opts);
  const previous = parent.container.childOrder;
  const targetIndex = clampIndex(at, previous.length - 1);
  const pinned = getPinnedIndex(c.nodes, id) !== null;
  const next =
    targetIndex === fromIndex && !opts?.pinOnReorder && !pinned
      ? previous
      : placeRespectingPins(previous, id, targetIndex, c.pinnedIndexOf);
  const changedOrder = next.some((child, index) => child !== previous[index]);
  const order = changedOrder ? next : previous;
  const finalIndex = order.indexOf(id);
  if (changedOrder) writeChildOrder(c, parentId, next);
  const changedPin =
    (opts?.pinOnReorder || pinned) &&
    changePins(c, parentId, [{ id, to: finalIndex }], { bypass: changedOrder });
  const clearCell =
    !preserveCell &&
    (opts?.clearCell || finalIndex !== fromIndex) &&
    !(arrival && 'cell' in arrival);
  const placement = clearCell ? { ...arrival, cell: undefined } : arrival;
  if (placement && applyPlacementPatch(c, id, placement) && (changedPin || changedOrder)) {
    linkChanges(c, [id, parentId]);
  }
  if (finalIndex !== fromIndex) {
    emitReordered(c.store.events, { parentId, id, fromIndex, toIndex: finalIndex }, previous, {
      previousPlacements: new Map([[id, node.membership.placement]]),
      focusedId: c.focusedId,
    });
  }
}

export function setChildOrder(
  c: StoreCore,
  parentId: NodeId,
  orderedIds: readonly NodeId[],
  opts?: MutateOptions,
): void {
  assertUnlocked(c, parentId, 'arrange', 'setChildOrder', opts);
  const parent = requireNode(c, parentId);
  if (!parent.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `parent ${parentId} has no container`,
      { parentId },
    );
  }
  const current = parent.container.childOrder;
  if (orderedIds.length !== current.length) {
    throw new InvariantViolationError(
      'reorder-not-permutation',
      `setChildOrder requires a permutation of current childOrder (got ${orderedIds.length}, expected ${current.length})`,
      { parentId, orderedIds: [...orderedIds], current: [...current] },
    );
  }
  const previousIndices = new Map(current.map((id, index) => [id, index] as const));
  const seen = new Set<NodeId>();
  for (const id of orderedIds) {
    if (seen.has(id)) {
      throw new InvariantViolationError(
        'reorder-not-permutation',
        `setChildOrder requires a permutation; received duplicate id ${id}`,
        { parentId, id },
      );
    }
    seen.add(id);
    if (!previousIndices.has(id)) {
      throw new InvariantViolationError(
        'reorder-not-permutation',
        `setChildOrder requires a permutation; id ${id} is not a child of ${parentId}`,
        { parentId, id, current: [...current] },
      );
    }
  }
  // No-op if already in order.
  let same = true;
  for (let i = 0; i < orderedIds.length; i++) {
    if (orderedIds[i] !== current[i]) {
      same = false;
      break;
    }
  }
  if (same) return;

  const order = [...orderedIds];
  writeChildOrder(c, parentId, order);
  clampPins(c, parentId);
  emitOrderChanges(c, parentId, current, order);
  trace('store', `setChildOrder: ${parentId} → [${orderedIds.join(', ')}]`);
}
