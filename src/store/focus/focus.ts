import { CapabilityMissingError } from '../../errors.js';
import {
  type FocusDeparture,
  shownChildren,
  type VisibilityProjection,
} from '../../focus/strategy-visibility.js';
import { isShownSuccessor, isWithin } from '../../focus/successor.js';
import { observeTransitions } from '../../fsm.js';
import type { FocusEvent } from '../../machines/focus.js';
import type { Node, NodeId } from '../../node.js';
import { paintOrderFor, paintRankOf } from '../../paint-rank.js';
import { placeRespectingPins } from '../../pinning.js';
import { trace } from '../../trace.js';
import {
  assertUnlocked,
  configKey,
  drainFocusNotifications,
  holdPublication,
  isDescendantOf,
  requireNode,
  runStoreCallback,
  type StoreCore,
  scheduleNotify,
  stageContainerReplacement,
} from '../core.js';
import { emitReordered } from '../events.js';
import type { MutateOptions } from '../options.js';
import { raisedIn } from '../participants.js';
import { applyPlacementPatch } from '../patches.js';
import { getPinnedIndex } from '../reads.js';
import { noteMachine, writeFocusedId, writeNode } from '../write.js';
import { isDepartingFocus, rememberFocus } from './succession.js';

export function focusNode(
  c: StoreCore,
  id: NodeId,
  departure?: FocusDeparture,
  admit?: () => boolean,
): void {
  const target = requireNode(c, id);
  if (!target.focus) {
    throw new CapabilityMissingError(id, 'focus', 'focusNode');
  }
  if (
    target.lifecycle.state === 'destroyed' ||
    isDepartingFocus(c, id) ||
    (departure !== undefined && c.focusedId !== null) ||
    (target.focus.state === 'focused' && c.focusedId === id)
  ) {
    return;
  }
  let raises = pendingRaises(c, id, c.focusedId !== null);
  if (raises.length === 0 && c.focusedId !== null) {
    // A synchronous blur listener can change the target's rank or parent.
    if (!blurPrevious(c, id)) return;
    raises = pendingRaises(c, id);
  }
  if (raises.length === 0) {
    focusInner(c, id, departure, admit);
    return;
  }
  c.store.transact(() => {
    focusInner(c, id, departure, admit);
    for (const [parentId, childId] of pendingRaises(c, id)) {
      if (c.focusedId !== id) break;
      if (c.nodes.get(childId)?.membership?.parentId !== parentId) continue;
      if (childId !== id && !isDescendantOf(c, id, childId)) continue;
      const mode = configKey(c.nodes.get(parentId)?.container?.config, 'raise');
      if ((mode === 'focus' || mode === 'click') && !c.store.isLocked(parentId, 'arrange')) {
        raiseIn(c, parentId, childId, departure ?? {});
      }
    }
  }, 'raise');
}

export function restoreFocus(c: StoreCore, id: NodeId): void {
  const target = requireNode(c, id);
  if (!target.focus || (target.focus.state === 'focused' && c.focusedId === id)) return;
  trace('store', `restoreFocus: ${id} (no raise)`);
  focusInner(c, id);
}

/** Every `(container, child)` pair on `id`'s ancestor path whose container
 *  sets `raise` and would actually reorder, innermost first. */
function pendingRaises(c: StoreCore, id: NodeId, includePotential = false): [NodeId, NodeId][] {
  const out: [NodeId, NodeId][] = [];
  let child = c.nodes.get(id);
  while (child?.membership) {
    const parentId = child.membership.parentId;
    const container = c.nodes.get(parentId)?.container;
    if (!container) break;
    const raise = configKey(container.config, 'raise');
    if (
      (raise === 'click' || raise === 'focus') &&
      (includePotential ||
        (!c.store.isLocked(parentId, 'arrange') &&
          wouldRaise(c, parentId, container.childOrder, child.id)))
    ) {
      out.push([parentId, child.id]);
    }
    child = c.nodes.get(parentId);
  }
  return out;
}

/** Whether raising `id` in `parentId` would change anything. */
function wouldRaise(c: StoreCore, parentId: NodeId, order: readonly NodeId[], id: NodeId): boolean {
  return isFlowParent(c, parentId)
    ? raisedRank(c, order, id) !== null
    : raisedOrder(c, order, id) !== null;
}

/** A flow container's `childOrder` is the on-screen order, so a raise there
 *  ranks the pane instead of moving it. */
function isFlowParent(c: StoreCore, parentId: NodeId): boolean {
  return c.nodes.get(parentId)?.hints?.render === 'flow';
}

/** The rank that paints `id` above every sibling in `order`; null when it
 *  already paints on top. */
function raisedRank(c: StoreCore, order: readonly NodeId[], id: NodeId): number | null {
  const rankOf = (child: NodeId) => paintRankOf(c.nodes.get(child));
  if (paintOrderFor(order, rankOf).at(-1) === id) return null;
  return order.reduce((top, child) => Math.max(top, rankOf(child)), Number.NEGATIVE_INFINITY) + 1;
}

/** `order` with `id` moved last, routed around other pins; null when a pin
 *  holds `id` or it is already as high as it can go. */
function raisedOrder(c: StoreCore, order: readonly NodeId[], id: NodeId): NodeId[] | null {
  if (getPinnedIndex(c, id) !== null) return null;
  const next = placeRespectingPins(order, id, order.length - 1, c.pinnedIndexOf);
  return next.indexOf(id) === order.indexOf(id) ? null : next;
}

export function raise(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (parentId === undefined) return;
  assertUnlocked(c, parentId, 'arrange', 'raise', opts);
  raiseIn(c, parentId, id);
}

function raiseIn(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  focusProjection?: VisibilityProjection,
): void {
  const parent = c.nodes.get(parentId);
  const order = parent?.container?.childOrder;
  if (!order?.includes(id)) return;
  if (isFlowParent(c, parentId)) {
    const rank = raisedRank(c, order, id);
    if (rank === null) return;
    applyPlacementPatch(c, id, { rank }, { bypass: true });
    trace('store', `raise: ${id} in ${parentId} rank → ${rank} (flow keeps childOrder)`);
    return;
  }
  const next = raisedOrder(c, order, id);
  if (next === null) return;
  if (parent && focusProjection !== undefined) {
    const shown = shownChildren(c.store, parent, { ...focusProjection, order: next });
    if (shown && !shown.has(id)) return;
  }
  const fromIndex = order.indexOf(id);
  const toIndex = next.indexOf(id);
  holdPublication(c, () => {
    const reportPending = stageContainerReplacement(
      c,
      parentId,
      (cap) => ({ ...cap, childOrder: next }),
      { bypass: true },
    );
    emitReordered(
      c.store.events,
      { parentId, id, fromIndex, toIndex },
      order,
      { raised: true },
      () => raisedIn(c, parentId, order),
    );
    reportPending();
    trace('store', `raise: ${id} in ${parentId} ${fromIndex} → ${toIndex}`);
    scheduleNotify(c);
  });
}

function blurPrevious(c: StoreCore, id: NodeId): boolean {
  if (c.focusedId === null || c.focusedId === id) return true;
  c.store.blurAll();
  // A synchronous blur listener may have moved focus itself.
  return c.focusedId === null;
}

function focusInner(
  c: StoreCore,
  id: NodeId,
  departure?: FocusDeparture,
  admit?: () => boolean,
): void {
  // Succession starts with no focus. A transaction listener can choose one first.
  if (departure !== undefined && c.focusedId !== null) return;
  const candidate = c.nodes.get(id);
  if (
    !candidate?.focus ||
    candidate.lifecycle.state === 'destroyed' ||
    isDepartingFocus(c, id) ||
    !blurPrevious(c, id)
  )
    return;
  if (
    isDepartingFocus(c, id) ||
    (departure !== undefined &&
      (isWithin(c.store, id, departure.departing) || !isShownSuccessor(c.store, id, departure)))
  ) {
    return;
  }
  if (admit?.() === false) return;
  // The current record may be a replacement registered during blur.
  const target = c.nodes.get(id);
  const focus = target?.focus;
  if (!focus || target.lifecycle.state === 'destroyed') return;
  if (focus.state === 'focused') setFocusedId(c, id);
  else transitionFocus(c, focus, 'focus');
  scheduleNotify(c);
}

function setFocusedId(c: StoreCore, id: NodeId | null): void {
  if (c.focusedId === id) return;
  writeFocusedId(c, id);
  c.publisher.markGlobalsDirty();
  if (id !== null) rememberFocus(c, id);
}

export function blurAll(c: StoreCore): void {
  if (c.focusedId === null) return;
  const node = c.nodes.get(c.focusedId);
  setFocusedId(c, null);
  if (node?.focus) transitionFocus(c, node.focus, 'blur');
  scheduleNotify(c);
}

function transitionFocus(c: StoreCore, focus: NonNullable<Node['focus']>, event: FocusEvent): void {
  runStoreCallback(c, () => focus.send(event));
}

/** Reconcile a raw focus transition or a newly registered, already-focused machine. */
export function adoptFocus(c: StoreCore, id: NodeId, focus: NonNullable<Node['focus']>): void {
  if (c.focusedId === id) return;
  if (c.nodes.get(id)?.lifecycle.state === 'destroyed' || isDepartingFocus(c, id)) {
    transitionFocus(c, focus, 'blur');
    return;
  }
  const previous = c.focusedId === null ? undefined : c.nodes.get(c.focusedId)?.focus;
  writeFocusedId(c, id);
  c.publisher.markGlobalsDirty();
  if (previous && previous !== focus) transitionFocus(c, previous, 'blur');
  if (c.focusedId === id) rememberFocus(c, id);
}

/** Keep the store's focus index synchronized with both its facade and raw machine sends. */
export function observeFocus(c: StoreCore, id: NodeId, focus: NonNullable<Node['focus']>) {
  return observeTransitions(focus, (to, from) => {
    noteMachine(c, focus, from);
    const live = c.nodes.get(id);
    if (live?.focus !== focus) return;
    writeNode(c, id, { ...live });

    const reportPending = c.publisher.stageDirty(id, { machine: 'focus' });
    withFocusNotifications(c, () => {
      c.focusNotifications?.push(() => {
        if (c.nodes.get(id)?.focus !== focus) return;
        c.store.events.emit('node.transitioned', { id, machine: 'focus', from, to });
        reportPending();
      });
      if (to === 'focused') {
        c.focusAdoptionDepth++;
        try {
          adoptFocus(c, id, focus);
        } finally {
          c.focusAdoptionDepth--;
        }
      } else if (c.focusedId === id) {
        setFocusedId(c, null);
      }
    });
  });
}

/** Publish a focus handoff's notifications only after the operation that owns it. */
export function withFocusNotifications(c: StoreCore, update: () => void): void {
  if (c.focusNotifications !== null) {
    update();
    return;
  }
  const notifications: (() => void)[] = [];
  c.focusNotifications = notifications;
  try {
    update();
  } finally {
    try {
      drainFocusNotifications(c, notifications);
    } finally {
      c.focusNotifications = null;
      scheduleNotify(c);
    }
  }
}
