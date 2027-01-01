import type { Node, NodeId } from '../../node.js';
import type { Clock, TimerHandle } from '../clock.js';
import type { ThrottlePendingPayload, ThrottlePublishedPayload } from '../payloads.js';
import {
  type MachineName,
  THROTTLE_MACHINES,
  type ThrottlePolicy,
  validateThrottlePolicy,
} from '../policy.js';

export interface DirtyEntry {
  id: NodeId;
  /** Other dirty entries changed by the same structural mutation. */
  group?: Set<DirtyEntry>;
  /** clock.now() when this node first went dirty and has stayed dirty. */
  since: number;
  /** End of the notification window this episode joined. */
  notifyAt: number;
  /** Earliest stagger wave for an episode left over after a full batch. */
  staggerAt?: number;
  /** A staged mutation may be flushed before its pending event is announced. */
  pendingAnnounced: boolean;
  /**
   * clock.now() of the most recent dwell-restarting change; the debounce
   * restarts here.
   */
  touched: number;
  /**
   * Largest dwell among the machines that transitioned since the last
   * publish. 0 means this node is not dwell-gated — only non-FSM changes
   * have landed, so it rides the notifyMs window.
   */
  dwellMs: number;
  /** The same two for every machine but focus: what still gates this record
   *  once its focus dwell is waived or capped. */
  readonly unfocused: { touched: number; dwellMs: number };
  /** Machine whose dwell set the current `dwellMs`; null when ungated. */
  machine: MachineName | null;
  /** Structural change (register/unregister/move); bypasses dwell entirely. */
  bypass: boolean;
  /** Later transactions that changed this node while it was pending. */
  coalesced: number;
}

export type ScheduledFlush = {
  kind: 'notify' | 'dwell' | 'stagger';
  at: number;
  responses: number;
  timer?: { handle: TimerHandle };
};

/** The mixed query applies the truth parent to published child records. */
export type LayoutView = 'truth' | 'published' | 'mixed';

/** What container layouts show, for a store that can ask them. */
export interface ShownLookup {
  /** Differs after every write to truth. */
  version(): number;
  /** Undefined when a layout answer cannot be cached across reads. */
  inputs(view: LayoutView, parent: NodeId): readonly unknown[] | undefined;
  /** Whether the parent's layout draws the child or leaves it out; undefined
   *  where the layout has no say. */
  draws(view: 'published' | 'mixed', parent: NodeId, child: NodeId): boolean | undefined;
  /** The one child the parent's layout draws in place of others. */
  chosen(view: 'truth' | 'mixed', parent: NodeId): NodeId | undefined;
}

/** What publishes together beyond structural groups, kept while nothing it reads has changed. */
export interface PublicationLinks {
  readonly revision: number;
  readonly version: number;
  readonly layouts: readonly {
    view: LayoutView;
    parent: NodeId;
    inputs: readonly unknown[] | undefined;
  }[];
  readonly publishedFocusedId: NodeId | null;
  readonly focusedId: NodeId | null;
  /** The dirty records of a pending focus handoff. */
  readonly focus: ReadonlySet<NodeId>;
  /** Each withheld child its parent's layout has chosen, and that parent, by the other's id. */
  readonly chosen: ReadonlyMap<NodeId, NodeId[]>;
}

export interface PublisherDeps {
  /** Live reference to the Store's truth map. Never copied wholesale. */
  truth: ReadonlyMap<NodeId, Node>;
  policy: ThrottlePolicy | undefined;
  clock: Clock;
  readGlobals: () => { rootIds: readonly NodeId[]; focusedId: NodeId | null };
  /** Optional: a publisher with no store has no layouts to ask. */
  shown?: ShownLookup;
  notify: () => void;
  /**
   * Called when a node starts being withheld. Optional so test harnesses
   * and any future embedder can omit it; `Store` always supplies it.
   */
  onPending?: (payload: ThrottlePendingPayload, dropped: () => void) => void;
  /**
   * Called when a withheld node reaches the published view. Optional so
   * test harnesses and any future embedder can omit it; `Store` always
   * supplies it.
   */
  onPublished?: (payload: ThrottlePublishedPayload) => void;
  /** Hold the events `enqueue` reports until all of them are in, then deliver them.
   *  A publisher with no store keeps a queue of its own. */
  batchEvents?: (enqueue: () => void) => void;
  /** Run `notify` now, or after the events still being delivered. */
  afterTransaction?: (publish: () => void) => void;
  publicationFeedback?: () => number;
  runPublication?: (responses: number, run: () => void) => void;
  publicationStopped?: () => boolean;
  afterEvents?: (notify: () => void) => void;
}

/**
 * Everything a {@link Publisher} owns, in one object the helper modules
 * receive. The class holds it privately and keeps its methods as delegates.
 *
 * `publishedNodes` and `dirty` are allocated only for a throttled Publisher.
 * Every read site is reached exclusively via a `!s.passthrough` guard (or, in
 * `publishWave()`/`scheduleNextWave()`, code that only runs after `flush()`'s
 * own passthrough early-return), so the non-null assertions on them are safe.
 */
export interface PublisherState {
  readonly passthrough: boolean;
  readonly truth: ReadonlyMap<NodeId, Node>;
  readonly policy: ThrottlePolicy | undefined;
  readonly clock: Clock;
  readonly readGlobals: PublisherDeps['readGlobals'];
  readonly shown: ShownLookup | undefined;
  readonly notify: () => void;
  readonly afterTransaction: NonNullable<PublisherDeps['afterTransaction']>;
  readonly publicationFeedback: NonNullable<PublisherDeps['publicationFeedback']>;
  readonly runPublication: NonNullable<PublisherDeps['runPublication']>;
  readonly publicationStopped: NonNullable<PublisherDeps['publicationStopped']>;
  readonly afterEvents: (notify: () => void) => void;
  readonly onPending: PublisherDeps['onPending'];
  readonly onPublished: PublisherDeps['onPublished'];
  readonly batchEpisodeEvents: (enqueue: () => void) => void;

  readonly publishedNodes: Map<NodeId, Node> | null;
  readonly publishedLifecycles: Map<NodeId, Node['lifecycle']> | null;
  publishedRootIds: readonly NodeId[];
  publishedFocusedId: NodeId | null;
  /** The handoff published focus is behind on: when it began, and the end of the
   *  notify window it began in. Later targets join it without renewing either. */
  focusEpisode: { readonly since: number; readonly notifyAt: number } | undefined;

  readonly dirty: Map<NodeId, DirtyEntry> | null;
  /** Registration rank per node, the tie-break for entries dirtied in the same tick. */
  readonly registrationOrder: Map<NodeId, number> | null;
  nextRegistration: number;
  /** Changes staged by callbacks can reorder entries or open a gate mid-wave. */
  revision: number;
  links: PublicationLinks | undefined;
  globalsDirty: boolean;
  scheduled: ScheduledFlush | undefined;
  notifyAt: number | undefined;
  /** Latest stagger floor, even while dwell hides the boundary. */
  staggerUntil: number;
  /** Depth of flushes in progress; a stagger policy defers marks made inside one. */
  waveFeedback: number;
  flushing: number;
  notifying: boolean;
  readonly maxWaitMs: number;
}

function copyPolicy(input: ThrottlePolicy | undefined): ThrottlePolicy | undefined {
  if (!input) return undefined;
  const { notifyMs, maxWaitMs, dwell, stagger } = input;
  const policy: ThrottlePolicy = {};
  if (notifyMs !== undefined) policy.notifyMs = notifyMs;
  if (maxWaitMs !== undefined) policy.maxWaitMs = maxWaitMs;
  if (dwell) {
    const copy: NonNullable<ThrottlePolicy['dwell']> = {};
    for (const key of THROTTLE_MACHINES) {
      const ms = dwell[key];
      if (ms !== undefined) copy[key] = ms;
    }
    policy.dwell = copy;
  }
  if (stagger) policy.stagger = { batch: stagger.batch, ms: stagger.ms };
  return policy;
}

/** Validates `deps.policy` and builds the state a Publisher starts from. */
export function createPublisherState(deps: PublisherDeps): PublisherState {
  const policy = copyPolicy(deps.policy);
  if (policy) validateThrottlePolicy(policy);

  const passthrough = policy === undefined;
  const largestDwell = Math.max(
    ...THROTTLE_MACHINES.map((machine) => policy?.dwell?.[machine] ?? 0),
  );
  const episodeEvents: (() => void)[] = [];
  let deliveringEpisodes = false;
  const ownBatch = (enqueue: () => void): void => {
    if (deliveringEpisodes) {
      enqueue();
      return;
    }
    deliveringEpisodes = true;
    try {
      enqueue();
      // A listener may flush or dirty another record. Each edge reaches all
      // its listeners before any edge produced by those callbacks is delivered.
      let failure: { error: unknown } | undefined;
      for (const deliver of episodeEvents) {
        try {
          deliver();
        } catch (error) {
          failure ??= { error };
        }
      }
      if (failure) throw failure.error;
    } finally {
      episodeEvents.length = 0;
      deliveringEpisodes = false;
    }
  };
  const { onPending, onPublished, batchEvents } = deps;
  const batchEpisodeEvents = batchEvents ?? ownBatch;
  const emitEpisode = (emit: () => void): void => {
    if (batchEvents) emit();
    else
      ownBatch(() => {
        episodeEvents.push(emit);
      });
  };

  return {
    passthrough,
    truth: deps.truth,
    policy,
    clock: deps.clock,
    readGlobals: deps.readGlobals,
    shown: deps.shown,
    notify: deps.notify,
    afterTransaction: deps.afterTransaction ?? ((publish) => publish()),
    publicationFeedback: deps.publicationFeedback ?? (() => 0),
    runPublication: deps.runPublication ?? ((_responses, run) => run()),
    publicationStopped: deps.publicationStopped ?? (() => false),
    afterEvents:
      deps.afterEvents ??
      ((notify) => {
        if (deliveringEpisodes) episodeEvents.push(notify);
        else notify();
      }),
    onPending: onPending && ((payload, dropped) => emitEpisode(() => onPending(payload, dropped))),
    onPublished: onPublished && ((payload) => emitEpisode(() => onPublished(payload))),
    batchEpisodeEvents,
    publishedNodes: passthrough ? null : new Map(),
    publishedLifecycles: passthrough ? null : new Map(),
    publishedRootIds: [],
    publishedFocusedId: null,
    focusEpisode: undefined,
    dirty: passthrough ? null : new Map(),
    registrationOrder: passthrough ? null : new Map(),
    nextRegistration: 0,
    revision: 0,
    links: undefined,
    globalsDirty: false,
    scheduled: undefined,
    notifyAt: undefined,
    staggerUntil: -Infinity,
    waveFeedback: 0,
    flushing: 0,
    notifying: false,
    maxWaitMs: policy?.maxWaitMs ?? largestDwell * 4,
  };
}

/**
 * Marks in one notify window share its deadline, including writes made
 * while a stagger wave is already scheduled.
 */
export function notifyDeadline(s: PublisherState, now: number): number {
  const delay = s.policy?.notifyMs;
  if (delay === undefined) return now;
  if (s.notifyAt === undefined || s.notifyAt <= now) s.notifyAt = now + delay;
  return s.notifyAt;
}

/** The published node map: truth itself in passthrough, the projection otherwise. */
export function nodesOf(s: PublisherState): ReadonlyMap<NodeId, Node> {
  return s.passthrough ? s.truth : (s.publishedNodes as Map<NodeId, Node>);
}
