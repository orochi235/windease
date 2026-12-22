import {
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { focusDepartureScope } from '../focus/strategy-visibility.js';
import { assertMachineOwner, observeTransitions, ownMachine } from '../fsm.js';
import { destroyBlockedBy } from '../lock.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { trace } from '../trace.js';
import { captureArrivalSelection, markPopulating, selectArrival } from './container.js';
import {
  assertParentStays,
  assertUnlocked,
  isDescendantOf,
  isSameRecord,
  requireNode,
  type StoreCore,
} from './core.js';
import { emitAround, emitUnregistered } from './events.js';
import { adoptFocus, observeFocus } from './focus/focus.js';
import { forgetFocus, succeedFocusLeaving } from './focus/succession.js';
import { arrange } from './move/order.js';
import { coalesceParent, fallback, standingIn } from './move/settle.js';
import { observeTransit } from './move/transit.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  REHOME_NESTED_BINDINGS,
} from './options.js';
import { departFrom } from './participants.js';
import { rehomeKeepsTarget } from './reads.js';
import { linkChanges, markDirty, markGlobalsDirty, markRegistered } from './transaction.js';
import {
  removeNode,
  writeFocusedId,
  writeNode,
  writeRoots,
  writeSubscription,
  writeTurn,
} from './write.js';

interface PendingArrival {
  parentId: NodeId;
  keepsSelection: () => boolean;
}

const pendingArrival = new WeakMap<LifecycleCap, PendingArrival>();

function rememberArrival(c: StoreCore, lifecycle: LifecycleCap, arrival?: PendingArrival): void {
  const previous = pendingArrival.get(lifecycle);
  c.journal.note(pendingArrival, lifecycle, () => {
    if (previous === undefined) pendingArrival.delete(lifecycle);
    else pendingArrival.set(lifecycle, previous);
  });
  if (arrival === undefined) pendingArrival.delete(lifecycle);
  else pendingArrival.set(lifecycle, arrival);
}

export function registerNode(c: StoreCore, node: Node, activate = true): void {
  if (node.membership && 'pinned' in node.membership.placement) {
    throw new InvariantViolationError(
      'pinned-reserved',
      `registerNode cannot write 'pinned' directly on ${node.id}; use setPinned`,
      { id: node.id },
    );
  }
  registerSnapshotNode(c, node, activate);
}

/** `registerNode` for a snapshot's hydrate, which may carry `pinned`: kept when the parent allows pinning. */
export function registerSnapshotNode(c: StoreCore, input: Node, activate = true): void {
  let node = input;
  if (c.nodes.has(node.id)) {
    throw new DuplicateNodeError(node.id);
  }
  if (node.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'register-destroyed',
      `cannot register destroyed node ${node.id}`,
      {
        id: node.id,
      },
    );
  }
  const { id, lifecycle, focus } = node;
  const transit = node.membership?.transit;
  assertMachineOwner(lifecycle, c.machineOwner, id);
  if (focus) assertMachineOwner(focus, c.machineOwner, id);
  if (transit) assertMachineOwner(transit, c.machineOwner, id);
  if (node.membership) {
    const parent = c.nodes.get(node.membership.parentId);
    if (!parent) throw new NodeNotFoundError(node.membership.parentId);
    assertParentStays(c, parent.id, id);
    if (parent.lifecycle.state === 'destroyed') {
      throw new InvariantViolationError(
        'register-destroyed-parent',
        `cannot register node ${node.id} under destroyed parent ${parent.id}`,
        { id: node.id, parentId: parent.id },
      );
    }
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `parent ${node.membership.parentId} has no container capability`,
        { parentId: node.membership.parentId, childId: node.id },
      );
    }
    if ('pinned' in node.membership.placement) {
      const { pinned, ...rest } = node.membership.placement;
      const placement =
        parent.container.allowsPinning && pinned === true ? { ...rest, pinned } : rest;
      node = { ...node, membership: { ...node.membership, placement } };
    }
    writeNode(c, node.id, node);
    arrange(c, parent.id, { append: node.id });
  } else {
    writeNode(c, node.id, node);
    writeRoots(c, [...c.rootIds, node.id]);
  }
  if (node.container) markPopulating(c, node.id);
  writeSubscription(c, id, () => {
    const attached = [
      observeLifecycle(c, id, lifecycle),
      ownMachine(lifecycle, c.machineOwner, id),
    ];
    if (focus) attached.push(observeFocus(c, id, focus), ownMachine(focus, c.machineOwner, id));
    if (transit)
      attached.push(observeTransit(c, id, transit), ownMachine(transit, c.machineOwner, id));
    return () => {
      for (const off of attached) off();
    };
  });
  markRegistered(c, id, node.membership?.parentId);
  c.store.events.emit('node.registered', { id });
  if (activate && node.membership) {
    const { parentId } = node.membership;
    selectArrival(c, parentId, id, 'registered', false, () => {
      rememberArrival(c, lifecycle, {
        parentId,
        keepsSelection: captureArrivalSelection(c, parentId),
      });
    });
  }
  if (focus?.state === 'focused') adoptFocus(c, id, focus);
  trace('store', `register: ${node.id} (kind=${node.kind})`);
}

/** Keep the store in step with a node's lifecycle, whoever sends the event. */
function observeLifecycle(c: StoreCore, id: NodeId, lifecycle: LifecycleCap): () => void {
  return observeTransitions(lifecycle, (to, from) => {
    const live = c.nodes.get(id);
    if (live?.lifecycle !== lifecycle) return;
    writeNode(c, id, { ...live });
    markDirty(c, id, { machine: { name: 'lifecycle', machine: lifecycle, from } });
    if (to === 'destroyed') writeTurn(c, id, undefined);
    const parentId = live.membership?.parentId;
    const siblings =
      parentId === undefined ? undefined : c.nodes.get(parentId)?.container?.childOrder;
    const leaves =
      (to === 'hidden' || to === 'destroyed') &&
      // Its own removal chooses what is shown and focused next.
      !c.focusDepartures.some(({ departing }) => departing === id);
    const parent = parentId === undefined ? undefined : c.nodes.get(parentId);
    const standing =
      leaves && parent && standingIn(c.store.truth, parent, live, from === 'visible');
    const depart = () => {
      if (to === 'destroyed') departFrom(c, parentId, id);
    };
    emitAround(c.store.events, depart, 'node.transitioned', { id, machine: 'lifecycle', from, to });
    const pending = pendingArrival.get(lifecycle);
    if (pending !== undefined && (to === 'visible' || to === 'destroyed')) {
      rememberArrival(c, lifecycle);
      if (to === 'visible' && pending.parentId === parentId && pending.keepsSelection()) {
        selectArrival(c, pending.parentId, id, 'registered');
      }
    }
    if (!leaves) return;
    // What the depart hook registered under this ID has not left.
    if (c.nodes.has(id) && !isSameRecord(c, id, lifecycle)) return;
    if (parentId !== undefined && siblings && standing) {
      const reason = to === 'hidden' ? 'hidden' : 'unregistered';
      fallback(c, parentId, new Map([[id, standing]]), siblings, reason);
    }
    succeedFocusLeaving(c, id, to);
  });
}

export function unregisterNode(c: StoreCore, id: NodeId, opts?: BindingRehomeOptions): void {
  const node = requireNode(c, id);
  const rehome = opts?.rehome;
  const remove = rehome === undefined ? undefined : opts?.[DESTROY_BEFORE_REHOME];
  const removed = new Set(remove);
  const kids =
    rehome === undefined
      ? []
      : (node.container?.childOrder ?? []).filter(
          (kid) => !removed.has(kid) && c.nodes.get(kid)?.lifecycle.state !== 'destroyed',
        );
  if (rehome !== undefined) assertRehome(c, id, rehome, kids, opts);
  // Rehomed branches leave before the cascade. The root and the branches
  // that stay still need their destroy locks checked.
  assertUnlocked(c, id, 'destroy', 'unregisterNode', opts);
  if (opts?.force !== true) {
    const leaving = new Set(kids);
    const remaining =
      rehome === undefined
        ? [id]
        : (node.container?.childOrder ?? []).filter((child) => !leaving.has(child));
    for (const doomed of remaining) {
      const blocker = destroyBlockedBy(c.store.truth, doomed);
      if (blocker !== null) throw new LockedError(blocker, 'destroy', 'unregisterNode');
    }
  }
  const wasIn = node.membership?.parentId;
  const parentLifecycle = wasIn === undefined ? undefined : c.nodes.get(wasIn)?.lifecycle;
  const doomed = (remove ?? []).flatMap((child) => c.nodes.get(child) ?? []);
  c.store.transact(() => {
    const nested = opts?.[REHOME_NESTED_BINDINGS];
    if (nested?.size) {
      const moveOptions: GroupReplacementMoveOptions = {
        ...opts,
        [KEEP_REPLACED_SLOT_PARENT]: new Set(nested.keys()),
      };
      // Descendants are supplied innermost first, before the outer cascade
      // destroys their bindings. The source groups still belong to that cascade.
      for (const [source, { to, owned }] of nested) {
        const from = c.nodes.get(source)?.container;
        const destination = c.nodes.get(to);
        if (
          !from ||
          !isDescendantOf(c, source, id) ||
          !destination?.container ||
          destination.lifecycle.state === 'destroyed' ||
          to === source ||
          isDescendantOf(c, to, source) ||
          !rehomeKeepsTarget(c.nodes, id, to, rehome, removed, nested)
        )
          continue;
        const children = from.childOrder.filter(
          (child) => !owned.has(child) && c.nodes.get(child)?.lifecycle.state !== 'destroyed',
        );
        if (children.length > 0) c.store.moveNodes(children, to, undefined, moveOptions);
      }
    }
    // Remove bindings that are unmounting before the remaining panes move.
    // A separate public unregister here could auto-unsplit their parent,
    // lifting a survivor into the wrong container before the rehome.
    for (const { id: child, lifecycle } of doomed) {
      if (isSameRecord(c, child, lifecycle) && isDescendantOf(c, child, id))
        unregisterNodeInner(c, child, requireNode(c, child));
    }
    if (rehome !== undefined && kids.length > 0) {
      c.store.moveNodes(kids, rehome, undefined, opts);
      trace('store', `rehome: ${kids.length} children of ${id} → ${rehome}`);
    }
    // Rehoming can empty an `autoPrune` node, which settle has then already removed.
    const live = c.nodes.get(id);
    if (live && isSameRecord(c, id, node.lifecycle)) unregisterNodeInner(c, id, live);
    else trace('store', `unregister: ${id} already pruned after rehome`);
    if (wasIn !== undefined && isSameRecord(c, wasIn, parentLifecycle)) {
      const defer = opts?.[DEFER_PARENT_COALESCENCE];
      if (defer) {
        const parent = c.nodes.get(wasIn);
        const order = parent?.container?.childOrder;
        if (!order || order.length > 1) return;
        const survivor = order[0];
        const survivorLifecycle =
          survivor === undefined ? undefined : c.nodes.get(survivor)?.lifecycle;
        defer(() =>
          c.store.transact(() => {
            const live = c.nodes.get(wasIn);
            const current = live?.container?.childOrder;
            if (
              live?.lifecycle === parent?.lifecycle &&
              current?.length === order.length &&
              current[0] === survivor &&
              (survivor === undefined || c.nodes.get(survivor)?.lifecycle === survivorLifecycle)
            ) {
              coalesceParent(c, wasIn);
            }
          }, 'coalesceParent'),
        );
      } else coalesceParent(c, wasIn);
    }
  }, 'unregisterNode');
}

/** Register and show a wrapper before its panes move in. Returns how to select it once they have. */
export function registerVisibleWrapper(c: StoreCore, wrapper: Node): () => void {
  const { id, membership } = wrapper;
  const parentId = membership?.parentId;
  const keepsSelection = parentId === undefined ? undefined : captureArrivalSelection(c, parentId);
  registerNode(c, wrapper, false);
  c.store.showNode(id);
  // A wrapper becomes eligible for selection once it is full.
  return () => {
    if (parentId !== undefined && keepsSelection?.()) selectArrival(c, parentId, id, 'registered');
  };
}

export function showNode(c: StoreCore, id: NodeId): void {
  const node = requireNode(c, id);
  const prev = node.lifecycle.state;
  if (prev === 'visible') return;
  if (!node.lifecycle.send('show')) {
    throw new InvariantViolationError('illegal-transition', `cannot show node ${id} from ${prev}`, {
      id,
      from: prev,
    });
  }
}

export function hideNode(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const node = requireNode(c, id);
  const prev = node.lifecycle.state;
  if (prev !== 'visible') return;
  assertUnlocked(c, id, 'hide', 'hideNode', opts);
  if (!node.lifecycle.send('hide')) {
    throw new InvariantViolationError('illegal-transition', `cannot hide node ${id} from ${prev}`, {
      id,
      from: prev,
    });
  }
}

/** Everything `moveNodes` would refuse, named as `unregisterNode`'s own refusal. */
function assertRehome(
  c: StoreCore,
  id: NodeId,
  target: NodeId,
  kids: readonly NodeId[],
  opts?: MutateOptions,
): void {
  const to = requireNode(c, target);
  if (target === id || isDescendantOf(c, target, id)) throw new CycleError(id, target);
  if (!to.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `rehome target ${target} has no container capability`,
      { newParentId: target, id },
    );
  }
  if (to.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'rehome-destroyed-parent',
      `cannot rehome children of ${id} under destroyed parent ${target}`,
      { newParentId: target, id },
    );
  }
  if (kids.length === 0) return;
  assertUnlocked(c, target, 'accept', 'unregisterNode', opts);
  assertUnlocked(c, id, 'dragOut', 'unregisterNode', opts);
  for (const kid of kids) assertUnlocked(c, kid, 'move', 'unregisterNode', opts);
}

function unregisterNodeInner(c: StoreCore, id: NodeId, node: Node): void {
  c.focusDepartures.push({ departing: id, removeSlot: true });
  try {
    unregisterSubtree(c, id, node);
  } finally {
    c.focusDepartures.pop();
  }
}

function unregisterSubtree(c: StoreCore, id: NodeId, node: Node): void {
  const parentId = node.membership?.parentId;
  if (parentId !== undefined) {
    const parent = requireNode(c, parentId);
    const departed = new Map([[id, standingIn(c.store.truth, parent, node)]]);
    fallback(c, parentId, departed, parent.container?.childOrder ?? [], 'unregistered');
  }
  // Empty ancestors can still occupy visible slots until the removal coalesces.
  const coalescing = c.coalescing.has(id) || (parentId !== undefined && c.coalescing.has(parentId));
  const scope = coalescing ? id : focusDepartureScope(c.store.truth, id);
  succeedFocusLeaving(c, scope, 'destroyed', true);
  const live = c.nodes.get(id);
  if (!live || !isSameRecord(c, id, node.lifecycle)) return;
  const descendants = collectDescendants(c, live.container?.childOrder ?? []);
  const descendantIds: NodeId[] = [];
  for (const child of descendants) {
    const formerParent = c.nodes.get(child.id)?.membership?.parentId;
    if (!isDescendantOf(c, child.id, id) || !detachAndRemove(c, child)) continue;
    descendantIds.push(child.id);
    emitUnregistered(c.store.events, child.id, formerParent);
  }
  if (descendantIds.length > 0) {
    c.store.events.emit('node.cascadeDestroyed', { parentId: id, descendantIds });
    trace('store', `destroy cascade: ${id} → ${descendantIds.length} descendants`);
  }

  if (detachAndRemove(c, node)) {
    emitUnregistered(c.store.events, id, parentId);
    trace('store', `unregister: ${id}`);
  }
}

function collectDescendants(c: StoreCore, children: readonly NodeId[]): Node[] {
  const pending = [...children];
  const descendants: Node[] = [];
  while (pending.length > 0) {
    const id = pending.pop()!;
    const child = c.nodes.get(id);
    if (!child) continue;
    descendants.push(child);
    for (const nestedId of child.container?.childOrder ?? []) pending.push(nestedId);
  }
  // Reverse right-to-left preorder to detach children before their parents.
  return descendants.reverse();
}

/** End a node's lifecycle and remove just that record. */
function detachAndRemove(c: StoreCore, expected: Node): boolean {
  const { id } = expected;
  const node = c.nodes.get(id);
  if (!node || !isSameRecord(c, id, expected.lifecycle)) return false;
  const { membership } = node;
  if (membership) {
    arrange(c, membership.parentId, { remove: new Set([id]) });
  } else {
    const idx = c.rootIds.indexOf(id);
    if (idx >= 0) writeRoots(c, [...c.rootIds.slice(0, idx), ...c.rootIds.slice(idx + 1)]);
  }
  if (c.turning.has(id)) {
    writeTurn(c, id, undefined);
    trace('store', `turn: ${id} dropped mid-turn (unregistered)`);
  }
  if (c.focusedId === id) writeFocusedId(c, null);
  node.lifecycle.send('destroy');
  // A departure hook may unregister this record and register another with its ID.
  if (!isSameRecord(c, id, node.lifecycle)) return false;
  removeNode(c, id);
  markDirty(c, id, { bypass: true });
  if (membership) linkChanges(c, [id, membership.parentId]);
  markGlobalsDirty(c);
  forgetFocus(c, membership?.parentId, id);
  if (node.focus?.state === 'focused') {
    const focus = node.focus;
    if (focus.send('blur')) {
      c.store.events.emit('node.transitioned', {
        id,
        machine: 'focus',
        from: 'focused',
        to: 'blurred',
      });
    }
  }
  // Last, so the blur above still belongs to the operation.
  writeSubscription(c, id, undefined);
  return true;
}
