import { InvariantViolationError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  clampIndex,
  focusedChildOf,
  requireNode,
  type StoreCore,
} from '../core.js';
import { emitReordered, peerRecords } from '../events.js';
import type { MoveOptions, MutateOptions } from '../options.js';
import { applyArrival, assertPlacementPatch } from '../patches.js';
import { pin } from '../pins.js';
import { isPinned } from '../reads.js';
import { linkChanges } from '../transaction.js';
import { arrange } from './order.js';
import { assertMoveSource, assertParentLives } from './transit.js';

export const PIN_ON_REORDER = Symbol('pin on reorder');

interface ReorderOptions extends MoveOptions {
  /** Pin it at its resolved slot. */
  [PIN_ON_REORDER]?: boolean;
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
  assertMoveSource(node);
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
  assertParentLives(parent, id);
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
  const { after } =
    targetIndex === fromIndex && !opts?.[PIN_ON_REORDER] && !isPinned(c.nodes, id)
      ? { after: previous }
      : arrange(c, parentId, { run: [id], at: targetIndex });
  const changedOrder = after !== previous;
  const finalIndex = after.indexOf(id);
  const focusedBefore = finalIndex !== fromIndex ? focusedChildOf(c, parentId) : null;
  const peers = focusedBefore ? peerRecords(c.nodes, previous) : undefined;
  const changedPin = opts?.[PIN_ON_REORDER] === true && pin(c, id, { bypass: changedOrder });
  const releasesCell = !preserveCell && (opts?.clearCell === true || finalIndex !== fromIndex);
  if (applyArrival(c, id, arrival, releasesCell) && (changedPin || changedOrder)) {
    linkChanges(c, [id, parentId]);
  }
  if (finalIndex !== fromIndex) {
    emitReordered(c.store.events, { parentId, id, fromIndex, toIndex: finalIndex }, previous, {
      focusedBefore,
      peers,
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
  assertParentLives(parent);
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
  const { before, after } = arrange(c, parentId, { exact: orderedIds });
  if (after === before) return;
  trace('store', `setChildOrder: ${parentId} → [${orderedIds.join(', ')}]`);
}
