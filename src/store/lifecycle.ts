import { projectDeparture } from '../drop-departure.js';
import {
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { observeTransitions, ownMachine } from '../fsm.js';
import { destroyBlockedBy } from '../lock.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { trace } from '../trace.js';
import {
  captureArrivalSelection,
  markPopulating,
  stageArrival,
  stageRegistrationArrival,
} from './container.js';
import {
  assertStructuralChange,
  assertUnlocked,
  holdPublication,
  isDescendantOf,
  requireNode,
  runStoreCallback,
  type StoreCore,
} from './core.js';
import { emitAround } from './events.js';
import { adoptFocus, observeFocus, withFocusNotifications } from './focus/focus.js';
import { forgetFocus, succeedFocusLeaving } from './focus/succession.js';
import { stageChildOrder } from './move/order.js';
import { clampPins, coalesceParent, fallback } from './move/settle.js';
import { isUnavailableMoveTarget, observeTransit } from './move/transit.js';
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
import {
  linkChanges,
  markGlobalsDirty,
  scheduleNotify,
  stageDirty,
  stageRegistration,
} from './transaction.js';
import {
  noteMachine,
  removeNode,
  writeFocusedId,
  writeNode,
  writeRoots,
  writeSubscription,
  writeTurn,
} from './write.js';

const visibleLifecycleDepartures = new WeakMap<LifecycleCap, NodeId | undefined>();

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
  assertStructuralChange(c, 'registerNode');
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
  if (node.membership) {
    const parent = c.nodes.get(node.membership.parentId);
    if (!parent) throw new NodeNotFoundError(node.membership.parentId);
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
        parent.container.allowsPinning && (typeof pinned === 'number' || pinned === true)
          ? { ...rest, pinned: parent.container.childOrder.length }
          : rest;
      node = { ...node, membership: { ...node.membership, placement } };
    }
    writeNode(c, node.id, node);
    writeNode(c, parent.id, {
      ...parent,
      container: { ...parent.container, childOrder: [...parent.container.childOrder, node.id] },
    });
  } else {
    writeNode(c, node.id, node);
    writeRoots(c, [...c.rootIds, node.id]);
  }
  if (node.container) markPopulating(c, node.id);
  const { id, lifecycle, focus } = node;
  const observeLifecycle = () =>
    observeTransitions(lifecycle, (to, from) => {
      noteMachine(c, lifecycle, from);
      const live = c.nodes.get(id);
      if (live?.lifecycle !== lifecycle) return;
      writeNode(c, id, { ...live });
      const reportPending = stageDirty(c, id, {
        machine: { name: 'lifecycle', machine: lifecycle, from },
      });
      if (to === 'destroyed') writeTurn(c, id, undefined);
      const parentId = live.membership?.parentId;
      const oldParent =
        (to === 'hidden' || to === 'destroyed') && parentId !== undefined
          ? c.nodes.get(parentId)
          : undefined;
      const trackDeparture = oldParent?.container && from === 'visible';
      if (trackDeparture) visibleLifecycleDepartures.set(lifecycle, parentId);
      try {
        const depart = () => {
          if (to === 'destroyed') departFrom(c, c.nodes.get(id)?.membership?.parentId, id);
        };
        emitAround(c.store.events, depart, 'node.transitioned', {
          id,
          machine: 'lifecycle',
          from,
          to,
        });
      } finally {
        if (trackDeparture) visibleLifecycleDepartures.delete(lifecycle);
      }
      const current = c.nodes.get(id);
      if (
        (to === 'hidden' || to === 'destroyed') &&
        current?.lifecycle === lifecycle &&
        lifecycle.state === to &&
        !c.focusDepartures.some(({ departing }) => departing === id)
      ) {
        if (oldParent?.container && c.nodes.get(oldParent.id)?.lifecycle === oldParent.lifecycle) {
          fallback(
            c,
            oldParent.id,
            id,
            oldParent.container.childOrder,
            to === 'hidden' ? 'hidden' : 'unregistered',
            from === 'visible',
          );
        }
        if (c.nodes.get(id)?.lifecycle === lifecycle && lifecycle.state === to) {
          succeedFocusLeaving(c, id, to);
        }
      }
      reportPending();
      scheduleNotify(c);
    });
  const transit = node.membership?.transit;
  writeSubscription(c, id, () => {
    const attached = [observeLifecycle(), ownMachine(lifecycle, c.machineOwner)];
    if (focus) attached.push(observeFocus(c, id, focus), ownMachine(focus, c.machineOwner));
    if (transit) attached.push(observeTransit(c, id, transit), ownMachine(transit, c.machineOwner));
    return () => {
      for (const off of attached) off();
    };
  });
  const reportPending = stageRegistration(c, id, node.membership?.parentId);
  const announceRegistration = () => {
    const registered = c.nodes.get(id);
    if (registered?.lifecycle !== lifecycle) return;
    const parentId = registered.membership?.parentId;
    const reportArrival =
      activate && parentId !== undefined ? stageRegistrationArrival(c, parentId, id) : undefined;
    c.store.events.emit('node.registered', { id });
    reportArrival?.();
  };
  if (focus?.state === 'focused') {
    withFocusNotifications(c, () => {
      adoptFocus(c, id, focus);
      announceRegistration();
    });
  } else announceRegistration();
  reportPending();
  trace('store', `register: ${node.id} (kind=${node.kind})`);
  scheduleNotify(c);
}

export function unregisterNode(c: StoreCore, id: NodeId, opts?: BindingRehomeOptions): void {
  const node = requireNode(c, id);
  const rehome = opts?.rehome;
  const remove = rehome === undefined ? undefined : opts?.[DESTROY_BEFORE_REHOME];
  const removed = new Set(remove);
  const kids =
    rehome === undefined
      ? []
      : (node.container?.childOrder ?? []).filter((kid) => !removed.has(kid));
  if (rehome !== undefined) assertRehome(c, id, rehome, kids, opts);
  // Rehomed children leave before the cascade, so only the node itself can block.
  const assertDestroyAllowed = () => {
    assertUnlocked(c, id, 'destroy', 'unregisterNode', opts);
    if (opts?.force !== true && rehome === undefined) {
      const blocker = destroyBlockedBy(c.store, id);
      if (blocker !== null) throw new LockedError(blocker, 'destroy', 'unregisterNode');
    }
  };
  assertDestroyAllowed();
  const wasIn = node.membership?.parentId;
  c.store.transact(() => {
    assertDestroyAllowed();
    if (rehome !== undefined) assertRehome(c, id, rehome, kids, opts);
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
          !rehomeKeepsTarget(c.nodes, id, to, rehome, removed)
        )
          continue;
        const children = from.childOrder.filter((child) => !owned.has(child));
        if (children.length > 0) rehomeForRemoval(c, source, to, children, moveOptions);
      }
    }
    // Remove bindings that are unmounting before the remaining panes move.
    // A separate public unregister here could auto-unsplit their parent,
    // lifting a survivor into the wrong container before the rehome.
    for (const child of remove ?? []) {
      const doomed = c.nodes.get(child);
      if (doomed && isDescendantOf(c, child, id)) unregisterNodeInner(c, child, doomed);
    }
    if (rehome !== undefined && kids.length > 0) {
      rehomeForRemoval(c, id, rehome, kids, opts);
    }
    // Rehoming can empty an `autoPrune` node, which settle has then already removed.
    const live = c.nodes.get(id);
    if (live) unregisterNodeInner(c, id, live);
    else trace('store', `unregister: ${id} already pruned after rehome`);
    if (wasIn !== undefined) {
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

function rehomeForRemoval(
  c: StoreCore,
  source: NodeId,
  target: NodeId,
  children: readonly NodeId[],
  opts: GroupReplacementMoveOptions | undefined,
): void {
  const destination = c.nodes.get(target);
  if (destination?.container && destination.lifecycle.state !== 'destroyed') {
    try {
      c.store.moveNodes(children, target, undefined, opts);
      trace('store', `rehome: ${children.length} children of ${source} → ${target}`);
      return;
    } catch (error) {
      if (!isUnavailableMoveTarget(c, target, error)) throw error;
    }
  }
  trace('store', `rehome: ${target} is no longer available during removal of ${source}`);
}

export function discardProvisionalWrapper(store: StoreCore['store'], id: NodeId): void {
  if (store.getNodeTruth(id)) {
    const cleanup: BindingRehomeOptions = { force: true, [DEFER_PARENT_COALESCENCE]: () => {} };
    store.unregisterNode(id, cleanup);
  }
}

/** Register a replacement before moving its panes, and remove a rejected provisional wrapper. */
export function registerVisibleWrapper(c: StoreCore, wrapper: Node, operation: string): () => void {
  const { id, lifecycle, membership } = wrapper;
  const parentId = membership?.parentId;
  const keepsSelection = parentId === undefined ? undefined : captureArrivalSelection(c, parentId);
  const cleanup = () => {
    const live = c.nodes.get(id);
    if (live?.lifecycle === lifecycle) unregisterNodeInner(c, id, live);
  };
  const reject = (phase: 'registration' | 'show') => {
    cleanup();
    throw new InvariantViolationError(
      'wrap-registration-rejected',
      `${operation}: wrapper ${id} did not survive ${phase}`,
      { id, operation },
    );
  };

  registerNode(c, wrapper, false);
  if (c.nodes.get(id)?.lifecycle !== lifecycle || lifecycle.state === 'destroyed') {
    reject('registration');
  }
  try {
    c.store.showNode(id);
  } catch (error) {
    cleanup();
    throw error;
  }
  if (c.nodes.get(id)?.lifecycle !== lifecycle || lifecycle.state !== 'visible') reject('show');

  // A provisional group becomes eligible for selection once the wrap succeeds.
  return () => {
    if (parentId === undefined || c.nodes.get(id)?.lifecycle !== lifecycle) return;
    if (keepsSelection?.()) stageArrival(c, parentId, id, 'registered')?.();
  };
}

export function showNode(c: StoreCore, id: NodeId): void {
  const node = requireNode(c, id);
  const prev = node.lifecycle.state;
  if (prev === 'visible') return;
  if (!runStoreCallback(c, () => node.lifecycle.send('show'))) {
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
  if (!runStoreCallback(c, () => node.lifecycle.send('hide'))) {
    throw new InvariantViolationError('illegal-transition', `cannot hide node ${id} from ${prev}`, {
      id,
      from: prev,
    });
  }
}

/** Everything `moveNodes` would refuse, checked before the transaction opens,
 *  since it does not roll back. */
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
    holdPublication(c, () => unregisterSubtree(c, id, node));
  } finally {
    c.focusDepartures.pop();
  }
}

function unregisterSubtree(c: StoreCore, id: NodeId, node: Node): void {
  const parentId = node.membership?.parentId;
  if (parentId !== undefined) {
    const siblings = c.nodes.get(parentId)?.container?.childOrder ?? [];
    const wasVisible =
      node.lifecycle.state === 'visible' ||
      visibleLifecycleDepartures.get(node.lifecycle) === parentId;
    fallback(c, parentId, id, siblings, 'unregistered', wasVisible);
  }
  // Empty ancestors can still occupy visible slots until the removal coalesces.
  let scope = id;
  if (!c.coalescing) {
    const { removed } = projectDeparture(c.store, id);
    for (const ancestor of removed) {
      if (ancestor !== id && c.nodes.get(ancestor)?.lock?.destroy) break;
      scope = ancestor;
    }
  }
  succeedFocusLeaving(c, scope, 'destroyed', true);
  const descendantIds: NodeId[] = [];
  if (node.container) {
    collectDescendants(c, id, descendantIds);
  }
  for (const did of descendantIds) {
    detachAndRemove(c, did);
    c.store.events.emit('node.unregistered', { id: did });
  }
  if (descendantIds.length > 0) {
    c.store.events.emit('node.cascadeDestroyed', { parentId: id, descendantIds });
    trace('store', `destroy cascade: ${id} → ${descendantIds.length} descendants`);
  }

  detachAndRemove(c, id);
  c.store.events.emit('node.unregistered', { id });
  trace('store', `unregister: ${id}`);
  scheduleNotify(c);
}

function collectDescendants(c: StoreCore, parentId: NodeId, out: NodeId[]): void {
  const parent = c.nodes.get(parentId);
  if (!parent?.container) return;
  for (const cid of parent.container.childOrder) {
    const child = c.nodes.get(cid);
    if (!child) continue;
    if (child.container) collectDescendants(c, cid, out);
    out.push(cid);
  }
}

/** End a node's lifecycle and remove just that record. */
function detachAndRemove(c: StoreCore, id: NodeId): void {
  const node = c.nodes.get(id);
  if (!node) return;
  const { membership } = node;
  let reportParent: (() => void) | undefined;
  if (membership) {
    const parent = c.nodes.get(membership.parentId);
    if (parent?.container) {
      reportParent = stageChildOrder(
        c,
        parent.id,
        parent.container.childOrder.filter((cid) => cid !== id),
      );
      clampPins(c, parent.id, true);
    }
  } else {
    const idx = c.rootIds.indexOf(id);
    if (idx >= 0) writeRoots(c, [...c.rootIds.slice(0, idx), ...c.rootIds.slice(idx + 1)]);
  }
  if (c.turning.has(id)) {
    writeTurn(c, id, undefined);
    trace('store', `turn: ${id} dropped mid-turn (unregistered)`);
  }
  if (c.focusedId === id) writeFocusedId(c, null);
  // Release observers still read the departing node and its former membership.
  runStoreCallback(c, () => node.lifecycle.send('destroy'));
  removeNode(c, id);
  const reportRemoval = stageDirty(c, id, { bypass: true });
  if (membership) linkChanges(c, [id, membership.parentId]);
  markGlobalsDirty(c);
  forgetFocus(c, membership?.parentId, id);
  if (node.focus?.state === 'focused') {
    const focus = node.focus;
    if (runStoreCallback(c, () => focus.send('blur'))) {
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
  reportParent?.();
  reportRemoval();
}
