import type { CollapseDrag } from '../collapse.js';
import { machineIdentity } from '../fsm.js';
import type { StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { ENTERABLE, type Showing, treeShowing, withGeometry } from '../showing.js';
import type { Store } from '../store/index.js';
import type { StoreView } from '../store/view.js';
import type { AttachedHost } from './strategy-visibility.js';
import { isFocusable, rendersSubtree } from './successor.js';
import type { GeometrySource } from './types.js';

/** One navigation resolution uses the same drag and sibling projection throughout. */
export interface NavigationCheck {
  drag: CollapseDrag | null | undefined;
  strategies?: StrategyRegistry | undefined;
  sourceHost?: object | undefined;
  /** The tree the panes are judged in. Navigation asks about the published one. */
  view?: StoreView;
  trees: Map<NodeId, (id: NodeId) => Showing>;
  sourceTree?: { parent: NodeId; showing: (id: NodeId) => Showing };
}

export function navigationCheck(
  geometry: GeometrySource,
  strategies?: StrategyRegistry,
): NavigationCheck {
  return { drag: geometry.activeDrag?.(), strategies, trees: new Map() };
}

/** Whether the pane and every enclosing slot are reachable for this target. */
export function hasReachableRect(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
  target: 'measured' | 'strategy' | 'mounted-wrapper' = 'measured',
): boolean {
  const view = check.view ?? store.published;
  const measured = geometry.rectOf(id) !== null;
  if (geometry.isInFocusScope?.(id) === false) return false;
  if (!measured) {
    if (target === 'measured') return false;
    if (target === 'strategy') {
      const parent = view.getParent(id);
      if (!parent || navigationShowing(view, parent, id, check) !== 'open') return false;
    }
  }
  // A preview can omit a mounted wrapper's own measurement while its ancestors still draw it.
  return view
    .getAncestors(id)
    .every((node) =>
      canNavigateWithin(
        store,
        geometry,
        node.id,
        check,
        !measured && target === 'mounted-wrapper' && node.id === id,
      ),
    );
}

function navigationShowing(
  view: StoreView,
  parent: Node,
  id: NodeId,
  { drag, strategies, trees, sourceTree }: NavigationCheck,
): Showing {
  if (sourceTree?.parent === parent.id) return sourceTree.showing(id);
  let showing = trees.get(parent.id);
  if (!showing) {
    showing = treeShowing({ view, drag, strategies }, parent);
    trees.set(parent.id, showing);
  }
  return showing(id);
}

/**
 * Whether a pane is open in its layout, so panes inside it can be reached. An unmeasured one
 * can hold measured panes. A closed box cannot, unless it was measured before the layout
 * opened it.
 */
export function canNavigateWithin(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
  mountedWrapper = false,
): boolean {
  const { view = store.published, drag, strategies } = check;
  const parent = view.getParent(id);
  const tree = parent ? navigationShowing(view, parent, id, check) : 'open';
  return ENTERABLE[withGeometry({ view, geometry, drag, strategies }, id, tree, mountedWrapper)];
}

/** Navigation needs both a published pane and a still-eligible live node. */
export function isNavigationFocusable(
  store: Store,
  id: NodeId,
  directional?: { check: NavigationCheck; geometry: GeometrySource },
): boolean {
  if (store.published.getNode(id)?.lifecycle.state !== 'visible' || !isFocusable(store.truth, id))
    return false;
  const published = store.published.getAncestors(id);
  const live = store.truth.getAncestors(id);
  return (
    published.length === live.length &&
    published.every((node, index) => {
      const now = live[index];
      if (directional) {
        const { check, geometry } = directional;
        const { view = store.published, drag, strategies } = check;
        const parent = published[index - 1];
        const tree = parent ? navigationShowing(view, parent, node.id, check) : 'open';
        const showing = withGeometry({ view, drag, strategies, geometry }, node.id, tree);
        if (showing === 'unplaced' || showing === 'filtered' || showing === 'hidden') return false;
      }
      // A replacement can reuse the ID its published predecessor was drawn under.
      return (
        now !== undefined &&
        machineIdentity(node.lifecycle) === machineIdentity(now.lifecycle) &&
        rendersSubtree(node)
      );
    })
  );
}

export function canNavigateTo(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
  target: 'measured' | 'strategy' = 'measured',
): boolean {
  return isNavigationFocusable(store, id) && hasReachableRect(store, geometry, id, check, target);
}

/** An override is judged against the view that supplied its layout. */
export function canNavigateFromStrategy(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check: NavigationCheck,
  parent: Node,
  host: AttachedHost | undefined,
): boolean {
  if (!host) return canNavigateTo(store, geometry, id, check, 'strategy');
  const showing = treeShowing(
    { view: store.published, drag: check.drag, strategies: check.strategies },
    parent,
    host,
  );
  return canNavigateTo(
    store,
    geometry,
    id,
    {
      ...check,
      sourceTree: { parent: parent.id, showing },
    },
    'strategy',
  );
}

/**
 * Every leaf that can currently take focus, in document order. Hidden and
 * destroyed subtrees are excluded, as are nodes with no measurable rect —
 * which is what keeps a zero-size or unplaced pane out of the tab ring.
 */
export function navigableLeaves(
  store: Store,
  geometry: GeometrySource,
  check = navigationCheck(geometry),
  eligible?: (id: NodeId) => boolean,
  orderChildren?: (parent: Node | undefined, children: NodeId[]) => void,
): NodeId[] {
  const out: NodeId[] = [];
  const walk = (ids: readonly NodeId[]): void => {
    for (const nid of ids) {
      const node = store.published.getNode(nid);
      if (!node || !rendersSubtree(node)) continue;
      const children = store.published
        .getChildren(nid)
        .filter((child) => {
          const live = store.truth.getNode(child.id);
          return (
            live?.membership?.parentId === nid && rendersSubtree(child) && rendersSubtree(live)
          );
        })
        .map((child) => child.id);
      if (children.length > 0) {
        if (!canNavigateWithin(store, geometry, nid, check)) continue;
        const before = out.length;
        orderChildren?.(node, children);
        walk(children);
        if (out.length > before) continue;
      }
      if (eligible?.(nid) === false || !canNavigateTo(store, geometry, nid, check)) continue;
      out.push(nid);
    }
  };
  if (orderChildren) {
    const roots = [...store.published.rootIds];
    orderChildren(undefined, roots);
    walk(roots);
  } else {
    walk(store.published.rootIds);
  }
  return out;
}
