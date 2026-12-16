import { announcementName } from '../../focus/name.js';
import {
  chooseSuccessor,
  isFocusable,
  isShownInAncestors,
  isShownSuccessor,
  isWithin,
} from '../../focus/successor.js';
import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  isDescendantOf,
  replaceContainer,
  type StoreCore,
  stageContainerReplacement,
} from '../core.js';
import { emitSuccessor } from '../events.js';
import { askPolicy } from '../transaction.js';
import { focusNode } from './focus.js';

export function isDepartingFocus(c: StoreCore, id: NodeId): boolean {
  return (
    c.focusDepartures.some(({ departing }) => isWithin(c.store, id, departing)) ||
    c.store.getAncestorsTruth(id).some((node) => node.lifecycle.state === 'destroyed')
  );
}

/** Move focus out of `root`'s subtree when it holds it, choosing from outside. */
export function succeedFocusLeaving(
  c: StoreCore,
  root: NodeId,
  reason: 'destroyed' | 'hidden',
  removeSlot = false,
): void {
  const focused = c.focusedId;
  if (focused === null || !isWithin(c.store, focused, root)) return;
  if (focused !== root)
    trace('store', `focus successor: ${root} (${reason}) holds focused ${focused}`);
  c.focusDepartures.push({ departing: root, removeSlot });
  let restorePrevious = false;
  try {
    restorePrevious = succeedFocus(c, focused, reason, root, removeSlot);
  } finally {
    c.focusDepartures.pop();
  }
  if (
    restorePrevious &&
    c.focusedId === null &&
    isFocusable(c.store, focused) &&
    isShownInAncestors(c.store, focused) &&
    !isDepartingFocus(c, focused)
  ) {
    c.store.restoreFocus(focused);
  }
}

/** `scope` is the subtree that is departing: `from` itself, or an ancestor
 *  of it. Nothing inside it is chosen, from the policy or the built-in. */
function succeedFocus(
  c: StoreCore,
  from: NodeId,
  reason: 'destroyed' | 'hidden' | 'moved',
  scope: NodeId = from,
  removeSlot = false,
): boolean {
  if (c.focusedId !== from) return false;
  const store = c.store;
  let departure = { departing: scope, removeSlot };
  for (const pending of c.focusDepartures) {
    if (pending.departing === departure.departing) {
      if (pending.removeSlot) departure = pending;
    } else if (isWithin(store, departure.departing, pending.departing)) {
      departure = pending;
    }
  }
  const choose = () => chooseSuccessor(store, departure.departing, departure.removeSlot);
  let chosen: NodeId | null | undefined;
  try {
    chosen = askPolicy(
      store,
      () => c.successorPolicy?.({ store, departing: from, reason }),
      () => undefined,
    );
  } catch (err) {
    trace('store', `successor policy threw, using built-in: ${err}`);
    chosen = undefined;
  }
  // The policy can move focus itself, including a nested ancestor departure.
  if (c.focusedId !== from) return false;
  const noLongerLeaving = () =>
    reason === 'hidden' &&
    (c.nodes.get(scope)?.lifecycle.state === 'visible' ||
      !isWithin(store, from, departure.departing)) &&
    isFocusable(store, from);
  if (noLongerLeaving()) return false;
  const keepPrevious = () => noLongerLeaving() && isShownInAncestors(store, from);
  if (
    chosen != null &&
    (isWithin(store, chosen, departure.departing) || !isShownSuccessor(store, chosen, departure))
  ) {
    trace('store', `successor policy returned unusable ${chosen}, using built-in`);
    chosen = undefined;
  }
  let candidate = chosen === undefined ? choose() : chosen;
  // A successor can raise itself and change the old pane's ordinal name.
  const departedName = announcementName(store, from);
  store.blurAll();
  if (c.focusedId === null && keepPrevious()) return true;
  // A blur listener may invalidate the candidate while leaving another pane
  // available. Only an explicit refusal prevents choosing a fallback.
  const usable = (id: NodeId | null): id is NodeId =>
    id !== null &&
    !isWithin(store, id, departure.departing) &&
    isShownSuccessor(store, id, departure);
  if (chosen !== null && c.focusedId === null && !usable(candidate)) candidate = choose();
  const attempted = new Set<NodeId>();
  while (c.focusedId === null && usable(candidate) && !attempted.has(candidate)) {
    attempted.add(candidate);
    focusNode(c, candidate, departure, () => !keepPrevious());
    if (c.focusedId === null && keepPrevious()) return true;
    // The raise transaction can decline a candidate that its begin listener
    // just hid. Re-run selection against the current tree without reasking
    // the successor policy.
    if (c.focusedId === null) candidate = choose();
  }
  const to = c.focusedId;
  const departureReason =
    c.nodes.get(scope)?.lifecycle.state === 'destroyed' ||
    c.nodes.get(from)?.lifecycle.state === 'destroyed'
      ? 'destroyed'
      : reason;
  emitSuccessor(
    store.events,
    {
      from,
      to,
      reason: departureReason,
      ...(chosen === null && to === null ? { refused: true } : {}),
    },
    departedName,
  );
  trace('store', `focus successor: ${from} → ${to ?? 'none'} (${departureReason})`);
  return false;
}

export function rememberFocus(c: StoreCore, id: NodeId): void {
  const reports: (() => void)[] = [];
  let cursor = c.nodes.get(id)?.membership?.parentId;
  while (cursor !== undefined && c.focusedId === id) {
    const parent = c.nodes.get(cursor);
    if (!parent?.container) break;
    if (parent.container.lastFocusedId !== id) {
      reports.push(stageContainerReplacement(c, cursor, (cap) => ({ ...cap, lastFocusedId: id })));
    }
    cursor = parent.membership?.parentId;
  }
  if (c.focusNotifications) c.focusNotifications.push(...reports);
  else for (const report of reports) report();
}

/** A move can invalidate different remembered children at different levels. */
export function clearDepartedFocus(c: StoreCore, fromParentId: NodeId): void {
  let cursor: NodeId | undefined = fromParentId;
  while (cursor !== undefined) {
    const parent = c.nodes.get(cursor);
    if (!parent?.container) break;
    const remembered = parent.container.lastFocusedId;
    if (remembered !== undefined && !isDescendantOf(c, remembered, cursor)) {
      clearFocusMemory(c, cursor);
    }
    cursor = parent.membership?.parentId;
  }
}

function clearFocusMemory(c: StoreCore, id: NodeId): void {
  replaceContainer(c, id, ({ lastFocusedId: _dropped, ...rest }) => rest);
}

/** Drop `id` from every ancestor starting at `fromParentId` that remembers it. */
export function forgetFocus(c: StoreCore, fromParentId: NodeId | undefined, id: NodeId): void {
  let cursor = fromParentId;
  while (cursor !== undefined) {
    const parent = c.nodes.get(cursor);
    if (!parent?.container) break;
    if (parent.container.lastFocusedId === id) {
      clearFocusMemory(c, cursor);
    }
    cursor = parent.membership?.parentId;
  }
}
