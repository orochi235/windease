import { departureNodes } from '../drop-departure.js';
import type { LayoutCell } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { whenTransactionSettles } from '../store/transaction.js';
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
 * group in the destination, the destination order owns that survivor. For a
 * store-backed callback, re-register when external inputs change during hover.
 */
export type ChildOrderCommit = (nextChildIds: NodeId[], change: ChildOrderChange) => void;

const storeCommits = new WeakSet<ChildOrderCommit>();

/**
 * Declare that `commit` writes only through the store, so it is safe to take
 * back. A drag then runs it inside each trial, so the preview draws and the
 * accept policies judge what the drop will commit rather than the order it
 * proposed, even beside another parent whose host commits its own. A commit that
 * sets host state must not be declared: a trial would call it during hover.
 * Hover reuses the result while the drop and tracked trial inputs stay the same.
 * Re-register to refresh a resting hover after an external input changes.
 * Release always checks the latest order.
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
  finalize?: () => boolean,
  registeredOrderControls?: boolean,
): boolean | undefined {
  const calls = prepareControlled(
    store,
    orderControlFor,
    movedId,
    requestedParentId,
    reader,
    insertIndex,
    registeredOrderControls,
  );
  return calls?.(false, undefined, finalize);
}

/** Build each owner's proposal from the tree the drop offers that owner. */
export function prepareControlled(
  store: Store,
  orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined,
  movedId: NodeId,
  requestedParentId: NodeId,
  reader: TruthView,
  insertIndex?: number,
  registeredOrderControls?: boolean,
):
  | ((storeBacked: boolean, admitted?: TruthView, finalize?: () => boolean) => boolean | undefined)
  | undefined {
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

  const orderOf = (id: NodeId, tree: TruthView) => tree.getNode(id)?.container?.childOrder;
  const order = (id: NodeId, tree: TruthView) => [...(orderOf(id, tree) ?? [])];
  const requestedBefore = orderOf(requestedParentId, store.truth);
  const available =
    (requestedBefore?.length ?? 0) - Number(requestedBefore?.includes(movedId) ?? false);
  const index = Math.max(0, Math.min(insertIndex ?? available, available));
  const proposal = (tree: TruthView, landing: typeof settled): ChildOrderChange => {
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
        destination === requestedParentId
          ? index
          : (tree.getNode(destination)?.container?.childOrder.indexOf(movedId) ?? -1),
      ...(fromParentId !== destination ? { toOrder: order(destination, tree) } : {}),
      ...(cell !== undefined ? { cell: { ...cell } } : clearsCell ? { clearsCell: true } : {}),
    };
  };
  return (storeBacked, admitted, finalize) => {
    const tree = admitted ?? reader;
    const landing = tree.getNode(movedId)?.membership;
    if (!landing) return;
    const handoff = (commit: ChildOrderCommit | undefined, id: NodeId) =>
      commit && isStoreOrderCommit(commit) === storeBacked
        ? { id, commit, order: order(id, tree), change: proposal(tree, landing) }
        : undefined;
    const destinationId = landing.parentId;
    const requestedAfter = storeBacked ? undefined : orderOf(requestedParentId, tree);
    const requestedChanged =
      !storeBacked &&
      requestedAfter !== requestedBefore &&
      (requestedAfter?.length !== requestedBefore?.length ||
        requestedAfter?.some((id, index) => id !== requestedBefore?.[index]));
    const destination = storeBacked
      ? handoff(toCommit, toParentId)
      : handoff(orderControlFor(destinationId), destinationId);
    const source = storeBacked
      ? handoff(fromCommit, fromParentId)
      : destinationId === fromParentId
        ? undefined
        : handoff(orderControlFor(fromParentId), fromParentId);
    const requested = storeBacked
      ? handoff(requestedCommit, requestedParentId)
      : requestedChanged &&
          requestedParentId !== destinationId &&
          requestedParentId !== fromParentId
        ? handoff(orderControlFor(requestedParentId), requestedParentId)
        : undefined;
    const deliver = (commits?: readonly (ChildOrderCommit | undefined)[]) => {
      store.transact(() => {
        if (destination)
          (commits?.[0] ?? destination.commit)(destination.order, destination.change);
        if (source) (commits?.[1] ?? source.commit)(source.order, source.change);
        if (requested) (commits?.[2] ?? requested.commit)(requested.order, requested.change);
      }, 'controlledDrop');
      trace('dnd', `drop: ${movedId} → ${destinationId} (controlled)`);
    };
    if (storeBacked) {
      deliver();
      return true;
    }
    if (!destination && !source && !requested) return undefined;
    if (finalize?.() === false) return false;
    const livePane = store.truth.getNode(movedId);
    const liveCell = livePane?.membership?.placement.cell as LayoutCell | undefined;
    const relevant = [fromParentId, destinationId];
    if (requested) relevant.push(requested.id);
    const baseline = relevant.map((id) => [id, orderOf(id, store.truth)] as const);
    const settled = (stood: boolean) => {
      const pane = store.truth.getNode(movedId);
      const cell = pane?.membership?.placement.cell as LayoutCell | undefined;
      if (
        !stood ||
        pane?.lifecycle !== livePane?.lifecycle ||
        pane?.membership?.parentId !== livePane?.membership?.parentId ||
        cell?.col !== liveCell?.col ||
        cell?.row !== liveCell?.row ||
        baseline.some(([id, prior]) => !sameOrder(orderOf(id, store.truth), prior))
      )
        return;
      const calls = [destination, source, requested];
      const commits = calls.map((call) => call && orderControlFor(call.id));
      if (
        calls.some((call, i) => {
          if (!call) return false;
          const current = commits[i];
          return (
            !current ||
            isStoreOrderCommit(current) ||
            (registeredOrderControls && current !== call.commit)
          );
        })
      )
        return;
      try {
        deliver(commits);
      } catch (error) {
        trace('dnd', `drop failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    };
    if (!whenTransactionSettles(store, settled)) settled(true);
    return true;
  };
}

export function sameOrder(
  a: readonly NodeId[] | undefined,
  b: readonly NodeId[] | undefined,
): boolean {
  return a === b || (a?.length === b?.length && a?.every((id, i) => id === b?.[i]) === true);
}
