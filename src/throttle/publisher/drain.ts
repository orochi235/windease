import { trace } from '../../trace.js';
import { cancelScheduled, flush, notify } from './flush.js';
import { emitPending, emitPublished, focusGate, forcedAt, publishedRecord } from './gate.js';
import { type DirtyEntry, nodesOf, type PublisherState } from './state.js';

/** Publish everything pending right now, bypassing every gate. */
export function flushNow(s: PublisherState): void {
  if (s.publicationStopped()) return;
  if (s.notifying && !(s.passthrough ? s.scheduled : s.dirty?.size || s.globalsDirty)) return;
  cancelScheduled(s);
  s.notifyAt = undefined;
  trace('throttle', `flushNow: bypassing gates for ${s.dirty?.size ?? 0} dirty node(s)`);
  flush(s, true);
}

/**
 * Drop all pending state and resync published to truth. Used by
 * `deserialize`. Notifies unconditionally, once every event is out:
 * hydration always changes everything, so callers must not notify a second
 * time after calling this.
 */
export function reset(s: PublisherState, settled?: ReadonlyMap<DirtyEntry, number>): void {
  cancelScheduled(s);
  s.notifyAt = undefined;
  if (s.passthrough) notify(s);
  else s.batchEpisodeEvents(() => resync(s, settled));
  trace('throttle', `reset: published resynced to truth (${nodesOf(s).size} node(s))`);
}

/**
 * Every `throttle.pending` is balanced by exactly one `throttle.published`, or
 * a consumer tracking withheld nodes leaks across a hydrate. The episodes end
 * together with the resync, each judged by the gate it was behind, and their
 * edges are held until both are done. A change a listener makes is therefore a
 * new episode, whose `pending` queues behind the edges already waiting.
 */
function resync(s: PublisherState, settled: ReadonlyMap<DirtyEntry, number> | undefined): void {
  const { dirty, publishedNodes: published } = s;
  if (!dirty || !published) return;
  const now = s.clock.now();
  const focus = settled ? undefined : focusGate(s);
  const notices = [...dirty.values()].map((entry) => ({
    entry,
    forced: focus ? forcedAt(s, entry, now, focus) : now < (settled?.get(entry) ?? -Infinity),
    removed: !s.truth.has(entry.id),
  }));
  dirty.clear();
  s.staggerUntil = -Infinity;
  s.revision++;
  s.links = undefined;
  s.globalsDirty = false;
  published.clear();
  s.publishedLifecycles?.clear();
  s.registrationOrder?.clear();
  for (const [id, node] of s.truth) {
    published.set(id, publishedRecord(node));
    s.publishedLifecycles?.set(id, node.lifecycle);
    s.registrationOrder?.set(id, s.nextRegistration++);
  }
  const { rootIds, focusedId } = s.readGlobals();
  s.publishedRootIds = [...rootIds];
  s.publishedFocusedId = focusedId;
  s.focusEpisode = undefined;

  for (const { entry } of notices) emitPending(s, entry);
  for (const { entry, removed, forced } of notices) {
    emitPublished(s, entry.id, entry, now, removed, forced);
  }
  notify(s);
}
