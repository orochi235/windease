import { resolveLiveCollapse } from '../collapse.js';
import type { Node, NodeId } from '../node.js';
import {
  departedNameOf,
  moveOriginOf,
  previousOrderOfReorder,
  previousPlacementsOfReorder,
  reorderWasRaise,
} from '../store/events.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import { announcementName } from './name.js';
import { hasReachableRect } from './navigable.js';
import {
  hasCurrentFocusLayout,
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

function isFocusInside(store: Store, id: NodeId): boolean {
  const focused = store.focusedIdTruth;
  return focused !== null && isWithin(store, focused, id);
}

/** Project the visible siblings for a particular structural order. */
function visibleOrder(
  store: Store,
  parent: Node | undefined,
  projection: VisibilityProjection = {},
) {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && shownChildren(store, parent, projection);
  return {
    shown,
    ids: order.filter(
      (cid) => (!shown || shown.has(cid)) && store.getNodeTruth(cid)?.lifecycle.state === 'visible',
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
    isShownInAncestors(store, id) &&
    (!geometry ||
      store.getAncestorsTruth(id).every(({ id: node }) => {
        const rect = geometry.rectOf(node);
        const collapsed = (geometry.isCollapsed?.(node) ?? rect?.collapsed) === true;
        if (
          arriving &&
          collapsed &&
          store.collapsePolicy &&
          store.getNodeTruth(node)?.container?.childOrder.length &&
          resolveLiveCollapse({ store, id: node }) === null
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
    const name = departedNameOf(event) ?? announcementName(store, from);
    const what = `${name} ${DEPARTURE[reason]}`;
    say(to !== null || refused ? what : `${what}. Nothing left to focus`);
  });

  let queued = false;
  const offMoved = store.events.on('node.moved', (event) => {
    if (!bound || store.focusedIdTruth === null) return;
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
            store.getNodeTruth(child)?.lifecycle !== origin.lifecycle ||
            !isFocusInside(store, child)
          )
            continue;
          try {
            const parent = store.getParentTruth(child);
            if (!parent?.container || !shownBranch(store, parent.id, geometry, true)) continue;
            // Arrival handlers have now committed placement and active tab.
            const projected = visibleOrder(store, parent);
            const fresh = (id: NodeId) => incoming.get(id) === parent.id;
            const trustsProjection = hasCurrentFocusLayout(store, parent);
            const order = geometry
              ? projected.ids.filter(
                  (id) =>
                    (fresh(id) &&
                      projected.shown?.has(id) &&
                      (geometry.isPlaced?.(id) !== false || trustsProjection) &&
                      (id !== child || parent.id !== origin.parent)) ||
                    (id === child &&
                      parent.id !== origin.parent &&
                      geometry.isPlaced?.(id) !== false) ||
                    (shown.has(id) &&
                      geometry.rectOf(id) === null &&
                      geometry.isPlaced?.(id) !== false) ||
                    measuredPeer(store, geometry, id),
                )
              : projected.ids;
            if (
              parent.id === origin.parent &&
              parent.container.childOrder[origin.index] === child
            ) {
              if (!origin.before) continue;
              const old = visibleOrder(store, parent, origin.before).ids;
              const before = geometry
                ? old.filter(
                    (id) => !projected.ids.includes(id) || measuredPeer(store, geometry, id),
                  )
                : old;
              if (before.length === order.length && before.indexOf(child) === order.indexOf(child))
                continue;
            }
            const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
            const where = `${announcementName(store, parent.id)}${position}`;
            say(`${announcementName(store, child)} moved to ${where}`);
          } catch (error) {
            // Deferred moves run outside the store emitter's listener guard.
            console.error('[windease] event listener threw', error);
          }
        }
      });
    }
    arrivals.set(id, toParentId);
    if (!isFocusInside(store, id) || moved.has(id)) return;
    const lifecycle = store.getNodeTruth(id)?.lifecycle;
    if (lifecycle)
      moved.set(id, {
        parent: fromParentId,
        index: fromIndex,
        lifecycle,
        before: moveOriginOf(event),
      });
  });

  // A bulk reorder describes the same previous order in several sibling events.
  const announcedOrders = new WeakSet<readonly NodeId[]>();
  const offReordered = store.events.on('node.reordered', (event) => {
    const { parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex) return;
    if (!shownBranch(store, parentId, geometry)) return;
    const parent = store.getNodeTruth(parentId);
    const id = parent?.container?.childOrder.find((child) => isFocusInside(store, child));
    if (id === undefined) return;
    const previous = previousOrderOfReorder(event);
    if (previous ? announcedOrders.has(previous) : event.id !== id) return;

    const projected = visibleOrder(store, parent).ids;
    const placements = previousPlacementsOfReorder(event);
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
    say(`${announcementName(store, id)} moved to ${describePosition(order, id)}`);
  });

  return () => {
    bound = false;
    moved.clear();
    newlyShown.clear();
    arrivals.clear();
    offTransition();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
