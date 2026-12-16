import { InvariantViolationError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  clampIndex,
  holdPublication,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitReordered } from '../events.js';
import type { MoveOptions, MutateOptions } from '../options.js';
import { assertPlacementPatch, stagePlacementPatch } from '../patches.js';
import { stagePins } from '../pins.js';
import { getPinnedIndex } from '../reads.js';
import { linkChanges, scheduleNotify } from '../transaction.js';
import { emitOrderChanges, stageChildOrder } from './order.js';
import { clampPins } from './settle.js';

interface ReorderOptions extends MoveOptions {
  /** A first pin claims its resolved slot before observers see the reorder. */
  pinOnReorder?: boolean;
}

export function reorderInParent(
  c: StoreCore,
  id: NodeId,
  at: number,
  opts?: ReorderOptions,
  preserveCell = false,
): void {
  holdPublication(c, () => applyReorder(c, id, at, opts, preserveCell));
}

function applyReorder(
  c: StoreCore,
  id: NodeId,
  at: number,
  opts: ReorderOptions | undefined,
  preserveCell: boolean,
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
  const pinned = getPinnedIndex(c, id) !== null;
  const next =
    targetIndex === fromIndex && !opts?.pinOnReorder && !pinned
      ? previous
      : placeRespectingPins(previous, id, targetIndex, c.pinnedIndexOf);
  const changedOrder = next.some((child, index) => child !== previous[index]);
  const order = changedOrder ? next : previous;
  const finalIndex = order.indexOf(id);
  const reportOrder = changedOrder ? stageChildOrder(c, parentId, next) : undefined;
  const reportPin =
    opts?.pinOnReorder || pinned ? stagePins(c, parentId, [{ id, to: finalIndex }]) : undefined;
  const clearCell =
    !preserveCell &&
    (opts?.clearCell || finalIndex !== fromIndex) &&
    !(arrival && 'cell' in arrival);
  const placement = clearCell ? { ...arrival, cell: undefined } : arrival;
  const reportPlacement = placement && stagePlacementPatch(c, id, placement);
  if (reportPlacement && (reportPin || reportOrder)) {
    linkChanges(c, [id, parentId]);
  }
  reportPin?.();
  reportOrder?.();
  reportPlacement?.();

  const current = c.nodes.get(id);
  if (
    finalIndex !== fromIndex &&
    current?.lifecycle === node.lifecycle &&
    current.membership?.parentId === parentId &&
    c.nodes.get(parentId)?.container?.childOrder === order
  ) {
    emitReordered(c.store.events, { parentId, id, fromIndex, toIndex: finalIndex }, previous, {
      previousPlacements: new Map([[id, node.membership.placement]]),
    });
  }
  if (reportPin || reportOrder) scheduleNotify(c);
}

export function setChildOrder(
  c: StoreCore,
  parentId: NodeId,
  orderedIds: readonly NodeId[],
  opts?: MutateOptions,
): void {
  holdPublication(c, () => applyChildOrder(c, parentId, orderedIds, opts));
}

function applyChildOrder(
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
  const reportPending = stageChildOrder(c, parentId, order);
  clampPins(c, parentId);
  reportPending();
  emitOrderChanges(c, parentId, current, order);
  trace('store', `setChildOrder: ${parentId} → [${orderedIds.join(', ')}]`);
  scheduleNotify(c);
}
