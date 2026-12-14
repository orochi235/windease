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
  if (!hasNavigableRect(geometry, id) || geometry.isPlaced?.(id) === false) return false;
  const collapsed = geometry.isCollapsed?.(id);
  if (collapsed !== undefined) return !collapsed;
  const drag = geometry.activeDrag?.();
  // A host without collapse metadata may still report an open rect.
  const held = resolveCollapse({ store, id, ...(drag ? { drag } : {}) });
  return held === undefined || held.extent >= MIN_NAVIGABLE_PX;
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
        .filter(rendersSubtree)
        .map((c) => c.id);
      if (children.length > 0) {
        const bounds = geometry.rectOf(nid);
        if (bounds && (bounds.w < MIN_NAVIGABLE_PX || bounds.h < MIN_NAVIGABLE_PX)) continue;
        walk(children);
        continue;
      }
      if (!isFocusable(store, nid) || !hasReachableRect(store, geometry, nid)) continue;
      out.push(nid);
    }
  };
  walk(store.rootIds);
  return out;
}
