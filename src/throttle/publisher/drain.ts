import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { flush } from './flush.js';
import { emitPublished, publishedRecord } from './gate.js';
import { type DirtyEntry, nodesOf, type PublisherState } from './state.js';

function cancelTimer(s: PublisherState): void {
  if (s.timer !== null) {
    s.clock.clearTimeout(s.timer);
    s.timer = null;
  }
}

/** Publish everything pending right now, bypassing every gate. */
export function flushNow(s: PublisherState): void {
  cancelTimer(s);
  // A queued microtask can't be cancelled; clearing `scheduled` makes it
  // a no-op when it lands.
  s.scheduled = false;
  const bypassed = s.passthrough ? 0 : (s.dirty as Map<NodeId, DirtyEntry>).size;
  trace('throttle', `flushNow: bypassing gates for ${bypassed} dirty node(s)`);
  s.forceFullFlush = true;
  flush(s);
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
export function reset(s: PublisherState): void {
  cancelTimer(s);
  s.scheduled = false;

  // Drain rather than clear: every `throttle.pending` must be balanced
  // by exactly one `throttle.published`, or a consumer tracking
  // withheld nodes leaks across a hydrate.
  //
  // Snapshot the ids, then sync-delete-emit one at a time — the same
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
  s.globalsDirty = false;
  if (s.publishedNodes) {
    s.publishedNodes.clear();
    for (const [id, node] of s.truth) s.publishedNodes.set(id, publishedRecord(node));
    const g = s.readGlobals();
    s.publishedRootIds = [...g.rootIds];
    s.publishedFocusedId = g.focusedId;
  }

  const dirty = s.dirty;
  if (dirty !== null && dirty.size > 0) {
    const drainedAt = s.clock.now();
    for (const id of [...dirty.keys()]) {
      const entry = dirty.get(id);
      // A nested reset() or a flush() from a listener may already have
      // drained this id.
      if (entry === undefined) continue;
      // The wholesale resync above already ran, so it can't see a truth
      // mutation a listener makes for an id still queued at this point —
      // e.g. an onPublished handler for an earlier id in this same drain
      // that writes `truth` and re-dirties a later one. Sync this id's
      // slot individually, the same way flush()'s wave loop does, so the
      // published view can't go stale with nothing left pending to heal it.
      const node = s.truth.get(id);
      if (node === undefined) s.publishedNodes?.delete(id);
      else s.publishedNodes?.set(id, publishedRecord(node));
      dirty.delete(id);
      emitPublished(s, id, entry, drainedAt, node === undefined);
    }
  }

  trace('throttle', `reset: published resynced to truth (${nodesOf(s).size} node(s))`);
  s.notify();
}
