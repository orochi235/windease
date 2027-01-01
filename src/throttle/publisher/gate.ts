import { viewOf } from '../../fsm.js';
import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { publicationLinks } from './globals.js';
import type { DirtyEntry, PublisherState } from './state.js';

/** Announce the start of an episode once, before any observer can drain it. */
export function emitPending(s: PublisherState, entry: DirtyEntry): void {
  if (entry.pendingAnnounced) return;
  entry.pendingAnnounced = true;
  s.onPending?.({ id: entry.id, since: entry.since }, () => {
    entry.pendingAnnounced = false;
  });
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
  forced: boolean,
): void {
  const heldMs = now - entry.since;
  if (forced && s.maxWaitMs > 0 && heldMs >= s.maxWaitMs) {
    trace('throttle', `maxWait forced publish after ${heldMs}ms (${entry.coalesced} coalesced)`);
  }
  trace(
    'throttle',
    `published: ${id} held ${heldMs}ms, ${entry.coalesced} coalesced${forced ? ' (forced)' : ''}${removed ? ' (removed)' : ''}`,
  );
  s.onPublished?.({ id, heldMs, coalesced: entry.coalesced, forced });
}

export function focusGate(s: PublisherState) {
  const publication = publicationLinks(s);
  const links = publication.focus;
  const focusHandoff = s.publishedFocusedId !== s.readGlobals().focusedId;
  const structural =
    focusHandoff &&
    [...links].some(
      (id) =>
        s.dirty?.get(id)?.bypass && s.publishedLifecycles?.get(id) !== s.truth.get(id)?.lifecycle,
    );
  const episode = s.focusEpisode;
  const deadline = s.maxWaitMs > 0 && episode ? episode.since + s.maxWaitMs : Infinity;
  return { publication, links, structural, deadline, notifyAt: episode?.notifyAt ?? Infinity };
}

type FocusGate = ReturnType<typeof focusGate>;

/**
 * When the notify window of the handoff in `group` closed, or `Infinity` when
 * it holds none. A record that joins a handoff publishes with it, so a stream
 * of fresh focus targets cannot each hold it for a window of their own.
 */
export function handoffNotifyAt(group: readonly [NodeId, DirtyEntry][], focus: FocusGate): number {
  return focus.links.size > 0 && group.some(([id]) => focus.links.has(id))
    ? focus.notifyAt
    : Infinity;
}

/** A structural group shares its own bypass, which opens every dwell. */
function bypassesDwell(s: PublisherState, entry: DirtyEntry): boolean {
  if (entry.bypass) return true;
  for (const member of entry.group ?? []) {
    if (member.bypass && s.dirty?.get(member.id) === member) return true;
  }
  return false;
}

/** When `dwell` has gone quiet. One that gates nothing was never closed. */
function quietAt(entry: DirtyEntry, dwell: { touched: number; dwellMs: number }): number {
  return dwell.dwellMs === 0 ? entry.since : dwell.touched + dwell.dwellMs;
}

/**
 * When every dwell that applies to `entry` has gone quiet. A registration or
 * removal waives the focus dwell of its handoff partners, and only that: a
 * partner's own lifecycle or transit dwell still holds it.
 */
export function settledAt(s: PublisherState, entry: DirtyEntry, focus: FocusGate): number {
  if (bypassesDwell(s, entry)) return entry.since;
  return quietAt(entry, focus.structural && focus.links.has(entry.id) ? entry.unfocused : entry);
}

export function forcedAt(
  s: PublisherState,
  entry: DirtyEntry,
  now: number,
  focus: FocusGate,
): boolean {
  return now < settledAt(s, entry, focus);
}

/**
 * The earliest moment `entry`'s gate opens: its dwell debounce or the
 * `maxWaitMs` starvation cap, whichever lands first. An entry that is
 * not dwell-gated (`bypass`, or `dwellMs === 0`) opened its gate the
 * moment it went dirty, so it reports `since`.
 *
 * A pending focus handoff has a cap of its own, counted from when published
 * focus fell behind. It ends the focus dwell of the records in the handoff and
 * leaves their other dwells to run.
 *
 * A pure function of the entry — it never reads the clock, so two
 * callers in the same tick always agree. Single source of truth for
 * `isEligible`, `scheduleRecheck`, and the public `getPending`
 * descriptor; do not re-inline this expression at a call site.
 */
export function eligibleAt(s: PublisherState, entry: DirtyEntry, focus: FocusGate): number {
  const settled = settledAt(s, entry, focus);
  const byMaxWait = s.maxWaitMs > 0 ? entry.since + s.maxWaitMs : Infinity;
  const byHandoff = focus.links.has(entry.id)
    ? Math.max(entry.since, focus.deadline, quietAt(entry, entry.unfocused))
    : Infinity;
  return Math.min(settled, byMaxWait, byHandoff);
}

/**
 * A node publishes once it has been quiet for `dwellMs`, or when
 * `maxWaitMs` has elapsed since it first went dirty — the starvation cap
 * that stops a permanently-noisy node from never updating.
 */
export function isEligible(
  s: PublisherState,
  entry: DirtyEntry,
  now: number,
  focus: FocusGate,
): boolean {
  return now >= eligibleAt(s, entry, focus);
}
