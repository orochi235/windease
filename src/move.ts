import { checkReparentPolicy } from './dnd/DragEngine/accept/check.js';
import type { AcceptPolicy } from './dnd/DragEngine/types.js';
import { resolveNavigation } from './focus/resolve.js';
import { isWithin } from './focus/successor.js';
import type { GeometrySource, NavDirection } from './focus/types.js';
import type { LayoutStrategy } from './layout-types.js';
import type { NodeId } from './node.js';
import { placeRespectingPins } from './pinning.js';
import type { Store } from './store/index.js';
import { trace } from './trace.js';

/** Where a directional move would land, resolved but not yet performed. */
export type MovePlan =
  | { kind: 'reorder'; id: NodeId; parentId: NodeId; at: number }
  | { kind: 'reparent'; id: NodeId; fromParentId: NodeId; parentId: NodeId; at: number };

/** Destination policies for a keyboard transfer. */
export interface MoveAcceptance {
  strategies?: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
  /** Resolve the host's current drop policy, if one is registered. */
  acceptPolicyFor?: (parentId: NodeId) => AcceptPolicy | undefined;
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
  // The arrow used published geometry. Defer while either pane's parent in
  // that arrangement differs from its live membership.
  if (
    store.getNode(from)?.membership?.parentId !== fromParentId ||
    store.getNode(target)?.membership?.parentId !== parentId
  )
    return null;
  const order = store.getNodeTruth(parentId)?.container?.childOrder;
  if (!order) return null;
  const at = order.indexOf(target);
  if (at < 0) return null;

  if (parentId === fromParentId) {
    // `reorderInParent` would throw on this; resolved here so the key is inert
    // rather than noisy, like every other refusal above.
    if (store.isLocked(parentId, 'arrange')) return null;
    const next = placeRespectingPins(order, from, at, (child) => store.getPinnedIndex(child));
    if (next.every((child, index) => child === order[index])) return null;
    trace('workspace', `move ${direction}: ${from} → ${at} in ${parentId}`);
    return { kind: 'reorder', id: from, parentId, at };
  }

  if (store.isLocked(parentId, 'accept') || store.isLocked(fromParentId, 'dragOut')) return null;
  if (isWithin(store, parentId, from)) return null;
  const getStrategy = strategies ? (id: string) => strategies.get(id) : undefined;
  if (
    !checkReparentPolicy({ store, getStrategy }, from, parentId, at, acceptPolicyFor?.(parentId))
  ) {
    return null;
  }

  trace('workspace', `move ${direction}: ${from} → ${parentId}@${at}`);
  return { kind: 'reparent', id: from, fromParentId, parentId, at };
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
  { strategies, acceptPolicyFor }: MoveAcceptance = {},
): void {
  if (plan.kind === 'reorder') {
    store.reorderInParent(plan.id, plan.at);
    return;
  }
  if (store.getNodeTruth(plan.id)?.membership?.parentId !== plan.fromParentId) return;
  const getStrategy = strategies ? (id: string) => strategies.get(id) : undefined;
  if (
    checkReparentPolicy(
      { store, getStrategy },
      plan.id,
      plan.parentId,
      plan.at,
      acceptPolicyFor?.(plan.parentId),
    )
  ) {
    store.moveNode(plan.id, plan.parentId, plan.at);
  }
}
