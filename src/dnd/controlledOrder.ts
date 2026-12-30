import { departureNodes } from '../drop-departure.js';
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
  /** The requested index before pruning and pin routing, or the settled index after a redirect. */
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

const storeCommits = new WeakSet<ChildOrderCommit>();

/**
 * Declare that `commit` writes only through the store, so it is safe to take
 * back. A drag then runs it inside each trial, so the preview draws and the
 * accept policies judge what the drop will commit rather than the order it
 * proposed, even beside another parent whose host commits its own. A commit that
 * sets host state must not be declared: a trial would call it on every hover.
 */
export function storeOrderCommit<T extends ChildOrderCommit>(commit: T): T {
  storeCommits.add(commit);
  return commit;
}

/** Whether `commit` was declared with `storeOrderCommit`. */
export function isStoreOrderCommit(commit: ChildOrderCommit): boolean {
  return storeCommits.has(commit);
}

/** Whether automatic coalescing would rewrite a parent this drop cannot notify. */
export function controlsDeparture(
  store: Store,
  source: NodeId,
  destination: NodeId,
  controlled: (id: NodeId) => boolean,
): boolean {
  const sourceParent = store.truth.getNode(source)?.membership?.parentId;
  if (sourceParent === destination) return false;
  const { removed, replacement } = departureNodes(store.truth, source, destination);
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
  requestedParentId: NodeId,
  reader: TruthView,
  insertIndex?: number,
): boolean {
  const calls = prepareControlled(
    store,
    orderControlFor,
    movedId,
    requestedParentId,
    reader,
    insertIndex,
  );
  if (!calls) return false;
  calls();
  return true;
}

/** Capture every owner's arguments before any owner can change the store. */
export function prepareControlled(
  store: Store,
  orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined,
  movedId: NodeId,
  requestedParentId: NodeId,
  reader: TruthView,
  insertIndex?: number,
): ((storeBacked?: boolean, admitted?: TruthView) => void) | undefined {
  const membership = store.truth.getNode(movedId)?.membership;
  const settled = reader.getNode(movedId)?.membership;
  if (!membership || !settled) return undefined;
  const { parentId: fromParentId } = membership;
  const { parentId: toParentId } = settled;
  const redirected = toParentId !== requestedParentId;
  const toCommit = orderControlFor(toParentId);
  const fromCommit = fromParentId === toParentId ? undefined : orderControlFor(fromParentId);
  const requestedCommit =
    redirected && requestedParentId !== fromParentId
      ? orderControlFor(requestedParentId)
      : undefined;
  if (!toCommit && !fromCommit && !requestedCommit) return undefined;

  const order = (id: NodeId, tree = reader) => [...(tree.getNode(id)?.container?.childOrder ?? [])];
  const destinationOrder = order(toParentId);
  const index = redirected
    ? destinationOrder.indexOf(movedId)
    : requestedIndex(store, movedId, toParentId, insertIndex);
  const proposal = (tree: TruthView, landing = settled): ChildOrderChange => {
    const destination = landing.parentId;
    const settledCell = landing.placement.cell as LayoutCell | undefined;
    const cell =
      typeof settledCell?.col === 'number' && typeof settledCell.row === 'number'
        ? settledCell
        : undefined;
    const clearsCell = membership.placement.cell !== undefined && settledCell === undefined;
    return {
      movedId,
      fromParentId,
      toParentId: destination,
      insertIndex:
        destination === toParentId
          ? index
          : (tree.getNode(destination)?.container?.childOrder.indexOf(movedId) ?? -1),
      ...(fromParentId !== destination ? { toOrder: order(destination, tree) } : {}),
      ...(cell !== undefined ? { cell: { ...cell } } : clearsCell ? { clearsCell: true } : {}),
    };
  };
  const destinationChange = toCommit && proposal(reader);
  const sourceOrder = fromCommit && order(fromParentId);
  const requestedOrder = requestedCommit && order(requestedParentId);
  const sourceChange = fromCommit && proposal(reader);
  const requestedChange = requestedCommit && proposal(reader);
  return (storeBacked, admitted) => {
    if (admitted) {
      const landing = admitted.getNode(movedId)?.membership;
      if (!landing) return;
      const handoff = (commit: ChildOrderCommit | undefined, id: NodeId) =>
        commit && !isStoreOrderCommit(commit)
          ? { commit, order: order(id, admitted), change: proposal(admitted, landing) }
          : undefined;
      const destination = handoff(toCommit, toParentId);
      const source = handoff(fromCommit, fromParentId);
      const requested = handoff(requestedCommit, requestedParentId);
      store.transact(() => {
        destination?.commit(destination.order, destination.change);
        source?.commit(source.order, source.change);
        requested?.commit(requested.order, requested.change);
      }, 'controlledDrop');
      trace('dnd', `drop: ${movedId} → ${landing.parentId} (controlled)`);
      return;
    }
    const matches = (commit: ChildOrderCommit) =>
      storeBacked === undefined || isStoreOrderCommit(commit) === storeBacked;
    store.transact(() => {
      if (toCommit && destinationChange && matches(toCommit))
        toCommit(destinationOrder, destinationChange);
      // A store-backed destination has written by now, here or in an earlier call.
      const committed =
        toCommit && isStoreOrderCommit(toCommit)
          ? store.truth.getNode(movedId)?.membership
          : undefined;
      const landing = committed?.parentId === toParentId ? committed : undefined;
      const settledChange = (change: ChildOrderChange) =>
        landing ? proposal(store.truth, landing) : change;
      const forSource = sourceChange && settledChange(sourceChange);
      const forRequested = requestedChange && settledChange(requestedChange);
      if (fromCommit && sourceOrder && forSource && matches(fromCommit))
        fromCommit(sourceOrder, forSource);
      if (requestedCommit && requestedOrder && forRequested && matches(requestedCommit))
        requestedCommit(requestedOrder, forRequested);
    }, 'controlledDrop');
    trace('dnd', `drop: ${movedId} → ${toParentId} (controlled)`);
  };
}

function requestedIndex(store: Store, movedId: NodeId, parentId: NodeId, index?: number): number {
  const current = store.truth.getNode(parentId)?.container?.childOrder ?? [];
  const available = current.length - Number(current.includes(movedId));
  return Math.max(0, Math.min(index ?? available, available));
}
