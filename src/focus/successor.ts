import { departureNodes } from '../drop-departure.js';
import type { Node, NodeId } from '../node.js';
import { ENTERABLE, firstRefused, shownChildren } from '../showing.js';
import type { Store } from '../store/index.js';
import type { StoreView, TruthView } from '../store/view.js';
import {
  type FocusDeparture,
  focusChildOrder,
  focusDepartureScope,
  focusOrderAfterRemoval,
  projectedFocusPromotion,
  type VisibilityProjection,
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
  projection?: VisibilityProjection,
): boolean {
  return firstRefused(view, id, ENTERABLE, projection) === null;
}

export function isShownSuccessor(view: TruthView, id: NodeId, departure?: FocusDeparture): boolean {
  const node = view.getNode(id);
  return (
    Boolean(node?.focus) &&
    node?.lifecycle.state === 'visible' &&
    (!departure || !isWithin(view, id, departure.departing)) &&
    isShownInAncestors(view, id, departure)
  );
}

function firstLeafDepthFirst(
  view: TruthView,
  roots: readonly NodeId[],
  departure: FocusDeparture | undefined,
  usable: (id: NodeId) => boolean,
): NodeId | null {
  const skip = departure?.departing;
  const promotion = departure && projectedFocusPromotion(view, departure);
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

interface FormerSlot {
  readonly parent: Node | undefined;
  readonly child: Node;
  readonly predecessors: readonly Node[];
}

/** Capture the slots along the departing branch while those positions still exist. */
export function captureSuccessorPlace(view: TruthView, node: Node, departing = node.id) {
  const slots: FormerSlot[] = [];
  let child = node;
  for (;;) {
    const parent = view.getParent(child.id);
    const order = parent?.container?.childOrder ?? view.rootIds;
    const index = order.indexOf(child.id);
    const predecessors: Node[] = [];
    for (let i = 0; i < index; i++) {
      const sibling = view.getNode(order[i]!);
      if (sibling) predecessors.push(sibling);
    }
    slots.push({ parent, child, predecessors });
    if (!parent) break;
    child = parent;
  }
  const scope = focusDepartureScope(view, departing);
  const { replacement } = departureNodes(view, scope);
  const promoted = replacement?.group.id === view.getParent(scope)?.id ? replacement : undefined;
  return { slots, promoted };
}

export function chooseSettledSuccessor(
  view: TruthView,
  { slots, promoted }: ReturnType<typeof captureSuccessorPlace>,
  usable: (id: NodeId) => boolean,
  departure?: FocusDeparture,
): NodeId | null {
  const same = (node: Node) => view.getNode(node.id)?.lifecycle === node.lifecycle;
  if (
    promoted &&
    same(promoted.survivor) &&
    view.getParent(promoted.survivor.id)?.id === promoted.group.membership?.parentId
  ) {
    const { id } = promoted.survivor;
    if (usable(id)) return id;
    const leaf = firstLeafDepthFirst(view, [id], undefined, usable);
    if (leaf !== null) return leaf;
  }
  for (const { parent, child, predecessors } of slots) {
    if (parent && (!same(parent) || (departure && isWithin(view, parent.id, departure.departing))))
      continue;
    const live = parent && view.getNode(parent.id);
    if (
      live &&
      (!rendersSubtree(live) ||
        view.getAncestors(live.id).some((ancestor) => !rendersSubtree(ancestor)))
    )
      continue;
    const order = live ? (live.container?.childOrder ?? []) : view.rootIds;
    const index = same(child) ? order.indexOf(child.id) : -1;
    const stillInSlot = index >= 0;
    let at = index;
    if (!stillInSlot) {
      at = 0;
      for (const sibling of predecessors) {
        if (same(sibling) && view.getParent(sibling.id)?.id === parent?.id) at++;
      }
    }
    const neighbors = [...order.slice(at + (stillInSlot ? 1 : 0)), ...order.slice(0, at).reverse()];
    const sibling =
      neighbors.find(usable) ?? firstLeafDepthFirst(view, neighbors, undefined, usable);
    if (sibling != null) return sibling;
    if (live) {
      const remembered = live.container?.lastFocusedId;
      if (remembered !== undefined && isWithin(view, remembered, live.id) && usable(remembered))
        return remembered;
      if (usable(live.id)) return live.id;
    }
    // The pre-removal position has already been checked in the closest surviving row.
    break;
  }
  return firstLeafDepthFirst(view, view.rootIds, undefined, usable);
}

/**
 * What `Store` is doing to `departing` when it asks. A consumer plausibly
 * wants a different successor on destroy than on hide.
 */
export interface SuccessorInput {
  store: Store;
  departing: NodeId;
  reason: 'destroyed' | 'hidden';
}

/**
 * Replaces {@link chooseSuccessor}. Return an id to choose it, `null` to focus
 * nobody deliberately, or `undefined` to let the built-in decide.
 */
export type SuccessorPolicy = (ctx: SuccessorInput) => NodeId | null | undefined;
