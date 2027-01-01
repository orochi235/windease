import { accessibleName } from '../../focus/name.js';
import type { FocusDeparture } from '../../focus/strategy-visibility.js';
import {
  captureSuccessorPlace,
  chooseSettledSuccessor,
  chooseSuccessorForDeparture,
  isShownSuccessor,
  isWithin,
} from '../../focus/successor.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { isDescendantOf, replaceContainer, type StoreCore, withinDeparture } from '../core.js';
import { emitSuccessor } from '../events.js';
import { askPolicy } from '../transaction.js';
import { writeIdentity } from '../write.js';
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

interface OwedFocus {
  readonly from: Node;
  readonly name: string;
  readonly reason: 'destroyed' | 'hidden';
  readonly choice: NodeId | null | undefined;
  readonly place: ReturnType<typeof captureSuccessorPlace>;
  readonly projection: FocusDeparture | undefined;
  readonly projectedChoice: NodeId | null | undefined;
}

const removalFocus = new WeakMap<StoreCore, object>();
const owedFocus = new WeakMap<object, OwedFocus>();

function policyChoice(c: StoreCore, from: NodeId, reason: OwedFocus['reason']) {
  const store = c.store;
  try {
    return askPolicy(
      store,
      () => c.successorPolicy?.({ store, departing: from, reason }),
      () => undefined,
    );
  } catch (err) {
    trace('store', `successor policy threw, using built-in: ${err}`);
    return undefined;
  }
}

export function captureRemovalFocus(
  c: StoreCore,
  from: Node,
  reason: OwedFocus['reason'],
  projection?: FocusDeparture,
): boolean {
  const frame = removalFocus.get(c);
  if (!frame) return false;
  if (!owedFocus.has(frame)) {
    writeIdentity(c, owedFocus, frame, {
      from,
      name: accessibleName(c.store.truth, from.id),
      reason,
      choice: policyChoice(c, from.id, reason),
      place: captureSuccessorPlace(
        c.store.truth,
        from,
        outerDeparture(c, { departing: from.id, removeSlot: reason === 'destroyed' }).departing,
      ),
      projection,
      projectedChoice:
        projection &&
        chooseSuccessorForDeparture(c.store.truth, projection, (id) => !isDeparting(c, id)),
    });
  }
  return true;
}

/** Share one handoff across the removal, its hooks, and the coalescence they trigger. */
export function withRemovalFocus(c: StoreCore, remove: () => void): void {
  if (removalFocus.has(c)) {
    remove();
    return;
  }
  const frame = {};
  removalFocus.set(c, frame);
  try {
    remove();
  } finally {
    removalFocus.delete(c);
  }
  const owed = owedFocus.get(frame);
  if (!owed) return;
  const { store } = c;
  const usable = (id: NodeId) =>
    !isDeparting(c, id) && isShownSuccessor(store.truth, id, owed.projection);
  if (c.focusedId !== null && !usable(c.focusedId)) store.blurAll();
  if (c.focusedId === null && owed.choice !== null) {
    const successor =
      owed.choice !== undefined && usable(owed.choice)
        ? owed.choice
        : owed.projectedChoice && usable(owed.projectedChoice)
          ? owed.projectedChoice
          : chooseSettledSuccessor(store.truth, owed.place, usable);
    if (successor !== null) focusNode(c, successor, owed.projection);
  }
  const to = c.focusedId;
  emitSuccessor(
    store.events,
    {
      from: owed.from.id,
      to,
      reason: owed.reason,
      ...(owed.choice === null && to === null ? { refused: true } : {}),
    },
    { name: owed.name, lifecycle: owed.from.lifecycle },
  );
  trace('store', `focus successor: ${owed.from.id} → ${to ?? 'none'} (${owed.reason})`);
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
  const from = c.nodes.get(focused);
  if (from && captureRemovalFocus(c, from, reason)) {
    c.store.blurAll();
    return;
  }
  if (focused !== root)
    trace('store', `focus successor: ${root} (${reason}) holds focused ${focused}`);
  c.focusDepartures.push({ departing: root, removeSlot, lifecycle: node.lifecycle });
  try {
    succeedFocus(c, focused, reason, root, removeSlot);
  } finally {
    c.focusDepartures.pop();
  }
}

function outerDeparture(c: StoreCore, departure: FocusDeparture): FocusDeparture {
  for (const pending of c.focusDepartures) {
    if (!withinDeparture(c, departure.departing, pending)) continue;
    if (pending.departing === departure.departing) {
      if (pending.removeSlot) departure = pending;
    } else {
      departure = pending;
    }
  }
  return departure;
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
  const departure = outerDeparture(c, { departing: scope, removeSlot });
  const accepts = (id: NodeId) => !isDeparting(c, id);
  let chosen = policyChoice(c, from, reason);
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
