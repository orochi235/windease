import { viewOf } from '../../fsm.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import type { DirtyEntry, PublisherState } from './state.js';

/** Announce the start of an episode once, before any observer can drain it. */
export function emitPending(s: PublisherState, entry: DirtyEntry): void {
  if (entry.pendingAnnounced) return;
  entry.pendingAnnounced = true;
  s.onPending?.({ id: entry.id, since: entry.since });
}

/**
 * The record a throttled store publishes for `node`: the same fields, with
 * each machine frozen at its current state. Truth's machines mutate in place,
 * so sharing them would let a dwelling record read truth's state.
 */
export function publishedRecord(node: Node): Node {
  const out: Node = { ...node, lifecycle: viewOf(node.lifecycle) };
  if (node.focus) out.focus = viewOf(node.focus);
  if (node.membership) {
    out.membership = { ...node.membership, transit: viewOf(node.membership.transit) };
  }
  return out;
}

/**
 * `forced` means the node published without going quiet first — the
 * `maxWaitMs` cap fired, or a `flushNow()` / `reset()` drained it while
 * its dwell debounce was still being restarted. A node that had already
 * settled, or was never dwell-gated at all, is NOT forced even when a
 * drain is what finally published it: it had no gate left to escape.
 */
export function emitPublished(
  s: PublisherState,
  id: NodeId,
  entry: DirtyEntry,
  now: number,
  removed: boolean,
): void {
  const heldMs = now - entry.since;
  const forced = entry.dwellMs > 0 && !entry.bypass && now - entry.touched < entry.dwellMs;
  trace(
    'throttle',
    `published: ${id} held ${heldMs}ms, ${entry.coalesced} coalesced${forced ? ' (forced)' : ''}${removed ? ' (removed)' : ''}`,
  );
  s.onPublished?.({ id, heldMs, coalesced: entry.coalesced, forced });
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
export function eligibleAt(s: PublisherState, entry: DirtyEntry): number {
  if (entry.bypass || entry.dwellMs === 0) return entry.since;
  const byDwell = entry.touched + entry.dwellMs;
  const byMaxWait = s.maxWaitMs > 0 ? entry.since + s.maxWaitMs : Number.POSITIVE_INFINITY;
  return Math.min(byDwell, byMaxWait);
}

/**
 * A node publishes once it has been quiet for `dwellMs`, or when
 * `maxWaitMs` has elapsed since it first went dirty — the starvation cap
 * that stops a permanently-noisy node from never updating.
 */
export function isEligible(s: PublisherState, entry: DirtyEntry, now: number): boolean {
  // `eligibleAt` already special-cases these, so this guard is not what
  // makes the boolean correct — it keeps a fresh un-gated entry from
  // falling into the maxWait trace below and being mislabeled. A node
  // marked `{ machine, bypass: true }` has a real `dwellMs` it never
  // waited on; without this it would log a starvation publish that
  // never happened.
  if (entry.bypass || entry.dwellMs === 0) return true;
  if (now < eligibleAt(s, entry)) return false;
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
