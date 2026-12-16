import { projectDeparture } from '../drop-departure.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { type FocusDeparture, shownChildren } from './strategy-visibility.js';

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

export function isFocusable(store: Store, id: NodeId): boolean {
  const n = store.getNodeTruth(id);
  if (!n?.focus || n.lifecycle.state !== 'visible') return false;
  let parentId = n.membership?.parentId;
  while (parentId !== undefined) {
    const parent = store.getNodeTruth(parentId);
    if (!parent || !rendersSubtree(parent)) return false;
    parentId = parent.membership?.parentId;
  }
  return true;
}

/** Whether `id` is `root` or sits under it. */
export function isWithin(store: Store, id: NodeId, root: NodeId): boolean {
  let cursor: NodeId | undefined = id;
  while (cursor !== undefined) {
    if (cursor === root) return true;
    cursor = store.getNodeTruth(cursor)?.membership?.parentId;
  }
  return false;
}

function projectedPromotion(store: Store, departure: FocusDeparture | undefined) {
  if (!departure?.removeSlot) return undefined;
  const replacement = projectDeparture(store, departure.departing).replacement;
  if (
    !replacement ||
    replacement.group.id !== store.getNodeTruth(departure.departing)?.membership?.parentId
  )
    return undefined;
  return replacement;
}

/** Whether each ancestor keeps this branch in its projected layout. */
export function isShownInAncestors(store: Store, id: NodeId, departure?: FocusDeparture): boolean {
  let child = store.getNodeTruth(id);
  if (!child || !rendersSubtree(child)) return false;
  const promotion = projectedPromotion(store, departure);
  if (child.id === promotion?.group.id) return false;
  while (child.membership) {
    const promoted = child.id === promotion?.survivor.id ? promotion : undefined;
    const membership = promoted?.survivor.membership;
    const parent = store.getNodeTruth((membership ?? child.membership).parentId);
    if (!parent || !rendersSubtree(parent)) return false;
    const shown = shownChildren(
      store,
      parent,
      promoted && membership && parent.container
        ? {
            ...departure,
            order: parent.container.childOrder.map((id) =>
              id === promoted.group.id ? promoted.survivor.id : id,
            ),
            replacement: promoted,
          }
        : departure,
    );
    if (shown && !shown.has(child.id)) return false;
    child = parent;
  }
  return true;
}

export function isShownSuccessor(store: Store, id: NodeId, departure: FocusDeparture): boolean {
  return isFocusable(store, id) && isShownInAncestors(store, id, departure);
}

function firstLeafDepthFirst(
  store: Store,
  roots: readonly NodeId[],
  departure: FocusDeparture,
): NodeId | null {
  const skip = departure.departing;
  for (const rid of roots) {
    if (rid === skip) continue;
    const node = store.getNodeTruth(rid);
    if (!node || !rendersSubtree(node)) continue;
    const shown = shownChildren(store, node, departure);
    const children = store
      .getChildrenTruth(rid)
      .filter((c) => c.id !== skip && (!shown || shown.has(c.id)) && rendersSubtree(c))
      .map((c) => c.id);
    const nested = firstLeafDepthFirst(store, children, departure);
    if (nested !== null) return nested;
    if (isShownSuccessor(store, rid, departure)) return rid;
  }
  return null;
}

function successorAmong(
  store: Store,
  order: readonly NodeId[],
  departure: FocusDeparture,
  shown?: ReadonlySet<NodeId>,
): NodeId | null {
  const at = order.indexOf(departure.departing);
  if (at < 0) return null;
  const neighbors = [...order.slice(at + 1), ...order.slice(0, at).reverse()].filter(
    (id) => !shown || shown.has(id),
  );
  return (
    neighbors.find((id) => isShownSuccessor(store, id, departure)) ??
    firstLeafDepthFirst(store, neighbors, departure)
  );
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
  store: Store,
  departing: NodeId,
  removeSlot = false,
): NodeId | null {
  const departure = { departing, removeSlot };
  const node = store.getNodeTruth(departing);
  const parentId = node?.membership?.parentId;

  if (parentId !== undefined) {
    const parent = store.getNodeTruth(parentId);
    if (parent?.container) {
      const survivor = projectedPromotion(store, departure)?.survivor.id;
      if (survivor !== undefined) {
        if (isShownSuccessor(store, survivor, departure)) return survivor;
        const leaf = firstLeafDepthFirst(store, [survivor], departure);
        if (leaf !== null) return leaf;
      }
      const sibling = successorAmong(
        store,
        parent.container.childOrder,
        departure,
        shownChildren(store, parent, departure),
      );
      if (sibling !== null) return sibling;
      const remembered = parent.container.lastFocusedId;
      if (
        remembered !== undefined &&
        isWithin(store, remembered, parentId) &&
        !isWithin(store, remembered, departing) &&
        isShownSuccessor(store, remembered, departure)
      ) {
        return remembered;
      }
    }
    if (isShownSuccessor(store, parentId, departure)) return parentId;
  } else {
    const sibling = successorAmong(store, store.rootIdsTruth, departure);
    if (sibling !== null) return sibling;
  }

  return firstLeafDepthFirst(store, store.rootIdsTruth, departure);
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
