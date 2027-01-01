import {
  type CollapseAnswer,
  type CollapseDrag,
  collapseProjection,
  resolveCollapse,
} from '../collapse.js';
import { machineIdentity } from '../fsm.js';
import type { Node, NodeId } from '../node.js';
import {
  childrenShowing,
  ENTERABLE,
  geometryRefusal,
  heldCollapse,
  type Showing,
  withGeometry,
} from '../showing.js';
import type { Store } from '../store/index.js';
import type { StoreView } from '../store/view.js';
import { DrawnView } from './revealed.js';
import { focusLayoutInputs, layoutDrag, type VisibilityProjection } from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

/** Project the visible siblings for a particular structural order. */
export function visibleOrder(
  view: StoreView,
  parent: Node | undefined,
  projection: VisibilityProjection = { navigation: { drag: undefined } },
): NodeId[] {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && childrenShowing(view, parent, projection);
  return order.filter((cid) => {
    const node = view.getNode(cid);
    return (
      node && view.stateOf(node.lifecycle) === 'visible' && ENTERABLE[shown?.get(cid) ?? 'hidden']
    );
  });
}

/** An announcement describes the tree just written, which a throttle has yet to publish. */
const truthQuery = (store: Store, geometry: GeometrySource) => ({
  view: store.truth,
  geometry,
  drag: geometry.activeDrag?.(),
});

const inScope = (geometry: GeometrySource, id: NodeId) => geometry.isInFocusScope?.(id) !== false;

/** The panes a user can reach in a container something just moved into. */
export function reachableArrivals(
  store: Store,
  parent: Node,
  geometry: GeometrySource | undefined,
): NodeId[] {
  if (!geometry) return visibleOrder(store.truth, parent);
  const query = truthQuery(store, geometry);
  const answers = childrenShowing(store.truth, parent, { navigation: { drag: query.drag } });
  return (parent.container?.childOrder ?? []).filter(
    (id) =>
      inScope(geometry, id) && ENTERABLE[withGeometry(query, id, answers.get(id) ?? 'hidden')],
  );
}

/**
 * The panes a user can reach in a container after a reorder, and before it when
 * `previous` says how it was. A source that dates its measurements is taken at
 * its word: one from an older arrangement cannot take out a pane the layout
 * shows, and a current one settles the new order. An undated one may describe
 * either arrangement, so it settles a pane both of them show. For a pane only
 * one shows, it counts where the difference between the two does not already
 * explain what it says.
 */
type PriorProjection = VisibilityProjection & {
  order: readonly NodeId[];
  lifecycle?: ReadonlyMap<object, string>;
};

function projectPeers(
  store: Store,
  parent: Node,
  previous: PriorProjection | undefined,
  geometry: GeometrySource | undefined,
  previousParent = parent,
  currentOrder = parent.container?.childOrder ?? [],
): { order: NodeId[]; oldOrder: NodeId[] | undefined } {
  const priorView = previous ? new DrawnView(store, previous) : store.truth;
  if (!geometry)
    return {
      order: visibleOrder(store.truth, parent, {
        order: currentOrder,
        navigation: { drag: undefined },
      }),
      oldOrder:
        previous &&
        visibleOrder(priorView, previousParent, { ...previous, navigation: { drag: undefined } }),
    };
  const query = truthQuery(store, geometry);
  const navigation = { drag: query.drag };
  const now = childrenShowing(store.truth, parent, { order: currentOrder, navigation });
  const before =
    previous && childrenShowing(priorView, previousParent, { ...previous, navigation });
  const shows = (answers: typeof now | undefined, id: NodeId) =>
    inScope(geometry, id) && ENTERABLE[answers?.get(id) ?? 'hidden'];
  const measured = (answers: typeof now, id: NodeId) =>
    ENTERABLE[withGeometry(query, id, answers.get(id) ?? 'hidden')];
  const isCurrent = (id: NodeId) => geometry.isCurrent?.(id, store.truth);

  const drag = layoutDrag(store, parent, query.drag);
  const heldShut = (ask: (drag?: CollapseDrag) => CollapseAnswer | null) => {
    const { held, opened } = heldCollapse(ask, drag);
    return held !== null && !opened;
  };
  const heldNow = (id: NodeId) =>
    heldShut((drag) => resolveCollapse(store.truth, { id, ...(drag ? { drag } : {}) }));
  const heldBefore = (id: NodeId) => {
    const ask = collapseProjection(priorView, (key) => {
      const node = priorView.getNode(key);
      if (key === parent.id && previousParent.container && previous)
        return {
          ...previousParent,
          container: { ...previousParent.container, childOrder: [...previous.order] },
        };
      const placement = previous?.placements?.get(key);
      return placement && node?.membership
        ? { ...node, membership: { ...node.membership, placement } }
        : node;
    });
    return heldShut((drag) => ask({ id, parentId: parent.id, ...(drag ? { drag } : {}) }));
  };

  const reaches = (
    id: NodeId,
    other: Showing | undefined,
    held: (id: NodeId) => boolean,
    sized = false,
  ) => {
    const refusal = geometryRefusal(geometry, id);
    switch (refusal) {
      case 'unplaced':
        return sized || other === 'unplaced' || other === 'filtered' || other === 'hidden';
      case 'collapsed':
        return other === 'collapsed' || held(id);
      case 'small':
        return sized || other === 'small';
      case undefined:
        return true;
    }
  };
  /** Whether a pane only the new arrangement shows can be reached in it. */
  const admitted = (id: NodeId) => {
    const current = isCurrent(id);
    if (current || now.get(id) === 'unknown') return measured(now, id);
    if (current === false && now.get(id) === 'open') return true;
    return reaches(id, before?.get(id), heldBefore);
  };
  // A layout that knows its viewport has already left out what has no room.
  const sized = previous?.retired
    ? previous.retired.some((layout) => layout.viewport)
    : Boolean(focusLayoutInputs(store, previousParent).viewport);
  /** Whether a pane only the old arrangement shows could be reached in it. */
  const left = (id: NodeId) => {
    // A dated measurement is of the new arrangement, or too old to overrule the layout.
    if (isCurrent(id) !== undefined && before?.get(id) === 'open') return true;
    return reaches(id, now.get(id), heldNow, sized);
  };
  return {
    order: currentOrder.filter(
      (id) => shows(now, id) && (!before || shows(before, id) ? measured(now, id) : admitted(id)),
    ),
    oldOrder:
      before &&
      previous?.order.filter(
        (id) => shows(before, id) && (shows(now, id) ? measured(before, id) : left(id)),
      ),
  };
}

/** Compare continuing peers in both projections and report the full final position. */
export function reorderedPeers(
  store: Store,
  parent: Node,
  previous:
    | (PriorProjection & {
        peers?: ReadonlyMap<NodeId, Node> | undefined;
      })
    | undefined,
  geometry: GeometrySource | undefined,
  previousParent = parent,
) {
  if (!previous)
    return { ...projectPeers(store, parent, undefined, geometry), comparisonOrder: undefined };
  const continuing = new Set(
    previous.order.filter((id) => {
      const node = store.truth.getNode(id);
      return (
        node?.membership?.parentId === parent.id &&
        (!previous.peers ||
          (previous.peers.has(id) &&
            machineIdentity(previous.peers.get(id)!.lifecycle) === machineIdentity(node.lifecycle)))
      );
    }),
  );
  const records =
    previous.records && previous.peers
      ? new Map([...previous.peers, ...previous.records])
      : (previous.records ?? previous.peers);
  const before = { ...previous, records, order: previous.order.filter((id) => continuing.has(id)) };
  const current = parent.container?.childOrder ?? [];
  const peers = current.filter((id) => continuing.has(id));
  const comparison = projectPeers(store, parent, before, geometry, previousParent, peers);
  const { order } =
    peers.length === current.length
      ? comparison
      : projectPeers(store, parent, before, geometry, previousParent);
  return { order, oldOrder: comparison.oldOrder, comparisonOrder: comparison.order };
}
