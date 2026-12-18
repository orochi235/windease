import { resolveCollapse } from '../collapse.js';
import type { Node, NodeId } from '../node.js';
import {
  departedNameOf,
  focusBeforeReorder,
  moveOriginOf,
  previousOrderOfReorder,
  previousPlacementsOfReorder,
  reorderWasRaise,
} from '../store/events.js';
import type { Store, StoreEvents } from '../store/index.js';
import { trace } from '../trace.js';
import { reachableArrivals, reorderedPeers, visibleOrder } from './announced-order.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import { accessibleName } from './name.js';
import {
  clearUndrawnChanges,
  createUndrawnChanges,
  isNewlyRevealed,
  type UndrawnChanges,
} from './revealed.js';
import { isShownInAncestors, isWithin } from './successor.js';
import type { FocusAdapter, GeometrySource } from './types.js';

const DEPARTURE: Record<'destroyed' | 'hidden' | 'moved', string> = {
  destroyed: 'closed',
  hidden: 'hidden',
  moved: 'moved',
};

function isFocusInside(store: Store, id: NodeId, focused = store.truth.focusedId): boolean {
  return focused !== null && isWithin(store.truth, focused, id);
}

/**
 * Whether the focused branch is on screen. Geometry describes the last drawn
 * frame, so it has no say over an ancestor `undrawn` shows was revealed since.
 */
function shownBranch(
  store: Store,
  id: NodeId,
  geometry: GeometrySource | undefined,
  undrawn: UndrawnChanges,
  arriving = false,
): boolean {
  if (!isShownInAncestors(store.truth, id)) return false;
  if (!geometry) return true;
  return store.truth.getAncestors(id).every((node) => {
    const rect = geometry.rectOf(node.id);
    if (geometry.isCollapsed?.(node.id) ?? rect?.collapsed) {
      return (
        arriving &&
        geometry.isPlaced?.(node.id) !== false &&
        store.collapsePolicy !== undefined &&
        Boolean(node.container?.childOrder.length) &&
        resolveCollapse(store.truth, { id: node.id }) === null
      );
    }
    const drawn =
      geometry.isPlaced?.(node.id) !== false &&
      (rect === null || (rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX));
    return drawn || isNewlyRevealed(store, undrawn, node);
  });
}

function describePosition(order: readonly NodeId[], id: NodeId): string {
  return `position ${order.indexOf(id) + 1} of ${order.length}`;
}

/**
 * Speaks the structural changes that move no focus, through the adapter's
 * `announce`. A change that does move focus needs nothing here: presenting
 * focus on the new node announces its name.
 *
 * Covers the focused node departing (destroy, hide) and the focused subtree
 * being relocated or reordered. Everything else is silent — a host that moves
 * thirty nodes the user is not in should not narrate thirty times.
 *
 * Returns an unsubscribe.
 */
export function bindAnnouncer(
  store: Store,
  adapter: FocusAdapter,
  geometry?: GeometrySource,
): () => void {
  let bound = true;
  const say = (text: string) => {
    if (!bound) return;
    trace('store', `announce: ${text}`);
    adapter.announce(text);
  };

  /** Report a failure in one announcement and go on to the next. */
  const guarded = (announce: () => void) => {
    try {
      announce();
    } catch (error) {
      console.error('[windease] event listener threw', error);
    }
  };

  let undrawn = createUndrawnChanges();
  let expiring = false;
  /** Changes outlive a synchronous burst only while a move waits to read them. */
  const expire = () => {
    expiring = false;
    if (moved.size === 0) clearUndrawnChanges(undrawn);
  };
  const noteChange = <T>(changes: Map<NodeId, T>, id: NodeId, from: T) => {
    if (!geometry || changes.has(id)) return;
    changes.set(id, from);
    if (!expiring) queueMicrotask(expire);
    expiring = true;
  };
  const moved = new Map<
    NodeId,
    {
      parent: NodeId | null;
      index: number;
      lifecycle: Node['lifecycle'];
      before: ReturnType<typeof moveOriginOf>;
    }
  >();
  const offTransition = store.events.on('node.transitioned', ({ id, machine, to }) => {
    if (machine === 'lifecycle' && to === 'visible') noteChange(undrawn.shown, id, true);
  });
  const offStrategy = store.events.on('container.strategyChanged', ({ id, from }) =>
    noteChange(undrawn.strategies, id, from),
  );
  const offConfig = store.events.on('container.configChanged', ({ id, from }) =>
    noteChange(undrawn.configs, id, from),
  );
  const offState = store.events.on('container.stateChanged', ({ id, from }) =>
    noteChange(undrawn.states, id, from),
  );
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => {
    moved.delete(id);
    undrawn.arrivals.delete(id);
  });
  const offSuccessor = store.events.on('focus.successor', (event) => {
    const { from, to, reason, refused } = event;
    const name = departedNameOf(event) ?? accessibleName(store.truth, from);
    const what = `${name} ${DEPARTURE[reason]}`;
    say(to !== null || refused ? what : `${what}. Nothing left to focus`);
  });

  let queued = false;
  const offMoved = store.events.on('node.moved', (event) => {
    if (!bound || store.truth.focusedId === null) return;
    const { id, fromParentId, fromIndex, toParentId } = event;
    if (!queued) {
      queued = true;
      queueMicrotask(() => {
        queued = false;
        const ready = [...moved];
        const changes = undrawn;
        moved.clear();
        undrawn = createUndrawnChanges();
        for (const [child, origin] of ready) {
          if (!bound) break;
          if (
            store.truth.getNode(child)?.lifecycle !== origin.lifecycle ||
            !isFocusInside(store, child)
          )
            continue;
          guarded(() => {
            const parent = store.truth.getParent(child);
            if (!parent?.container || !shownBranch(store, parent.id, geometry, changes, true))
              return;
            // Arrival handlers have now committed placement and active tab.
            const order = geometry
              ? reachableArrivals(
                  store,
                  parent,
                  geometry,
                  changes,
                  (id) => id === child && parent.id === origin.parent,
                )
              : visibleOrder(store, parent).ids;
            if (
              parent.id === origin.parent &&
              parent.container.childOrder[origin.index] === child
            ) {
              if (!origin.before) return;
              const { oldOrder } = reorderedPeers(store, parent, origin.before, geometry);
              if (
                oldOrder?.length === order.length &&
                oldOrder.indexOf(child) === order.indexOf(child)
              )
                return;
            }
            const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
            const where = `${accessibleName(store.truth, parent.id)}${position}`;
            say(`${accessibleName(store.truth, child)} moved to ${where}`);
          });
        }
      });
    }
    undrawn.arrivals.set(id, toParentId);
    const before = moveOriginOf(event);
    if (
      !isFocusInside(store, id, before?.focusedId ?? null) ||
      !isFocusInside(store, id) ||
      moved.has(id)
    )
      return;
    const lifecycle = store.truth.getNode(id)?.lifecycle;
    if (lifecycle)
      moved.set(id, {
        parent: fromParentId,
        index: fromIndex,
        lifecycle,
        before,
      });
  });

  // A bulk reorder describes the same previous order in several sibling events.
  const announcedOrders = new WeakSet<readonly NodeId[]>();
  type Reordered = StoreEvents['node.reordered'];
  type ReorderBatch = {
    event: Reordered;
    placements: Map<NodeId, Readonly<Record<string, unknown>>>;
  };
  let reorders: Map<NodeId, ReorderBatch> | undefined;
  const announceReorder = (event: Reordered, placements = previousPlacementsOfReorder(event)) => {
    const { parentId } = event;
    if (!bound || !shownBranch(store, parentId, geometry, undrawn)) return;
    const parent = store.truth.getNode(parentId);
    const id = parent?.container?.childOrder.find((child) => isFocusInside(store, child));
    if (!parent || id === undefined || !isFocusInside(store, id, focusBeforeReorder(event))) return;
    const previous = previousOrderOfReorder(event);
    if (previous ? announcedOrders.has(previous) : event.id !== id) return;
    // The announcement waiting on its move gives the position it settles at.
    if (moved.has(id)) return;

    const { order, oldOrder } = reorderedPeers(
      store,
      parent,
      previous && { order: previous, ...(placements ? { placements } : {}) },
      geometry,
    );
    const index = order.indexOf(id);
    if (index < 0 || (oldOrder?.length === order.length && oldOrder.indexOf(id) === index)) return;
    if (previous) announcedOrders.add(previous);
    say(`${accessibleName(store.truth, id)} moved to ${describePosition(order, id)}`);
  };
  const offReorderBegin = store.events.on('transaction.begin', () => {
    reorders = new Map();
  });
  const offReorderEnd = store.events.on('transaction.end', () => {
    const ready = reorders;
    reorders = undefined;
    if (ready)
      for (const { event, placements } of ready.values())
        guarded(() => announceReorder(event, placements));
  });
  const offReordered = store.events.on('node.reordered', (event) => {
    const { parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex) return;
    if (!reorders) {
      announceReorder(event);
      return;
    }
    let batch = reorders.get(parentId);
    if (!batch) {
      const parent = store.truth.getNode(parentId);
      const focus = focusBeforeReorder(event);
      if (
        !parent?.container?.childOrder.some(
          (id) => isFocusInside(store, id, focus) && isFocusInside(store, id),
        )
      )
        return;
      batch = { event, placements: new Map() };
      reorders.set(parentId, batch);
    }
    for (const [id, placement] of previousPlacementsOfReorder(event) ?? []) {
      if (!batch.placements.has(id)) batch.placements.set(id, placement);
    }
  });

  return () => {
    bound = false;
    moved.clear();
    reorders?.clear();
    offReorderBegin();
    offReorderEnd();
    offTransition();
    offStrategy();
    offConfig();
    offState();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
