import { resolveCollapse } from '../../collapse.js';
import { LockedError } from '../../errors.js';
import { effectiveStack } from '../../focus/arrangement.js';
import { viewOf } from '../../fsm.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { selectArrival, selectStackFallback } from '../container.js';
import {
  configKey,
  isBeingRemoved,
  isDescendantOf,
  isSameRecord,
  type RecordRef,
  type StoreCore,
} from '../core.js';
import { effectiveStackActive, stackFallback } from '../fallback.js';
import { clearDepartedFocus, rememberFocus, succeedFocusLeaving } from '../focus/succession.js';
import type { StoreView } from '../view.js';

/**
 * Repair what a structural change disturbed, once, after the last node has
 * landed. Run per node inside a batch these interfere: the source dissolving
 * on node three invalidates the parent node four was about to leave.
 *
 * Only a parent something was *removed* from can coalesce — a destination
 * that just gained a child holding one child is a group mid-construction,
 * which `split` builds and must not have dissolved underneath it.
 */
export function settle(
  c: StoreCore,
  scope: {
    /** Read before any hook ran, which can have put another record under the ID. */
    removedFrom: readonly RecordRef[];
    moved: readonly NodeId[];
    keepSource?: ReadonlySet<NodeId> | undefined;
  },
): void {
  const sources = scope.removedFrom.flatMap(({ id, lifecycle }) =>
    isSameRecord(c, id, lifecycle) ? [id] : [],
  );
  for (const p of sources) clearDepartedFocus(c, p);
  // Pruning can empty another ancestor. Visit descendants first and wait
  // for every affected branch before giving an ancestor its turn.
  const needsCoalescing = new Set(sources);
  const ancestorsFirst = new Set<NodeId>();
  for (const p of sources) {
    for (const node of c.store.truth.getAncestors(p)) ancestorsFirst.add(node.id);
  }
  for (const p of [...ancestorsFirst].reverse()) {
    if (!scope.keepSource?.has(p) && needsCoalescing.has(p)) {
      coalesceParent(c, p, (parent) => needsCoalescing.add(parent));
    }
  }

  const focused = c.focusedId;
  if (
    focused !== null &&
    scope.moved.some((id) => id === focused || isDescendantOf(c, focused, id))
  ) {
    const blocker = c.store.truth
      .getAncestors(focused)
      .find(({ lifecycle }) => lifecycle.state === 'hidden' || lifecycle.state === 'destroyed');
    const state = blocker?.lifecycle.state;
    if (blocker && (state === 'hidden' || state === 'destroyed')) {
      succeedFocusLeaving(c, blocker.id, state);
    } else {
      rememberFocus(c, focused);
    }
  }
}

/**
 * Collapse `parentId` if it is an `autoUnsplit` container a removal has just
 * left holding exactly one child: the survivor is lifted into the
 * grandparent and this node destroyed.
 *
 * Fires only on that transition, not on any container that happens to hold
 * one child — otherwise a group could never be built up a child at a time.
 * It cannot cascade: `unsplit` replaces the group with its survivor, so the
 * grandparent's child count is unchanged.
 *
 * An `autoPrune` container left with none is removed instead, and that can
 * cascade: its parent has lost a child.
 *
 * Silent when a lock forbids it. The caller removed a node; a lock on the
 * group must not turn that into a failed removal.
 */
export function coalesceParent(
  c: StoreCore,
  parentId: NodeId,
  afterPrune?: (parent: NodeId) => void,
): void {
  // `unsplit` unregisters the group, which re-enters here for its parent.
  if (c.coalescing.has(parentId)) return;
  const node = c.nodes.get(parentId);
  const container = node?.container;
  // A root has no grandparent to lift into, nor a parent to be removed from.
  if (!node?.membership || !container) return;
  // What is left in a branch being removed goes with it.
  if (isBeingRemoved(c, parentId)) return;
  if (container.childOrder.length === 0 && container.autoPrune) {
    if (!node.lock?.destroy) prune(c, parentId, node.membership.parentId, afterPrune);
    return;
  }
  if (!container.autoUnsplit || container.childOrder.length !== 1) return;
  const survivor = c.nodes.get(container.childOrder[0]!);
  if (!survivor || survivor.lifecycle.state === 'destroyed') return;
  // A structural operation can bypass its own locks. That does not grant
  // permission to dissolve another group or rearrange its parent as an
  // automatic side effect.
  const grandparent = c.nodes.get(node.membership.parentId);
  if (
    node.lock?.destroy ||
    node.lock?.dragOut ||
    !grandparent?.container ||
    grandparent.lifecycle.state === 'destroyed' ||
    grandparent.lock?.arrange
  )
    return;
  duringCoalescence(c, parentId, grandparent.id, () => c.store.unsplit(parentId), 'autoUnsplit');
}

/** Remove an emptied `autoPrune` container, then settle the parent it left,
 *  which may now unsplit or be emptied in turn. */
function prune(
  c: StoreCore,
  id: NodeId,
  parentId: NodeId,
  afterPrune?: (parent: NodeId) => void,
): void {
  c.store.transact(() => {
    if (!duringCoalescence(c, id, parentId, () => c.store.unregisterNode(id), 'autoPrune')) return;
    trace('store', `autoPrune: removed emptied ${id} from ${parentId}`);
    if (afterPrune) afterPrune(parentId);
    else coalesceParent(c, parentId);
  }, 'autoPrune');
}

/** Suppress recursive work on the same group and its replacement slot. */
function duringCoalescence(
  c: StoreCore,
  id: NodeId,
  parentId: NodeId,
  apply: () => void,
  operation: 'autoPrune' | 'autoUnsplit',
): boolean {
  const added = [id, parentId].filter((key) => !c.coalescing.has(key));
  for (const key of added) c.coalescing.add(key);
  try {
    apply();
    return true;
  } catch (error) {
    if (!(error instanceof LockedError)) throw error;
    trace('store', `${operation}: ${id} refused (${error.axis})`);
    return false;
  } finally {
    for (const key of added) c.coalescing.delete(key);
  }
}

/** How a child stood in its container before it left. A stack would draw an `unshown` one once
 *  shown, and its config may name it already; an `excluded` one is not a tab. */
export type Standing = 'shown' | 'unshown' | 'excluded';

/** `child`'s standing in `parent`, read before the pane loses its placement. A host can filter
 *  its children by whether they are visible, so it is asked about the child as shown. */
export function standingIn(
  view: StoreView,
  parent: Node,
  child: Node,
  wasVisible = view.stateOf(child.lifecycle) === 'visible',
): Standing {
  const stack = effectiveStack(view, parent);
  const shown =
    view.stateOf(child.lifecycle) === 'visible'
      ? child
      : { ...child, lifecycle: viewOf(child.lifecycle, 'visible') };
  if (stack && !stack.includes(shown)) return 'excluded';
  return wasVisible ? 'shown' : 'unshown';
}

/**
 * Container config `fallback`: when the stack's active child is among those that
 * left or were hidden (`departed`), activate its nearest visible neighbor in
 * `siblings` (the order before they left) — after it for `'next'`, before it for
 * `'prev'`, falling to the other side at an end. `'first'` clears `activeId`,
 * which a stack reads as its first child. `'recent'` goes back to the child shown
 * before it. Without the key, or with nothing shown before, the stale id stays.
 *
 * `source` is the parent as read before any hook ran: one a hook registered in its place lost
 * nothing. A pane a hook moved back has not left either.
 */
export function fallback(
  c: StoreCore,
  source: RecordRef,
  left: ReadonlyMap<NodeId, Standing>,
  siblings: readonly NodeId[],
  reason: 'unregistered' | 'hidden' | 'moved',
): void {
  const parentId = source.id;
  const parent = c.nodes.get(parentId);
  if (!parent || !isSameRecord(c, parentId, source.lifecycle)) return;
  const returned = (id: NodeId) => c.nodes.get(id)?.membership?.parentId === parentId;
  // A hidden pane, or one being unregistered, is still a child here.
  const departed =
    reason === 'moved' && [...left.keys()].some(returned)
      ? new Map([...left].filter(([id]) => !returned(id)))
      : left;
  if (departed.size === 0) return;
  const departing = new Set(c.focusDepartures.map(({ departing }) => departing));
  const selection = departureSelection(c.store.truth, parent, departed, siblings, departing);
  if (!selection) return;
  selectStackFallback(c, parentId, selection.patch, selection.from);
  trace(
    'store',
    `fallback: ${selection.from} → ${selection.activeId ?? '(first)'} in ${parentId} (${selection.mode}, ${reason})`,
  );
}

/** The same stack fallback calculation for settled and prospective departures: which of
 *  `departed` was selected, and what takes its place. `departing` are nodes
 *  a removal still under way will take, which cannot. */
export function departureSelection(
  view: StoreView,
  parent: Node,
  departed: ReadonlyMap<NodeId, Standing>,
  siblings: readonly NodeId[],
  departing: ReadonlySet<NodeId>,
) {
  const container = parent.container;
  if (!container) return undefined;
  const stack = effectiveStack(view, parent);
  const config = stack?.options ?? container.config;
  const named = configKey(config, 'activeId') as NodeId | undefined;
  // A pager clamps to the pages left, so the tabs to choose from are those without the departing.
  const children = container.childOrder.flatMap((child) => {
    const node = departing.has(child) || departed.has(child) ? undefined : view.getNode(child);
    return node && view.stateOf(node.lifecycle) === 'visible' ? [node] : [];
  });
  const members = stack?.members(children);
  const visible = new Set(children.flatMap(({ id }) => (!members || members.has(id) ? [id] : [])));
  // An arrival can be selected before it is shown, so a tab never drawn can still be the one named.
  const wasTab = (id: NodeId) => {
    const standing = departed.get(id);
    return standing
      ? standing === 'shown' || (id === named && standing === 'unshown')
      : visible.has(id);
  };
  const from = stack
    ? effectiveStackActive(
        config,
        siblings,
        wasTab,
        (zoom) => resolveCollapse(view, { id: zoom, parentId: parent.id }) === null,
      )
    : named;
  if (from === undefined || !departed.has(from)) return undefined;
  const active = stack && from;
  const selection = stackFallback(config, from, siblings, visible, active, container.recentIds);
  if (!selection) return undefined;
  const patch = { activeId: selection.activeId };
  return { ...selection, from, patch: stack?.patch(patch) ?? patch };
}

/** Container config `show: 'dropped'`: a child arriving by move, or by
 *  registration after the stack's initial population, becomes the stack's
 *  active child. */
export function showArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  how: 'moved' | 'registered' = 'moved',
  stacked = false,
): boolean {
  return selectArrival(c, parentId, id, how, stacked);
}
