import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { eligibleAt, emitPublished, isEligible, publishedRecord } from './gate.js';
import type { DirtyEntry, PublisherState } from './state.js';

/** Arm one flush: on a microtask, or after `notifyMs` when the policy sets one. */
export function schedule(s: PublisherState): void {
  if (s.scheduled) return;
  s.scheduled = true;
  const windowMs = s.policy?.notifyMs;
  if (windowMs === undefined) {
    queueMicrotask(() => runFlush(s));
  } else {
    s.timer = s.clock.setTimeout(() => runFlush(s), windowMs);
  }
}

function runFlush(s: PublisherState): void {
  // flushNow() may have already drained us.
  if (!s.scheduled) return;
  s.scheduled = false;
  s.timer = null;
  flush(s);
}

/** Publish the eligible wave, sync globals, notify, and re-arm for what's left. */
export function flush(s: PublisherState): void {
  if (s.passthrough) {
    s.notify();
    return;
  }
  const published = s.publishedNodes as Map<NodeId, Node>;
  const dirty = s.dirty as Map<NodeId, DirtyEntry>;
  const now = s.clock.now();
  const full = s.forceFullFlush;
  s.forceFullFlush = false;

  // Oldest-dirty-first, ties by insertion order, so waves are
  // deterministic and reproducible across runs.
  const eligible: NodeId[] = [];
  let held = 0;
  for (const [id, entry] of dirty) {
    if (!full && !isEligible(s, entry, now)) {
      held++;
      continue;
    }
    eligible.push(id);
  }
  eligible.sort((x, y) => {
    const ex = dirty.get(x) as DirtyEntry;
    const ey = dirty.get(y) as DirtyEntry;
    return ex.since - ey.since;
  });

  const batch = full ? eligible.length : (s.policy?.stagger?.batch ?? eligible.length);
  const wave = eligible.slice(0, batch);
  const deferred = eligible.length - wave.length;

  for (const id of wave) {
    const entry = dirty.get(id);
    // A listener on an earlier event in this same wave may have
    // re-entered flush() (flushNow/reset) and already drained this id.
    // Skipping is also pairing-correct: that flush already emitted for
    // it, so it still gets exactly one published per pending.
    if (entry === undefined) continue;
    const node = s.truth.get(id);
    if (node === undefined) published.delete(id);
    else published.set(id, publishedRecord(node));
    dirty.delete(id);
    // Emitted after the published view is updated and before notify(),
    // so a listener that reads getNode(id) here already sees the new
    // value for this id — a listener reading a different id later in
    // the same wave still sees the stale value until its own turn — and
    // subscribers still run on a settled world.
    emitPublished(s, id, entry, now, node === undefined);
  }

  if (s.globalsDirty) {
    const g = s.readGlobals();
    s.publishedRootIds = [...g.rootIds];
    s.publishedFocusedId = g.focusedId;
    s.globalsDirty = false;
  }

  if (wave.length > 0 || (held === 0 && deferred === 0)) {
    trace('throttle', `flush: published ${wave.length}, deferred ${deferred}, held ${held}`);
    s.notify();
  }

  if (dirty.size > 0) scheduleNextWave(s, deferred > 0, now);
}

/**
 * Re-arm after a partial flush. A stagger-deferred remainder waits the
 * configured wave interval; a dwell-held remainder wakes when it becomes
 * eligible.
 *
 * Neither branch may re-arm via `schedule()` — see `scheduleRecheck` for
 * why that busy-spins.
 */
function scheduleNextWave(s: PublisherState, staggered: boolean, now: number): void {
  if (s.scheduled) return;
  const waveMs = s.policy?.stagger?.ms;
  if (staggered && waveMs !== undefined) {
    s.scheduled = true;
    trace('throttle', `scheduleNextWave: next wave in ${waveMs}ms`);
    s.timer = s.clock.setTimeout(() => runFlush(s), waveMs);
    return;
  }
  scheduleRecheck(s, now);
}

/**
 * Re-arm for nodes held back by dwell, waking at the earliest moment any
 * held entry becomes eligible.
 *
 * Do NOT re-arm via `schedule()` here. That would reschedule at the notify
 * window — or, when `notifyMs` is undefined, on a microtask — and a node
 * held by dwell would then be re-checked over and over without publishing,
 * busy-spinning for the entire dwell duration. On the microtask path that
 * starves the event loop outright.
 */
function scheduleRecheck(s: PublisherState, now: number): void {
  if (s.scheduled) return;
  const dirty = s.dirty as Map<NodeId, DirtyEntry>;
  let earliest = Number.POSITIVE_INFINITY;
  for (const entry of dirty.values()) {
    earliest = Math.min(earliest, eligibleAt(s, entry));
  }
  if (earliest === Number.POSITIVE_INFINITY) return;
  s.scheduled = true;
  const delay = Math.max(0, earliest - now);
  trace('throttle', `scheduleRecheck: waking in ${delay}ms for ${dirty.size} held node(s)`);
  s.timer = s.clock.setTimeout(() => runFlush(s), delay);
}
