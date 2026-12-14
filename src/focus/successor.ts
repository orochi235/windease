import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { shownChildren } from './strategy-visibility.js';

/** A mounted container can still render a subtree when hosted as a root. */
export function rendersSubtree(node: Node): boolean {
  return node.lifecycle.state !== 'hidden' && node.lifecycle.state !== 'destroyed';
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

export function isShownSuccessor(store: Store, id: NodeId, departing: NodeId): boolean {
  if (!isFocusable(store, id)) return false;
  let child = store.getNodeTruth(id);
  while (child?.membership) {
    const parent = store.getNodeTruth(child.membership.parentId);
    if (!parent) return false;
    const shown = shownChildren(store, parent, departing);
    if (shown && !shown.has(child.id)) return false;
    child = parent;
  }
  return true;
}

function firstLeafDepthFirst(store: Store, roots: readonly NodeId[], skip: NodeId): NodeId | null {
  for (const rid of roots) {
    if (rid === skip) continue;
    const node = store.getNodeTruth(rid);
    if (!node || !rendersSubtree(node)) continue;
    const shown = shownChildren(store, node, skip);
    const children = store
      .getChildren(rid)
      .filter(
        (c) =>
          c.id !== skip &&
          (!shown || shown.has(c.id)) &&
          rendersSubtree(c) &&
          (c.lifecycle.state === 'visible' || Boolean(c.container?.childOrder.length)),
      )
      .map((c) => c.id);
    if (children.length === 0 && isFocusable(store, rid)) return rid;
    const nested = firstLeafDepthFirst(store, children, skip);
    if (nested !== null) return nested;
  }
  return null;
}

/**
 * Who takes focus when `departing` loses it. Check next and previous shown
 * siblings, their shown descendants, the parent's remembered child, the
 * parent itself, and finally the first visible leaf elsewhere. Null when
 * the tree has nobody left.
 *
 * `departing` may be a container whose subtree holds focus; nothing under it
 * is chosen.
 */
export function chooseSuccessor(store: Store, departing: NodeId): NodeId | null {
  const node = store.getNodeTruth(departing);
  const parentId = node?.membership?.parentId;

  if (parentId !== undefined) {
    const parent = store.getNodeTruth(parentId);
    if (parent?.container) {
      const shown = shownChildren(store, parent, departing);
      const eligible = (id: NodeId) => (!shown || shown.has(id)) && isFocusable(store, id);
      const order = parent.container.childOrder;
      const at = order.indexOf(departing);
      const after = order.slice(at + 1).find(eligible);
      if (after !== undefined) return after;
      const before = order.slice(0, Math.max(0, at)).reverse().find(eligible);
      if (before !== undefined) return before;

      if (shown) {
        const nested = firstLeafDepthFirst(
          store,
          order.filter((id) => shown.has(id)),
          departing,
        );
        if (nested !== null) return nested;
      }
      const remembered = parent.container.lastFocusedId;
      if (
        remembered !== undefined &&
        isWithin(store, remembered, parentId) &&
        !isWithin(store, remembered, departing) &&
        isShownSuccessor(store, remembered, departing)
      ) {
        return remembered;
      }
    }
    if (isFocusable(store, parentId)) return parentId;
  }

  return firstLeafDepthFirst(store, store.rootIdsTruth, departing);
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
