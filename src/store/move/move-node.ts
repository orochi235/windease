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
import type { MoveOptions, MutateOptions } from '../options.js';
import { assertPlacementPatch, patchPlacement } from '../patches.js';
import { fallback, settle, showArrival } from './settle.js';

export function moveNode(
  c: StoreCore,
  id: NodeId,
  newParentId: NodeId,
  at?: number,
  opts?: MoveOptions,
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
  opts: MoveOptions | undefined,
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
  const arrival = opts?.arrivalPlacement;
  if (arrival) assertPlacementPatch(c, id, arrival, opts);
  const fromIndex = fromContainer.childOrder.indexOf(id);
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

  // Remove from old parent
  replaceContainer(c, fromParentId, (cap) => ({
    ...cap,
    childOrder: cap.childOrder.filter((cid) => cid !== id),
  }));

  // Transit: releasing → claiming
  runStoreCallback(c, () => transit.send('settle'));
  runStoreCallback(c, () => transit.send('beginClaim'));
  replaceNode(c, id);
  events.emit('node.transitioned', {
    id,
    machine: 'transit',
    from: 'releasing',
    to: 'claiming',
  });

  // Add to new parent, set new parentId on the membership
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
  const toIndex = c.nodes.get(newParentId)?.container?.childOrder.indexOf(id) ?? insertIndex;
  if (
    !(arrival && 'cell' in arrival) &&
    (opts?.clearCell || newParentId !== fromParentId || toIndex !== fromIndex)
  ) {
    releaseCell(c, id);
  }
  if (arrival) patchPlacement(c, id, arrival, opts);

  if (fromParentId !== newParentId || fromIndex !== toIndex) {
    events.emit('node.moved', { id, fromParentId, toParentId: newParentId, fromIndex, toIndex });
  }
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

  if (fromParentId !== newParentId) {
    fallback(c, fromParentId, id, fromContainer.childOrder, 'moved');
  }
  // A move within one parent removes nothing from it, so nothing there coalesces.
  const removedFrom = fromParentId === newParentId ? [] : [fromParentId];
  settle(c, { removedFrom, addedTo: [newParentId], moved: [id] });
  if (fromParentId !== newParentId) showArrival(c, newParentId, id);
}

/** The locks `moveNode` honors. Not the parent's `arrange`, even within one
 *  parent: freezing drag-reordering is `lock.move` on the children. */
export function assertMoveUnlocked(
  c: StoreCore,
  id: NodeId,
  fromParentId: NodeId,
  toParentId: NodeId,
  operation: string,
  opts?: MutateOptions,
): void {
  assertUnlocked(c, id, 'move', operation, opts);
  assertUnlocked(c, toParentId, 'accept', operation, opts);
  assertUnlocked(c, fromParentId, 'dragOut', operation, opts);
}

/**
 * Drops grid's `placement.cell`. A move or reorder commits an index, and a
 * cell would override it, so a dragged celled child would otherwise not
 * move at all; across parents the cell also names a cell in the old grid.
 */
export function releaseCell(c: StoreCore, id: NodeId): void {
  const placement = c.nodes.get(id)?.membership?.placement;
  if (!placement || !('cell' in placement)) return;
  const { cell, ...rest } = placement;
  replaceMembership(c, id, (m) => ({ ...m, placement: rest }));
  c.store.events.emit('node.placementChanged', {
    id,
    changes: { cell: { from: cell, to: undefined } },
  });
  trace('store', `move: ${id} released cell ${JSON.stringify(cell)}, flows from its index`);
}
