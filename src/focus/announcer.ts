import type { Node, NodeId } from '../node.js';
import {
  previousOrderOfReorder,
  previousPlacementsOfReorder,
  reorderWasRaise,
} from '../store/events.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import { announcementName } from './name.js';
import { hasReachableRect } from './navigable.js';
import { shownChildren, type VisibilityProjection } from './strategy-visibility.js';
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
): NodeId[] {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && shownChildren(store, parent, projection);

  return order.filter(
    (cid) => (!shown || shown.has(cid)) && store.getNodeTruth(cid)?.lifecycle.state === 'visible',
  );
}

/** Missing measurements are neutral until the host reports placement. */
function hasGeometry(geometry: GeometrySource, ids: NodeId[]): boolean {
  return ids.some(
    (id) =>
      geometry.rectOf(id) !== null ||
      geometry.isPlaced?.(id) !== undefined ||
      geometry.isCollapsed?.(id) !== undefined,
  );
}

function shownBranch(store: Store, id: NodeId, geometry?: GeometrySource): boolean {
  return (
    isShownInAncestors(store, id) &&
    (!geometry ||
      [id, ...store.getAncestorsTruth(id).map((node) => node.id)].every((node) => {
        const rect = geometry.rectOf(node);
        return (
          geometry.isPlaced?.(node) !== false &&
          (geometry.isCollapsed?.(node) ?? rect?.collapsed) !== true &&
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

  const blurredNames = new Map<NodeId, string>();
  const newlyShown = new Set<NodeId>();
  const moved = new Map<
    NodeId,
    { parent: NodeId | null; index: number; lifecycle: Node['lifecycle'] }
  >();
  const offTransition = store.events.on('node.transitioned', ({ id, machine, from, to }) => {
    if (machine === 'lifecycle' && to === 'visible' && geometry) {
      if (!newlyShown.size)
        queueMicrotask(() => {
          if (moved.size === 0) newlyShown.clear();
        });
      newlyShown.add(id);
    }
    if (machine !== 'focus') return;
    // A successor can raise itself and change the old pane's ordinal name.
    if (from === 'focused' && to === 'blurred') blurredNames.set(id, announcementName(store, id));
    else if (to === 'focused') blurredNames.delete(id);
  });
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => {
    blurredNames.delete(id);
    moved.delete(id);
  });
  const offSuccessor = store.events.on('focus.successor', ({ from, to, reason, refused }) => {
    const name = blurredNames.get(from) ?? announcementName(store, from);
    blurredNames.delete(from);
    const what = `${name} ${DEPARTURE[reason]}`;
    say(to !== null || refused ? what : `${what}. Nothing left to focus`);
  });

  const offMoved = store.events.on('node.moved', ({ id, fromParentId, fromIndex }) => {
    if (!bound || !isFocusInside(store, id)) return;
    const lifecycle = store.getNodeTruth(id)?.lifecycle;
    if (!lifecycle) return;
    if (moved.size === 0) {
      queueMicrotask(() => {
        const ready = [...moved];
        const shown = new Set(newlyShown);
        moved.clear();
        newlyShown.clear();
        for (const [child, origin] of ready) {
          if (!bound) break;
          if (
            store.getNodeTruth(child)?.lifecycle !== origin.lifecycle ||
            !isFocusInside(store, child)
          )
            continue;
          try {
            const parent = store.getParentTruth(child);
            if (!parent?.container || !shownBranch(store, parent.id, geometry)) continue;
            if (parent.id === origin.parent && parent.container.childOrder[origin.index] === child)
              continue;
            // Arrival handlers have now committed placement and active tab.
            const projected = visibleOrder(store, parent);
            const order =
              geometry && hasGeometry(geometry, projected)
                ? projected.filter(
                    (id) =>
                      geometry.isPlaced?.(id) !== false &&
                      ((id === child && parent.id !== origin.parent) ||
                        (shown.has(id) && geometry.rectOf(id) === null) ||
                        hasReachableRect(store, geometry, id, true)),
                  )
                : projected;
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
    if (!moved.has(id)) moved.set(id, { parent: fromParentId, index: fromIndex, lifecycle });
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

    const projected = visibleOrder(store, parent);
    const placements = previousPlacementsOfReorder(event);
    const before = previous
      ? visibleOrder(store, parent, {
          order: previous,
          ...(placements ? { placements } : {}),
        })
      : undefined;
    // Geometry can lag a pane crossing the projection boundary. Keep using it
    // for peers that are in both projections.
    const measured = (ids: NodeId[], other?: NodeId[]) => {
      if (!geometry || !hasGeometry(geometry, ids)) return ids;
      const known = other && new Set(other);
      return ids.filter(
        (id) => (known && !known.has(id)) || hasReachableRect(store, geometry, id, true),
      );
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
    blurredNames.clear();
    offTransition();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
