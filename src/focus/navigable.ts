import { resolveCollapse } from '../collapse.js';
import { getPublishedChildren } from '../layout-node-adapter.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { GeometrySource } from './types.js';

/** Below this, a pane is as unreachable as one at zero, and float geometry
 *  makes exact-zero comparisons unreliable. */
const MIN_NAVIGABLE_PX = 1;

/**
 * Whether `node` and what is under it can be on screen. A container takes its
 * subtree out only by being hidden or destroyed: `mounted` still renders —
 * `<Container>` never checks its parent's lifecycle, so a root nobody called
 * showNode on is on screen. A leaf still has to be `visible` itself.
 */
export function rendersSubtree(node: Node): boolean {
  return node.lifecycle.state !== 'hidden' && node.lifecycle.state !== 'destroyed';
}

function isOnScreen(node: Node): boolean {
  return (
    rendersSubtree(node) &&
    (node.lifecycle.state === 'visible' || Boolean(node.container?.childOrder.length))
  );
}

/** Whether the host can measure a pane large enough for navigation. */
export function hasNavigableRect(geometry: GeometrySource, id: NodeId): boolean {
  const rect = geometry.rectOf(id);
  return rect !== null && rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX;
}

/**
 * Every leaf that can currently take focus, in document order. Hidden and
 * destroyed subtrees are excluded, as are nodes with no measurable rect —
 * which is what keeps a zero-size or unplaced pane out of the tab ring.
 */
export function navigableLeaves(store: Store, geometry: GeometrySource): NodeId[] {
  const out: NodeId[] = [];
  const drag = geometry.activeDrag?.();
  const walk = (ids: readonly NodeId[]): void => {
    for (const nid of ids) {
      const node = store.getNode(nid);
      if (!node || !isOnScreen(node)) continue;
      const children = getPublishedChildren(store, nid)
        .filter(isOnScreen)
        .map((c) => c.id);
      if (children.length > 0) {
        const bounds = geometry.rectOf(nid);
        if (bounds && (bounds.w < MIN_NAVIGABLE_PX || bounds.h < MIN_NAVIGABLE_PX)) continue;
        walk(children);
        continue;
      }
      if (!node.focus || node.lifecycle.state !== 'visible') continue;
      // Asked before the rect, which a host may still be reporting from the
      // layout before the container shut.
      const held = resolveCollapse({ store, id: nid, ...(drag ? { drag } : {}) });
      if (held && held.extent < MIN_NAVIGABLE_PX) continue;
      if (!hasNavigableRect(geometry, nid)) continue;
      out.push(nid);
    }
  };
  walk(store.rootIds);
  return out;
}
