import { type EventEmission, TypedEmitter } from '../events.js';
import { machineIdentity } from '../fsm.js';
import type { LockSet } from '../lock.js';
import type { Node, NodeId, NodeKind } from '../node.js';
import type {
  MachineName,
  ThrottlePendingPayload,
  ThrottlePublishedPayload,
} from '../throttle/index.js';
import { openChannel, type StoreChange } from './changes.js';
import type { StoreCore } from './core.js';
import {
  afterCommit,
  assertMayChange,
  holdDelivery,
  MACHINE,
  type Transaction,
} from './transaction.js';

/**
 * Every event the store emits, as name → payload. Subscribe with `store.events.on`.
 *
 * Listeners hear an event once the operation that caused it has committed, and
 * before the call that made it returns. It describes a change, not the current
 * state: an earlier listener may have changed the node again. A throttled record
 * can still show its earlier state through `getNode`; read `store.truth` for the
 * applied state, or subscribe to publication. If a listener changes the store,
 * that mutation commits immediately and its events join the active delivery queue.
 * They run after the listener returns, in queue order.
 */
export interface StoreEvents {
  'node.registered': { id: NodeId };
  'node.unregistered': { id: NodeId };
  'node.kindChanged': { id: NodeId; from: NodeKind | undefined; to: NodeKind };
  'node.transitioned': {
    id: NodeId;
    machine: MachineName;
    from: string;
    to: string;
  };
  'node.moved': {
    id: NodeId;
    fromParentId: NodeId | null;
    toParentId: NodeId;
    fromIndex: number;
    toIndex: number;
  };
  'node.reordered': {
    parentId: NodeId;
    id: NodeId;
    fromIndex: number;
    toIndex: number;
  };
  'node.placementChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.metaChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.hintsChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.lockChanged': { id: NodeId; from: Readonly<LockSet>; to: Readonly<LockSet> };
  'node.pinnedChanged': { id: NodeId; from: number | null; to: number | null };
  'node.activityChanged': {
    id: NodeId;
    changes: Record<string, { from: unknown; to: unknown }>;
  };
  'node.cascadeDestroyed': {
    parentId: NodeId;
    descendantIds: readonly NodeId[];
  };
  /**
   * Something asked to close `id`: a desktop window's close box, or the host's
   * own `requestClose`. Nothing else happens — what closing means (hide,
   * unregister, ask first) is the listener's to decide and do.
   */
  'node.closeRequested': { id: NodeId; parentId: NodeId | null };
  /**
   * The user finished resizing with a seam or a resize handle: the pointer came up, or the arrow
   * key did. Save sizes here rather than on `node.placementChanged`, which fires on every move.
   * Read them from `store.truth`, since a throttled `getNode` can still lag.
   *
   * `resized` lists the panes whose extent the gesture changed. `held` lists those it wrote only to
   * keep them where they were drawn. Both are empty for a seam that keeps its sizes in the
   * container's own config or state, as a grid's tracks do. `parentId` is null for a workspace seam.
   *
   * Not sent when the gesture's sizes were put back, as Escape, a lost pointer or ending by hiding a
   * pane does. Sent when a drag is cut short but keeps the sizes it reached: a lock taken mid-drag
   * forbids putting them back, its panes changed, or its seam went away.
   */
  'seam.resized': {
    affordanceId: string;
    parentId: NodeId | null;
    resized: readonly NodeId[];
    held: readonly NodeId[];
  };
  'container.configChanged': { id: NodeId; from: unknown; to: unknown };
  'container.allowsPinningChanged': { id: NodeId; from: boolean; to: boolean };
  'container.autoPruneChanged': { id: NodeId; from: boolean; to: boolean };
  'container.autoUnsplitChanged': { id: NodeId; from: boolean; to: boolean };
  /**
   * Per-container strategy state (e.g. a resize ratio) changed. Stored on
   * `node.container.state`; round-trips through snapshot. By design this
   * field should NOT participate in undo/redo when v2 history lands —
   * resize gestures shouldn't pollute the timeline.
   */
  'container.stateChanged': { id: NodeId; from: unknown; to: unknown };
  'container.strategyChanged': { id: NodeId; from: string; to: string };
  /** A node that had no container gained one, via `ensureContainer`. Not
   *  emitted for a node registered with a container already on it. */
  'container.added': { id: NodeId; strategyId: string };
  'container.removed': { id: NodeId; strategyId: string };
  /**
   * The store chose focus for you because the focused node went away. Never
   * emitted for an explicit `focusNode`. `to` is null when nothing remained.
   */
  'focus.successor': {
    from: NodeId;
    to: NodeId | null;
    refused?: true;
    reason: 'destroyed' | 'hidden';
  };
  /**
   * A composite operation committed, and its events follow. Bracket history
   * pushes on this pair to get one undo step for the whole operation: an
   * unbracketed listener sees one `split` as many separate changes. The state
   * from before the operation is already gone.
   */
  'transaction.begin': { label?: string };
  /**
   * Closes a `transaction.begin`, after the operation's events and any changes
   * listeners made in response. Neither is delivered for an operation that threw.
   */
  'transaction.end': { label?: string };
  /**
   * A turn was registered and is waiting for `tick`. A driver listens for this
   * to know it has frames to schedule; nothing moves until it ticks.
   */
  'turn.started': { id: NodeId };
  /** A rendered turn angle changed without committing a hint for history. */
  'turn.frame': { id: NodeId };
  /**
   * A node started being withheld by throttling. Only ever emitted by a
   * store constructed with a `throttle` policy.
   */
  'throttle.pending': ThrottlePendingPayload;
  /**
   * A withheld node reached the published view. Pairs with
   * `throttle.pending` for the same id.
   */
  'throttle.published': ThrottlePublishedPayload;
}

type Reordered = StoreEvents['node.reordered'];

// What internal listeners need to know of how things were before, kept off the
// public payload. Keyed by the event, so it lasts as long as the event does.
export function peerIdentities(
  nodes: ReadonlyMap<NodeId, Node>,
  order: readonly NodeId[],
): ReadonlyMap<NodeId, object> {
  const identities = new Map<NodeId, object>();
  for (const id of order) {
    const node = nodes.get(id);
    if (node) identities.set(id, machineIdentity(node.lifecycle));
  }
  return identities;
}

interface ReorderContext {
  peers?: ReadonlyMap<NodeId, object> | undefined;
  previousOrder: readonly NodeId[];
  focusedBefore: Node | null;
  raised?: boolean;
  previousPlacements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

const reorderContext = new WeakMap<Reordered, ReorderContext>();

export function emitReordered(
  events: TypedEmitter<StoreEvents>,
  event: Reordered,
  previousOrder: readonly NodeId[],
  details: Omit<ReorderContext, 'previousOrder'>,
  inside?: () => void,
): void {
  reorderContext.set(event, { previousOrder, ...details });
  if (inside) emitAround(events, inside, 'node.reordered', event);
  else events.emit('node.reordered', event);
}

export function previousOrderOfReorder(event: Reordered): readonly NodeId[] | undefined {
  return reorderContext.get(event)?.previousOrder;
}

export function previousPeersOfReorder(event: Reordered): ReadonlyMap<NodeId, object> | undefined {
  return reorderContext.get(event)?.peers;
}

export function previousPlacementsOfReorder(
  event: Reordered,
): ReadonlyMap<NodeId, Readonly<Record<string, unknown>>> | undefined {
  return reorderContext.get(event)?.previousPlacements;
}

export function focusBeforeReorder(event: Reordered): Node | null {
  return reorderContext.get(event)?.focusedBefore ?? null;
}

export function reorderWasRaise(event: Reordered): boolean {
  return reorderContext.get(event)?.raised ?? false;
}

type Unregistered = StoreEvents['node.unregistered'];
const removalParents = new WeakMap<Unregistered, NodeId>();

export function emitUnregistered(
  events: TypedEmitter<StoreEvents>,
  id: NodeId,
  formerParent: NodeId | undefined,
): void {
  const payload = { id };
  if (formerParent !== undefined) removalParents.set(payload, formerParent);
  events.emit('node.unregistered', payload);
}

export function parentBeforeRemoval(payload: Unregistered): NodeId | undefined {
  return removalParents.get(payload);
}

type StrategyChanged = StoreEvents['container.strategyChanged'];
const strategyOrigins = new WeakMap<StrategyChanged, Node>();

export function emitStrategyChanged(
  events: TypedEmitter<StoreEvents>,
  event: StrategyChanged,
  before: Node,
): void {
  strategyOrigins.set(event, before);
  events.emit('container.strategyChanged', event);
}

export function beforeStrategyChange(event: StrategyChanged): Node | undefined {
  return strategyOrigins.get(event);
}

type PlacementChanged = StoreEvents['node.placementChanged'];
const placementsBefore = new WeakMap<PlacementChanged, Readonly<Record<string, unknown>>>();

/** Report a placement patch with the whole placement it was applied to. */
export function emitPlacementChanged(
  events: TypedEmitter<StoreEvents>,
  event: PlacementChanged,
  before: Readonly<Record<string, unknown>>,
): void {
  placementsBefore.set(event, before);
  events.emit('node.placementChanged', event);
}

export function placementBefore(
  event: PlacementChanged,
): Readonly<Record<string, unknown>> | undefined {
  return placementsBefore.get(event);
}

type Moved = StoreEvents['node.moved'];

interface MoveOrigin {
  peers?: ReadonlyMap<NodeId, object> | undefined;
  parent: Node;
  order: readonly NodeId[];
  containedFocus: boolean;
  placements: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

const moveOrigins = new WeakMap<Moved, MoveOrigin>();

/** Keep the source slot available to consumers after a transactional move. */
export function emitMoved(
  events: TypedEmitter<StoreEvents>,
  event: Moved,
  origin: MoveOrigin,
): void {
  moveOrigins.set(event, origin);
  events.emit('node.moved', event);
}

export function moveOriginOf(event: Moved): MoveOrigin | undefined {
  return moveOrigins.get(event);
}

type Succession = StoreEvents['focus.successor'];
const departures = new WeakMap<Succession, { name: string; lifecycle: Node['lifecycle'] }>();

/** Report a succession with the name the departing pane had before it lost focus. */
export function emitSuccessor(
  events: TypedEmitter<StoreEvents>,
  event: Succession,
  departure: NonNullable<ReturnType<typeof departureOf>>,
): void {
  departures.set(event, departure);
  events.emit('focus.successor', event);
}

export function departureOf(event: Succession) {
  return departures.get(event);
}

/** @internal Let a copy of an event answer for its context as the event itself does. */
export function carryEventContext(
  from: object,
  to: object,
  copy: (value: unknown) => unknown,
): void {
  const contexts: readonly WeakMap<object, unknown>[] = [
    reorderContext,
    removalParents,
    placementsBefore,
    moveOrigins,
    departures,
  ];
  for (const context of contexts) {
    if (context.has(from)) context.set(to, copy(context.get(from)));
  }
}

type StoreEmissionTap = (name: keyof StoreEvents, payload: StoreEvents[keyof StoreEvents]) => void;
const TAP_STORE_EMISSIONS = Symbol('tapStoreEmissions');

/** @internal Record emissions without replacing the emitter method. */
export function tapStoreEmissions(
  events: TypedEmitter<StoreEvents>,
  tap: StoreEmissionTap,
): () => void {
  if (!(events instanceof StoreEmitter)) throw new TypeError('Expected a Store event emitter');
  return events[TAP_STORE_EMISSIONS](tap);
}

const EMIT_AROUND = Symbol('emitAround');

/** Emit, running `inside` once the event has its place in order and before any
 *  listener hears it. What `inside` emits therefore follows the event. */
export function emitAround<K extends keyof StoreEvents>(
  events: TypedEmitter<StoreEvents>,
  inside: () => void,
  ...args: EventEmission<StoreEvents, K>
): void {
  if (!(events instanceof StoreEmitter)) throw new TypeError('Expected a Store event emitter');
  events[EMIT_AROUND]<K>(inside, undefined, ...args);
}

/** Holds an event until its operation commits, without changing the emitter's public interface. */
export class StoreEmitter extends TypedEmitter<StoreEvents> {
  readonly #core: StoreCore;
  #taps: Set<StoreEmissionTap> | undefined;

  constructor(core: StoreCore) {
    super();
    this.#core = core;
    openChannel(this, core.changes);
  }

  [TAP_STORE_EMISSIONS](tap: StoreEmissionTap): () => void {
    this.#taps ??= new Set();
    const taps = this.#taps;
    taps.add(tap);
    return () => {
      taps.delete(tap);
      if (taps.size === 0 && this.#taps === taps) this.#taps = undefined;
    };
  }

  override emit<K extends keyof StoreEvents>(...args: EventEmission<StoreEvents, K>): void {
    this[EMIT_AROUND]<K>(undefined, undefined, ...args);
  }

  emitPending(payload: StoreEvents['throttle.pending'], dropped: () => void): void {
    this[EMIT_AROUND]<'throttle.pending'>(undefined, dropped, 'throttle.pending', payload);
  }

  [EMIT_AROUND]<K extends keyof StoreEvents>(
    inside: (() => void) | undefined,
    dropped: (() => void) | undefined,
    ...args: EventEmission<StoreEvents, K>
  ): void {
    const [name, payload] = args;
    const c = this.#core;
    assertMayChange(c);
    const watched = c.changes.watched;
    if (!watched && !c.transaction && !c.delivery && !inside && !this.#taps && !this.hears(name)) {
      // A turn emits a frame a tick, so one nobody would hear is worth skipping.
      return;
    }
    const settle =
      watched && !c.trial ? c.changes.changed({ name, payload } as StoreChange) : undefined;
    const send = () => {
      this.deliver<K>(...args);
      settle?.();
    };
    if (c.transaction || !inside) {
      afterCommit(c, name, send, dropped);
      inside?.();
      return;
    }
    holdDelivery(c, () => {
      afterCommit(c, name, send);
      inside();
    });
  }

  /** Whether delivering a transaction would reach nobody. */
  unheard({ queue, pair }: Pick<Transaction, 'queue' | 'pair'>): boolean {
    if (this.#core.changes.watched || this.#taps) return false;
    if (pair && (this.hears('transaction.begin') || this.hears('transaction.end'))) return false;
    return queue.every(({ name }) => name !== MACHINE && !this.hears(name));
  }

  /** Tell listeners of an event that has committed. */
  deliver<K extends keyof StoreEvents>(...args: EventEmission<StoreEvents, K>): void {
    const [name, payload] = args;
    if (this.#taps) for (const tap of this.#taps) tap(name, payload);
    if (this.hears(name)) super.emit<K>(...args);
  }
}
