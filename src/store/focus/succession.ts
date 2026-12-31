import { accessibleName } from '../../focus/name.js';
import { chooseSuccessorForDeparture, isShownSuccessor, isWithin } from '../../focus/successor.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { isDescendantOf, replaceContainer, type StoreCore, withinDeparture } from '../core.js';
import { emitSuccessor } from '../events.js';
import { askPolicy } from '../transaction.js';
import { focusNode } from './focus.js';

/** Whether the node cannot hold focus: it or an ancestor is hidden, destroyed or
 *  on its way out. One still `mounted` can, since it has yet to be shown. */
export function refusesFocus(c: StoreCore, id: NodeId): boolean {
  const gone = (node: Node | undefined) =>
    node?.lifecycle.state === 'hidden' || node?.lifecycle.state === 'destroyed';
  return isDeparting(c, id) || gone(c.nodes.get(id)) || c.store.truth.getAncestors(id).some(gone);
}

function isDeparting(c: StoreCore, id: NodeId): boolean {
  return c.focusDepartures.some((departure) => withinDeparture(c, id, departure));
}

/** Move focus out of `root`'s subtree when it holds it, choosing from outside. */
export function succeedFocusLeaving(
  c: StoreCore,
  root: NodeId,
  reason: 'destroyed' | 'hidden',
  removeSlot = false,
): void {
  const focused = c.focusedId;
  const node = c.nodes.get(root);
  if (!node || focused === null || !isWithin(c.store.truth, focused, root)) return;
  if (focused !== root)
    trace('store', `focus successor: ${root} (${reason}) holds focused ${focused}`);
  c.focusDepartures.push({ departing: root, removeSlot, lifecycle: node.lifecycle });
  try {
    succeedFocus(c, focused, reason, root, removeSlot);
  } finally {
    c.focusDepartures.pop();
  }
}

/** `scope` is the subtree that is departing: `from` itself, or an ancestor
 *  of it. Nothing inside it is chosen, from the policy or the built-in. */
function succeedFocus(
  c: StoreCore,
  from: NodeId,
  reason: 'destroyed' | 'hidden',
  scope: NodeId,
  removeSlot: boolean,
): void {
  const store = c.store;
  let departure = { departing: scope, removeSlot };
  for (const pending of c.focusDepartures) {
    if (!withinDeparture(c, departure.departing, pending)) continue;
    if (pending.departing === departure.departing) {
      if (pending.removeSlot) departure = pending;
    } else {
      departure = pending;
    }
  }
  const accepts = (id: NodeId) => !isDeparting(c, id);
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
  const usable = (id: NodeId) => accepts(id) && isShownSuccessor(store.truth, id, departure);
  if (chosen != null && !usable(chosen)) {
    trace('store', `successor policy returned unusable ${chosen}, using built-in`);
    chosen = undefined;
  }
  const builtIn = () => chooseSuccessorForDeparture(store.truth, departure, accepts);
  const candidate = chosen === undefined ? builtIn() : chosen;
  // A successor can raise itself and change the old pane's ordinal name.
  const departed = c.nodes.get(from);
  const departedName = accessibleName(store.truth, from);
  store.blurAll();
  if (c.focusedId === null && chosen !== null) {
    const successor = candidate !== null && usable(candidate) ? candidate : builtIn();
    if (successor !== null && usable(successor)) focusNode(c, successor, departure);
  }
  const to = c.focusedId;
  const refused = chosen === null && to === null;
  if (departed)
    emitSuccessor(
      store.events,
      { from, to, reason, ...(refused ? { refused: true } : {}) },
      { name: departedName, lifecycle: departed.lifecycle },
    );
  trace('store', `focus successor: ${from} → ${to ?? 'none'} (${reason})`);
}

export function rememberFocus(c: StoreCore, id: NodeId): void {
  let cursor = c.nodes.get(id)?.membership?.parentId;
  while (cursor !== undefined) {
    const parent = c.nodes.get(cursor);
    if (!parent?.container) break;
    if (parent.container.lastFocusedId !== id)
      replaceContainer(c, cursor, (cap) => ({ ...cap, lastFocusedId: id }));
    cursor = parent.membership?.parentId;
  }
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
  // A cascade asks this of every node it removes, and climbing each time is quadratic in depth.
  if (!c.nodes.isRemembered(id)) return;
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
