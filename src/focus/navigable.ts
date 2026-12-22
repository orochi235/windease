import type { CollapseDrag } from '../collapse.js';
import { machineIdentity } from '../fsm.js';
import type { StrategyRegistry } from '../layout-types.js';
import type { NodeId } from '../node.js';
import {
  ENTERABLE,
  measuredUnplaced,
  type Showing,
  treeShowing,
  usableRect,
  withGeometry,
} from '../showing.js';
import type { Store } from '../store/index.js';
import type { StoreView } from '../store/view.js';
import { focusLayoutInputs } from './strategy-visibility.js';
import { isFocusable, rendersSubtree } from './successor.js';
import type { GeometrySource } from './types.js';

/** One navigation resolution uses the same drag and sibling projection throughout. */
export interface NavigationCheck {
  drag: CollapseDrag | null | undefined;
  strategies?: StrategyRegistry | undefined;
  /** The tree the panes are judged in. Navigation asks about the published one. */
  view?: StoreView;
  trees: Map<NodeId, (id: NodeId) => Showing>;
}

export function navigationCheck(
  geometry: GeometrySource,
  strategies?: StrategyRegistry,
): NavigationCheck {
  return { drag: geometry.activeDrag?.(), strategies, trees: new Map() };
}

/** Whether the host can measure a pane large enough for navigation. */
export function hasNavigableRect(geometry: GeometrySource, id: NodeId): boolean {
  return usableRect(geometry.rectOf(id));
}

/** Whether a measured pane has a usable rect and is open in its layout. */
export function hasReachableRect(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
): boolean {
  return hasNavigableRect(geometry, id) && isOpenPane(store, geometry, id, check);
}

function isOpenPane(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  { view = store.published, drag: active, strategies, trees }: NavigationCheck,
): boolean {
  const parent = view.getParent(id);
  let tree: Showing = 'open';
  if (parent) {
    let showing = trees.get(parent.id);
    if (!showing) {
      showing = treeShowing({ view, drag: active, strategies }, parent);
      trees.set(parent.id, showing);
    }
    tree = showing(id);
  }
  const drag = active === undefined && parent ? focusLayoutInputs(store, parent).drag : active;
  return ENTERABLE[withGeometry({ view, geometry, drag, strategies }, id, tree)];
}

/** An unmeasured ancestor can contain measured panes. A closed box cannot. */
export function canNavigateWithin(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
): boolean {
  const bounds = geometry.rectOf(id);
  return (bounds === null || usableRect(bounds)) && isOpenPane(store, geometry, id, check);
}

/** Navigation needs both a published pane and a still-eligible live node. */
export function isNavigationFocusable(store: Store, id: NodeId): boolean {
  if (store.published.getNode(id)?.lifecycle.state !== 'visible' || !isFocusable(store.truth, id))
    return false;
  const published = store.published.getAncestors(id);
  const live = store.truth.getAncestors(id);
  return (
    published.length === live.length &&
    published.every((node, index) => {
      const now = live[index];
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
): boolean {
  return (
    isNavigationFocusable(store, id) &&
    hasReachableRect(store, geometry, id, check) &&
    store.published
      .getAncestors(id)
      .every((node) => node.id === id || canNavigateWithin(store, geometry, node.id, check))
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
): NodeId[] {
  const out: NodeId[] = [];
  const walk = (ids: readonly NodeId[]): void => {
    for (const nid of ids) {
      const node = store.published.getNode(nid);
      if (!node || !rendersSubtree(node) || measuredUnplaced(geometry, nid)) continue;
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
        walk(children);
        if (out.length > before) continue;
      }
      if (!canNavigateTo(store, geometry, nid, check)) continue;
      out.push(nid);
    }
  };
  walk(store.published.rootIds);
  return out;
}
