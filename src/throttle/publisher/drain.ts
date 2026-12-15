import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  cancelScheduled,
  flush,
  notify,
  projectPublishedOrders,
  syncPublishedRecord,
} from './flush.js';
import { emitPending, emitPublished, publishedRecord } from './gate.js';
import { publishGlobals } from './globals.js';
import { nodesOf, type PublisherState } from './state.js';

/** Publish everything pending right now, bypassing every gate. */
export function flushNow(s: PublisherState): void {
  if (s.notifying && !s.dirty?.size && !s.globalsDirty) return;
  cancelScheduled(s);
  trace('throttle', `flushNow: bypassing gates for ${s.dirty?.size ?? 0} dirty node(s)`);
  flush(s, true);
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
  cancelScheduled(s);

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
  s.globalsDirty = false;
  if (s.publishedNodes) {
    s.publishedNodes.clear();
    s.registrationOrder?.clear();
    for (const [id, node] of s.truth) {
      s.publishedNodes.set(id, publishedRecord(node));
      s.registrationOrder?.set(id, s.nextRegistration++);
    }
    const g = s.readGlobals();
    s.publishedRootIds = [...g.rootIds];
    s.publishedFocusedId = g.focusedId;
  }

  const dirty = s.dirty;
  if (dirty !== null && dirty.size > 0) {
    for (const [id, entry] of [...dirty]) {
      // A nested reset or flush may have drained the original episode.
      if (dirty.get(id) !== entry) continue;
      emitPending(s, entry);
      if (dirty.get(id) !== entry) continue;
      // The wholesale resync above already ran, so it can't see a truth
      // mutation a listener makes for an id still queued at this point —
      // e.g. an onPublished handler for an earlier id in this same drain
      // that writes `truth` and re-dirties a later one. Sync this id's
      // slot individually, the same way flush()'s wave loop does, so the
      // published view can't go stale with nothing left pending to heal it.
      const drainedAt = s.clock.now();
      const node = s.truth.get(id);
      if (s.publishedNodes) {
        const affectedOrders = new Set<NodeId>();
        syncPublishedRecord(s.publishedNodes, id, node, affectedOrders);
        projectPublishedOrders(s.publishedNodes, affectedOrders);
      }
      dirty.delete(id);
      if (!node) s.registrationOrder?.delete(id);
      publishGlobals(s);
      emitPublished(s, id, entry, drainedAt, node === undefined);
    }
  }

  trace('throttle', `reset: published resynced to truth (${nodesOf(s).size} node(s))`);
  notify(s);
}
