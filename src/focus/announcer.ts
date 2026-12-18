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
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import { accessibleName } from './name.js';
import { hasReachableRect } from './navigable.js';
import {
  focusLayoutInputs,
  shownChildren,
  type VisibilityProjection,
} from './strategy-visibility.js';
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

/** Project the visible siblings for a particular structural order. */
function visibleOrder(
  store: Store,
  parent: Node | undefined,
  projection: VisibilityProjection = {},
) {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && shownChildren(store.truth, parent, projection);
  return {
    shown,
    ids: order.filter(
      (cid) =>
        (!shown || shown.has(cid)) && store.truth.getNode(cid)?.lifecycle.state === 'visible',
    ),
  };
}

/** An unmeasured peer can still be admitted by the layout projection. */
function measuredPeer(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  if (geometry.rectOf(id) === null) {
    return geometry.isPlaced?.(id) !== false && geometry.isCollapsed?.(id) !== true;
  }
  return hasReachableRect(store, geometry, id, true);
}

function shownBranch(
  store: Store,
  id: NodeId,
  geometry?: GeometrySource,
  arriving = false,
): boolean {
  return (
    isShownInAncestors(store.truth, id) &&
    (!geometry ||
      store.truth.getAncestors(id).every(({ id: node }) => {
        const rect = geometry.rectOf(node);
        const collapsed = (geometry.isCollapsed?.(node) ?? rect?.collapsed) === true;
        if (
          arriving &&
          collapsed &&
          store.collapsePolicy &&
          store.truth.getNode(node)?.container?.childOrder.length &&
          resolveCollapse(store.truth, { id: node }) === null
        )
          return true;
        return (
          geometry.isPlaced?.(node) !== false &&
          !collapsed &&
          (rect === null || (rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX))
        );
      }))
  );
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

  const newlyShown = new Set<NodeId>();
  const arrivals = new Map<NodeId, NodeId>();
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
    if (machine === 'lifecycle' && to === 'visible' && geometry) {
      if (!newlyShown.size)
        queueMicrotask(() => {
          if (moved.size === 0) newlyShown.clear();
        });
      newlyShown.add(id);
    }
  });
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => {
    moved.delete(id);
    arrivals.delete(id);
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
        const shown = new Set(newlyShown);
        const incoming = new Map(arrivals);
        moved.clear();
        newlyShown.clear();
        arrivals.clear();
        for (const [child, origin] of ready) {
          if (!bound) break;
          if (
            store.truth.getNode(child)?.lifecycle !== origin.lifecycle ||
            !isFocusInside(store, child)
          )
            continue;
          guarded(() => {
            const parent = store.truth.getParent(child);
            if (!parent?.container || !shownBranch(store, parent.id, geometry, true)) return;
            // Arrival handlers have now committed placement and active tab.
            const projected = visibleOrder(store, parent);
            const fresh = (id: NodeId) => incoming.get(id) === parent.id;
            const layout = focusLayoutInputs(store, parent);
            const order = geometry
              ? projected.ids.filter((id) => {
                  const changed =
                    shown.has(id) || (fresh(id) && (id !== child || parent.id !== origin.parent));
                  return (
                    (changed &&
                      projected.shown?.has(id) &&
                      (geometry.isPlaced?.(id) !== false || !!(layout.host || layout.noted))) ||
                    measuredPeer(store, geometry, id)
                  );
                })
              : projected.ids;
            if (
              parent.id === origin.parent &&
              parent.container.childOrder[origin.index] === child
            ) {
              if (!origin.before) return;
              const old = visibleOrder(store, parent, origin.before).ids;
              const before = geometry
                ? old.filter(
                    (id) => !projected.ids.includes(id) || measuredPeer(store, geometry, id),
                  )
                : old;
              if (before.length === order.length && before.indexOf(child) === order.indexOf(child))
                return;
            }
            const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
            const where = `${accessibleName(store.truth, parent.id)}${position}`;
            say(`${accessibleName(store.truth, child)} moved to ${where}`);
          });
        }
      });
    }
    arrivals.set(id, toParentId);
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
    if (!bound || !shownBranch(store, parentId, geometry)) return;
    const parent = store.truth.getNode(parentId);
    const id = parent?.container?.childOrder.find((child) => isFocusInside(store, child));
    if (id === undefined || !isFocusInside(store, id, focusBeforeReorder(event))) return;
    const previous = previousOrderOfReorder(event);
    if (previous ? announcedOrders.has(previous) : event.id !== id) return;
    // The announcement waiting on its move gives the position it settles at.
    if (moved.has(id)) return;

    const projected = visibleOrder(store, parent).ids;
    const before = previous
      ? visibleOrder(store, parent, {
          order: previous,
          ...(placements ? { placements } : {}),
        }).ids
      : undefined;
    // Geometry can lag a pane crossing the projection boundary. Keep using it
    // for peers that are in both projections.
    const measured = (ids: NodeId[], other?: NodeId[]) => {
      if (!geometry) return ids;
      const known = other && new Set(other);
      return ids.filter((id) => (known && !known.has(id)) || measuredPeer(store, geometry, id));
    };
    const order = measured(projected, before);
    const oldOrder = before && measured(before, projected);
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
    newlyShown.clear();
    arrivals.clear();
    reorders?.clear();
    offReorderBegin();
    offReorderEnd();
    offTransition();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
