import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { StoreView, TruthView } from '../store/view.js';
import {
  type FocusDeparture,
  focusChildOrder,
  focusDepartureScope,
  focusOrderAfterRemoval,
  projectedFocusPromotion,
  shownChildren,
} from './strategy-visibility.js';

/** A mounted container can still render a subtree when hosted as a root. */
export function rendersSubtree(node: Node): boolean {
  return (
    node.lifecycle.state === 'visible' ||
    (node.lifecycle.state === 'mounted' &&
      node.membership === undefined &&
      Boolean(node.container?.childOrder.length))
  );
}

// Truth throughout: the store decides succession mid-mutation, and under a
// throttle the published view can lag what it just did.

export function isFocusable(view: TruthView, id: NodeId): boolean {
  const n = view.getNode(id);
  if (!n?.focus || n.lifecycle.state !== 'visible') return false;
  let parentId = n.membership?.parentId;
  while (parentId !== undefined) {
    const parent = view.getNode(parentId);
    if (!parent || !rendersSubtree(parent)) return false;
    parentId = parent.membership?.parentId;
  }
  return true;
}

/** Whether `id` is `root` or sits under it. */
export function isWithin(view: StoreView, id: NodeId, root: NodeId): boolean {
  let cursor: NodeId | undefined = id;
  while (cursor !== undefined) {
    if (cursor === root) return true;
    cursor = view.getNode(cursor)?.membership?.parentId;
  }
  return false;
}

/** Whether each ancestor keeps this branch in its projected layout. */
export function isShownInAncestors(
  view: TruthView,
  id: NodeId,
  departure?: FocusDeparture,
): boolean {
  let child = view.getNode(id);
  if (!child || !rendersSubtree(child)) return false;
  const promotion = projectedFocusPromotion(view, departure);
  if (child.id === promotion?.group.id) return false;
  while (child.membership) {
    const promoted = child.id === promotion?.survivor.id ? promotion : undefined;
    const membership = promoted?.survivor.membership;
    const parent = view.getNode((membership ?? child.membership).parentId);
    if (!parent || !rendersSubtree(parent)) return false;
    const shown = shownChildren(view, parent, departure);
    if (shown && !shown.has(child.id)) return false;
    child = parent;
  }
  return true;
}

export function isShownSuccessor(view: TruthView, id: NodeId, departure: FocusDeparture): boolean {
  return (
    !isWithin(view, id, departure.departing) &&
    isFocusable(view, id) &&
    isShownInAncestors(view, id, departure)
  );
}

function firstLeafDepthFirst(
  view: TruthView,
  roots: readonly NodeId[],
  departure: FocusDeparture,
  usable: (id: NodeId) => boolean,
): NodeId | null {
  const skip = departure.departing;
  const promotion = projectedFocusPromotion(view, departure);
  for (const rid of roots) {
    if (rid === skip || rid === promotion?.group.id) continue;
    const node = view.getNode(rid);
    if (!node || !rendersSubtree(node)) continue;
    const replacement = promotion?.group.membership?.parentId === rid ? promotion : undefined;
    const shown = shownChildren(view, node, departure);
    const children = focusChildOrder(node.container?.childOrder ?? [], replacement).filter(
      (id) => id !== skip && (!shown || shown.has(id)),
    );
    const nested = firstLeafDepthFirst(view, children, departure, usable);
    if (nested !== null) return nested;
    if (usable(rid)) return rid;
  }
  return null;
}

function successorAmong(
  view: TruthView,
  order: readonly NodeId[],
  departure: FocusDeparture,
  usable: (id: NodeId) => boolean,
  shown?: ReadonlySet<NodeId>,
  settled?: readonly NodeId[],
): NodeId | null {
  const at = order.indexOf(departure.departing);
  if (at < 0) return null;
  const siblings = settled ?? order;
  const neighbors = [
    ...siblings.slice(settled ? at : at + 1),
    ...siblings.slice(0, at).reverse(),
  ].filter((id) => !shown || shown.has(id));
  return neighbors.find(usable) ?? firstLeafDepthFirst(view, neighbors, departure, usable);
}

/**
 * Who takes focus when `departing` loses it. Check next and previous shown
 * siblings, their shown descendants, the parent's remembered child, the
 * parent itself, and finally the first visible leaf elsewhere. Null when
 * the tree has nobody left.
 *
 * `departing` may be a container whose subtree holds focus; nothing under it
 * is chosen. Set `removeSlot` when unregistering it, so a pinned sibling
 * keeps its slot when the parent's remaining order settles.
 */
export function chooseSuccessor(
  view: TruthView,
  departing: NodeId,
  removeSlot = false,
  accepts?: (id: NodeId) => boolean,
): NodeId | null {
  const scope = removeSlot ? focusDepartureScope(view, departing) : departing;
  return chooseSuccessorForDeparture(view, { departing: scope, removeSlot }, accepts);
}

/** Choose with the store's already resolved departure during a mutation. */
export function chooseSuccessorForDeparture(
  view: TruthView,
  departure: FocusDeparture,
  accepts?: (id: NodeId) => boolean,
): NodeId | null {
  const { departing, removeSlot } = departure;
  const usable = (id: NodeId) => accepts?.(id) !== false && isShownSuccessor(view, id, departure);
  const node = view.getNode(departing);
  const parentId = node?.membership?.parentId;

  if (parentId !== undefined) {
    const parent = view.getNode(parentId);
    if (parent?.container) {
      const survivor = projectedFocusPromotion(view, departure)?.survivor.id;
      if (survivor !== undefined) {
        if (usable(survivor)) return survivor;
        const leaf = firstLeafDepthFirst(view, [survivor], departure, usable);
        if (leaf !== null) return leaf;
      }
      const sibling = successorAmong(
        view,
        parent.container.childOrder,
        departure,
        usable,
        shownChildren(view, parent, departure),
        removeSlot
          ? focusOrderAfterRemoval(
              view,
              parent.container.childOrder,
              departing,
              parent.container.allowsPinning,
            )
          : undefined,
      );
      if (sibling !== null) return sibling;
      const remembered = parent.container.lastFocusedId;
      if (
        remembered !== undefined &&
        isWithin(view, remembered, parentId) &&
        !isWithin(view, remembered, departing) &&
        usable(remembered)
      ) {
        return remembered;
      }
    }
    if (usable(parentId)) return parentId;
  } else {
    const sibling = successorAmong(view, view.rootIds, departure, usable);
    if (sibling !== null) return sibling;
  }

  return firstLeafDepthFirst(view, view.rootIds, departure, usable);
}

/**
 * What `Store` is doing to `departing` when it asks. A consumer plausibly
 * wants a different successor on destroy than on hide.
 */
export interface SuccessorInput {
  store: Store;
  departing: NodeId;
  reason: 'destroyed' | 'hidden' | 'moved';
}

/**
 * Replaces {@link chooseSuccessor}. Return an id to choose it, `null` to focus
 * nobody deliberately, or `undefined` to let the built-in decide.
 */
export type SuccessorPolicy = (ctx: SuccessorInput) => NodeId | null | undefined;
