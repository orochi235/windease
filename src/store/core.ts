import { InvariantViolationError, LockedError, NodeNotFoundError } from '../errors.js';
import type { AttachedHost, FocusDeparture } from '../focus/strategy-visibility.js';
import type { SuccessorPolicy } from '../focus/successor.js';
import type { MachineOwner } from '../fsm.js';
import type { LockAxis } from '../lock.js';
import type { ContainerCap, LifecycleCap, MembershipCap, Node, NodeId } from '../node.js';
import type { Publisher } from '../throttle/index.js';
import type { ChangeChannel } from './changes.js';
import { dropPendingArrival } from './container.js';
import type { StoreEmitter } from './events.js';
import type { MutateOptions } from './options.js';
import type { RecentTabChanges } from './recent-tabs.js';
import type { Store } from './store.js';
import {
  type DeliverySession,
  markDirty,
  type PolicyQuestion,
  type Transaction,
} from './transaction.js';
import type { PendingTurn } from './turn.js';
import {
  type Journal,
  type NodeRanks,
  type Subscription,
  type TruthNodes,
  writeIdentity,
  writeNode,
} from './write.js';

/**
 * The state a `Store` keeps private, handed to the modules that implement its
 * methods. Never exported from the package: it is how the store's own files
 * share what the class hides, and nothing else holds one.
 */
export interface StoreCore {
  /** The facade, for calls that must go through public methods (and any spy on them). */
  readonly store: Store;
  // Truth is written only through `write.ts`, which keeps how to undo it.
  readonly nodes: TruthNodes;
  readonly ranks: NodeRanks;
  /** How to undo every write since the last commit. */
  readonly journal: Journal;
  readonly rootIds: readonly NodeId[];
  /** Root removals collected by an in-place replacement until an order read. */
  rootRemovalBatch: { pending: Set<NodeId> } | undefined;
  readonly focusedId: NodeId | null;
  /** The outermost mutation still running, whose events are held. */
  transaction: Transaction | null;
  /** Events reaching listeners now; what they change joins the end of it. */
  delivery: DeliverySession | null;
  /** The policy being asked now, which may not change anything. */
  question: PolicyQuestion | null;
  /** A trial is running: its writes are taken back, so nothing outside the store hears of them. */
  trial: boolean;
  /** Counts writes to truth, so a cache of what truth implies can tell it is stale. */
  version: number;
  /** Last allocated tree version, including discarded speculative versions. */
  nextVersion: number;
  readonly changes: ChangeChannel;
  emitter: StoreEmitter;
  /** Live visit captures for the current operation, allocated only when needed. */
  recentTabChanges: RecentTabChanges;
  captureRecentTab(parent: Node | undefined, host?: AttachedHost): void;
  captureParentRecentTab(parentId: NodeId | undefined): void;
  recordRecentTabChanges<T>(fn: () => T): T;
  /** Makes a raw `send` to a registered node's machine a mutation like any other. */
  readonly machineOwner: MachineOwner;
  /** Subtrees currently being removed, which cannot regain focus. */
  readonly focusDepartures: (FocusDeparture & { lifecycle: LifecycleCap })[];
  /** Groups being pruned or unsplit now, each with the parent whose slot it gives up. */
  readonly coalescing: Map<LifecycleCap, 'dissolving' | 'slot'>;
  readonly subscribers: Set<() => void>;
  readonly publisher: Publisher;
  scheduledPublicationResponses: number;
  locksSuspended: number;
  /** Turns `turnTo` registered and `tick` has not finished. Transient: never
   *  snapshotted, because a half-finished turn is not state worth restoring. */
  readonly turning: ReadonlyMap<NodeId, PendingTurn>;
  readonly turnRanks: NodeRanks;
  /** A nested tick supersedes the timestamp of its enclosing tick. */
  turnTickGeneration: number;
  /** Containers still in their initial microtask build window whose `activeId`
   *  nothing has written since. Registration in that window leaves the declared tab. */
  readonly populating: ReadonlyMap<NodeId, object>;
  /** The lifecycle listeners attached to the store's registered nodes. */
  readonly lifecycleSubscriptions: ReadonlyMap<NodeId, Subscription>;
  readonly successorPolicy: SuccessorPolicy | undefined;
}

const cores = new WeakMap<object, StoreCore>();

export function keepCore(store: Store, c: StoreCore): void {
  cores.set(store, c);
}

/** A scoped strategy store uses the same backing data as its source. */
export function aliasStore(scoped: object, source: object): void {
  const core = cores.get(source);
  if (core) cores.set(scoped, core);
}

export function backingStore(store: Store): Store {
  return cores.get(store)?.store ?? store;
}

/** A store's private state, for the library's own tests. */
export function coreOf(store: Store): StoreCore {
  const c = cores.get(store);
  if (!c) throw new TypeError('Expected a Store');
  return c;
}

export function requireNode(c: StoreCore, id: NodeId): Node {
  const node = c.nodes.get(id);
  if (!node) throw new NodeNotFoundError(id);
  return node;
}

/** Whether `id` still names the record that has `lifecycle`. A strategy hook can unregister a
 *  record and register another under its ID, which what the operation does next is not about. */
export function isSameRecord(
  c: StoreCore,
  id: NodeId,
  lifecycle: LifecycleCap | undefined,
): boolean {
  return lifecycle !== undefined && c.nodes.get(id)?.lifecycle === lifecycle;
}

/** A record as it stood before hooks ran. The node itself is one. */
export type RecordRef = Pick<Node, 'id' | 'lifecycle'>;

/** Whether both records still stand and the child belongs to that parent. */
export function isStillIn(
  c: StoreCore,
  { id, lifecycle }: RecordRef,
  parent: RecordRef | undefined,
): boolean {
  return (
    isSameRecord(c, id, lifecycle) &&
    c.nodes.get(id)?.membership?.parentId === parent?.id &&
    (!parent || isSameRecord(c, parent.id, parent.lifecycle))
  );
}

const arrivals = new WeakMap<LifecycleCap, object>();

export function arrivalVisit(lifecycle: LifecycleCap): object | undefined {
  return arrivals.get(lifecycle);
}

/** A visit starts on registration or a change of parent. */
export function recordArrival(c: StoreCore, lifecycle: LifecycleCap): object {
  const visit = {};
  writeIdentity(c, arrivals, lifecycle, visit);
  return visit;
}

export function isLiveResident(c: StoreCore, record: RecordRef, parent: RecordRef): boolean {
  return (
    record.lifecycle.state !== 'destroyed' &&
    parent.lifecycle.state !== 'destroyed' &&
    isStillIn(c, record, parent)
  );
}

export function arrived(
  c: StoreCore,
  record: RecordRef,
  parent: RecordRef,
  visit: object,
): boolean {
  return arrivals.get(record.lifecycle) === visit && isLiveResident(c, record, parent);
}

/** Replace the node entry with a fresh object so referential subscribers
 *  re-render. Optionally transforms the node. */
export function replaceNode(c: StoreCore, id: NodeId, fn?: (n: Node) => Node): void {
  const prev = c.nodes.get(id);
  if (!prev) return;
  writeNode(c, id, fn ? fn(prev) : { ...prev });
  markDirty(c, id);
}

type ContainerSettings = Omit<ContainerCap, 'childOrder'>;

/** Replace a container's settings. Its children change only through `arrange`. */
export function replaceContainer(
  c: StoreCore,
  id: NodeId,
  fn: (cap: ContainerSettings) => ContainerSettings,
  opts?: { bypass?: boolean },
): void {
  const prev = c.nodes.get(id);
  if (!prev?.container) return;
  const { childOrder } = prev.container;
  const next = fn(prev.container);
  if (prev.container.config !== next.config || prev.container.state !== next.state) {
    c.captureRecentTab(prev);
    c.captureParentRecentTab(prev.membership?.parentId);
  }
  writeNode(c, id, { ...prev, container: { ...next, childOrder } });
  markDirty(c, id, opts);
}

export function replaceMembership(
  c: StoreCore,
  id: NodeId,
  fn: (s: MembershipCap) => MembershipCap,
  opts?: { bypass?: boolean },
): void {
  const prev = c.nodes.get(id);
  if (!prev?.membership) return;
  const membership = fn(prev.membership);
  if (membership.placement !== prev.membership.placement)
    c.captureParentRecentTab(prev.membership.parentId);
  if (membership.parentId !== prev.membership.parentId) dropPendingArrival(c, prev.lifecycle);
  writeNode(c, id, { ...prev, membership });
  markDirty(c, id, opts);
}

export function focusedChildOf(c: StoreCore, parentId: NodeId): Node | null {
  let child = c.focusedId === null ? undefined : c.nodes.get(c.focusedId);
  while (child?.membership) {
    if (child.membership.parentId === parentId) return child;
    child = c.nodes.get(child.membership.parentId);
  }
  return null;
}

export function isDescendantOf(c: StoreCore, maybeDescendant: NodeId, ancestor: NodeId): boolean {
  let current = c.nodes.get(maybeDescendant);
  while (current?.membership) {
    if (current.membership.parentId === ancestor) return true;
    current = c.nodes.get(current.membership.parentId);
  }
  return false;
}

/** A pending departure refers to the captured registration, including when walking its children. */
export function withinDeparture(
  c: StoreCore,
  id: NodeId,
  { departing, lifecycle }: StoreCore['focusDepartures'][number],
): boolean {
  return (
    isSameRecord(c, departing, lifecycle) && (id === departing || isDescendantOf(c, id, departing))
  );
}

/** Whether a removal under way will delete this record or one of its ancestors. */
export function isBeingRemoved(c: StoreCore, id: NodeId): boolean {
  return c.focusDepartures.some(
    (departure) => departure.removeSlot && withinDeparture(c, id, departure),
  );
}

export function assertParentStays(c: StoreCore, parentId: NodeId, childId?: NodeId): void {
  if (isBeingRemoved(c, parentId)) {
    throw new InvariantViolationError(
      'removing-parent',
      `cannot add a child under parent ${parentId} during removal`,
      { parentId, ...(childId === undefined ? {} : { childId }) },
    );
  }
}

export function assertUnlocked(
  c: StoreCore,
  id: NodeId,
  axis: LockAxis,
  operation: string,
  opts?: MutateOptions,
): void {
  if (opts?.force === true) return;
  if (!c.store.truth.isLocked(id, axis)) return;
  throw new LockedError(id, axis, operation);
}

export function clampIndex(at: number | undefined, length: number): number {
  if (at === undefined) return length;
  if (at < 0) return 0;
  if (at > length) return length;
  return at;
}

/** A key from a container's config, when the config is an object. */
export function configKey(config: unknown, key: string): unknown {
  return typeof config === 'object' && config !== null
    ? (config as Record<string, unknown>)[key]
    : undefined;
}

/** TypeScript's void callbacks accept promises, so check the inferred return type. */
export type SynchronousCallback<T, Args extends unknown[] = []> = (
  ...args: Args
) => T & (Extract<T, PromiseLike<unknown>> extends never ? unknown : never);
