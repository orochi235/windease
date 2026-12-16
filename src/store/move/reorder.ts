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
  scheduleNotify,
} from '../core.js';
import { emitReordered } from '../events.js';
import type { MoveOptions, MutateOptions } from '../options.js';
import { applyPlacementPatch, assertPlacementPatch, releaseCell } from '../patches.js';
import { changePin } from '../pins.js';
import { getPinnedIndex } from '../reads.js';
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
  const stillHere = () => {
    const live = c.nodes.get(id);
    return live?.lifecycle === node.lifecycle && live.membership?.parentId === parentId;
  };
  const keepCell = preserveCell || (arrival !== undefined && 'cell' in arrival);
  const oldCell = node.membership.placement.cell;
  const targetIndex = clampIndex(at, parent.container.childOrder.length - 1);
  if (targetIndex === fromIndex && !opts?.pinOnReorder && getPinnedIndex(c, id) === null) {
    if (!keepCell && opts?.clearCell && 'cell' in node.membership.placement) {
      releaseCell(c, id);
      scheduleNotify(c);
    }
    if (arrival && stillHere()) applyPlacementPatch(c, id, arrival);
    return;
  }
  const previous = parent.container.childOrder;
  const next = placeRespectingPins(previous, id, targetIndex, c.pinnedIndexOf);
  const order = next.some((child, index) => child !== previous[index]) ? next : previous;
  const reportPending = order === previous ? undefined : stageChildOrder(c, parentId, order);
  const finalIndex = order.indexOf(id);
  if (finalIndex < 0 || !stillHere()) return;
  const sameOrder = () => stillHere() && c.nodes.get(parentId)?.container?.childOrder === order;
  if (opts?.pinOnReorder || getPinnedIndex(c, id) !== null) changePin(c, id, finalIndex);
  reportPending?.();
  if (
    sameOrder() &&
    !keepCell &&
    (opts?.clearCell || finalIndex !== fromIndex) &&
    c.nodes.get(id)?.membership?.placement.cell === oldCell
  )
    releaseCell(c, id);
  if (arrival && sameOrder()) applyPlacementPatch(c, id, arrival);
  if (sameOrder() && c.nodes.get(id)?.membership?.placement !== node.membership.placement)
    c.publisher.joinStructuralChanges([id, parentId]);
  if (finalIndex !== fromIndex && sameOrder()) {
    emitReordered(
      c.store.events,
      { parentId, id, fromIndex, toIndex: finalIndex },
      parent.container.childOrder,
      { previousPlacements: new Map([[id, node.membership.placement]]) },
    );
  }
  scheduleNotify(c);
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
