import { resolveCollapse } from '../collapse.js';
import { getPublishedChildren } from '../layout-node-adapter.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import { isFocusable, rendersSubtree } from './successor.js';
import type { GeometrySource } from './types.js';

/** Whether the host can measure a pane large enough for navigation. */
export function hasNavigableRect(geometry: GeometrySource, id: NodeId): boolean {
  const rect = geometry.rectOf(id);
  return rect !== null && rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX;
}

/** Whether a measured pane has a usable rect and is open in its layout. */
export function hasReachableRect(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  return hasNavigableRect(geometry, id) && isOpenPane(store, geometry, id);
}

function isOpenPane(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  if (geometry.isPlaced?.(id) === false) return false;
  const collapsed = geometry.isCollapsed?.(id);
  if (collapsed !== undefined) return !collapsed;
  if (store.getParent(id)?.hints?.render === 'flow') return true;
  const drag = geometry.activeDrag?.();
  const held = resolveCollapse({ store, id, ...(drag ? { drag } : {}) });
  if (held === null) return true;
  if (!drag || held.extent < MIN_NAVIGABLE_PX) return false;
  // A rectangle-only host can report a rail enlarged by an accepting drag.
  const resting = resolveCollapse({ store, id });
  return resting !== null && held.extent > resting.extent;
}

/** An unmeasured ancestor can contain measured panes. A closed box cannot. */
export function canNavigateWithin(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  const bounds = geometry.rectOf(id);
  return (
    (!bounds || (bounds.w >= MIN_NAVIGABLE_PX && bounds.h >= MIN_NAVIGABLE_PX)) &&
    isOpenPane(store, geometry, id)
  );
}

/** Navigation needs both a published pane and a still-eligible live node. */
export function isNavigationFocusable(store: Store, id: NodeId): boolean {
  if (store.getNode(id)?.lifecycle.state !== 'visible' || !isFocusable(store, id)) return false;
  const published = store.getAncestors(id);
  const live = store.getAncestorsTruth(id);
  return (
    published.length === live.length &&
    published.every((node, index) => node.id === live[index]?.id && rendersSubtree(node))
  );
}

export function canNavigateTo(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  return (
    isNavigationFocusable(store, id) &&
    hasReachableRect(store, geometry, id) &&
    store.getAncestors(id).every((node) => canNavigateWithin(store, geometry, node.id))
  );
}

/**
 * Every leaf that can currently take focus, in document order. Hidden and
 * destroyed subtrees are excluded, as are nodes with no measurable rect —
 * which is what keeps a zero-size or unplaced pane out of the tab ring.
 */
export function navigableLeaves(store: Store, geometry: GeometrySource): NodeId[] {
  const out: NodeId[] = [];
  const walk = (ids: readonly NodeId[]): void => {
    for (const nid of ids) {
      const node = store.getNode(nid);
      if (!node || !rendersSubtree(node) || geometry.isPlaced?.(nid) === false) continue;
      const children = getPublishedChildren(store, nid)
        .filter((child) => {
          const live = store.getNodeTruth(child.id);
          return (
            live?.membership?.parentId === nid && rendersSubtree(child) && rendersSubtree(live)
          );
        })
        .map((child) => child.id);
      if (children.length > 0) {
        if (!canNavigateWithin(store, geometry, nid)) continue;
        const before = out.length;
        walk(children);
        if (out.length > before) continue;
      }
      if (!canNavigateTo(store, geometry, nid)) continue;
      out.push(nid);
    }
  };
  walk(store.rootIds);
  return out;
}
