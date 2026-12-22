import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { cancelScheduled, flush, notify, publishGroup, schedule } from './flush.js';
import { emitPending, focusGate, publishedRecord } from './gate.js';
import { linkedEntries } from './globals.js';
import { type DirtyEntry, nodesOf, type PublisherState } from './state.js';

/** Publish everything pending right now, bypassing every gate. */
export function flushNow(s: PublisherState): void {
  if (s.notifying && !(s.passthrough ? s.scheduled : s.dirty?.size || s.globalsDirty)) return;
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
  let focusBypassed: Set<DirtyEntry> | undefined;
  if (s.dirty?.size) {
    const focus = focusGate(s);
    if (focus.structural) {
      focusBypassed = new Set();
      for (const id of focus.links) {
        const entry = s.dirty.get(id);
        if (entry?.machine === 'focus') focusBypassed.add(entry);
      }
    }
  }
  s.globalsDirty = false;
  if (s.publishedNodes) {
    s.publishedNodes.clear();
    s.publishedLifecycles?.clear();
    s.registrationOrder?.clear();
    for (const [id, node] of s.truth) {
      s.publishedNodes.set(id, publishedRecord(node));
      s.publishedLifecycles?.set(id, node.lifecycle);
      s.registrationOrder?.set(id, s.nextRegistration++);
    }
    const g = s.readGlobals();
    s.publishedRootIds = [...g.rootIds];
    s.publishedFocusedId = g.focusedId;
    s.focusPendingSince = undefined;
  }

  const dirty = s.dirty;
  const published = s.publishedNodes;
  let failure: { error: unknown } | undefined;
  if (dirty && published) {
    const snapshot = new Map(dirty);
    const registrations = new Map(s.registrationOrder ?? []);
    const canDrain = (key: NodeId, member: DirtyEntry) => {
      const live = s.truth.get(key);
      return live
        ? registrations.get(key) === s.registrationOrder?.get(key) && published.has(key)
        : snapshot.get(key) === member || published.has(key);
    };
    for (const [id, entry] of snapshot) {
      while (dirty.get(id) === entry) {
        const group = linkedEntries(s, id, entry, dirty, true);
        // An observer's new registration stays on the ordinary notify window,
        // along with any move or focus handoff that needs that record.
        if (group.some(([key, member]) => !canDrain(key, member))) break;
        const unannounced = group.find(([, member]) => !member.pendingAnnounced);
        try {
          if (unannounced) emitPending(s, unannounced[1]);
          else publishGroup(s, published, dirty, group, focusBypassed);
        } catch (error) {
          failure ??= { error };
        }
        if (!unannounced) break;
      }
    }
  }
  if (!dirty?.size && !s.globalsDirty) {
    cancelScheduled(s);
    s.notifyAt = undefined;
  } else if (!s.scheduled) schedule(s);

  trace('throttle', `reset: published resynced to truth (${nodesOf(s).size} node(s))`);
  try {
    notify(s);
  } catch (error) {
    failure ??= { error };
  }
  if (failure) throw failure.error;
}
