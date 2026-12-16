import {
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  runSynchronous,
} from '../errors.js';
import type { FocusDeparture } from '../focus/strategy-visibility.js';
import type { SuccessorPolicy } from '../focus/successor.js';
import type { LockAxis } from '../lock.js';
import type { ContainerCap, MembershipCap, Node, NodeId } from '../node.js';
import type { Publisher } from '../throttle/index.js';
import { trace } from '../trace.js';
import type { MutateOptions } from './options.js';
import type { Store } from './store.js';
import type { PendingTurn } from './turn.js';
import { type Journal, type NodeRanks, writeNode } from './write.js';

/**
 * The state a `Store` keeps private, handed to the modules that implement its
 * methods. Never exported from the package: it is how the store's own files
 * share what the class hides, and nothing else holds one.
 */
export interface StoreCore {
  /** The facade, for calls that must go through public methods (and any spy on them). */
  readonly store: Store;
  // Truth is written only through `write.ts`, which keeps how to undo it.
  readonly nodes: ReadonlyMap<NodeId, Node>;
  readonly ranks: NodeRanks;
  /** How to undo every write since the last commit. */
  readonly journal: Journal;
  readonly rootIds: readonly NodeId[];
  readonly focusedId: NodeId | null;
  /** Keep reentrant focus notifications in transition order across machines. */
  focusNotifications: (() => void)[] | null;
  drainingFocusNotifications: (() => void)[] | null;
  focusAdoptionDepth: number;
  /** Subtrees currently being removed, which cannot regain focus. */
  readonly focusDepartures: FocusDeparture[];
  coalescing: boolean;
  readonly subscribers: Set<() => void>;
  readonly publisher: Publisher;
  locksSuspended: number;
  txnDepth: number;
  callbackDepth: number;
  structuralCallbackDepth: number | null;
  publicationHoldDepth: number;
  /** A synchronous observer requested a flush during a structural change. */
  pendingStructuralFlush: boolean;
  /** Turns `turnTo` registered and `tick` has not finished. Transient: never
   *  snapshotted, because a half-finished turn is not state worth restoring. */
  readonly turning: ReadonlyMap<NodeId, PendingTurn>;
  /** A nested tick supersedes the timestamp of its enclosing tick. */
  turnTickGeneration: number;
  /** Containers still in their initial microtask build window whose `activeId`
   *  nothing has written since. Registration in that window leaves the declared tab. */
  readonly populating: ReadonlySet<NodeId>;
  /** The lifecycle listeners attached to the store's registered nodes. */
  readonly lifecycleSubscriptions: ReadonlyMap<NodeId, () => void>;
  readonly successorPolicy: SuccessorPolicy | undefined;
  /** `getPinnedIndex` bound once, for the pin-routing helpers in `pinning.ts`. */
  readonly pinnedIndexOf: (id: NodeId) => number | null;
}

const cores = new WeakMap<Store, StoreCore>();

export function keepCore(store: Store, c: StoreCore): void {
  cores.set(store, c);
}

/** A store's private state, for the library's own tests. */
export function coreOf(store: Store): StoreCore {
  const c = cores.get(store);
  if (!c) throw new TypeError('Expected a Store');
  return c;
}

/** Track observer calls so internal structural work can still settle a move or cascade. */
export function runStoreCallback<T>(c: StoreCore, callback: () => T): T {
  c.callbackDepth += 1;
  try {
    return callback();
  } finally {
    c.callbackDepth -= 1;
  }
}

export function assertStructuralChange(c: StoreCore, operation: string): void {
  const depth = c.structuralCallbackDepth;
  if (depth !== null && c.callbackDepth > depth) {
    throw new InvariantViolationError(
      'structural-reentrancy',
      `${operation} cannot run from a synchronous listener during a structural change; defer it to a microtask`,
      { operation },
    );
  }
}

export function runStructuralChange(c: StoreCore, operation: string, change: () => void): void {
  assertStructuralChange(c, operation);
  const previous = c.structuralCallbackDepth;
  c.structuralCallbackDepth = c.callbackDepth;
  try {
    change();
  } finally {
    c.structuralCallbackDepth = previous;
    flushStructuralChanges(c);
  }
}

/** Keep an order and its dependent placements in the same publication. */
export function holdPublication(c: StoreCore, change: () => void): void {
  c.publicationHoldDepth += 1;
  try {
    change();
  } finally {
    c.publicationHoldDepth -= 1;
    flushStructuralChanges(c);
  }
}

function flushStructuralChanges(c: StoreCore): void {
  if (
    c.structuralCallbackDepth === null &&
    c.publicationHoldDepth === 0 &&
    c.pendingStructuralFlush
  ) {
    c.pendingStructuralFlush = false;
    c.publisher.flushNow();
  }
}

export function requireNode(c: StoreCore, id: NodeId): Node {
  const node = c.nodes.get(id);
  if (!node) throw new NodeNotFoundError(id);
  return node;
}

/** Replace the node entry with a fresh object so referential subscribers
 *  re-render. Optionally transforms the node. */
export function replaceNode(c: StoreCore, id: NodeId, fn?: (n: Node) => Node): void {
  stageNodeReplacement(c, id, fn)();
}

export function stageNodeReplacement(c: StoreCore, id: NodeId, fn?: (n: Node) => Node): () => void {
  const prev = c.nodes.get(id);
  if (!prev) return () => {};
  const next = fn ? fn(prev) : { ...prev };
  writeNode(c, id, next);
  return c.publisher.stageDirty(id);
}

export function replaceContainer(
  c: StoreCore,
  id: NodeId,
  fn: (cap: ContainerCap) => ContainerCap,
): void {
  stageContainerReplacement(c, id, fn)();
}

export function stageContainerReplacement(
  c: StoreCore,
  id: NodeId,
  fn: (cap: ContainerCap) => ContainerCap,
  opts?: { bypass?: boolean },
): () => void {
  const prev = c.nodes.get(id);
  if (!prev?.container) return () => {};
  const nextContainer = fn(prev.container);
  writeNode(c, id, { ...prev, container: nextContainer });
  return c.publisher.stageDirty(id, opts);
}

export function replaceMembership(
  c: StoreCore,
  id: NodeId,
  fn: (s: MembershipCap) => MembershipCap,
): void {
  stageMembershipReplacement(c, id, fn)();
}

export function stageMembershipReplacement(
  c: StoreCore,
  id: NodeId,
  fn: (s: MembershipCap) => MembershipCap,
  opts?: { bypass?: boolean },
): () => void {
  const prev = c.nodes.get(id);
  if (!prev?.membership) return () => {};
  const nextMembership = fn(prev.membership);
  writeNode(c, id, { ...prev, membership: nextMembership });
  return c.publisher.stageDirty(id, opts);
}

export function scheduleNotify(c: StoreCore): void {
  c.publisher.schedule();
}

export function isDescendantOf(c: StoreCore, maybeDescendant: NodeId, ancestor: NodeId): boolean {
  let current = c.nodes.get(maybeDescendant);
  while (current?.membership) {
    if (current.membership.parentId === ancestor) return true;
    current = c.nodes.get(current.membership.parentId);
  }
  return false;
}

export function assertUnlocked(
  c: StoreCore,
  id: NodeId,
  axis: LockAxis,
  operation: string,
  opts?: MutateOptions,
): void {
  if (opts?.force === true) return;
  if (!c.store.isLocked(id, axis)) return;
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

/** Publish queued transitions in the order the machines changed. */
export function drainFocusNotifications(c: StoreCore, queue: (() => void)[]): void {
  const prior = c.drainingFocusNotifications;
  c.drainingFocusNotifications = queue;
  try {
    while (queue.length > 0) queue.shift()?.();
  } finally {
    c.drainingFocusNotifications = prior;
  }
}

/** See `Store.transact`. */
export function transact(c: StoreCore, fn: () => void, label?: string): void {
  const outermost = c.txnDepth === 0;
  // A transaction started by a focus listener publishes its own transitions
  // before ending, even while an earlier set of focus events is draining.
  const priorFocusNotifications = c.focusNotifications;
  if (outermost) {
    // A raw focus handoff can still be rejected by the previous pane's
    // machine subscriber. Keep those announcements pending until adoption
    // finishes so the listener can remove the incoming pane first.
    if (
      priorFocusNotifications &&
      (c.focusAdoptionDepth === 0 || c.drainingFocusNotifications === priorFocusNotifications)
    )
      drainFocusNotifications(c, priorFocusNotifications);
    c.focusNotifications = null;
  }
  c.txnDepth += 1;
  let threw = false;
  try {
    if (outermost) {
      const beginPayload = label === undefined ? {} : { label };
      c.store.events.emit('transaction.begin', beginPayload);
    }
    runSynchronous('transact', fn);
  } catch (e) {
    threw = true;
    throw e;
  } finally {
    c.txnDepth -= 1;
    if (outermost) {
      try {
        const endPayload: { label?: string; threw?: true } = label === undefined ? {} : { label };
        if (threw) endPayload.threw = true;
        c.store.events.emit('transaction.end', endPayload);
        trace('store', `transact: ${label ?? '(unlabeled)'}${threw ? ' (threw)' : ''}`);
      } finally {
        c.focusNotifications = priorFocusNotifications;
      }
    }
  }
}
