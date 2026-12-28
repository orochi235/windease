import { type ChildOrderCommit, controlsDeparture } from './dnd/controlledOrder.js';
import { checkReparentPolicy, reparentChecks } from './dnd/DragEngine/accept/check.js';
import { applyDrop } from './dnd/DragEngine/commit/apply.js';
import type { AcceptPolicy, DropWorld } from './dnd/DragEngine/types.js';
import { departureNodes } from './drop-departure.js';
import { resolveNavigation } from './focus/resolve.js';
import { isFocusable, isShownInAncestors, isWithin } from './focus/successor.js';
import type { GeometrySource, NavDirection } from './focus/types.js';
import type { LayoutStrategy } from './layout-types.js';
import type { NodeId } from './node.js';
import { placeRespectingPins, preservePinsAfterRemoval } from './pinning.js';
import type { Store } from './store/index.js';
import { strategyGetter } from './strategy-getter.js';
import { measuredSize } from './tear.js';
import { trace } from './trace.js';

/** Where a directional move would land, resolved but not yet performed. */
export type MovePlan =
  | {
      kind: 'reorder';
      id: NodeId;
      parentId: NodeId;
      /** The source slot when the plan was resolved. */
      fromAt: number;
      at: number;
      occupant?: NodeId;
      /** Navigation target when pins route the move past it. */
      target?: NodeId;
    }
  | {
      kind: 'reparent';
      id: NodeId;
      fromParentId: NodeId;
      parentId: NodeId;
      at: number;
      occupant?: NodeId;
      /** Slot of the navigation target when insertion or departure changes the landing slot. */
      anchorAt?: number;
    };

/** Destination policies for a keyboard transfer. */
export interface MoveAcceptance {
  strategies?: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
  /** Resolve the host's current drop policy, if one is registered. */
  acceptPolicyFor?: (parentId: NodeId) => AcceptPolicy | undefined;
  naturalSizeOf?: DropWorld['naturalSizeOf'];
  /** Resolve the owner of a controlled child order. */
  orderControlFor?: (parentId: NodeId) => ChildOrderCommit | undefined;
  /** Whether a keyboard move may replace the host's declared sibling order. */
  allowsSiblingReorder?: (parentId: NodeId) => boolean;
}

/** Input to `resolveMove`: the node to move, the direction, and the geometry
 *  to resolve it against. */
export interface ResolveMoveInput extends MoveAcceptance {
  store: Store;
  /** The node being moved — the focused one, for a keyboard gesture. */
  from: NodeId;
  direction: NavDirection;
  geometry: GeometrySource;
  /** The ContainerHost that rendered the source pane, when known. */
  sourceHost?: object | undefined;
}

function publishedOrderMatches(store: Store, parent: NodeId, order: readonly NodeId[]): boolean {
  const published = store.published.getNode(parent)?.container?.childOrder;
  return published?.length === order.length && order.every((id, i) => published[i] === id);
}

function reorderSlot(
  store: Store,
  order: readonly NodeId[],
  fromAt: number,
  targetAt: number,
): number | undefined {
  if (fromAt < 0 || targetAt < 0 || fromAt === targetAt) return undefined;
  const step = targetAt > fromAt ? 1 : -1;
  const held = new Set(
    order.filter((_, i) => i !== fromAt).map((id) => store.truth.getPinnedIndex(id)),
  );
  let slot = targetAt;
  while (slot >= 0 && slot < order.length && held.has(slot)) slot += step;
  if (slot < 0 || slot >= order.length) {
    slot = targetAt - step;
    while (slot !== fromAt && held.has(slot)) slot -= step;
  }
  return slot === fromAt ? undefined : slot;
}

function transferSlots(
  store: Store,
  id: NodeId,
  parentId: NodeId,
  order: readonly NodeId[],
  at: number,
): { insertionAt: number; finalAt: number } {
  const draft = [...order];
  draft.splice(at, 0, id);
  const pinOf = (child: NodeId) => store.truth.getPinnedIndex(child);
  const inserted = placeRespectingPins(draft, id, at, pinOf);
  const { removed } = departureNodes(store.truth, id, parentId);
  const keepsPin = store.truth.getNode(parentId)?.container?.allowsPinning;
  const remaining = inserted.filter((child) => child === id || !removed.has(child));
  const landing = inserted.indexOf(id);
  const arrivalPin = keepsPin && pinOf(id) !== null ? landing : null;
  const settled =
    inserted.length === remaining.length
      ? inserted
      : preservePinsAfterRemoval(remaining, (child) => (child === id ? arrivalPin : pinOf(child)));
  return { insertionAt: landing, finalAt: settled.indexOf(id) };
}

function allowsMoveBetween(store: Store, from: NodeId, to: NodeId): boolean {
  return !store.truth.isLocked(from, 'dragOut') && !store.truth.isLocked(to, 'accept');
}

type MoveStrategies = MoveAcceptance['strategies'];

/** Whether the pane still shows, asked of the strategies navigation was resolved with. */
function moveSourceIsShown(store: Store, id: NodeId, strategies: MoveStrategies): boolean {
  return isShownInAncestors(store.truth, id, { strategies });
}

function moveTargetIsShown(store: Store, id: NodeId, strategies: MoveStrategies): boolean {
  return isFocusable(store.truth, id) && isShownInAncestors(store.truth, id, { strategies });
}

function policyWorld(store: Store, { strategies, naturalSizeOf, orderControlFor }: MoveAcceptance) {
  return {
    store,
    // Only the caller's registry: `containerStrategy` puts each container's host,
    // headless layout, and the store's registry around it.
    getStrategy: strategyGetter(strategies),
    naturalSizeOf: (container: NodeId, child: NodeId) =>
      measuredSize(store, container, child, naturalSizeOf),
    ...(orderControlFor ? { orderControlFor } : {}),
  };
}

function admitsMove(
  store: Store,
  id: NodeId,
  parentId: NodeId,
  at: number,
  acceptance: MoveAcceptance,
): boolean {
  return checkReparentPolicy(
    policyWorld(store, acceptance),
    id,
    parentId,
    at,
    acceptance.acceptPolicyFor,
  );
}

/**
 * Resolve a directional move by asking navigation where the arrow would have
 * gone, then taking that node's slot. Every refusal returns null rather than
 * throwing, so a key that cannot move anything is inert instead of noisy.
 */
export function resolveMove({
  store,
  from,
  direction,
  geometry,
  sourceHost,
  strategies,
  acceptPolicyFor,
  naturalSizeOf,
  orderControlFor,
  allowsSiblingReorder,
}: ResolveMoveInput): MovePlan | null {
  if (
    store.truth.getNode(from)?.membership === undefined ||
    store.truth.isLocked(from, 'move') ||
    !moveSourceIsShown(store, from, strategies)
  )
    return null;

  const target = resolveNavigation({
    store,
    from,
    intent: direction,
    geometry,
    sourceHost,
    ...(strategies ? { strategies } : {}),
  });
  if (target === null || !moveTargetIsShown(store, target, strategies)) return null;

  const fromParentId = store.truth.getNode(from)?.membership?.parentId;
  const parentId = store.truth.getNode(target)?.membership?.parentId;
  if (fromParentId === undefined || parentId === undefined) return null;
  // The arrow used published geometry. Defer while live membership or order
  // differs from the arrangement the arrow navigated.
  if (
    store.published.getNode(from)?.membership?.parentId !== fromParentId ||
    store.published.getNode(target)?.membership?.parentId !== parentId
  )
    return null;
  const order = store.truth.getNode(parentId)?.container?.childOrder;
  if (!order || !publishedOrderMatches(store, parentId, order)) return null;
  if (fromParentId !== parentId) {
    const sourceOrder = store.truth.getNode(fromParentId)?.container?.childOrder;
    if (!sourceOrder || !publishedOrderMatches(store, fromParentId, sourceOrder)) return null;
  }
  const at = order.indexOf(target);
  if (at < 0 || !allowsMoveBetween(store, fromParentId, parentId)) return null;

  const acceptance: MoveAcceptance = {
    ...(strategies ? { strategies } : {}),
    ...(acceptPolicyFor ? { acceptPolicyFor } : {}),
    ...(naturalSizeOf ? { naturalSizeOf } : {}),
    ...(orderControlFor ? { orderControlFor } : {}),
  };
  if (parentId === fromParentId) {
    if (allowsSiblingReorder?.(parentId) === false) return null;
    const fromAt = order.indexOf(from);
    const slot = reorderSlot(store, order, fromAt, at);
    if (slot === undefined || !admitsMove(store, from, parentId, slot, acceptance)) return null;
    trace('workspace', `move ${direction}: ${from} → ${slot} in ${parentId}`);
    return {
      kind: 'reorder',
      id: from,
      parentId,
      fromAt,
      at: slot,
      occupant: order[slot]!,
      ...(slot === at ? {} : { target }),
    };
  }

  if (
    isWithin(store.truth, parentId, from) ||
    (orderControlFor && controlsDeparture(store, from, parentId, (id) => !!orderControlFor(id)))
  )
    return null;
  const { insertionAt, finalAt } = transferSlots(store, from, parentId, order, at);
  if (!admitsMove(store, from, parentId, insertionAt, acceptance)) return null;

  trace('workspace', `move ${direction}: ${from} → ${parentId}@${finalAt}`);
  return {
    kind: 'reparent',
    id: from,
    fromParentId,
    parentId,
    at: finalAt,
    occupant: target,
    ...(at !== finalAt ? { anchorAt: at } : {}),
  };
}

/**
 * Perform a plan from `resolveMove`. Split from resolution so a host can show
 * the destination, or refuse it, before anything is committed.
 *
 * Pass the same destination policy sources used to resolve the plan, so a
 * destination that filled or changed its policy meanwhile can refuse it.
 */
export function applyMove(
  store: Store,
  plan: MovePlan,
  {
    strategies,
    acceptPolicyFor,
    naturalSizeOf,
    orderControlFor,
    allowsSiblingReorder,
  }: MoveAcceptance = {},
): void {
  const sourceIsVisibleIn = (parentId: NodeId): boolean => {
    const node = store.truth.getNode(plan.id);
    return node?.membership?.parentId === parentId && moveSourceIsShown(store, plan.id, strategies);
  };
  const acceptance: MoveAcceptance = {
    ...(strategies ? { strategies } : {}),
    ...(acceptPolicyFor ? { acceptPolicyFor } : {}),
    ...(naturalSizeOf ? { naturalSizeOf } : {}),
    ...(orderControlFor ? { orderControlFor } : {}),
  };
  const transfer = (index: number, clearCell: boolean) =>
    applyDrop(
      {
        store,
        getStrategy: strategyGetter(strategies),
        newStackConfig: undefined,
        orderControlFor: orderControlFor ?? (() => undefined),
      },
      { kind: 'insert', draggingId: plan.id, targetId: plan.parentId, index, clearCell },
      reparentChecks(policyWorld(store, acceptance), plan.id, plan.parentId, acceptPolicyFor),
    );
  if (plan.kind === 'reorder') {
    const movable = () => {
      const order = store.truth.getNode(plan.parentId)?.container?.childOrder;
      const target = plan.target ?? plan.occupant;
      return (
        sourceIsVisibleIn(plan.parentId) &&
        order?.[plan.fromAt] === plan.id &&
        (target === undefined ||
          (store.truth.getNode(target)?.membership?.parentId === plan.parentId &&
            moveTargetIsShown(store, target, strategies) &&
            reorderSlot(store, order, plan.fromAt, order.indexOf(target)) === plan.at)) &&
        (plan.occupant === undefined ||
          (order[plan.at] === plan.occupant &&
            store.truth.getPinnedIndex(plan.occupant) === null)) &&
        !store.truth.isLocked(plan.id, 'move') &&
        allowsSiblingReorder?.(plan.parentId) !== false &&
        allowsMoveBetween(store, plan.parentId, plan.parentId)
      );
    };
    if (!movable()) return;
    transfer(plan.at, true);
    return;
  }
  const insertionSlot = () => {
    if (plan.occupant === undefined) return plan.at;
    const order = store.truth.getNode(plan.parentId)?.container?.childOrder;
    const anchor = plan.anchorAt ?? plan.at;
    if (order?.[anchor] !== plan.occupant || !moveTargetIsShown(store, plan.occupant, strategies))
      return undefined;
    const { insertionAt, finalAt } = transferSlots(store, plan.id, plan.parentId, order, anchor);
    return finalAt === plan.at ? insertionAt : undefined;
  };
  const canTransfer = () =>
    sourceIsVisibleIn(plan.fromParentId) &&
    store.truth.getNode(plan.parentId)?.container !== undefined &&
    !store.truth.isLocked(plan.id, 'move') &&
    allowsMoveBetween(store, plan.fromParentId, plan.parentId) &&
    !isWithin(store.truth, plan.parentId, plan.id) &&
    !(
      orderControlFor &&
      controlsDeparture(store, plan.id, plan.parentId, (id) => !!orderControlFor(id))
    );
  if (!canTransfer()) return;
  const at = insertionSlot();
  if (at === undefined) return;
  transfer(at, false);
}
