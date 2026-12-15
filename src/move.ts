import {
  type ChildOrderCommit,
  commitControlled,
  controlsDeparture,
} from './dnd/controlledOrder.js';
import { checkReparentPolicy } from './dnd/DragEngine/accept/check.js';
import type { AcceptPolicy, DropWorld } from './dnd/DragEngine/types.js';
import { resolveNavigation } from './focus/resolve.js';
import { isFocusable, isWithin } from './focus/successor.js';
import type { GeometrySource, NavDirection } from './focus/types.js';
import type { LayoutStrategy } from './layout-types.js';
import type { NodeId } from './node.js';
import { placeRespectingPins } from './pinning.js';
import type { Store } from './store/index.js';
import { trace } from './trace.js';

/** Where a directional move would land, resolved but not yet performed. */
export type MovePlan =
  | {
      kind: 'reorder';
      id: NodeId;
      parentId: NodeId;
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
      /** Slot of the navigation target when pins route the move elsewhere. */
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
}

function publishedOrderMatches(store: Store, parent: NodeId, order: readonly NodeId[]): boolean {
  const published = store.getNode(parent)?.container?.childOrder;
  return published?.length === order.length && order.every((id, i) => published[i] === id);
}

function transferSlot(store: Store, id: NodeId, order: readonly NodeId[], at: number): number {
  const draft = [...order];
  draft.splice(at, 0, id);
  return placeRespectingPins(draft, id, at, (id) => store.getPinnedIndex(id)).indexOf(id);
}

function allowsMoveBetween(store: Store, from: NodeId, to: NodeId): boolean {
  return !store.isLocked(from, 'dragOut') && !store.isLocked(to, 'accept');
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
  strategies,
  acceptPolicyFor,
  naturalSizeOf,
  orderControlFor,
  allowsSiblingReorder,
}: ResolveMoveInput): MovePlan | null {
  if (store.getNodeTruth(from)?.membership === undefined || store.isLocked(from, 'move'))
    return null;

  const target = resolveNavigation({
    store,
    from,
    intent: direction,
    geometry,
    ...(strategies ? { strategies } : {}),
  });
  if (target === null) return null;

  const fromParentId = store.getNodeTruth(from)?.membership?.parentId;
  const parentId = store.getNodeTruth(target)?.membership?.parentId;
  if (fromParentId === undefined || parentId === undefined) return null;
  // The arrow used published geometry. Defer while live membership or order
  // differs from the arrangement the arrow navigated.
  if (
    store.getNode(from)?.membership?.parentId !== fromParentId ||
    store.getNode(target)?.membership?.parentId !== parentId
  )
    return null;
  const order = store.getNodeTruth(parentId)?.container?.childOrder;
  if (!order || !publishedOrderMatches(store, parentId, order)) return null;
  if (fromParentId !== parentId) {
    const sourceOrder = store.getNodeTruth(fromParentId)?.container?.childOrder;
    if (!sourceOrder || !publishedOrderMatches(store, fromParentId, sourceOrder)) return null;
  }
  const at = order.indexOf(target);
  if (at < 0 || !allowsMoveBetween(store, fromParentId, parentId)) return null;

  if (parentId === fromParentId) {
    // `reorderInParent` would throw on this; resolved here so the key is inert
    // rather than noisy, like every other refusal above.
    if (store.isLocked(parentId, 'arrange') || allowsSiblingReorder?.(parentId) === false) {
      return null;
    }
    const fromIndex = order.indexOf(from);
    if (fromIndex < 0 || fromIndex === at) return null;
    const step = at > fromIndex ? 1 : -1;
    const held = new Set(order.filter((id) => id !== from).map((id) => store.getPinnedIndex(id)));
    let slot = at;
    while (slot >= 0 && slot < order.length && held.has(slot)) slot += step;
    if (slot < 0 || slot >= order.length) {
      slot = at - step;
      while (slot !== fromIndex && held.has(slot)) slot -= step;
    }
    if (slot === fromIndex) return null;
    trace('workspace', `move ${direction}: ${from} → ${slot} in ${parentId}`);
    return {
      kind: 'reorder',
      id: from,
      parentId,
      at: slot,
      occupant: order[slot]!,
      ...(slot === at ? {} : { target }),
    };
  }

  if (
    isWithin(store, parentId, from) ||
    (orderControlFor && controlsDeparture(store, from, parentId, (id) => !!orderControlFor(id)))
  )
    return null;
  const slot = transferSlot(store, from, order, at);
  const getStrategy = strategies ? (id: string) => strategies.get(id) : undefined;
  if (
    !checkReparentPolicy(
      { store, getStrategy, naturalSizeOf },
      from,
      parentId,
      slot,
      acceptPolicyFor?.(parentId),
    )
  ) {
    return null;
  }

  trace('workspace', `move ${direction}: ${from} → ${parentId}@${slot}`);
  return {
    kind: 'reparent',
    id: from,
    fromParentId,
    parentId,
    at: slot,
    occupant: target,
    ...(at !== slot ? { anchorAt: at } : {}),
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
    const node = store.getNodeTruth(plan.id);
    return node?.membership?.parentId === parentId && node.lifecycle.state === 'visible';
  };
  if (plan.kind === 'reorder') {
    const order = store.getNodeTruth(plan.parentId)?.container?.childOrder;
    const target = plan.target ?? plan.occupant;
    if (
      sourceIsVisibleIn(plan.parentId) &&
      (target === undefined ||
        (store.getNodeTruth(target)?.membership?.parentId === plan.parentId &&
          isFocusable(store, target))) &&
      (plan.occupant === undefined ||
        (order?.[plan.at] === plan.occupant && store.getPinnedIndex(plan.occupant) === null)) &&
      !store.isLocked(plan.id, 'move') &&
      !store.isLocked(plan.parentId, 'arrange') &&
      allowsSiblingReorder?.(plan.parentId) !== false &&
      allowsMoveBetween(store, plan.parentId, plan.parentId) &&
      !(
        orderControlFor && commitControlled(store, orderControlFor, plan.id, plan.parentId, plan.at)
      )
    ) {
      store.reorderInParent(plan.id, plan.at);
    }
    return;
  }
  const holdsDestination = () => {
    if (plan.occupant === undefined) return true;
    const order = store.getNodeTruth(plan.parentId)?.container?.childOrder;
    const anchor = plan.anchorAt ?? plan.at;
    return (
      order?.[anchor] === plan.occupant &&
      isFocusable(store, plan.occupant) &&
      transferSlot(store, plan.id, order, anchor) === plan.at
    );
  };
  const canTransfer = () =>
    sourceIsVisibleIn(plan.fromParentId) &&
    store.getNodeTruth(plan.parentId)?.container !== undefined &&
    holdsDestination() &&
    !store.isLocked(plan.id, 'move') &&
    allowsMoveBetween(store, plan.fromParentId, plan.parentId) &&
    !isWithin(store, plan.parentId, plan.id) &&
    !(
      orderControlFor &&
      controlsDeparture(store, plan.id, plan.parentId, (id) => !!orderControlFor(id))
    );
  if (!canTransfer()) return;
  const getStrategy = strategies ? (id: string) => strategies.get(id) : undefined;
  if (
    checkReparentPolicy(
      { store, getStrategy, naturalSizeOf },
      plan.id,
      plan.parentId,
      plan.at,
      acceptPolicyFor?.(plan.parentId),
    ) &&
    canTransfer() &&
    !(orderControlFor && commitControlled(store, orderControlFor, plan.id, plan.parentId, plan.at))
  ) {
    store.moveNode(plan.id, plan.parentId, plan.at);
  }
}
