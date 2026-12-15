import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { eligibleAt, emitPending, emitPublished, isEligible, publishedRecord } from './gate.js';
import { linkedEntries, pendingParent, publishGlobals } from './globals.js';
import type { DirtyEntry, PublisherState, ScheduledFlush } from './state.js';

/** Full intended child orders for parent records with withheld children. */
const withheldOrders = new WeakMap<Node, readonly NodeId[]>();

function projectPublishedOrder(published: Map<NodeId, Node>, id: NodeId): void {
  const node = published.get(id);
  if (!node?.container) return;
  const current = node.container.childOrder;
  const order = withheldOrders.get(node) ?? current;
  const present = order.filter((childId) => published.get(childId)?.membership?.parentId === id);
  for (const [index, childId] of present.entries()) {
    const child = published.get(childId);
    const membership = child?.membership;
    if (child && membership) {
      const { pinned } = membership.placement;
      if (typeof pinned === 'number' && pinned !== index) {
        published.set(childId, {
          ...child,
          membership: { ...membership, placement: { ...membership.placement, pinned: index } },
        });
      }
    }
  }
  if (
    present.length === current.length &&
    present.every((childId, at) => childId === current[at])
  ) {
    return;
  }
  const record = { ...node, container: { ...node.container, childOrder: present } };
  if (present.length < order.length) withheldOrders.set(record, order);
  published.set(id, record);
}

/** Resync a record, collecting the published orders that depend on it. */
export function syncPublishedRecord(
  published: Map<NodeId, Node>,
  id: NodeId,
  node: Node | undefined,
  affectedOrders: Set<NodeId>,
): void {
  const priorParent = published.get(id)?.membership?.parentId;
  if (priorParent !== undefined) affectedOrders.add(priorParent);
  const parent = node?.membership?.parentId;
  if (parent !== undefined) affectedOrders.add(parent);
  if (node?.container) affectedOrders.add(id);
  if (node) published.set(id, publishedRecord(node));
  else published.delete(id);
}

export function projectPublishedOrders(
  published: Map<NodeId, Node>,
  affectedOrders: ReadonlySet<NodeId>,
): void {
  for (const id of affectedOrders) projectPublishedOrder(published, id);
}

function waitsForParent(s: PublisherState, group: [NodeId, DirtyEntry][]): boolean {
  const members = new Set(group.map(([id]) => id));
  return group.some(([id]) => {
    const parent = pendingParent(s, id);
    return parent !== undefined && !members.has(parent);
  });
}

/**
 * Arm one flush: on a microtask, or after `notifyMs` when the policy sets one.
 * A pending dwell wake that lands later than this window is replaced, so an
 * unrelated update keeps its own notify window.
 */
export function schedule(s: PublisherState): void {
  if (s.flushing > 0 && s.policy?.stagger) return;
  const delay = s.policy?.notifyMs;
  if (s.scheduled) {
    if (s.scheduled.kind !== 'dwell') return;
    if (s.clock.now() + (delay ?? 0) >= s.scheduled.at) return;
    cancelScheduled(s);
  }
  arm(s, 'notify', delay);
}

function arm(s: PublisherState, kind: ScheduledFlush['kind'], delay: number | undefined): void {
  const scheduled: ScheduledFlush = {
    kind,
    at: kind === 'dwell' ? s.clock.now() + (delay ?? 0) : 0,
    timer: null,
  };
  s.scheduled = scheduled;
  // A queued microtask can't be cancelled; the identity check makes a
  // superseded one a no-op when it lands.
  const run = () => {
    if (s.scheduled !== scheduled) return;
    s.scheduled = undefined;
    flush(s, false);
  };
  if (kind !== 'notify') trace('throttle', `${kind}: next wave in ${delay ?? 0}ms`);
  if (delay === undefined) queueMicrotask(run);
  else scheduled.timer = s.clock.setTimeout(run, delay);
}

export function cancelScheduled(s: PublisherState): void {
  if (s.scheduled?.timer != null) s.clock.clearTimeout(s.scheduled.timer);
  s.scheduled = undefined;
}

export function notify(s: PublisherState): void {
  const wasNotifying = s.notifying;
  s.notifying = true;
  try {
    s.notify();
  } finally {
    s.notifying = wasNotifying;
  }
}

/** Publish the eligible wave (every gate open when `full`), notify, and re-arm for what's left. */
export function flush(s: PublisherState, full: boolean): void {
  if (!s.publishedNodes || !s.dirty) {
    notify(s);
    return;
  }
  s.flushing++;
  try {
    publishWave(s, s.publishedNodes, s.dirty, full);
  } finally {
    s.flushing--;
  }
}

function publishWave(
  s: PublisherState,
  published: Map<NodeId, Node>,
  dirty: Map<NodeId, DirtyEntry>,
  full: boolean,
): void {
  const now = s.clock.now();
  // Oldest-dirty-first, ties by registration order, so waves are
  // deterministic and reproducible across runs.
  const snapshot = new Map(dirty);
  const rank = (id: NodeId) => s.registrationOrder?.get(id) ?? Infinity;
  const entries = [...snapshot].sort(([x, a], [y, b]) => a.since - b.since || rank(x) - rank(y));
  const batch = full ? Infinity : (s.policy?.stagger?.batch ?? Infinity);
  let publishedCount = 0;
  const checked = new Set<DirtyEntry>();

  entriesLoop: for (const [id, entry] of entries) {
    if (publishedCount >= batch) break;
    // A listener earlier in this wave may have re-entered flushNow/reset and
    // already drained this episode.
    if (dirty.get(id) !== entry || checked.has(entry)) continue;
    let group: [NodeId, DirtyEntry][];
    for (;;) {
      if (dirty.get(id) !== entry) continue entriesLoop;
      group = linkedEntries(s, id, entry, dirty, full);
      if (
        !full &&
        (group.some(
          ([memberId, member]) => snapshot.get(memberId) !== member || !isEligible(s, member, now),
        ) ||
          waitsForParent(s, group))
      ) {
        for (const [, member] of group) checked.add(member);
        continue entriesLoop;
      }
      const unannounced = group.find(([, member]) => !member.pendingAnnounced);
      if (!unannounced) break;
      // A pending listener can alter or drain this whole group.
      emitPending(s, unannounced[1]);
    }

    // Commit every member before emitting synchronous events, so a reader
    // sees a matching parent and child order or a complete focus handoff.
    const publishedAt = s.clock.now();
    const affectedOrders = new Set<NodeId>();
    const notices = group.map(([memberId, member]) => {
      const node = s.truth.get(memberId);
      syncPublishedRecord(published, memberId, node, affectedOrders);
      if (!node) s.registrationOrder?.delete(memberId);
      dirty.delete(memberId);
      return { memberId, member, removed: node === undefined };
    });
    projectPublishedOrders(published, affectedOrders);
    publishGlobals(s);
    publishedCount += notices.length;
    // All members published together. Announce the entire group before an
    // observer can start a fresh episode for one of those members.
    s.batchEpisodeEvents(() => {
      for (const { memberId, member, removed } of notices) {
        emitPublished(s, memberId, member, publishedAt, removed);
      }
    });
  }

  publishGlobals(s);
  // If an announcement triggered a nested drain of this wave, that drain
  // already notified subscribers. An explicitly empty flush still notifies.
  if (publishedCount > 0 || (entries.length === 0 && dirty.size === 0)) {
    trace('throttle', `flush: published ${publishedCount}, still held ${dirty.size}`);
    notify(s);
  }
  if (dirty.size > 0) scheduleNextWave(s, publishedCount >= batch);
}

/**
 * Wake for the next stagger wave or the first group whose dwell settles.
 *
 * Never re-arm via `schedule()` here: that would wake at the notify window —
 * or on a microtask — and re-check a dwelling node over and over without
 * publishing, busy-spinning for the whole dwell.
 */
function scheduleNextWave(s: PublisherState, staggered: boolean): void {
  if (s.scheduled || !s.dirty) return;
  const waveMs = s.policy?.stagger?.ms;
  if (staggered && waveMs !== undefined) {
    arm(s, 'stagger', waveMs);
    return;
  }
  let earliest = Infinity;
  const checked = new Set<NodeId>();
  for (const [id, entry] of s.dirty) {
    if (checked.has(id)) continue;
    const group = linkedEntries(s, id, entry, s.dirty);
    let due = 0;
    for (const [memberId, member] of group) {
      checked.add(memberId);
      due = Math.max(due, eligibleAt(s, member), member.since + (s.policy?.notifyMs ?? 0));
    }
    // The parent's own wake will revisit this group after its order publishes.
    if (!waitsForParent(s, group)) earliest = Math.min(earliest, due);
  }
  if (Number.isFinite(earliest)) arm(s, 'dwell', Math.max(0, earliest - s.clock.now()));
}
