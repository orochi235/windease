import type { NodeId } from '../node.js';
import type { MachineName } from './policy.js';

/**
 * A read-only snapshot of what is currently being withheld for one node,
 * as returned by {@link Store.getPending}. Answers "why hasn't this
 * published yet?" — a plain value derived from internal bookkeeping, not
 * a live view of it.
 *
 * Every field describes the **current pending episode** — from the moment
 * a clean node is marked dirty until it publishes. A node that publishes
 * and goes dirty again reports fresh values; nothing here is cumulative.
 *
 * @group Store
 */
export interface PendingPublish {
  /** `clock.now()` when the node first went dirty and has stayed dirty. */
  since: number;
  /** `clock.now()` of the most recent dwell-restarting change. */
  touched: number;
  /**
   * Largest dwell gating this node; `0` means it is not dwell-gated.
   * Ignored while `bypass` is set — a bypassing entry can carry a
   * non-zero `dwellMs` that gates nothing.
   */
  dwellMs: number;
  /**
   * The machine that set the current `dwellMs`, or `null` when no dwell
   * applies. Not necessarily the machine restarting the debounce — a
   * shorter-dwell machine can be the one churning while a longer-dwell
   * machine still governs the deadline. Like `dwellMs`, inert while
   * `bypass` is set.
   */
  machine: MachineName | null;
  /** Structural change (register/unregister/move); skips dwell entirely. */
  bypass: boolean;
  /**
   * Transactions that changed the node during this episode after the first.
   * One that changed it several times counts once.
   */
  coalesced: number;
  /**
   * Earliest the dwell gates open for this node and all records linked
   * to its publication.
   * `notifyMs` coalescing and stagger waves can both defer the actual
   * flush past this moment. Expressed in the domain of the clock the
   * store was constructed with (monotonic epoch milliseconds by default).
   *
   * Each record's gate opens immediately when a member of its structural
   * group has `bypass`, or when its dwell or `maxWaitMs` expires. `eligibleAt` is the latest of those times.
   * A focus handoff ends the focus dwell of the records in it once a
   * registration or removal joins it or `maxWaitMs` has passed since it began.
   * Their lifecycle and transit dwells still run.
   * Other fields describe this node's own episode.
   */
  eligibleAt: number;
}

/**
 * Emitted as `throttle.pending` on `store.events` when a node first goes
 * dirty and starts being withheld. Fires once per pending episode, not
 * once per change — see `throttle.published` for the other end.
 *
 * The first dirty mark may already carry a dwell gate. Read
 * {@link Store.getPending} for the current gate, which can change as
 * subsequent marks or linked records join the episode.
 *
 * Never emitted by an un-throttled store.
 *
 * If a listener calls `flushNow()` again, a pending edge queued behind
 * that listener can describe an episode that already ended. Read
 * `getPending(id)` and `getNode(id)` for the current state.
 *
 * @group Store
 */
export interface ThrottlePendingPayload {
  id: NodeId;
  /** `clock.now()` when the node went dirty. */
  since: number;
}

/**
 * Emitted as `throttle.published` on `store.events` when a withheld node
 * reaches the published view. Pairs with `throttle.pending`: one of these
 * follows each pending event for the same id — including when the node
 * was unregistered while pending (publishing a deletion is publishing)
 * and when `deserialize` drops the pending state wholesale. The edges
 * stay in order when a listener calls `flushNow()` again. The current
 * state can advance before a queued edge arrives, so consult
 * `getPending(id)` and `getNode(id)` during callbacks.
 *
 * Never emitted by an un-throttled store.
 *
 * @group Store
 */
export interface ThrottlePublishedPayload {
  id: NodeId;
  /** Total time withheld: `now - since`. */
  heldMs: number;
  /**
   * Transactions joined into this publish after the first — see
   * {@link PendingPublish.coalesced}.
   */
  coalesced: number;
  /**
   * The dwell gate was still unsatisfied at the moment this node
   * published, whatever caused the publish — the `maxWaitMs` starvation
   * cap, or a `flushNow()` / `reset()` drain that caught it mid-dwell. A
   * node that had already gone quiet, or was never dwell-gated at all,
   * is not "forced" even when a drain is what published it: it had no
   * gate left to escape.
   */
  forced: boolean;
}
