import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  eligibleAt,
  emitPending,
  emitPublished,
  forcedAt,
  isEligible,
  publishedRecord,
} from './gate.js';
import { linkedEntries, pendingParentsOf, publishGlobals, withheldOrders } from './globals.js';
import type { DirtyEntry, PublisherState, ScheduledFlush } from './state.js';

/** Original pin when a published order temporarily compresses its slot. */
const withheldPins = new WeakMap<Node, number>();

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
        const intendedPin = withheldPins.get(child) ?? pinned;
        if (intendedPin !== index) withheldPins.set(pinnedChild, intendedPin);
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
  const intendedPin = withheldPins.get(node);
  if (intendedPin !== undefined) withheldPins.set(record, intendedPin);
  published.set(id, record);
}

/** Resync a record, collecting the published orders that depend on it. */
export function syncPublishedRecord(
  published: Map<NodeId, Node>,
  id: NodeId,
  node: Node | undefined,
  affectedOrders: Set<NodeId>,
): void {
  const prior = published.get(id);
  const priorParent = prior?.membership?.parentId;
  const parent = node?.membership?.parentId;
  const oldPin = prior && (withheldPins.get(prior) ?? prior.membership?.placement.pinned);
  const pin = node?.membership?.placement.pinned;
  const membershipChanged = priorParent !== parent || oldPin !== pin;
  if (membershipChanged) {
    if (priorParent !== undefined) affectedOrders.add(priorParent);
    if (parent !== undefined) affectedOrders.add(parent);
  }
  if (!node) {
    published.delete(id);
    return;
  }
  const next = publishedRecord(node);
  if (prior && !membershipChanged && next.membership && prior.membership) {
    const previousPin = withheldPins.get(prior);
    if (previousPin !== undefined) {
      next.membership = {
        ...next.membership,
        placement: { ...next.membership.placement, pinned: prior.membership.placement.pinned },
      };
      withheldPins.set(next, previousPin);
    }
  }
  if (next.container) {
    const pendingOrder = prior && withheldOrders.get(prior);
    const previousOrder = pendingOrder ?? prior?.container?.childOrder;
    if (next.container.childOrder !== previousOrder) affectedOrders.add(id);
    else if (pendingOrder && prior?.container) {
      next.container = { ...next.container, childOrder: prior.container.childOrder };
      withheldOrders.set(next, pendingOrder);
    }
  }
  published.set(id, next);
}

export function projectPublishedOrders(
  published: Map<NodeId, Node>,
  affectedOrders: ReadonlySet<NodeId>,
): void {
  for (const id of affectedOrders) projectPublishedOrder(published, id);
}

function pendingParents(s: PublisherState, group: [NodeId, DirtyEntry][]): NodeId[] {
  const members = new Set(group.map(([id]) => id));
  const parents = new Set<NodeId>();
  for (const [id] of group) {
    for (const parent of pendingParentsOf(s, id)) {
      if (!members.has(parent)) parents.add(parent);
    }
  }
  return [...parents];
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
  if (s.passthrough) {
    if (!s.scheduled) arm(s, 'notify', 0, true);
    return;
  }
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
  if (microtask) queueMicrotask(run);
  else {
    const delay = Math.max(0, at - s.clock.now());
    if (kind !== 'notify') trace('throttle', `${kind}: next wave in ${delay}ms`);
    scheduled.timer = { handle: s.clock.setTimeout(run, delay) };
  }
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
  const compare = (a: DirtyEntry, b: DirtyEntry) => a.since - b.since || rank(a.id) - rank(b.id);
  const entries = [...snapshot.values()].sort(compare);
  const retries: DirtyEntry[] = [];
  let cursor = 0;
  const peek = (): DirtyEntry | undefined => {
    const next = entries[cursor];
    const retry = retries.at(-1);
    return retry && (!next || compare(retry, next) <= 0) ? retry : next;
  };
  const shift = (entry: DirtyEntry) => {
    if (entry === retries.at(-1)) retries.pop();
    else cursor++;
  };
  const batch = full ? Infinity : (s.policy?.stagger?.batch ?? Infinity);
  const readyAtStart = Number.isFinite(batch)
    ? new Set(
        [...snapshot.values()].filter(
          (entry) => Math.max(eligibleAt(s, entry), entry.notifyAt) <= now,
        ),
      )
    : undefined;
  let publishedCount = 0;
  const checked = new Set<DirtyEntry>();
  const waiting = new Map<NodeId, Set<DirtyEntry>>();

  const ready = (member: DirtyEntry) =>
    snapshot.get(member.id) === member && now >= member.notifyAt && isEligible(s, member, now);

  try {
    entriesLoop: while (publishedCount < batch) {
      const entry = peek();
      if (!entry) break;
      shift(entry);
      const { id } = entry;
      // A listener earlier in this wave may have drained this episode.
      if (dirty.get(id) !== entry || checked.has(entry)) continue;
      let group: [NodeId, DirtyEntry][];
      for (;;) {
        if (dirty.get(id) !== entry) continue entriesLoop;
        group = full ? linkedEntries(s, id, entry, dirty, true) : readyGroup(s, id, entry, dirty);
        if (!full && group.some(([, member]) => !ready(member))) {
          for (const [, member] of group) checked.add(member);
          continue entriesLoop;
        }
        const parents = full ? [] : pendingParents(s, group);
        if (parents.length) {
          for (const parent of parents) {
            const waiters = waiting.get(parent) ?? new Set<DirtyEntry>();
            waiters.add(entry);
            waiting.set(parent, waiters);
          }
          continue entriesLoop;
        }
        const unannounced = group.find(([, member]) => !member.pendingAnnounced);
        if (!unannounced) break;
        // A pending listener can alter or drain this whole group.
        emitPending(s, unannounced[1]);
      }

      // New siblings and roots share one projection. Keep wave priority:
      // a ready independent group ahead of the next registration still goes first.
      const node = s.truth.get(id);
      if (group.length === 1 && node && !published.has(id)) {
        const parent = node.membership?.parentId;
        while (publishedCount + group.length < batch) {
          const sibling = peek();
          if (!sibling) break;
          if (dirty.get(sibling.id) !== sibling || checked.has(sibling)) {
            shift(sibling);
            continue;
          }
          const related = s.truth.get(sibling.id);
          if (
            !related ||
            published.has(sibling.id) ||
            related.membership?.parentId !== parent ||
            !ready(sibling) ||
            !sibling.pendingAnnounced ||
            linkedEntries(s, sibling.id, sibling, dirty).length !== 1 ||
            pendingParentsOf(s, sibling.id).length !== 0
          )
            break;
          shift(sibling);
          group.push([sibling.id, sibling]);
        }
      }

      // Records install before their announcements can throw.
      publishedCount += group.length;
      publishGroup(s, published, dirty, group);
      let unblocked = false;
      for (const [key] of group) {
        const waiters = waiting.get(key);
        if (!waiters) continue;
        waiting.delete(key);
        for (const member of waiters) retries.push(member);
        unblocked = true;
      }
      if (unblocked) retries.sort((a, b) => compare(b, a));
    }
  } finally {
    publishGlobals(s);
    try {
      // A nested drain may have already notified subscribers. An explicitly
      // empty flush still notifies.
      if (publishedCount > 0 || (entries.length === 0 && dirty.size === 0)) {
        trace('throttle', `flush: published ${publishedCount}, still held ${dirty.size}`);
        notify(s);
      }
    } finally {
      if (dirty.size > 0) {
        scheduleNextWave(s, snapshot, publishedCount >= batch ? readyAtStart : undefined, now);
      }
    }
  }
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
  const notices = group.map(([id, entry]) => ({
    id,
    entry,
    forced: forcedAt(s, entry, publishedAt),
    removed: !s.truth.has(id),
  }));
  for (const [id] of group) {
    const node = s.truth.get(id);
    syncPublishedRecord(published, id, node, affectedOrders);
    if (node) s.publishedLifecycles?.set(id, node.lifecycle);
    else {
      s.publishedLifecycles?.delete(id);
      s.registrationOrder?.delete(id);
    }
    dirty.delete(id);
  }
  projectPublishedOrders(published, affectedOrders);
  publishGlobals(s);
  s.batchEpisodeEvents(() => {
    for (const { id, entry, removed, forced } of notices) {
      emitPublished(s, id, entry, publishedAt, removed, forced);
    }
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
  if (pendingParents(s, initial).length === 0) return initial;
  const closure = linkedEntries(s, id, entry, dirty, true);
  const components = new Map<NodeId, NodeId>();
  for (const [key, member] of closure) {
    if (components.has(key)) continue;
    for (const [related] of linkedEntries(s, key, member, dirty)) components.set(related, key);
  }
  const dependents = new Map<NodeId, NodeId[]>();
  for (const [key] of closure) {
    const childGroup = components.get(key);
    if (childGroup === undefined) continue;
    for (const parent of pendingParentsOf(s, key)) {
      const parentGroup = components.get(parent);
      if (parentGroup === undefined || parentGroup === childGroup) continue;
      const children = dependents.get(parentGroup) ?? [];
      if (children.length === 0) dependents.set(parentGroup, children);
      children.push(childGroup);
    }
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
  snapshot: ReadonlyMap<NodeId, DirtyEntry>,
  overflow: ReadonlySet<DirtyEntry> | undefined,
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
    if (pendingParents(s, group).length > 0) continue;
    earliest = Math.min(earliest, due);
    if (
      overflow &&
      group.some(([, member]) => overflow.has(member)) &&
      (due <= waveStarted || group.some(([id, member]) => snapshot.get(id) !== member))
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
