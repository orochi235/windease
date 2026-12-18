import { collapseProjection, resolveCollapse } from '../collapse.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import {
  hasReachableRect,
  type NavigationCheck,
  navigationCheck,
  usableRect,
} from './navigable.js';
import { isNewlyRevealed, type UndrawnChanges } from './revealed.js';
import {
  focusLayoutInputs,
  shownChildren,
  type VisibilityProjection,
} from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

/** Project the visible siblings for a particular structural order. */
export function visibleOrder(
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

/** An announcement describes the tree just written, which a throttle has yet to publish. */
function truthCheck(store: Store, geometry: GeometrySource): NavigationCheck {
  return { ...navigationCheck(geometry), view: store.truth };
}

/** An unmeasured peer can still be admitted by the layout projection. */
function measuredPeer(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check: NavigationCheck,
): boolean {
  if (geometry.rectOf(id) === null) {
    return geometry.isPlaced?.(id) !== false && geometry.isCollapsed?.(id) !== true;
  }
  return hasReachableRect(store, geometry, id, true, check);
}

/**
 * The panes a user can reach in a container something just moved into. Geometry
 * has not seen a pane `changes` says came into view, unless `returned` says it
 * came back to the parent it was drawn in.
 */
export function reachableArrivals(
  store: Store,
  parent: Node,
  geometry: GeometrySource,
  changes: UndrawnChanges,
  returned: (id: NodeId) => boolean,
): NodeId[] {
  const { ids, shown } = visibleOrder(store, parent);
  const { host, noted } = focusLayoutInputs(store, parent);
  const check = truthCheck(store, geometry);
  return ids.filter((id) => {
    if (measuredPeer(store, geometry, id, check)) return true;
    if (!shown?.has(id)) return false;
    const arrived = changes.arrivals.get(id) === parent.id && !returned(id);
    if (changes.shown.has(id) || arrived)
      return geometry.isPlaced?.(id) !== false || Boolean(host || noted);
    const node = store.truth.getNode(id);
    return (
      node !== undefined &&
      geometry.isCollapsed?.(id) !== true &&
      isNewlyRevealed(store, changes, node)
    );
  });
}

/**
 * The panes a user can reach in a container after a reorder, and before it when
 * `previous` says how it was. Geometry may describe either arrangement, so it
 * settles a pane both of them show. For a pane only one shows, it counts where
 * the difference between the two does not already explain what it says.
 */
export function reorderedPeers(
  store: Store,
  parent: Node,
  previous: (Required<Pick<VisibilityProjection, 'order'>> & VisibilityProjection) | undefined,
  geometry: GeometrySource | undefined,
): { order: NodeId[]; oldOrder: NodeId[] | undefined } {
  const now = visibleOrder(store, parent).ids;
  const before = previous && visibleOrder(store, parent, previous).ids;
  if (!geometry) return { order: now, oldOrder: before };
  const check = truthCheck(store, geometry);
  const measured = (id: NodeId) => measuredPeer(store, geometry, id, check);
  if (!before || !previous) return { order: now.filter(measured), oldOrder: undefined };

  const isCollapsed = (id: NodeId) =>
    (geometry.isCollapsed?.(id) ?? geometry.rectOf(id)?.collapsed) === true;
  const heldNow = (id: NodeId) => resolveCollapse(store.truth, { id }) !== null;
  const heldBefore = (id: NodeId) =>
    collapseProjection(store.truth, (key) => {
      const node = store.truth.getNode(key);
      if (key === parent.id && node?.container)
        return { ...node, container: { ...node.container, childOrder: [...previous.order] } };
      const placement = previous.placements?.get(key);
      return placement && node?.membership
        ? { ...node, membership: { ...node.membership, placement } }
        : node;
    })({ id, parentId: parent.id }) !== null;

  const nowIds = new Set(now);
  const beforeIds = new Set(before);
  // A layout that knows its viewport has already left out what has no room.
  const sized = Boolean(focusLayoutInputs(store, parent).viewport);
  const left = (id: NodeId) => {
    const rect = geometry.rectOf(id);
    const usable =
      !isCollapsed(id) &&
      (sized || (geometry.isPlaced?.(id) !== false && (rect === null || usableRect(rect))));
    return usable || heldNow(id);
  };
  return {
    order: now.filter((id) =>
      beforeIds.has(id) ? measured(id) : !isCollapsed(id) || heldBefore(id),
    ),
    oldOrder: before.filter((id) => (nowIds.has(id) ? measured(id) : left(id))),
  };
}
