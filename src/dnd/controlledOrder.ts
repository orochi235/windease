import { projectDeparture } from '../drop-departure.js';
import type { LayoutCell } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { placeRespectingPins, preservePinsAfterRemoval } from '../pinning.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';

/** What changed about a controlled parent's order, alongside the new list. */
export interface ChildOrderChange {
  /** The node the gesture moved. */
  movedId: NodeId;
  /** Where it came from. Equal to the controlled parent on a reorder. */
  fromParentId: NodeId;
  /** Where it is going. Equal to the controlled parent on a reorder. */
  toParentId: NodeId;
  /** The settled destination order of a cross-parent drop. */
  toOrder?: NodeId[];
  /** The requested destination index before departure pruning and pin routing. */
  insertIndex: number;
  /** This insert releases the source’s fixed grid cell. Apply with the order. */
  clearsCell?: true;
  /** The destination cell for a cross-parent cell drop. Apply with the order. */
  cell?: LayoutCell;
}

/**
 * Receives the order a drop *would* have produced, for a parent whose order the
 * host owns. Registering one makes that parent controlled: the drop no longer
 * writes to the store, and the host commits by re-rendering. A source group
 * that dissolves receives an empty order. When its survivor replaces the
 * group in the destination, the destination order owns that survivor.
 */
export type ChildOrderCommit = (nextChildIds: NodeId[], change: ChildOrderChange) => void;

/** Whether automatic coalescing would rewrite a parent this drop cannot notify. */
export function controlsDeparture(
  store: Store,
  source: NodeId,
  destination: NodeId,
  controlled: (id: NodeId) => boolean,
): boolean {
  const sourceParent = store.getNodeTruth(source)?.membership?.parentId;
  if (sourceParent === destination) return false;
  const { removed, replacement } = projectDeparture(store, source, destination);
  const rewritesControlledParent = (id: NodeId | undefined) => {
    if (id === undefined) return false;
    const parent = store.getNodeTruth(id)?.membership?.parentId;
    // A controlled arrival proposes its own settled child order to the host.
    return parent !== undefined && parent !== destination && controlled(parent);
  };
  return (
    (replacement?.group.id === destination &&
      (controlled(destination) || (sourceParent !== undefined && controlled(sourceParent)))) ||
    rewritesControlledParent(replacement?.group.id) ||
    [...removed].some((id) => id !== source && rewritesControlledParent(id))
  );
}

/** Settle departure against a tentative order, using the source’s new pin. */
export function settleInsertOrder(
  ordered: NodeId[],
  sourceId: NodeId,
  removed: ReadonlySet<NodeId>,
  pinnedIndexOf: (id: NodeId) => number | null,
): NodeId[] {
  const retained = ordered.filter((id) => id === sourceId || !removed.has(id));
  if (retained.length === ordered.length) return ordered;
  const arrivalPin = pinnedIndexOf(sourceId) === null ? null : ordered.indexOf(sourceId);
  return preservePinsAfterRemoval(retained, (id) =>
    id === sourceId ? arrivalPin : pinnedIndexOf(id),
  );
}

/**
 * Hand a controlled parent the order this drop would have produced, and
 * report whether the store write was suppressed.
 *
 * Either side of a cross-parent drop may be controlled. If one is, the store
 * writes nothing at all: committing the move here *and* asking the host to
 * commit it would apply the same gesture twice. An uncontrolled counterpart
 * is therefore the host's to update, which is what "controlled" has to mean
 * for the id to end up in exactly one place.
 */
export function commitControlled(
  store: Store,
  orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined,
  movedId: NodeId,
  toParentId: NodeId,
  insertIndex: number | undefined,
  cell?: LayoutCell,
): boolean {
  const membership = store.getNodeTruth(movedId)?.membership;
  const fromParentId = membership?.parentId;
  if (fromParentId === undefined) return false;
  const toCommit = orderControlFor(toParentId);
  const fromCommit = fromParentId === toParentId ? undefined : orderControlFor(fromParentId);
  if (!toCommit && !fromCommit) return false;

  const current = store.getNodeTruth(toParentId)?.container?.childOrder ?? [];
  const without = current.filter((cid) => cid !== movedId);
  const at = Math.max(0, Math.min(insertIndex ?? without.length, without.length));
  const change: ChildOrderChange = {
    movedId,
    fromParentId,
    toParentId,
    insertIndex: at,
    ...(cell !== undefined
      ? { cell: { ...cell } }
      : membership?.placement.cell !== undefined
        ? { clearsCell: true }
        : {}),
  };
  const pinnedIndexOf = (id: NodeId) => store.getPinnedIndex(id);
  const departure =
    fromParentId === toParentId ? undefined : projectDeparture(store, movedId, toParentId);
  const replacement = departure?.replacement;
  const dissolves = replacement?.group.id === fromParentId || departure?.removed.has(fromParentId);
  const sourceOrder = fromCommit
    ? dissolves
      ? []
      : preservePinsAfterRemoval(
          (store.getNodeTruth(fromParentId)?.container?.childOrder ?? []).filter(
            (id) => id !== movedId,
          ),
          pinnedIndexOf,
        )
    : undefined;

  let destinationOrder: NodeId[] | undefined;
  if (toCommit || fromParentId !== toParentId) {
    const spliced = [...without];
    spliced.splice(at, 0, movedId);
    // Same helper the store uses, so a controlled parent and an uncontrolled
    // one resolve a pinned prefix identically.
    const ordered = placeRespectingPins(spliced, movedId, at, pinnedIndexOf);
    const settled = departure
      ? settleInsertOrder(ordered, movedId, departure.removed, (id) =>
          id === movedId && store.getNodeTruth(toParentId)?.container?.allowsPinning === false
            ? null
            : pinnedIndexOf(id),
        )
      : ordered;
    destinationOrder = settled.map((id) =>
      id === replacement?.group.id ? replacement.survivor.id : id,
    );
    if (fromParentId !== toParentId) change.toOrder = [...destinationOrder];
  }
  store.transact(() => {
    if (destinationOrder) toCommit?.(destinationOrder, change);
    if (sourceOrder) fromCommit?.(sourceOrder, change);
  }, 'controlledDrop');
  trace(
    'dnd',
    `drop: ${movedId} → ${toParentId}@${insertIndex ?? 'append'} (controlled; store not written)`,
  );
  return true;
}
