import { LockedError } from '../../errors.js';
import type { NodeId } from '../../node.js';
import { preservePinsAfterRemoval } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  configKey,
  isDescendantOf,
  replaceContainer,
  type StoreCore,
  scheduleNotify,
} from '../core.js';
import { emitReordered } from '../events.js';
import { stackFallback } from '../fallback.js';
import { clearDepartedFocus, rememberFocus } from '../focus/succession.js';
import { changePin } from '../pins.js';
import { getPinnedIndex } from '../reads.js';
import { arrivalConfig } from './arrival-config.js';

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
    removedFrom: readonly NodeId[];
    addedTo: readonly NodeId[];
    moved: readonly NodeId[];
    keepSource?: ReadonlySet<NodeId> | undefined;
  },
): void {
  const sources = [...new Set(scope.removedFrom)];
  // A dissolved parent hands its survivor up, so the grandparent's pins move too.
  const clampable = new Set([...sources, ...scope.addedTo]);
  for (const p of sources) {
    const up = c.nodes.get(p)?.membership?.parentId;
    if (up !== undefined) clampable.add(up);
  }

  for (const p of sources) clearDepartedFocus(c, p);
  // A group that dissolves must inherit a slot valid after the batch removals.
  for (const p of sources) {
    const up = c.nodes.get(p)?.membership?.parentId;
    if (up !== undefined && sources.includes(up)) clampPins(c, up, true);
  }
  // Pruning can empty another ancestor. Visit descendants first and wait
  // for every affected branch before giving an ancestor its turn.
  const needsCoalescing = new Set(sources);
  const ancestorsFirst = new Set<NodeId>();
  for (const p of sources) {
    for (const node of c.store.getAncestorsTruth(p)) ancestorsFirst.add(node.id);
  }
  for (const p of [...ancestorsFirst].reverse()) {
    if (!scope.keepSource?.has(p) && needsCoalescing.has(p)) {
      coalesceParent(c, p, (parent) => needsCoalescing.add(parent));
    }
  }
  for (const p of clampable) if (c.nodes.has(p)) clampPins(c, p, sources.includes(p));

  const focused = c.focusedId;
  if (
    focused !== null &&
    scope.moved.some((id) => id === focused || isDescendantOf(c, focused, id))
  ) {
    rememberFocus(c, focused);
  }
  scheduleNotify(c);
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
  if (c.coalescing) return;
  const node = c.nodes.get(parentId);
  const container = node?.container;
  // A root has no grandparent to lift into, nor a parent to be removed from.
  if (!node?.membership || !container) return;
  if (container.childOrder.length === 0 && container.autoPrune) {
    if (!node.lock?.destroy) prune(c, parentId, node.membership.parentId, afterPrune);
    return;
  }
  if (!container.autoUnsplit || container.childOrder.length !== 1) return;
  // A structural operation can suspend its own locks. That does not grant
  // permission to dissolve another group or rearrange its parent as an
  // automatic side effect.
  const grandparent = c.nodes.get(node.membership.parentId);
  if (node.lock?.destroy || node.lock?.dragOut || grandparent?.lock?.arrange) return;
  c.coalescing = true;
  try {
    c.store.unsplit(parentId);
  } catch (e) {
    if (!(e instanceof LockedError)) throw e;
    trace('store', `autoUnsplit: ${parentId} refused (${e.axis})`);
  } finally {
    c.coalescing = false;
  }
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
    if (c.nodes.get(id)?.lock?.destroy) return;
    c.coalescing = true;
    try {
      c.store.unregisterNode(id);
    } catch (e) {
      if (!(e instanceof LockedError)) throw e;
      trace('store', `autoPrune: ${id} refused (${e.axis})`);
      return;
    } finally {
      c.coalescing = false;
    }
    trace('store', `autoPrune: removed emptied ${id} from ${parentId}`);
    if (afterPrune) afterPrune(parentId);
    else coalesceParent(c, parentId);
  }, 'autoPrune');
}

/** After a removal, keep held slots as long as they fit in pin order. If a
 *  caller deliberately arranged the whole list, pins follow their children. */
export function clampPins(c: StoreCore, parentId: NodeId, preserveSlots = false): void {
  const parent = c.nodes.get(parentId);
  if (!parent?.container) return;
  const { allowsPinning, childOrder } = parent.container;
  let order = childOrder;
  if (allowsPinning && preserveSlots) {
    const next = preservePinsAfterRemoval(childOrder, (id) => getPinnedIndex(c, id));
    if (next.some((id, index) => id !== childOrder[index])) {
      order = next;
      replaceContainer(c, parentId, (cap) => ({ ...cap, childOrder: order }));
    }
  }
  const changedPins: NodeId[] = [];
  for (const [index, id] of order.entries()) {
    const current = c.nodes.get(parentId)?.container;
    // A nested reorder clamps its own order. Stop before applying old slots.
    if (current?.childOrder !== order || current.allowsPinning !== allowsPinning) break;
    const from = getPinnedIndex(c, id);
    const to = allowsPinning ? index : null;
    if (from === null || from === to) continue;
    changePin(c, id, to);
    changedPins.push(id);
  }
  if (changedPins.length > 0) c.publisher.joinStructuralChanges([parentId, ...changedPins]);
  if (order !== childOrder && c.nodes.get(parentId)?.container?.childOrder === order) {
    const oldIndices = new Map(childOrder.map((id, index) => [id, index]));
    order.forEach((id, toIndex) => {
      const fromIndex = oldIndices.get(id);
      if (fromIndex !== undefined && fromIndex !== toIndex) {
        emitReordered(c.store.events, { parentId, id, fromIndex, toIndex }, childOrder);
      }
    });
  }
}

/**
 * Container config `fallback`: when the stack's active child `id` leaves or
 * is hidden, activate its nearest visible neighbor in `siblings` (the order
 * before it left) — after it for `'next'`, before it for `'prev'`, falling to
 * the other side at an end. `'first'` clears `activeId`, which a stack reads
 * as its first child. Without the key the stale id stays.
 */
export function fallback(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  siblings: readonly NodeId[],
  reason: 'unregistered' | 'hidden' | 'moved',
): void {
  const container = c.nodes.get(parentId)?.container;
  if (!container || configKey(container.config, 'activeId') !== id) return;
  const visible = new Set(
    container.childOrder.filter((cid) => c.nodes.get(cid)?.lifecycle.state === 'visible'),
  );
  const selection = stackFallback(container.config, id, siblings, visible);
  if (!selection) return;
  const { activeId, mode } = selection;
  c.store.updateContainerConfig(parentId, { activeId }, { force: true });
  trace('store', `fallback: ${id} → ${activeId ?? '(first)'} in ${parentId} (${mode}, ${reason})`);
}

export function markPopulating(c: StoreCore, id: NodeId): void {
  if (c.populating.size === 0) queueMicrotask(() => c.populating.clear());
  c.populating.add(id);
}

/** Container config `show: 'dropped'`: a child arriving by move, or by
 *  registration after the stack's initial population, becomes the stack's
 *  active child. */
export function showArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  how: 'moved' | 'registered' = 'moved',
): void {
  const container = c.nodes.get(parentId)?.container;
  const config = container && arrivalConfig(container, id);
  if (!config) return;
  if (how === 'registered' && c.populating.has(parentId)) {
    trace('store', `show: ${id} in ${parentId} skipped (registered while the stack is built)`);
    return;
  }
  if (how === 'registered' && c.nodes.get(id)?.lifecycle.state === 'hidden') return;
  c.store.updateContainerConfig(parentId, config, { force: true });
  trace('store', `show: ${id} in ${parentId} (dropped)`);
}
