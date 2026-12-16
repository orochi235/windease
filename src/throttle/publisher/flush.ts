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
        const pinnedChild = {
          ...child,
          membership: { ...membership, placement: { ...membership.placement, pinned: index } },
        };
        const pendingOrder = withheldOrders.get(child);
        if (pendingOrder) withheldOrders.set(pinnedChild, pendingOrder);
        published.set(childId, pinnedChild);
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
 * Marks in one notify window share its deadline, including writes made
 * while a stagger wave is already scheduled.
 */
export function notifyDeadline(s: PublisherState, now: number): number {
  const delay = s.policy?.notifyMs;
  if (delay === undefined) return now;
  if (s.notifyAt === undefined || s.notifyAt <= now) s.notifyAt = now + delay;
  return s.notifyAt;
}

export function schedule(s: PublisherState): void {
  // Without a policy every flush is the next microtask, so a queued one is soon enough.
  if (s.passthrough && s.scheduled) return;
  if (s.flushing > 0 || (s.dirty?.size === 0 && !s.globalsDirty)) return;
  const now = s.clock.now();
  const deadline = notifyDeadline(s, now);
  if (s.scheduled && (s.scheduled.kind === 'stagger' || s.scheduled.at <= deadline)) return;
  cancelScheduled(s);
  arm(s, 'notify', deadline, s.policy?.notifyMs === undefined);
}

function arm(s: PublisherState, kind: ScheduledFlush['kind'], at: number, microtask = false): void {
  const scheduled: ScheduledFlush = { kind, at };
  s.scheduled = scheduled;
  const run = () => {
    if (s.scheduled !== scheduled) return;
    s.scheduled = undefined;
    flush(s, false);
  };
  const delay = Math.max(0, at - s.clock.now());
  if (kind !== 'notify') trace('throttle', `${kind}: next wave in ${delay}ms`);
  if (microtask) queueMicrotask(run);
  else scheduled.timer = { handle: s.clock.setTimeout(run, delay) };
}

export function cancelScheduled(s: PublisherState): void {
  const scheduled = s.scheduled;
  s.scheduled = undefined;
  if (scheduled?.timer) s.clock.clearTimeout(scheduled.timer.handle);
}

export function notify(s: PublisherState): void {
  s.afterEvents(() => {
    const wasNotifying = s.notifying;
    s.notifying = true;
    try {
      s.notify();
    } finally {
      s.notifying = wasNotifying;
    }
  });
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
      group = full ? linkedEntries(s, id, entry, dirty, true) : readyGroup(s, id, entry, dirty);
      if (
        !full &&
        (group.some(
          ([memberId, member]) =>
            snapshot.get(memberId) !== member ||
            now < member.notifyAt ||
            !isEligible(s, member, now),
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

    publishGroup(s, published, dirty, group);
    publishedCount += group.length;
  }

  publishGlobals(s);
  // If an announcement triggered a nested drain of this wave, that drain
  // already notified subscribers. An explicitly empty flush still notifies.
  if (publishedCount > 0 || (entries.length === 0 && dirty.size === 0)) {
    trace('throttle', `flush: published ${publishedCount}, still held ${dirty.size}`);
    notify(s);
  }
  if (dirty.size > 0) scheduleNextWave(s, publishedCount >= batch ? snapshot : undefined, now);
}

/** Install the whole structural or focus group before announcing any member. */
export function publishGroup(
  s: PublisherState,
  published: Map<NodeId, Node>,
  dirty: Map<NodeId, DirtyEntry>,
  group: [NodeId, DirtyEntry][],
): void {
  const publishedAt = s.clock.now();
  const affectedOrders = new Set<NodeId>();
  const notices = group.map(([id, entry]) => {
    const node = s.truth.get(id);
    syncPublishedRecord(published, id, node, affectedOrders);
    if (!node) s.registrationOrder?.delete(id);
    dirty.delete(id);
    return { id, entry, removed: node === undefined };
  });
  projectPublishedOrders(published, affectedOrders);
  publishGlobals(s);
  s.batchEpisodeEvents(() => {
    for (const { id, entry, removed } of notices) emitPublished(s, id, entry, publishedAt, removed);
  });
}

/**
 * A registration's parent may belong to a group waiting in turn on this
 * group. Publish mutually dependent groups together, preserving other
 * parent dependencies and ordinary stagger order.
 */
function readyGroup(
  s: PublisherState,
  id: NodeId,
  entry: DirtyEntry,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
): [NodeId, DirtyEntry][] {
  const initial = linkedEntries(s, id, entry, dirty);
  if (!waitsForParent(s, initial)) return initial;
  const closure = linkedEntries(s, id, entry, dirty, true);
  const components = new Map<NodeId, NodeId>();
  for (const [key, member] of closure) {
    if (components.has(key)) continue;
    for (const [related] of linkedEntries(s, key, member, dirty)) components.set(related, key);
  }
  const dependents = new Map<NodeId, NodeId[]>();
  for (const [key] of closure) {
    const parent = pendingParent(s, key);
    const parentGroup = parent === undefined ? undefined : components.get(parent);
    const childGroup = components.get(key);
    if (parentGroup === undefined || childGroup === undefined || parentGroup === childGroup)
      continue;
    const children = dependents.get(parentGroup) ?? [];
    if (children.length === 0) dependents.set(parentGroup, children);
    children.push(childGroup);
  }
  // Every group in the closure is reachable from the initial group.
  // Walking back from it singles out the ones that also depend on it.
  const cyclic = new Set([id]);
  for (const component of cyclic) {
    for (const dependent of dependents.get(component) ?? []) cyclic.add(dependent);
  }
  return closure.filter(([key]) => cyclic.has(components.get(key)!));
}

function scheduleNextWave(
  s: PublisherState,
  overflow: ReadonlyMap<NodeId, DirtyEntry> | undefined,
  waveStarted: number,
): void {
  const dirty = s.dirty;
  if (!dirty) return;
  let earliest = Infinity;
  let hasOverflow = false;
  const checked = new Set<NodeId>();
  for (const [id, entry] of dirty) {
    if (checked.has(id)) continue;
    const group = readyGroup(s, id, entry, dirty);
    let due = -Infinity;
    for (const [memberId, member] of group) {
      checked.add(memberId);
      due = Math.max(due, eligibleAt(s, member), member.notifyAt);
    }
    if (waitsForParent(s, group)) continue;
    earliest = Math.min(earliest, due);
    if (
      overflow &&
      due <= waveStarted &&
      group.every(([key, member]) => overflow.get(key) === member)
    ) {
      hasOverflow = true;
    }
  }
  if (!Number.isFinite(earliest)) return;
  const now = s.clock.now();
  const waveMs = s.policy?.stagger?.ms;
  const staggered = hasOverflow && waveMs !== undefined;
  const deadline = staggered ? Math.max(earliest, now + waveMs) : earliest;
  if (s.scheduled && (s.scheduled.kind === 'stagger' || s.scheduled.at <= deadline)) return;
  cancelScheduled(s);
  arm(
    s,
    staggered ? 'stagger' : 'dwell',
    deadline,
    deadline <= now && s.policy?.notifyMs === undefined,
  );
}
