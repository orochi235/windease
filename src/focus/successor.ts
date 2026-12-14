import type { Node, NodeId } from '../node.js';
import { isRecord } from '../same-config.js';
import type { Store } from '../store/index.js';
import { STACK_STRATEGY_ID } from '../store/options.js';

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

/** The stack's only displayed child after the departing pane is excluded. */
function shownStackChild(store: Store, parent: Node, departing: NodeId): NodeId | undefined {
  const config = parent.container?.config;
  const children = (parent.container?.childOrder ?? []).filter(
    (id) => id !== departing && store.getNodeTruth(id)?.lifecycle.state === 'visible',
  );
  if (isRecord(config)) {
    const chosen =
      children.find((id) => id === config.zoom) ?? children.find((id) => id === config.activeId);
    if (chosen !== undefined) return chosen;
  }
  return children[0];
}

function firstLeafDepthFirst(store: Store, roots: readonly NodeId[], skip: NodeId): NodeId | null {
  for (const rid of roots) {
    if (rid === skip) continue;
    const node = store.getNodeTruth(rid);
    if (!node || !rendersSubtree(node)) continue;
    const shown =
      node.container?.strategyId === STACK_STRATEGY_ID
        ? shownStackChild(store, node, skip)
        : undefined;
    const children =
      node.container?.strategyId === STACK_STRATEGY_ID
        ? shown === undefined
          ? []
          : [shown]
        : store
            .getChildren(rid)
            .filter(
              (c) =>
                c.id !== skip &&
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
 * Who takes focus when `departing` loses it. A stack prefers its shown
 * pane. Otherwise, check next and previous visible siblings, then the
 * parent's remembered child, the parent itself, or the first visible leaf
 * anywhere. Null when the tree has nobody left.
 *
 * `departing` may be a container whose subtree holds focus; nothing under it
 * is chosen.
 */
export function chooseSuccessor(store: Store, departing: NodeId): NodeId | null {
  const node = store.getNodeTruth(departing);
  const parentId = node?.membership?.parentId;

  if (parentId !== undefined) {
    const parent = store.getNodeTruth(parentId);
    if (parent?.container?.strategyId === STACK_STRATEGY_ID) {
      const shown = shownStackChild(store, parent, departing);
      if (shown !== undefined) {
        if (isFocusable(store, shown)) return shown;
        const nested = firstLeafDepthFirst(store, [shown], departing);
        if (nested !== null) return nested;
      }
    } else {
      const order = parent?.container?.childOrder ?? [];
      const at = order.indexOf(departing);
      const after = order.slice(at + 1).find((sid) => isFocusable(store, sid));
      if (after !== undefined) return after;
      const before = order
        .slice(0, Math.max(0, at))
        .reverse()
        .find((sid) => isFocusable(store, sid));
      if (before !== undefined) return before;

      const remembered = parent?.container?.lastFocusedId;
      if (
        remembered !== undefined &&
        isWithin(store, remembered, parentId) &&
        !isWithin(store, remembered, departing) &&
        isFocusable(store, remembered)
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
