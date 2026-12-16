import { type EventEmission, TypedEmitter } from '../events.js';
import type { LockSet } from '../lock.js';
import type { NodeId, NodeKind } from '../node.js';
import type {
  MachineName,
  ThrottlePendingPayload,
  ThrottlePublishedPayload,
} from '../throttle/index.js';
import { type ChangeChannel, openChannel, type StoreChange } from './changes.js';
import { runStoreCallback, type StoreCore } from './core.js';

/**
 * Every event the store emits, as name → payload. Subscribe with `store.events.on`.
 *
 * Mutation events are synchronous truth notifications. A throttled record
 * can still show its earlier state through `getNode` when these events fire.
 * Read `getNodeTruth` for the applied state, or subscribe to publication.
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
  'container.configChanged': { id: NodeId; from: unknown; to: unknown };
  'container.allowsPinningChanged': { id: NodeId; from: boolean; to: boolean };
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
    reason: 'destroyed' | 'hidden' | 'moved';
  };
  /**
   * A composite operation started. Bracket history pushes on this pair to get
   * one undo step for the whole operation: the `node.*` events are synchronous
   * and per-mutation, so an unbracketed listener sees one `split` as many separate
   * changes.
   */
  'transaction.begin': { label?: string };
  /**
   * Closes a `transaction.begin`. Fires even when the callback threw, with
   * `threw: true`: the store keeps whatever the callback mutated before the
   * throw, so a history listener that commits here records that partial
   * state, and one undo still returns to the state before the transaction.
   */
  'transaction.end': { label?: string; threw?: true };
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

// Keep the reorder context available to synchronous internal listeners without
// changing the public event payload or retaining historical orders.
interface ReorderContext {
  previousOrder: readonly NodeId[];
  raised?: boolean;
  previousPlacements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

const reorderContext = new WeakMap<Reordered, ReorderContext>();

export function emitReordered(
  events: TypedEmitter<StoreEvents>,
  event: Reordered,
  previousOrder: readonly NodeId[],
  details: Omit<ReorderContext, 'previousOrder'> = {},
): void {
  reorderContext.set(event, { previousOrder, ...details });
  try {
    events.emit('node.reordered', event);
  } finally {
    reorderContext.delete(event);
  }
}

export function previousOrderOfReorder(event: Reordered): readonly NodeId[] | undefined {
  return reorderContext.get(event)?.previousOrder;
}

export function previousPlacementsOfReorder(
  event: Reordered,
): ReadonlyMap<NodeId, Readonly<Record<string, unknown>>> | undefined {
  return reorderContext.get(event)?.previousPlacements;
}

export function reorderWasRaise(event: Reordered): boolean {
  return reorderContext.get(event)?.raised ?? false;
}

type MoveCompletionEvents = {
  settled: { parentId: NodeId; ids: readonly NodeId[] };
};
const arrivals = new WeakMap<TypedEmitter<StoreEvents>, TypedEmitter<MoveCompletionEvents>>();

/** @internal Observe completed arrivals independently of mutable transit machines. */
export function onMovesSettled(
  events: TypedEmitter<StoreEvents>,
  listen: (parentId: NodeId, ids: NodeId[]) => void,
): () => void {
  let completions = arrivals.get(events);
  if (!completions) {
    completions = new TypedEmitter<MoveCompletionEvents>();
    arrivals.set(events, completions);
  }
  return completions.on('settled', ({ parentId, ids }) => listen(parentId, [...ids]));
}

export function reportMovesSettled(c: StoreCore, parentId: NodeId, ids: NodeId[]): void {
  const completions = arrivals.get(c.store.events);
  if (!completions || ids.length === 0) return;
  const residents = ids.filter((id) => c.nodes.get(id)?.membership?.parentId === parentId);
  if (residents.length > 0) {
    runStoreCallback(c, () => completions.emit('settled', { parentId, ids: residents }));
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

/** Track synchronous observer activity without changing the emitter's public interface. */
export class StoreEmitter extends TypedEmitter<StoreEvents> {
  readonly #core: StoreCore;
  readonly #channel: ChangeChannel;
  #taps: Set<StoreEmissionTap> | undefined;

  constructor(core: StoreCore) {
    super();
    this.#core = core;
    this.#channel = openChannel(this);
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
    const [name, payload] = args;
    if (this.#taps) for (const tap of this.#taps) tap(name, payload);
    this.#channel.changed({ name, payload } as StoreChange);
    runStoreCallback(this.#core, () => super.emit<K>(...args));
    this.#channel.settled();
  }
}
