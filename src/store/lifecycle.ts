import {
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { accessibleName } from '../focus/name.js';
import { focusDepartureScope, forgetHeadlessMeasurements } from '../focus/strategy-visibility.js';
import { assertMachineOwner, liveMachine, observeTransitions, ownMachine } from '../fsm.js';
import { destroyBlockedBy } from '../lock.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { RESPONSE_LIMIT } from '../response-limit.js';
import { trace } from '../trace.js';
import {
  captureArrivalSelection,
  dropPendingArrival,
  markPopulating,
  selectArrival,
  selectPendingArrival,
} from './container.js';
import {
  assertParentStays,
  assertUnlocked,
  isBeingRemoved,
  isDescendantOf,
  isSameRecord,
  isStillIn,
  type RecordRef,
  recordArrival,
  requireNode,
  type StoreCore,
} from './core.js';
import { emitAround, emitUnregistered } from './events.js';
import { adoptFocus, observeFocus } from './focus/focus.js';
import {
  captureRemovalFocus,
  forgetFocus,
  succeedFocusLeaving,
  withRemovalFocus,
} from './focus/succession.js';
import { arrange } from './move/order.js';
import {
  captureCascadeStandings,
  captureStandings,
  coalesceParent,
  fallback,
  settle,
} from './move/settle.js';
import { observeTransit } from './move/transit.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  REHOME_NESTED_BINDINGS,
  REPLACED_SLOT_TABS,
} from './options.js';
import { captureDeparture, departFrom, departOwed } from './participants.js';
import { rehomeKeepsTarget } from './reads.js';
import {
  linkChanges,
  markDirty,
  markGlobalsDirty,
  markRegistered,
  whenTransactionSettles,
} from './transaction.js';
import {
  removeNode,
  removeRoot,
  writeFocusedId,
  writeNode,
  writeRoots,
  writeSubscription,
  writeTurn,
} from './write.js';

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

/** `node` with its live machines. A record read from a throttled store holds views of them, whose
 *  state stays what was published. */
function withLiveMachines(node: Node): Node {
  const { focus, membership } = node;
  const lifecycle = liveMachine(node.lifecycle);
  const liveFocus = focus && liveMachine(focus);
  const transit = membership && liveMachine(membership.transit);
  if (lifecycle === node.lifecycle && liveFocus === focus && transit === membership?.transit)
    return node;
  return {
    ...node,
    lifecycle,
    ...(liveFocus ? { focus: liveFocus } : {}),
    ...(membership && transit ? { membership: { ...membership, transit } } : {}),
  };
}

/** `registerNode` for a snapshot's hydrate, which may carry `pinned`: kept when the parent allows pinning. */
export function registerSnapshotNode(
  c: StoreCore,
  input: Node,
  activate = true,
  deferOrder = false,
): void {
  let node = withLiveMachines(input);
  if (node.container) {
    const { childOrder, lastFocusedId, recentIds, ...container } = node.container;
    if (childOrder.length || lastFocusedId !== undefined || recentIds !== undefined)
      node = { ...node, container: { ...container, childOrder: [] } };
  }
  if (node.membership) departOwed(c, node.membership.parentId, node.id, true);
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
  if (transit) recordArrival(c, lifecycle);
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
    if (!deferOrder) arrange(c, parent.id, { append: node.id });
  } else {
    writeNode(c, node.id, node);
    if (!deferOrder) writeRoots(c, [...c.rootIds, node.id]);
  }
  if (node.container) markPopulating(c, node.id);
  writeSubscription(c, id, (isCurrent) => {
    const attached = [
      observeLifecycle(c, id, lifecycle, isCurrent),
      ownMachine(lifecycle, c.machineOwner, id),
    ];
    if (focus)
      attached.push(observeFocus(c, id, focus, isCurrent), ownMachine(focus, c.machineOwner, id));
    if (transit)
      attached.push(
        observeTransit(c, id, transit, isCurrent),
        ownMachine(transit, c.machineOwner, id),
      );
    return () => {
      for (const off of attached) off();
    };
  });
  markRegistered(c, id, node.membership?.parentId);
  c.store.events.emit('node.registered', { id });
  if (activate && node.membership) {
    selectArrival(c, node.membership.parentId, id, 'registered');
  }
  if (focus?.state === 'focused') adoptFocus(c, id, focus);
  trace('store', `register: ${node.id} (kind=${node.kind})`);
}

export interface DepartureStanding {
  readonly parent: RecordRef;
  readonly siblings: readonly NodeId[];
  readonly standings: ReturnType<typeof captureStandings>;
}

interface DepartureRecord {
  readonly parent: Node;
  readonly tabs: DepartureStanding | undefined;
  readonly layouts: ReturnType<typeof captureDeparture>;
}

const departureRecords = new WeakMap<LifecycleCap, DepartureRecord>();
const detaching = new WeakSet<LifecycleCap>();

export function captureRemovalTabs(
  c: StoreCore,
  parent: Node,
  node: Node,
): DepartureStanding | undefined {
  const standings = captureCascadeStandings(c.store.truth, parent, node);
  return standings && { parent, siblings: parent.container!.childOrder, standings };
}

function readDeparture(
  c: StoreCore,
  node: Node,
  replacedSlotTabs?: DepartureStanding,
  captureLayouts = true,
): DepartureRecord | undefined {
  const parent = node.membership && c.nodes.get(node.membership.parentId);
  if (!parent?.container) return undefined;
  return {
    parent,
    tabs:
      replacedSlotTabs && isSameRecord(c, parent.id, replacedSlotTabs.parent.lifecycle)
        ? replacedSlotTabs
        : captureRemovalTabs(c, parent, node),
    layouts: captureLayouts ? captureDeparture(c, parent.id) : undefined,
  };
}

/** Capture the displayed tab before a lifecycle transition removes a child from layout. */
export function withLifecycleDeparture(
  c: StoreCore,
  id: NodeId,
  machine: object,
  advance: () => void,
  captureLayouts: boolean,
): void {
  const node = c.nodes.get(id);
  if (!node || node.lifecycle !== machine || departureRecords.has(node.lifecycle)) {
    advance();
    return;
  }
  const departure = readDeparture(c, node, undefined, captureLayouts);
  if (departure) departureRecords.set(node.lifecycle, departure);
  try {
    advance();
  } finally {
    departureRecords.delete(node.lifecycle);
  }
}

/** Keep the store in step with a node's lifecycle, whoever sends the event. */
function observeLifecycle(
  c: StoreCore,
  id: NodeId,
  lifecycle: LifecycleCap,
  isCurrent: () => boolean,
): () => void {
  return observeTransitions(lifecycle, (to, from, _event, announce) => {
    if (!isCurrent()) return;
    const live = c.nodes.get(id);
    if (live?.lifecycle !== lifecycle) return;
    writeNode(c, id, { ...live });
    markDirty(c, id, { machine: { name: 'lifecycle', machine: lifecycle, from } });
    if (to === 'destroyed') {
      writeTurn(c, id, undefined);
      dropPendingArrival(c, lifecycle);
    }
    const parentId = live.membership?.parentId;
    const record = departureRecords.get(lifecycle);
    const parent = record?.parent ?? (parentId === undefined ? undefined : c.nodes.get(parentId));
    const siblings = record?.tabs?.siblings ?? parent?.container?.childOrder;
    const leaves =
      (to === 'hidden' || to === 'destroyed') &&
      // Its own removal chooses what is shown and focused next.
      !detaching.has(lifecycle) &&
      !c.focusDepartures.some((pending) => pending.lifecycle === lifecycle);
    const departure =
      leaves &&
      parent &&
      (record
        ? record.tabs?.standings
        : captureStandings(c.store.truth, parent, [live], () => from === 'visible'));
    const depart = () => {
      announce();
      if (to === 'destroyed') departFrom(c, parentId, id, record?.layouts);
    };
    emitAround(c.store.events, depart, 'node.transitioned', { id, machine: 'lifecycle', from, to });
    if (to === 'visible') selectPendingArrival(c, id, lifecycle);
    if (!leaves) return;
    // What the depart hook registered under this ID has not left.
    if (c.nodes.has(id) && !isSameRecord(c, id, lifecycle)) return;
    if (parent && siblings && departure) {
      const reason = to === 'hidden' ? 'hidden' : 'unregistered';
      fallback(c, parent, departure, siblings, reason);
    }
    succeedFocusLeaving(c, id, to);
  });
}

/** Remove every root, including roots that a departure hook adds during teardown. */
export function unregisterRoots(c: StoreCore): void {
  const enclosing = c.rootRemovalBatch;
  c.rootRemovalBatch ??= { pending: new Set() };
  try {
    let passes = 0;
    for (let ids = c.rootIds; ids.length > 0; ids = c.rootIds) {
      if (passes++ > RESPONSE_LIMIT) {
        throw new InvariantViolationError(
          'event-loop',
          `root removal hooks keep replacing roots: ${ids.join(', ')}`,
          { ids },
        );
      }
      const roots = ids.flatMap((id) => c.nodes.get(id) ?? []);
      for (const root of roots) {
        if (isStillIn(c, root, undefined)) c.store.unregisterNode(root.id);
      }
    }
  } finally {
    c.rootRemovalBatch = enclosing;
  }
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
  const assertDestroyable = (branch: NodeId) => {
    if (opts?.force === true) return;
    const blocker = destroyBlockedBy(c.store.truth, branch);
    if (blocker !== null) throw new LockedError(blocker, 'destroy', 'unregisterNode');
  };
  const leaving = new Set(kids);
  const remaining =
    rehome === undefined
      ? [id]
      : (node.container?.childOrder ?? []).filter((child) => !leaving.has(child));
  remaining.forEach(assertDestroyable);
  const doomed = (remove ?? []).flatMap((child) => c.nodes.get(child) ?? []);
  const removeBranch = () => {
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
      if (!isSameRecord(c, child, lifecycle) || !isDescendantOf(c, child, id)) continue;
      assertDestroyable(child);
      unregisterNodeInner(c, child, requireNode(c, child), opts);
    }
    if (rehome !== undefined) {
      const moved = new Set<LifecycleCap>();
      const keepSource: GroupReplacementMoveOptions = {
        ...opts,
        [KEEP_REPLACED_SLOT_PARENT]: new Set([id]),
      };
      for (let pass = 0; isSameRecord(c, id, node.lifecycle); pass++) {
        const current = requireNode(c, id);
        const staying = (current.container?.childOrder ?? []).flatMap((child) => {
          const record = c.nodes.get(child);
          return record && record.lifecycle.state !== 'destroyed' ? [record] : [];
        });
        const children = staying.map((child) => child.id);
        assertRehome(c, id, rehome, children, opts);
        if (staying.length === 0) break;
        if (pass > RESPONSE_LIMIT || staying.some((child) => moved.has(child.lifecycle))) {
          throw new InvariantViolationError(
            'rehome-not-empty',
            `rehome hooks keep adding children to ${id}`,
            { id, rehome },
          );
        }
        for (const child of staying) moved.add(child.lifecycle);
        c.store.moveNodes(children, rehome, undefined, keepSource);
        trace('store', `rehome: ${children.length} children of ${id} → ${rehome}`);
      }
    }
    // A strategy hook can remove the source, or register another under its ID.
    const live = c.nodes.get(id);
    if (!live || !isSameRecord(c, id, node.lifecycle)) {
      trace('store', `unregister: ${id} already removed during the rehome`);
      return;
    }
    if (rehome !== undefined) assertDestroyable(id);
    // Where it was when it went: a hook can have moved it since the call began.
    const wasIn = unregisterNodeInner(c, id, live, opts)?.parent;
    if (!wasIn || !isSameRecord(c, wasIn.id, wasIn.lifecycle)) return;
    const defer = opts?.[DEFER_PARENT_COALESCENCE];
    if (!defer) {
      coalesceParent(c, wasIn.id, { departed: node.lifecycle });
      return;
    }
    const order = c.nodes.get(wasIn.id)?.container?.childOrder;
    if (!order || order.length > 1) return;
    const survivor = order[0];
    const survivorLifecycle = survivor === undefined ? undefined : c.nodes.get(survivor)?.lifecycle;
    whenTransactionSettles(c.store, (stood) => {
      if (!stood) return;
      defer(() =>
        c.store.transact(() => {
          const current = c.nodes.get(wasIn.id)?.container?.childOrder;
          if (
            isSameRecord(c, wasIn.id, wasIn.lifecycle) &&
            current?.length === order.length &&
            current[0] === survivor &&
            (survivor === undefined || c.nodes.get(survivor)?.lifecycle === survivorLifecycle)
          ) {
            coalesceParent(c, wasIn.id);
          }
        }, 'coalesceParent'),
      );
    });
    const parent = c.nodes.get(wasIn.id);
    const grandparent = parent?.membership && c.nodes.get(parent.membership.parentId);
    if (
      order.length === 0 &&
      parent?.container?.autoPrune &&
      !parent.lock?.destroy &&
      grandparent &&
      !grandparent.lock?.arrange &&
      !c.coalescing.has(parent.lifecycle)
    ) {
      const departing = focusDepartureScope(c.store.truth, parent.id);
      return { departing, lifecycle: requireNode(c, departing).lifecycle, removeSlot: true };
    }
  };
  c.store.transact(() => withRemovalFocus(c, removeBranch), 'unregisterNode');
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
    if (parentId !== undefined && keepsSelection?.())
      selectArrival(c, parentId, id, 'registered', false, keepsSelection);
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

function assertRehomeTopology(c: StoreCore, id: NodeId, target: NodeId): void {
  if (target === id || isDescendantOf(c, target, id)) throw new CycleError(id, target);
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
  assertRehomeTopology(c, id, target);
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

/** A record's removal, and the parent it was in when it went. */
interface Removal {
  parent: RecordRef | undefined;
  departure?: DepartureStanding;
}

function unregisterNodeInner(
  c: StoreCore,
  id: NodeId,
  node: Node,
  opts?: BindingRehomeOptions,
): Removal | undefined {
  c.focusDepartures.push({ departing: id, removeSlot: true, lifecycle: node.lifecycle });
  try {
    return unregisterSubtree(c, id, node, opts);
  } finally {
    c.focusDepartures.pop();
  }
}

function unregisterSubtree(
  c: StoreCore,
  id: NodeId,
  node: Node,
  opts?: BindingRehomeOptions,
): Removal | undefined {
  const tabLosses: DepartureStanding[] = [];
  const stackLosses = new Map<LifecycleCap, DepartureStanding['standings']>();
  const settledParents = new Map<LifecycleCap, RecordRef>();
  const fallbackAfter = ({ parent, siblings, standings }: DepartureStanding) => {
    fallback(c, parent, standings, siblings, 'unregistered');
  };
  const focused = c.focusedId === null ? undefined : c.nodes.get(c.focusedId);
  const name =
    focused && (focused.id === id || isDescendantOf(c, focused.id, id))
      ? accessibleName(c.store.truth, focused.id)
      : undefined;
  const detach = (record: Node) => {
    const current = c.nodes.get(record.id);
    if (current && c.focusedId === record.id)
      captureRemovalFocus(
        c,
        current,
        'destroyed',
        current.lifecycle === focused?.lifecycle ? name : undefined,
      );
    return detachAndRemove(c, record, record === node ? opts?.[REPLACED_SLOT_TABS] : undefined);
  };
  const descendants = collectDescendants(c, node.container?.childOrder ?? []);
  const descendantIds: NodeId[] = [];
  // Until something besides these removals changes the tree, every one collected is still below `id`.
  let settled = c.nodes.structureVersion;
  for (const child of descendants) {
    // The departure hook of one already gone can have moved this one out, or locked it.
    if (!isSameRecord(c, child.id, child.lifecycle)) continue;
    if (c.nodes.structureVersion !== settled && !isDescendantOf(c, child.id, id)) continue;
    assertUnlocked(c, child.id, 'destroy', 'unregisterNode', opts);
    const removal = detach(child);
    if (!removal) continue;
    settled += 1;
    descendantIds.push(child.id);
    if (removal.departure) {
      const loss = removal.departure;
      const prior = stackLosses.get(loss.parent.lifecycle);
      const captured =
        prior && prior.selection === loss.standings.selection ? prior : loss.standings;
      stackLosses.set(loss.parent.lifecycle, captured);
      tabLosses.push({ ...loss, standings: { ...loss.standings, from: captured.from } });
    }
    if (removal.parent) settledParents.set(removal.parent.lifecycle, removal.parent);
    emitUnregistered(c.store.events, child.id, removal.parent?.id);
  }
  if (descendantIds.length > 0) {
    c.store.events.emit('node.cascadeDestroyed', { parentId: id, descendantIds });
    trace('store', `destroy cascade: ${id} → ${descendantIds.length} descendants`);
  }

  let removal: Removal | undefined;
  if (isSameRecord(c, id, node.lifecycle)) {
    assertUnlocked(c, id, 'destroy', 'unregisterNode', opts);
    removal = detach(node);
    if (removal) {
      if (removal.departure) fallbackAfter(removal.departure);
      emitUnregistered(c.store.events, id, removal.parent?.id);
      trace('store', `unregister: ${id}`);
    }
  }
  const survives = ({ id, lifecycle }: RecordRef) =>
    isSameRecord(c, id, lifecycle) && !isBeingRemoved(c, id);
  for (const loss of tabLosses) if (survives(loss.parent)) fallbackAfter(loss);
  const rescued = [...settledParents.values()].filter(survives);
  if (rescued.length > 0) settle(c, { removedFrom: rescued, moved: [] });
  return removal;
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

/** End a node's lifecycle and remove just that record. Answers with nothing when it has gone already. */
function detachAndRemove(
  c: StoreCore,
  expected: Node,
  replacedSlotTabs?: DepartureStanding,
): Removal | undefined {
  const { id } = expected;
  const node = c.nodes.get(id);
  if (!node || !isSameRecord(c, id, expected.lifecycle)) return undefined;
  const { membership } = node;
  const departure =
    node.lifecycle.state === 'destroyed' ? undefined : readDeparture(c, node, replacedSlotTabs);
  const parent = departure?.parent ?? (membership && c.nodes.get(membership.parentId));
  // The original chain must be intact when its remembered pane is cleared.
  forgetFocus(c, membership?.parentId, id);
  if (membership) {
    arrange(c, membership.parentId, { remove: new Set([id]) });
  } else removeRoot(c, id);
  if (c.turning.has(id)) {
    writeTurn(c, id, undefined);
    trace('store', `turn: ${id} dropped mid-turn (unregistered)`);
  }
  if (c.focusedId === id) writeFocusedId(c, null);
  if (departure) departureRecords.set(node.lifecycle, departure);
  detaching.add(node.lifecycle);
  try {
    node.lifecycle.send('destroy');
  } finally {
    detaching.delete(node.lifecycle);
    if (departure) departureRecords.delete(node.lifecycle);
  }
  // A departure hook may unregister this record and register another with its ID.
  if (!isSameRecord(c, id, node.lifecycle)) {
    const tabs = departure?.tabs;
    if (tabs && !c.nodes.has(id) && !isBeingRemoved(c, tabs.parent.id)) {
      fallback(c, tabs.parent, tabs.standings, tabs.siblings, 'unregistered');
    }
    return undefined;
  }
  // The live focus observer announces the blur before machine subscribers receive it.
  if (node.focus?.state === 'focused') node.focus.send('blur');
  forgetHeadlessMeasurements(c.store, node);
  removeNode(c, id);
  markDirty(c, id, { bypass: true });
  if (membership) linkChanges(c, [id, membership.parentId]);
  markGlobalsDirty(c);
  // Last, so the blur above still belongs to the operation.
  writeSubscription(c, id, undefined);
  return { parent, ...(departure?.tabs ? { departure: departure.tabs } : {}) };
}
