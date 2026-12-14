/**
 * Opt-in transition throttling. See
 * `docs/superpowers/specs/2026-08-03-transition-throttling-design.md`.
 *
 * Nothing here runs unless the consumer passes a `throttle` policy to the
 * `Store` constructor; the un-throttled path stays identity-equal to truth.
 */

import type { CollapsePolicy } from './collapse.js';
import { InvalidThrottlePolicyError } from './errors.js';
import type { NavigationPolicy } from './focus/resolve.js';
import type { SuccessorPolicy } from './focus/successor.js';
import { viewOf } from './fsm.js';
import type { Node, NodeId } from './node.js';
import { trace } from './trace.js';

/** The FSM machines a node can carry; dwell is configured per machine. */
export type MachineName = 'lifecycle' | 'transit' | 'focus';

/** Opaque to windease; the clock implementation owns its meaning. */
export type TimerHandle = unknown;

/**
 * Injectable time source. Tests supply a `FakeClock` so dwell and stagger
 * assertions are deterministic — windease has snapshot round-trip and
 * history tests that real timers would make flaky.
 */
export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): TimerHandle;
  clearTimeout(h: TimerHandle): void;
}

/**
 * The default {@link Clock}, backed by `Date.now` and `setTimeout`. Pass a
 * fake one in `StoreOptions.clock` to drive throttling deterministically in
 * tests.
 */
export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/**
 * How the store paces what it publishes to subscribers. Purely presentational:
 * truth is updated immediately either way, and only the published view — what
 * `getNode` and the React hooks see — is delayed.
 *
 * Validated when the store is constructed; a bad field throws
 * `InvalidThrottlePolicyError` rather than degrading at runtime.
 */
export interface ThrottlePolicy {
  /**
   * Flush window in ms. Omit for microtask scheduling (the default). Must
   * be a finite number \>= 0 if provided. `0` is legal and meaningful — a
   * real zero-delay timer, distinct from omitting the field.
   */
  notifyMs?: number;
  /**
   * Per-machine minimum dwell in ms. Machines omitted are not gated. Each
   * configured value must be a finite number \>= 0.
   */
  dwell?: Partial<Record<MachineName, number>>;
  /**
   * Starvation cap. Defaults to 4x the largest configured dwell. Must be a
   * finite number \>= 0 if provided. `0` disables the cap (see
   * {@link Publisher.isEligible}) rather than forcing an immediate publish.
   */
  maxWaitMs?: number;
  /**
   * Publish at most `batch` newly-eligible nodes every `ms`. `batch` must
   * be a finite integer \>= 1 — an explicit `0` (or any value below 1)
   * would silently starve every dwelling node forever, so it is rejected
   * at construction rather than papered over. `ms` must be a finite
   * number \>= 0.
   */
  stagger?: { batch: number; ms: number };
}

/**
 * Throws `InvalidThrottlePolicyError` for any field whose value would
 * silently misbehave rather than do something sensible. Called once, at
 * `Publisher` construction — a bad policy fails loudly up front instead of
 * quietly never publishing.
 */
function validateThrottlePolicy(policy: ThrottlePolicy): void {
  const reject = (field: string, value: unknown, requirement: string): never => {
    throw new InvalidThrottlePolicyError(
      field,
      value,
      `ThrottlePolicy.${field} must be ${requirement} (got ${String(value)})`,
    );
  };

  if (policy.notifyMs !== undefined) {
    if (!Number.isFinite(policy.notifyMs) || policy.notifyMs < 0) {
      reject('notifyMs', policy.notifyMs, 'a finite number >= 0');
    }
  }

  if (policy.dwell) {
    for (const [machine, ms] of Object.entries(policy.dwell)) {
      if (ms === undefined) continue;
      if (!Number.isFinite(ms) || ms < 0) {
        reject(`dwell.${machine}`, ms, 'a finite number >= 0');
      }
    }
  }

  if (policy.maxWaitMs !== undefined) {
    if (!Number.isFinite(policy.maxWaitMs) || policy.maxWaitMs < 0) {
      reject('maxWaitMs', policy.maxWaitMs, 'a finite number >= 0');
    }
  }

  if (policy.stagger) {
    const { batch, ms } = policy.stagger;
    if (!Number.isFinite(batch) || !Number.isInteger(batch) || batch < 1) {
      reject('stagger.batch', batch, 'a finite integer >= 1');
    }
    if (!Number.isFinite(ms) || ms < 0) {
      reject('stagger.ms', ms, 'a finite number >= 0');
    }
  }
}

/** Constructor options for `Store`, covering publish pacing and the policies
 *  a consumer may replace. */
export interface StoreOptions {
  throttle?: ThrottlePolicy;
  clock?: Clock;
  /** Replaces the built-in focus-successor rule. See {@link SuccessorPolicy}. */
  successorPolicy?: SuccessorPolicy;
  /** Replaces the built-in navigation resolution. See {@link NavigationPolicy}. */
  navigationPolicy?: NavigationPolicy;
  /** @deprecated Use `successorPolicy`, which wins when both are set. */
  chooseSuccessor?: SuccessorPolicy;
  /** @deprecated Use `navigationPolicy`, which wins when both are set. */
  resolveNavigation?: NavigationPolicy;
  /** Decides what an empty container collapses to. See {@link CollapsePolicy}. */
  collapsePolicy?: CollapsePolicy;
}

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
   * store was constructed with (`Date.now()` unless one was injected).
   *
   * Which gate is binding, in precedence order: `bypass` releases the
   * node immediately and outranks everything below it; otherwise, when
   * `eligibleAt` is less than `touched + dwellMs`, the `maxWaitMs`
   * starvation cap is what will release this node rather than the dwell
   * debounce.
   */
  eligibleAt: number;
}

interface DirtyEntry {
  id: NodeId;
  /** Other dirty entries changed by the same structural mutation. */
  group?: ReadonlySet<DirtyEntry>;
  /** clock.now() when this node first went dirty and has stayed dirty. */
  since: number;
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
  /** Machine whose dwell set the current `dwellMs`; null when ungated. */
  machine: MachineName | null;
  /** Structural change (register/unregister/move); bypasses dwell entirely. */
  bypass: boolean;
  /** Dirty-marks that landed while this entry was already pending. */
  coalesced: number;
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

export interface PublisherDeps {
  /** Live reference to the Store's truth map. Never copied wholesale. */
  truth: ReadonlyMap<NodeId, Node>;
  policy: ThrottlePolicy | undefined;
  clock: Clock;
  readGlobals: () => { rootIds: readonly NodeId[]; focusedId: NodeId | null };
  notify: () => void;
  /**
   * Called when a node starts being withheld. Optional so test harnesses
   * and any future embedder can omit it; `Store` always supplies it.
   */
  onPending?: (payload: ThrottlePendingPayload) => void;
  /**
   * Called when a withheld node reaches the published view. Optional so
   * test harnesses and any future embedder can omit it; `Store` always
   * supplies it.
   */
  onPublished?: (payload: ThrottlePublishedPayload) => void;
}

/**
 * The record a throttled store publishes for `node`: the same fields, with
 * each machine frozen at its current state. Truth's machines mutate in place,
 * so sharing them would let a dwelling record read truth's state.
 */
function publishedRecord(node: Node): Node {
  const out: Node = { ...node, lifecycle: viewOf(node.lifecycle) };
  if (node.focus) out.focus = viewOf(node.focus);
  if (node.membership) {
    out.membership = { ...node.membership, transit: viewOf(node.membership.transit) };
  }
  return out;
}

type ScheduledFlush = {
  kind: 'notify' | 'dwell' | 'stagger';
  at: number;
  timer: TimerHandle | null;
};

/**
 * Owns the published projection of the store.
 *
 * With no policy the Publisher is in **passthrough**: `nodes` returns the
 * truth map by identity, dirty marking is a no-op, and scheduling is the
 * plain `queueMicrotask` the Store has always used. Nothing is allocated
 * and nothing is tracked, so an un-throttled Store pays no cost.
 */
export class Publisher {
  readonly passthrough: boolean;

  private readonly truth: ReadonlyMap<NodeId, Node>;
  private readonly policy: ThrottlePolicy | undefined;
  private readonly clock: Clock;
  private readonly readGlobals: PublisherDeps['readGlobals'];
  private readonly notify: () => void;
  private readonly onPending: PublisherDeps['onPending'];
  private readonly onPublished: PublisherDeps['onPublished'];

  private readonly publishedNodes: Map<NodeId, Node> | null;
  private publishedRootIds: readonly NodeId[] = [];
  private publishedFocusedId: NodeId | null = null;

  // Allocated only for a throttled Publisher — see the class doc. Every
  // read site is reached exclusively via a `!this.passthrough` guard (or,
  // in `flush()`/`scheduleNextWave()`/`scheduleRecheck()`, code that only
  // runs after `flush()`'s own passthrough early-return), so the non-null
  // assertions below are safe.
  private readonly dirty: Map<NodeId, DirtyEntry> | null;
  private readonly registrationOrder: Map<NodeId, number> | null;
  private nextRegistration = 0;
  private globalsDirty = false;
  private scheduled: ScheduledFlush | undefined;
  private flushing = 0;
  private readonly maxWaitMs: number;

  constructor(deps: PublisherDeps) {
    if (deps.policy) validateThrottlePolicy(deps.policy);

    this.truth = deps.truth;
    this.policy = deps.policy;
    this.clock = deps.clock;
    this.readGlobals = deps.readGlobals;
    this.notify = deps.notify;
    this.onPending = deps.onPending;
    this.onPublished = deps.onPublished;
    this.passthrough = deps.policy === undefined;
    this.publishedNodes = this.passthrough ? null : new Map();
    this.dirty = this.passthrough ? null : new Map();
    this.registrationOrder = this.passthrough ? null : new Map();

    const dwells = Object.values(deps.policy?.dwell ?? {}).filter(
      (v): v is number => typeof v === 'number',
    );
    const largestDwell = dwells.length > 0 ? Math.max(...dwells) : 0;
    this.maxWaitMs = deps.policy?.maxWaitMs ?? largestDwell * 4;
  }

  // ===== Published reads =====

  get nodes(): ReadonlyMap<NodeId, Node> {
    return this.passthrough ? this.truth : (this.publishedNodes as Map<NodeId, Node>);
  }

  get rootIds(): readonly NodeId[] {
    return this.passthrough ? this.readGlobals().rootIds : this.publishedRootIds;
  }

  get focusedId(): NodeId | null {
    return this.passthrough ? this.readGlobals().focusedId : this.publishedFocusedId;
  }

  /**
   * What is currently being withheld for `id`, or `null` if nothing is —
   * either the node is clean, or this Publisher is in passthrough, which
   * tracks nothing and so can never withhold anything. Covers node
   * updates only — withheld global state (`rootIds`, `focusedId`) is
   * tracked separately and is not reflected here.
   */
  getPending(id: NodeId): PendingPublish | null {
    if (this.passthrough) return null;
    const entry = (this.dirty as Map<NodeId, DirtyEntry>).get(id);
    if (entry === undefined) return null;
    return {
      since: entry.since,
      touched: entry.touched,
      dwellMs: entry.dwellMs,
      machine: entry.machine,
      bypass: entry.bypass,
      coalesced: entry.coalesced,
      eligibleAt: this.eligibleAt(entry),
    };
  }

  // ===== Dirty marking =====

  /**
   * Only a dwell-gated FSM transition restarts the debounce clock
   * (`touched`). A call with no `machine` tag — or one whose machine has no
   * configured dwell — still marks the node dirty (so it publishes on the
   * usual window/dwell schedule) but must NOT push the deadline out, or a
   * dwelling node fed a steady stream of ordinary field writes (activity,
   * placement, meta) would never go quiet and would ride `maxWaitMs`
   * instead of `dwellMs`. `since` (which drives `maxWaitMs`) is never
   * touched here either way.
   */
  markDirty(id: NodeId, opts?: { machine?: MachineName; bypass?: boolean }): void {
    if (!this.passthrough) {
      const dirty = this.dirty as Map<NodeId, DirtyEntry>;
      if (this.truth.has(id) && !this.registrationOrder?.has(id)) {
        this.registrationOrder?.set(id, this.nextRegistration++);
      }
      const now = this.clock.now();
      const dwellForMachine = opts?.machine ? (this.policy?.dwell?.[opts.machine] ?? 0) : 0;
      const restartsDebounce = dwellForMachine > 0;
      const existing = dirty.get(id);
      if (existing) {
        existing.coalesced++;
        if (restartsDebounce) existing.touched = now;
        // A node dwells for the longest gate that applies to it. The
        // `?? null` here is unreachable: `dwellForMachine > 0` is only
        // true when `opts.machine` produced it, so `opts?.machine` is
        // always set on this branch — `machine` never gets cleared by a
        // winning dwell.
        if (dwellForMachine > existing.dwellMs) {
          existing.dwellMs = dwellForMachine;
          existing.machine = opts?.machine ?? null;
        }
        if (opts?.bypass) existing.bypass = true;
      } else {
        const entry: DirtyEntry = {
          id,
          since: now,
          touched: now,
          dwellMs: dwellForMachine,
          // Same invariant as above: dwellForMachine > 0 implies opts.machine is set.
          machine: dwellForMachine > 0 ? (opts?.machine ?? null) : null,
          bypass: opts?.bypass ?? false,
          coalesced: 0,
        };
        dirty.set(id, entry);
        // No dwell in the message: this fires on entry creation, and the
        // gate is raised by a later mark in the same mutation. The mark
        // that created the entry is named instead — usually 'untagged',
        // since that's the mark that typically wins the race.
        trace(
          'throttle',
          `pending: ${id} withheld from ${now} (mark: ${opts?.machine ?? 'untagged'}${opts?.bypass ? ', bypass' : ''})`,
        );
        this.onPending?.({ id, since: now });
      }
    }
    this.schedule();
  }

  /** Publish the already-marked records of one structural mutation together. */
  joinStructuralChanges(ids: readonly NodeId[]): void {
    if (!this.dirty) return;
    const entries = new Set<DirtyEntry>();
    for (const id of ids) {
      const entry = this.dirty.get(id);
      if (!entry) continue;
      entries.add(entry);
      for (const member of entry.group ?? []) entries.add(member);
    }
    for (const entry of entries) entry.group = entries;
  }

  markGlobalsDirty(): void {
    if (!this.passthrough) this.globalsDirty = true;
    this.schedule();
  }

  // ===== Scheduling =====

  schedule(): void {
    if (this.flushing > 0 && this.policy?.stagger) return;
    const delay = this.policy?.notifyMs;
    if (this.scheduled) {
      if (this.scheduled.kind !== 'dwell') return;
      if (this.clock.now() + (delay ?? 0) >= this.scheduled.at) return;
      this.cancelScheduled();
    }
    this.arm('notify', delay);
  }

  private arm(kind: ScheduledFlush['kind'], delay: number | undefined): void {
    const flush: ScheduledFlush = {
      kind,
      at: kind === 'dwell' ? this.clock.now() + (delay ?? 0) : 0,
      timer: null,
    };
    this.scheduled = flush;
    const run = () => {
      if (this.scheduled !== flush) return;
      this.scheduled = undefined;
      this.flush(false);
    };
    if (delay === undefined) queueMicrotask(run);
    else flush.timer = this.clock.setTimeout(run, delay);
  }

  private cancelScheduled(): void {
    if (this.scheduled?.timer != null) this.clock.clearTimeout(this.scheduled.timer);
    this.scheduled = undefined;
  }

  /** Publish everything pending right now, bypassing every gate. */
  flushNow(): void {
    this.cancelScheduled();
    trace('throttle', `flushNow: bypassing gates for ${this.dirty?.size ?? 0} dirty node(s)`);
    this.flush(true);
  }

  /**
   * Drop all pending state and resync published to truth. Used by
   * `deserialize`. Notifies synchronously and unconditionally — hydration
   * always changes everything, so callers (e.g. the upcoming
   * `Store.deserialize`) must not notify a second time after calling this.
   *
   * That "must not notify twice" guarantee is about the caller's own
   * follow-up notify, not about re-entrancy: if a `throttle.published`
   * listener re-enters `reset()` (or `flushNow()`) from inside a wave
   * `flush()` is running, that outer `flush()` still calls its own
   * `notify()` afterwards — so two notifies can happen in that case. This
   * is harmless (one extra render) and not something `reset()` can or
   * should prevent.
   */
  reset(): void {
    this.cancelScheduled();

    // Drain rather than clear: every `throttle.pending` must be balanced
    // by exactly one `throttle.published`, or a consumer tracking
    // withheld nodes leaks across a hydrate.
    //
    // Snapshot the entries, then sync-delete-emit one at a time — the same
    // order `flush()`'s wave loop uses, and for the same reason. A
    // listener that re-dirties an id must either coalesce into an entry
    // still queued to drain, or start a genuinely new episode; clearing
    // the whole map upfront instead makes a re-dirtied id emit `pending`
    // *before* its `published`, so a consumer's withheld-set transiently
    // reports a still-withheld node as settled.
    //
    // There is deliberately no trailing `clear()`: ids a listener creates
    // during the drain were never in the snapshot, so they survive
    // without one.
    this.globalsDirty = false;
    if (this.publishedNodes) {
      this.publishedNodes.clear();
      this.registrationOrder?.clear();
      for (const [id, node] of this.truth) {
        this.publishedNodes.set(id, publishedRecord(node));
        this.registrationOrder?.set(id, this.nextRegistration++);
      }
      const g = this.readGlobals();
      this.publishedRootIds = [...g.rootIds];
      this.publishedFocusedId = g.focusedId;
    }

    const dirty = this.dirty;
    if (dirty !== null && dirty.size > 0) {
      const drainedAt = this.clock.now();
      for (const [id, entry] of [...dirty]) {
        // A nested reset or flush may have drained the original episode.
        if (dirty.get(id) !== entry) continue;
        // The wholesale resync above already ran, so it can't see a truth
        // mutation a listener makes for an id still queued at this point —
        // e.g. an onPublished handler for an earlier id in this same drain
        // that writes `truth` and re-dirties a later one. Sync this id's
        // slot individually, the same way flush()'s wave loop does, so the
        // published view can't go stale with nothing left pending to heal it.
        const node = this.truth.get(id);
        if (node === undefined) this.publishedNodes?.delete(id);
        else this.publishedNodes?.set(id, publishedRecord(node));
        dirty.delete(id);
        if (!node) this.registrationOrder?.delete(id);
        this.publishGlobals();
        this.emitPublished(id, entry, drainedAt, node === undefined);
      }
    }

    trace('throttle', `reset: published resynced to truth (${this.nodes.size} node(s))`);
    this.notify();
  }

  private flush(full: boolean): void {
    if (!this.publishedNodes || !this.dirty) {
      this.notify();
      return;
    }
    this.flushing++;
    try {
      this.publishWave(this.publishedNodes, this.dirty, full);
    } finally {
      this.flushing--;
    }
  }

  private publishWave(
    published: Map<NodeId, Node>,
    dirty: Map<NodeId, DirtyEntry>,
    full: boolean,
  ): void {
    const now = this.clock.now();
    const snapshot = new Map(dirty);
    const entries = [...snapshot].sort(
      ([x, a], [y, b]) =>
        a.since - b.since ||
        (this.registrationOrder?.get(x) ?? Infinity) - (this.registrationOrder?.get(y) ?? Infinity),
    );
    const batch = full ? Infinity : (this.policy?.stagger?.batch ?? Infinity);
    let publishedCount = 0;

    for (const [id, entry] of entries) {
      if (publishedCount >= batch) break;
      if (dirty.get(id) !== entry) continue;
      const group = this.linkedEntries(id, entry, dirty);
      if (
        group.some(
          ([memberId, member]) =>
            snapshot.get(memberId) !== member || (!full && !this.isEligible(member, now)),
        )
      )
        continue;

      // Commit every member before emitting synchronous events, so a reader
      // sees a matching parent and child order or a complete focus handoff.
      const notices = group.map(([memberId, member]) => {
        const node = this.truth.get(memberId);
        if (node) published.set(memberId, publishedRecord(node));
        else {
          published.delete(memberId);
          this.registrationOrder?.delete(memberId);
        }
        dirty.delete(memberId);
        return { memberId, member, removed: node === undefined };
      });
      this.publishGlobals();
      publishedCount += notices.length;
      for (const { memberId, member, removed } of notices) {
        this.emitPublished(memberId, member, now, removed);
      }
    }

    this.publishGlobals();
    if (publishedCount > 0 || dirty.size === 0) {
      trace('throttle', `flush: published ${publishedCount}, still held ${dirty.size}`);
      this.notify();
    }
    if (dirty.size > 0) this.scheduleNextWave(publishedCount >= batch);
  }

  private linkedEntries(
    id: NodeId,
    entry: DirtyEntry,
    dirty: ReadonlyMap<NodeId, DirtyEntry>,
  ): [NodeId, DirtyEntry][] {
    const linked: [NodeId, DirtyEntry][] = [[id, entry]];
    const seen = new Set([id]);
    const add = (key: NodeId | undefined, member: DirtyEntry | undefined) => {
      if (key === undefined || member === undefined || seen.has(key)) return;
      seen.add(key);
      linked.push([key, member]);
    };
    const oldFocus = this.publishedFocusedId;
    const nextFocus = this.readGlobals().focusedId;
    for (const [key, member] of linked) {
      for (const related of member.group ?? []) {
        if (dirty.get(related.id) === related) add(related.id, related);
      }
      if (oldFocus && nextFocus && oldFocus !== nextFocus) {
        if (key === oldFocus) add(nextFocus, dirty.get(nextFocus));
        if (key === nextFocus) add(oldFocus, dirty.get(oldFocus));
      }
    }
    return linked;
  }

  private publishGlobals(): void {
    const published = this.publishedNodes;
    if (!published || !this.globalsDirty) return;
    const truth = this.readGlobals();
    const rootIds = truth.rootIds.filter((id) => published.has(id));
    for (const [index, id] of this.publishedRootIds.entries()) {
      // A removed root remains visible until its own deletion publishes.
      if (published.has(id) && !truth.rootIds.includes(id)) rootIds.splice(index, 0, id);
    }
    if (
      rootIds.length !== this.publishedRootIds.length ||
      rootIds.some((id, index) => id !== this.publishedRootIds[index])
    ) {
      this.publishedRootIds = rootIds;
    }
    const old = this.publishedFocusedId;
    if (
      (old === null || published.get(old)?.focus?.state !== 'focused') &&
      (truth.focusedId === null || published.get(truth.focusedId)?.focus?.state === 'focused')
    ) {
      this.publishedFocusedId = truth.focusedId;
    }
    this.globalsDirty =
      this.publishedFocusedId !== truth.focusedId ||
      rootIds.length !== truth.rootIds.length ||
      rootIds.some((id, index) => id !== truth.rootIds[index]);
  }

  /**
   * `forced` means the node published without going quiet first — the
   * `maxWaitMs` cap fired, or a `flushNow()` / `reset()` drained it while
   * its dwell debounce was still being restarted. A node that had already
   * settled, or was never dwell-gated at all, is NOT forced even when a
   * drain is what finally published it: it had no gate left to escape.
   */
  private emitPublished(id: NodeId, entry: DirtyEntry, now: number, removed: boolean): void {
    const heldMs = now - entry.since;
    const forced = entry.dwellMs > 0 && !entry.bypass && now - entry.touched < entry.dwellMs;
    trace(
      'throttle',
      `published: ${id} held ${heldMs}ms, ${entry.coalesced} coalesced${forced ? ' (forced)' : ''}${removed ? ' (removed)' : ''}`,
    );
    this.onPublished?.({ id, heldMs, coalesced: entry.coalesced, forced });
  }

  /** Wake for the next stagger wave or the first group whose dwell settles. */
  private scheduleNextWave(staggered: boolean): void {
    if (this.scheduled || !this.dirty) return;
    const waveMs = this.policy?.stagger?.ms;
    if (staggered && waveMs !== undefined) {
      this.arm('stagger', waveMs);
      return;
    }
    let earliest = Infinity;
    const checked = new Set<NodeId>();
    for (const [id, entry] of this.dirty) {
      if (checked.has(id)) continue;
      let due = 0;
      for (const [memberId, member] of this.linkedEntries(id, entry, this.dirty)) {
        checked.add(memberId);
        due = Math.max(due, this.eligibleAt(member));
      }
      earliest = Math.min(earliest, due);
    }
    if (Number.isFinite(earliest)) this.arm('dwell', Math.max(0, earliest - this.clock.now()));
  }

  /**
   * The earliest moment `entry`'s gate opens: its dwell debounce or the
   * `maxWaitMs` starvation cap, whichever lands first. An entry that is
   * not dwell-gated (`bypass`, or `dwellMs === 0`) opened its gate the
   * moment it went dirty, so it reports `since`.
   *
   * A pure function of the entry — it never reads the clock, so two
   * callers in the same tick always agree. Single source of truth for
   * `isEligible`, `scheduleRecheck`, and the public `getPending`
   * descriptor; do not re-inline this expression at a call site.
   */
  private eligibleAt(entry: DirtyEntry): number {
    if (entry.bypass || entry.dwellMs === 0) return entry.since;
    const byDwell = entry.touched + entry.dwellMs;
    const byMaxWait = this.maxWaitMs > 0 ? entry.since + this.maxWaitMs : Number.POSITIVE_INFINITY;
    return Math.min(byDwell, byMaxWait);
  }

  /**
   * A node publishes once it has been quiet for `dwellMs`, or when
   * `maxWaitMs` has elapsed since it first went dirty — the starvation cap
   * that stops a permanently-noisy node from never updating.
   */
  private isEligible(entry: DirtyEntry, now: number): boolean {
    // `eligibleAt` already special-cases these, so this guard is not what
    // makes the boolean correct — it keeps a fresh un-gated entry from
    // falling into the maxWait trace below and being mislabeled. A node
    // marked `{ machine, bypass: true }` has a real `dwellMs` it never
    // waited on; without this it would log a starvation publish that
    // never happened.
    if (entry.bypass || entry.dwellMs === 0) return true;
    if (now < this.eligibleAt(entry)) return false;
    // The gate opened. If the dwell debounce isn't what opened it, the
    // starvation cap did — that's the interesting case to log.
    if (now - entry.touched < entry.dwellMs) {
      trace(
        'throttle',
        `maxWait forced publish after ${now - entry.since}ms (${entry.coalesced} coalesced)`,
      );
    }
    return true;
  }
}
