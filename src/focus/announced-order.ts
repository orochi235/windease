import {
  type CollapseAnswer,
  type CollapseDrag,
  collapseProjection,
  resolveCollapse,
} from '../collapse.js';
import type { Node, NodeId } from '../node.js';
import {
  childrenShowing,
  ENTERABLE,
  heldCollapse,
  measuredCollapsed,
  measuredUnplaced,
  shownChildren,
  usableRect,
  withGeometry,
} from '../showing.js';
import type { Store } from '../store/index.js';
import { focusLayoutInputs, layoutDrag, type VisibilityProjection } from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

/** Project the visible siblings for a particular structural order. */
export function visibleOrder(
  store: Store,
  parent: Node | undefined,
  projection: VisibilityProjection = {},
): NodeId[] {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && shownChildren(store.truth, parent, projection);
  return order.filter(
    (cid) => (!shown || shown.has(cid)) && store.truth.getNode(cid)?.lifecycle.state === 'visible',
  );
}

/** An announcement describes the tree just written, which a throttle has yet to publish. */
const truthQuery = (store: Store, geometry: GeometrySource) => ({
  view: store.truth,
  geometry,
  drag: geometry.activeDrag?.(),
});

/** The panes a user can reach in a container something just moved into. */
export function reachableArrivals(
  store: Store,
  parent: Node,
  geometry: GeometrySource | undefined,
): NodeId[] {
  if (!geometry) return visibleOrder(store, parent);
  const query = truthQuery(store, geometry);
  const answers = childrenShowing(store.truth, parent, { navigation: { drag: query.drag } });
  return (parent.container?.childOrder ?? []).filter(
    (id) => ENTERABLE[withGeometry(query, id, answers.get(id) ?? 'hidden')],
  );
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
  previousParent = parent,
): { order: NodeId[]; oldOrder: NodeId[] | undefined } {
  const query = geometry && { ...truthQuery(store, geometry), believe: true };
  const projection = query ? { navigation: { drag: query.drag } } : undefined;
  const now = visibleOrder(store, parent, projection);
  const before = previous && visibleOrder(store, previousParent, { ...previous, ...projection });
  if (!query) return { order: now, oldOrder: before };
  // Both arrangements show this pane, so which one the geometry saw does not matter.
  const measured = (id: NodeId) => ENTERABLE[withGeometry(query, id, 'open')];
  if (!before || !previous) return { order: now.filter(measured), oldOrder: undefined };

  const isCollapsed = (id: NodeId) => measuredCollapsed(query.geometry, id) === true;
  const drag = layoutDrag(store, parent, query.drag);
  const heldShut = (ask: (drag?: CollapseDrag) => CollapseAnswer | null) => {
    const { held, opened } = heldCollapse(ask, drag);
    return held !== null && !opened;
  };
  const heldNow = (id: NodeId) =>
    heldShut((drag) => resolveCollapse(store.truth, { id, ...(drag ? { drag } : {}) }));
  const heldBefore = (id: NodeId) => {
    const ask = collapseProjection(store.truth, (key) => {
      const node = store.truth.getNode(key);
      if (key === parent.id && previousParent.container)
        return {
          ...previousParent,
          container: { ...previousParent.container, childOrder: [...previous.order] },
        };
      const placement = previous.placements?.get(key);
      return placement && node?.membership
        ? { ...node, membership: { ...node.membership, placement } }
        : node;
    });
    return heldShut((drag) => ask({ id, parentId: parent.id, ...(drag ? { drag } : {}) }));
  };

  const nowIds = new Set(now);
  const beforeIds = new Set(before);
  // A layout that knows its viewport has already left out what has no room.
  const sized = Boolean(focusLayoutInputs(store, parent).viewport);
  const left = (id: NodeId) => {
    const rect = query.geometry.rectOf(id);
    const usable =
      !isCollapsed(id) &&
      (sized || (!measuredUnplaced(query.geometry, id) && (rect === null || usableRect(rect))));
    return usable || heldNow(id);
  };
  return {
    order: now.filter((id) =>
      beforeIds.has(id) ? measured(id) : !isCollapsed(id) || heldBefore(id),
    ),
    oldOrder: before.filter((id) => (nowIds.has(id) ? measured(id) : left(id))),
  };
}
