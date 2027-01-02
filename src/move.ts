import { type ChildOrderCommit, controlsDeparture } from './dnd/controlledOrder.js';
import {
  checkReparentPolicy,
  keyboardMoveShown,
  type MoveWorld,
  movePlan,
  reparentChecks,
  type SettledPlace,
  settledPlace,
} from './drag-engine/accept/check.js';
import { applyDrop } from './drag-engine/commit/apply.js';
import type { AcceptPolicy, DropWorld } from './drag-engine/types.js';
import { changeStands } from './errors.js';
import { resolveNavigation } from './focus/resolve.js';
import { isFocusable, isWithin } from './focus/successor.js';
import type { GeometrySource, NavDirection } from './focus/types.js';
import type { StrategyRegistry } from './layout-types.js';
import type { NodeId } from './node.js';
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
      /** Requested slot when the pane settles in another one. */
      anchorAt?: number;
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
      /** Requested parent when the pane settles in another one. */
      anchorParentId?: NodeId;
      /** Slot of the navigation target when the pane settles in another one. */
      anchorAt?: number;
    };

/** @internal A registry resolver returns its registered callback by identity. */
export const registeredOrderControls = Symbol();

/** Destination policies for a keyboard transfer. */
export interface MoveAcceptance {
  strategies?: StrategyRegistry;
  /** Resolve the host's current drop policy, if one is registered. */
  acceptPolicyFor?: (parentId: NodeId) => AcceptPolicy | undefined;
  naturalSizeOf?: DropWorld['naturalSizeOf'];
  [registeredOrderControls]?: true;
  /** Resolve the owner of a controlled child order. */
  orderControlFor?: (parentId: NodeId) => ChildOrderCommit | undefined;
  /** Whether a keyboard move may replace the host's declared sibling order. */
  allowsSiblingReorder?: (parentId: NodeId) => boolean;
  /** Current draw data. Pass the same source to resolution and application. */
  geometry?: GeometrySource;
  /** The drag in flight, overriding geometry when supplied. */
  activeDrag?: GeometrySource['activeDrag'];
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

function publishedPathMatches(store: Store, id: NodeId): boolean {
  const truth = store.truth.getNode(id);
  const published = store.published.getNode(id);
  const parent = truth?.membership?.parentId;
  if (!truth || !published || parent !== published.membership?.parentId) return false;
  if (parent === undefined) return true;
  const order = store.truth.getNode(parent)?.container?.childOrder;
  return (
    order !== undefined &&
    publishedOrderMatches(store, parent, order) &&
    publishedPathMatches(store, parent)
  );
}

function reorderSlot(
  store: Store,
  order: readonly NodeId[],
  fromAt: number,
  targetAt: number,
): number | undefined {
  if (fromAt < 0 || targetAt < 0 || fromAt === targetAt) return undefined;
  const step = targetAt > fromAt ? 1 : -1;
  const held = (slot: number) =>
    slot !== fromAt && store.truth.getNode(order[slot]!)?.membership?.placement.pinned === true;
  let slot = targetAt;
  while (slot >= 0 && slot < order.length && held(slot)) slot += step;
  if (slot < 0 || slot >= order.length) {
    slot = targetAt - step;
    while (slot !== fromAt && held(slot)) slot -= step;
  }
  return slot === fromAt ? undefined : slot;
}

function allowsMoveBetween(store: Store, from: NodeId, to: NodeId): boolean {
  return !store.truth.isLocked(from, 'dragOut') && !store.truth.isLocked(to, 'accept');
}

type MoveView = Pick<MoveWorld, 'store' | 'strategies' | 'geometry' | 'readCollapseDrag'>;

function moveTargetIsShown(store: Store, id: NodeId, view: MoveView): boolean {
  return (
    view.geometry?.isInFocusScope?.(id) !== false &&
    isFocusable(store.truth, id) &&
    keyboardMoveShown(view, id)
  );
}

/** The one world a move is resolved and committed in. */
function moveWorld(
  store: Store,
  {
    strategies,
    geometry,
    naturalSizeOf,
    orderControlFor,
    activeDrag,
    [registeredOrderControls]: registered,
  }: MoveAcceptance,
): MoveWorld {
  return {
    store,
    // Only the caller's registry: `containerStrategy` puts each container's host,
    // headless layout, and the store's registry around it.
    getStrategy: strategyGetter(strategies),
    strategies,
    geometry,
    naturalSizeOf: (container: NodeId, child: NodeId) =>
      measuredSize(store, container, child, naturalSizeOf),
    registeredOrderControls: registered,
    orderControlFor: orderControlFor ?? (() => undefined),
    ...(activeDrag ? { readCollapseDrag: activeDrag } : {}),
  };
}

/** The place the move settles in, or undefined where the destination refuses it. */
function tryMove(
  store: Store,
  id: NodeId,
  parentId: NodeId,
  at: number,
  acceptance: MoveAcceptance,
): SettledPlace | undefined {
  return checkReparentPolicy(
    moveWorld(store, acceptance),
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
  activeDrag: readDrag,
}: ResolveMoveInput): MovePlan | null {
  const drag = readDrag ? readDrag() : geometry.activeDrag?.();
  const activeDrag = drag === undefined ? undefined : () => drag;
  const view: MoveView = {
    store,
    strategies,
    geometry,
    ...(activeDrag ? { readCollapseDrag: activeDrag } : {}),
  };
  if (
    store.truth.getNode(from)?.membership === undefined ||
    store.truth.isLocked(from, 'move') ||
    !keyboardMoveShown(view, from)
  )
    return null;

  const target = resolveNavigation({
    store,
    from,
    intent: direction,
    geometry:
      readDrag || activeDrag
        ? {
            rectOf: geometry.rectOf.bind(geometry),
            ...(geometry.layoutViewport
              ? { layoutViewport: geometry.layoutViewport.bind(geometry) }
              : {}),
            ...(geometry.isInFocusScope && {
              isInFocusScope: geometry.isInFocusScope.bind(geometry),
            }),
            ...(geometry.isPlaced && { isPlaced: geometry.isPlaced.bind(geometry) }),
            ...(geometry.isCollapsed && { isCollapsed: geometry.isCollapsed.bind(geometry) }),
            ...(geometry.isCurrent && { isCurrent: geometry.isCurrent.bind(geometry) }),
            ...(activeDrag ? { activeDrag } : {}),
          }
        : geometry,
    sourceHost,
    ...(strategies ? { strategies } : {}),
  });
  if (target === null || !moveTargetIsShown(store, target, view)) return null;

  const fromParentId = store.truth.getNode(from)?.membership?.parentId;
  const parentId = store.truth.getNode(target)?.membership?.parentId;
  if (fromParentId === undefined || parentId === undefined) return null;
  // The arrow used published geometry. Defer while live membership or order
  // differs from the arrangement the arrow navigated.
  if (!publishedPathMatches(store, from) || !publishedPathMatches(store, target)) return null;
  const order = store.truth.getNode(parentId)?.container?.childOrder;
  if (!order) return null;
  const at = order.indexOf(target);
  if (at < 0 || !allowsMoveBetween(store, fromParentId, parentId)) return null;

  const acceptance: MoveAcceptance = {
    ...(geometry ? { geometry } : {}),
    ...(strategies ? { strategies } : {}),
    ...(acceptPolicyFor ? { acceptPolicyFor } : {}),
    ...(naturalSizeOf ? { naturalSizeOf } : {}),
    ...(orderControlFor ? { orderControlFor } : {}),
    ...(activeDrag ? { activeDrag } : {}),
  };
  if (parentId === fromParentId) {
    if (allowsSiblingReorder?.(parentId) === false) return null;
    const fromAt = order.indexOf(from);
    const slot = reorderSlot(store, order, fromAt, at);
    if (slot === undefined) return null;
    const settled = tryMove(store, from, parentId, slot, acceptance);
    if (!settled || settled.parentId !== parentId || settled.at === fromAt) return null;
    trace('workspace', `move ${direction}: ${from} → ${settled.at} in ${parentId}`);
    return {
      kind: 'reorder',
      id: from,
      parentId,
      fromAt,
      at: settled.at,
      ...(slot === settled.at ? {} : { anchorAt: slot }),
      occupant: order[slot]!,
      ...(slot === at ? {} : { target }),
    };
  }

  if (
    isWithin(store.truth, parentId, from) ||
    (orderControlFor && controlsDeparture(store, from, parentId, (id) => !!orderControlFor(id)))
  )
    return null;
  const settled = tryMove(store, from, parentId, at, acceptance);
  if (!settled) return null;

  trace('workspace', `move ${direction}: ${from} → ${settled.parentId}@${settled.at}`);
  return {
    kind: 'reparent',
    id: from,
    fromParentId,
    ...settled,
    occupant: target,
    ...(parentId !== settled.parentId ? { anchorParentId: parentId } : {}),
    ...(at !== settled.at ? { anchorAt: at } : {}),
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
    geometry,
    activeDrag: readDrag,
    [registeredOrderControls]: registered,
  }: MoveAcceptance = {},
): void {
  const drag = readDrag ? readDrag() : geometry?.activeDrag?.();
  const activeDrag = drag === undefined ? undefined : () => drag;
  const view: MoveView = {
    store,
    strategies,
    geometry,
    ...(activeDrag ? { readCollapseDrag: activeDrag } : {}),
  };
  const sourceIsVisibleIn = (parentId: NodeId): boolean => {
    const node = store.truth.getNode(plan.id);
    return node?.membership?.parentId === parentId && keyboardMoveShown(view, plan.id);
  };
  const acceptance: MoveAcceptance = {
    ...(registered ? { [registeredOrderControls]: registered } : {}),
    ...(geometry ? { geometry } : {}),
    ...(strategies ? { strategies } : {}),
    ...(acceptPolicyFor ? { acceptPolicyFor } : {}),
    ...(naturalSizeOf ? { naturalSizeOf } : {}),
    ...(orderControlFor ? { orderControlFor } : {}),
    ...(activeDrag ? { activeDrag } : {}),
  };
  const world = moveWorld(store, acceptance);
  const requestedParent =
    plan.kind === 'reparent' ? (plan.anchorParentId ?? plan.parentId) : plan.parentId;
  const anchor = plan.anchorAt ?? plan.at;
  const transfer = (verifySettlement: boolean) => {
    const from = store.truth.getNode(plan.id)?.membership?.parentId;
    const checks = reparentChecks(world, plan.id, requestedParent, acceptPolicyFor);
    try {
      return applyDrop(
        { ...world, newStackConfig: undefined },
        () => movePlan(world, plan.id, requestedParent, anchor),
        {
          ...checks,
          admits: (drop, start, hostHandoff) => {
            if (verifySettlement) {
              const settled = settledPlace(store.truth, plan.id, from, requestedParent);
              if (settled?.parentId !== plan.parentId || settled.at !== plan.at) return false;
            }
            return checks.admits(drop, start, hostHandoff);
          },
        },
      );
    } catch (err) {
      if (changeStands(err)) throw err;
      trace('dnd', `keyboard drop failed: ${(err as Error).message}`);
      return false;
    }
  };
  if (plan.kind === 'reorder') {
    const movable = () => {
      const order = store.truth.getNode(plan.parentId)?.container?.childOrder;
      const target = plan.target ?? plan.occupant;
      return (
        sourceIsVisibleIn(plan.parentId) &&
        order?.[plan.fromAt] === plan.id &&
        (target === undefined ||
          (store.truth.getNode(target)?.membership?.parentId === plan.parentId &&
            moveTargetIsShown(store, target, view) &&
            reorderSlot(store, order, plan.fromAt, order.indexOf(target)) === anchor)) &&
        (plan.occupant === undefined ||
          (order[anchor] === plan.occupant &&
            store.truth.getNode(plan.occupant)?.membership?.placement.pinned !== true)) &&
        !store.truth.isLocked(plan.id, 'move') &&
        allowsSiblingReorder?.(plan.parentId) !== false &&
        allowsMoveBetween(store, plan.parentId, plan.parentId)
      );
    };
    if (!movable()) return;
    transfer(true);
    return;
  }
  const canTransfer = () =>
    sourceIsVisibleIn(plan.fromParentId) &&
    store.truth.getNode(requestedParent)?.container !== undefined &&
    !store.truth.isLocked(plan.id, 'move') &&
    allowsMoveBetween(store, plan.fromParentId, requestedParent) &&
    !isWithin(store.truth, requestedParent, plan.id) &&
    !(
      orderControlFor &&
      controlsDeparture(store, plan.id, requestedParent, (id) => !!orderControlFor(id))
    );
  if (!canTransfer()) return;
  if (plan.occupant === undefined) {
    transfer(false);
    return;
  }
  const order = store.truth.getNode(requestedParent)?.container?.childOrder;
  if (order?.[anchor] !== plan.occupant || !moveTargetIsShown(store, plan.occupant, view)) return;
  // The store routes pins from the slot asked for; the plan holds only if it settles where it said.
  transfer(true);
}
