import { trace } from '../../trace.js';
import { cancelScheduled, flush, notify, publishGroup } from './flush.js';
import { emitPending, publishedRecord } from './gate.js';
import { linkedEntries } from './globals.js';
import { nodesOf, type PublisherState } from './state.js';

/** Publish everything pending right now, bypassing every gate. */
export function flushNow(s: PublisherState): void {
  if (s.notifying && !s.dirty?.size && !s.globalsDirty) return;
  cancelScheduled(s);
  s.notifyAt = undefined;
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
  s.notifyAt = undefined;

  // Drain rather than clear: every `throttle.pending` must be balanced
  // by exactly one `throttle.published`, or a consumer tracking
  // withheld nodes leaks across a hydrate.
  //
  // Snapshot the entries, then sync-delete-emit each linked group in turn,
  // using the same publication rules as a normal wave. A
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
  const published = s.publishedNodes;
  if (dirty && published) {
    const snapshot = new Map(dirty);
    // Keep registrations made by observers on their ordinary notify window.
    // Existing records changed by those observers can be linked to the drain.
    for (const [id, entry] of snapshot) {
      while (dirty.get(id) === entry) {
        const group = linkedEntries(
          s,
          id,
          entry,
          dirty,
          true,
          (key, member) => snapshot.get(key) === member || published.has(key),
        );
        const unannounced = group.find(([, member]) => !member.pendingAnnounced);
        if (unannounced) emitPending(s, unannounced[1]);
        else {
          publishGroup(s, published, dirty, group);
          break;
        }
      }
    }
  }

  trace('throttle', `reset: published resynced to truth (${nodesOf(s).size} node(s))`);
  notify(s);
}
