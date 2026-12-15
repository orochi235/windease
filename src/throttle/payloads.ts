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
   * Internal dirty-marks after the first one in this episode. **Not** a
   * count of store operations — a single call like `showNode` marks the
   * node more than once (the record swap and the FSM transition are
   * separate marks), so read this as a churn indicator, not a change
   * tally.
   */
  coalesced: number;
  /**
   * Earliest the gate opens — **not** when the node will publish.
   * `notifyMs` coalescing and stagger waves can both defer the actual
   * flush past this moment. Expressed in the domain of the clock the
   * store was constructed with (monotonic epoch milliseconds by default).
   *
   * Which gate is binding, in precedence order: `bypass` releases the
   * node immediately and outranks everything below it; otherwise, when
   * `eligibleAt` is less than `touched + dwellMs`, the `maxWaitMs`
   * starvation cap is what will release this node rather than the dwell
   * debounce.
   */
  eligibleAt: number;
}

/**
 * Emitted as `throttle.pending` on `store.events` when a node first goes
 * dirty and starts being withheld. Fires once per pending episode, not
 * once per change — see `throttle.published` for the other end.
 *
 * Carries only what is settled at emit time. The dwell gate is not: one
 * store mutation marks a node several times, and the mark that creates
 * the entry is typically the untagged one from `replaceNode`, so
 * `dwellMs` is still `0` here and is raised immediately afterwards. Read
 * {@link Store.getPending} for the settled gate.
 *
 * Never emitted by an un-throttled store.
 *
 * Fires mid-mutation, from inside `markDirty`, so a handler that walks the
 * node tree may observe a half-applied change — e.g. during `moveNode` it
 * lands after the old parent's `removeChild` but before the new parent's
 * `addChild`. Consistent with how `node.transitioned` already behaves.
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
 * and when `deserialize` drops the pending state wholesale. That pairing
 * is what lets a consumer maintain a live set of withheld nodes without
 * leaking.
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
   * Internal dirty-marks coalesced into this single publish. Not a count
   * of store operations — see {@link PendingPublish.coalesced}.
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
