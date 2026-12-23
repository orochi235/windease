import { projectDepartureStructure } from '../drop-departure.js';
import type { LayoutCell } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { TruthView } from '../store/view.js';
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
  /** The grid cell the pane takes: a cell drop's, or one the destination
   *  strategy's `land` hook assigned. Apply with the order. */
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
  const sourceParent = store.truth.getNode(source)?.membership?.parentId;
  if (sourceParent === destination) return false;
  const { removed, replacement } = projectDepartureStructure(store.truth, source, destination);
  const rewritesControlledParent = (id: NodeId | undefined) => {
    if (id === undefined) return false;
    const parent = store.truth.getNode(id)?.membership?.parentId;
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
  reader: TruthView,
  insertIndex?: number,
): boolean {
  const membership = store.truth.getNode(movedId)?.membership;
  if (!membership) return false;
  const { parentId: fromParentId } = membership;
  const toCommit = orderControlFor(toParentId);
  const fromCommit = fromParentId === toParentId ? undefined : orderControlFor(fromParentId);
  if (!toCommit && !fromCommit) return false;

  const current = store.truth.getNode(toParentId)?.container?.childOrder ?? [];
  const available = current.filter((id) => id !== movedId).length;
  const destinationOrder = [...(reader.getNode(toParentId)?.container?.childOrder ?? [])];
  const sourceOrder = [...(reader.getNode(fromParentId)?.container?.childOrder ?? [])];
  const settledCell = reader.getNode(movedId)?.membership?.placement.cell as LayoutCell | undefined;
  const cell =
    typeof settledCell?.col === 'number' && typeof settledCell.row === 'number'
      ? settledCell
      : undefined;
  const clearsCell = membership.placement.cell !== undefined && settledCell === undefined;
  const proposal = (): ChildOrderChange => ({
    movedId,
    fromParentId,
    toParentId,
    insertIndex: Math.max(0, Math.min(insertIndex ?? available, available)),
    ...(fromParentId !== toParentId ? { toOrder: [...destinationOrder] } : {}),
    ...(cell !== undefined ? { cell: { ...cell } } : clearsCell ? { clearsCell: true } : {}),
  });
  const destinationChange = proposal();
  const sourceChange = proposal();
  store.transact(() => {
    toCommit?.(destinationOrder, destinationChange);
    fromCommit?.(sourceOrder, sourceChange);
  }, 'controlledDrop');
  trace('dnd', `drop: ${movedId} → ${toParentId} (controlled; store not written)`);
  return true;
}
