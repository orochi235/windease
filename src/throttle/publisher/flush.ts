import type { Node, NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  eligibleAt,
  emitPending,
  emitPublished,
  focusGate,
  forcedAt,
  handoffNotifyAt,
  isEligible,
  publishedRecord,
} from './gate.js';
import { linkedEntries, pendingGroupParents, publishGlobals, withheldOrders } from './globals.js';
import {
  type DirtyEntry,
  notifyDeadline,
  type PublisherState,
  type ScheduledFlush,
} from './state.js';

function projectPublishedOrder(published: Map<NodeId, Node>, id: NodeId): void {
  const node = published.get(id);
  if (!node?.container) return;
  const current = node.container.childOrder;
  const order = withheldOrders.get(node) ?? current;
  const present = order.filter((childId) => published.get(childId)?.membership?.parentId === id);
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
  const prior = published.get(id);
  const priorParent = prior?.membership?.parentId;
  const parent = node?.membership?.parentId;
  if (priorParent !== parent) {
    if (priorParent !== undefined) affectedOrders.add(priorParent);
    if (parent !== undefined) affectedOrders.add(parent);
  }
  if (!node) {
    published.delete(id);
    return;
  }
  const next = publishedRecord(node);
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

export function schedule(s: PublisherState, recheckStagger = true): void {
  const feedback = s.publicationFeedback();
  if (s.passthrough) {
    if (s.scheduled) keepScheduled(s, s.scheduled, feedback);
    else arm(s, 'notify', 0, true, feedback);
    return;
  }
  if (s.flushing > 0) {
    s.waveFeedback = Math.max(s.waveFeedback, feedback);
    return;
  }
  if (s.dirty?.size === 0 && !s.globalsDirty) return;
  const now = s.clock.now();
  const deadline = notifyDeadline(s, now);
  const scheduled = s.scheduled;
  if (now < s.staggerUntil && recheckStagger) {
    scheduleNextWave(s, undefined);
    return;
  }
  if (scheduled && (scheduled.at <= deadline || scheduled.kind === 'stagger')) {
    keepScheduled(s, scheduled, feedback);
    return;
  }
  reconcileWake(s, 'notify', deadline, now, feedback);
}

function keepScheduled(s: PublisherState, scheduled: ScheduledFlush, feedback: number): void {
  if (scheduled.timer) return;
  if (feedback === Infinity) {
    cancelScheduled(s);
    arm(s, scheduled.kind, Math.max(s.clock.now(), scheduled.at), false, 0);
  } else scheduled.responses = Math.max(scheduled.responses, feedback);
}

function arm(
  s: PublisherState,
  kind: ScheduledFlush['kind'],
  at: number,
  microtask: boolean,
  feedback: number,
  immediate = false,
): void {
  microtask = microtask && feedback !== Infinity;
  const scheduled: ScheduledFlush = { kind, at, responses: microtask ? feedback : 0 };
  s.scheduled = scheduled;
  const run = () => {
    if (s.scheduled !== scheduled) return;
    s.afterTransaction(() => {
      if (s.scheduled !== scheduled) return;
      s.scheduled = undefined;
      if (scheduled.responses) s.runPublication(scheduled.responses, () => flush(s, false));
      else flush(s, false);
    });
  };
  if (immediate) run();
  else if (microtask) queueMicrotask(run);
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
  const { publishedNodes, dirty } = s;
  const run = () => {
    s.flushing++;
    const outerFeedback = s.waveFeedback;
    s.waveFeedback = 0;
    try {
      publishWave(s, publishedNodes, dirty, full);
    } finally {
      s.flushing--;
      s.waveFeedback = outerFeedback;
    }
  };
  // A forced drain is one operation: observers hear of it once every record is in.
  if (full) s.batchEpisodeEvents(run);
  else run();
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
  let revision = s.revision;
  let entries = [...snapshot.values()].sort(compare);
  let focus = focusGate(s);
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
  const readyAtStart = Number.isFinite(batch) ? new Set<DirtyEntry>() : undefined;
  if (readyAtStart) {
    for (const { group, due, stagger } of groupTimings(s, snapshot, focus, true)) {
      if (Math.max(due, stagger) <= now) {
        for (const [, member] of group) readyAtStart.add(member);
      }
    }
  }
  let publishedCount = 0;
  const checked = new Set<DirtyEntry>();
  const waiting = new Map<NodeId, Set<DirtyEntry>>();

  const ready = (member: DirtyEntry, handoffAt = Infinity) =>
    now >= Math.min(member.notifyAt, handoffAt) &&
    now >= (member.staggerAt ?? -Infinity) &&
    isEligible(s, member, now, focus);

  try {
    entriesLoop: while (publishedCount < batch) {
      if (revision !== s.revision) {
        revision = s.revision;
        // Event callbacks can change the rank, deadline or links of a
        // previously visited entry. New episodes still wait for their wave.
        entries = [...snapshot.values()]
          .filter((entry) => dirty.get(entry.id) === entry)
          .sort(compare);
        cursor = 0;
        retries.length = 0;
        waiting.clear();
        checked.clear();
        focus = focusGate(s);
      }
      const entry = peek();
      if (!entry) break;
      shift(entry);
      const { id } = entry;
      // A listener earlier in this wave may have drained this episode.
      if (dirty.get(id) !== entry || checked.has(entry)) continue;
      let group: [NodeId, DirtyEntry][];
      for (;;) {
        if (dirty.get(id) !== entry) continue entriesLoop;
        group = full
          ? linkedEntries(s, id, entry, dirty, focus.publication, true)
          : readyGroup(s, id, entry, dirty, focus);
        const handoffAt = handoffNotifyAt(group, focus);
        if (!full && group.some(([, member]) => !ready(member, handoffAt))) {
          for (const [, member] of group) checked.add(member);
          continue entriesLoop;
        }
        const parents = full ? [] : pendingGroupParents(s, group);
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
        if (revision !== s.revision) continue entriesLoop;
      }

      // Consecutive registrations or root removals share a projection.
      // A ready independent group ahead of the next member still goes first.
      let registration: Node | undefined;
      let removingRoots = false;
      for (const [key] of group) {
        const next = s.truth.get(key);
        const prior = published.get(key);
        if (next && !prior) {
          registration = next;
          removingRoots = false;
          break;
        }
        if (!next && prior && prior.membership === undefined) removingRoots = true;
      }
      if ((registration || removingRoots) && (group.length === 1 || full)) {
        const parent = registration?.membership?.parentId;
        const grouped = new Set(group.map(([key]) => key));
        while (publishedCount + group.length < batch) {
          const sibling = peek();
          if (!sibling) break;
          if (dirty.get(sibling.id) !== sibling || checked.has(sibling)) {
            shift(sibling);
            continue;
          }
          const related = s.truth.get(sibling.id);
          const prior = published.get(sibling.id);
          if (
            (removingRoots
              ? related !== undefined || !prior || prior.membership !== undefined
              : !related || prior !== undefined || related.membership?.parentId !== parent) ||
            (!full && !ready(sibling)) ||
            !sibling.pendingAnnounced ||
            linkedEntries(s, sibling.id, sibling, dirty, focus.publication).some(
              ([key]) => key !== sibling.id && !grouped.has(key),
            ) ||
            pendingGroupParents(s, [[sibling.id, sibling]]).some((key) => !grouped.has(key))
          )
            break;
          shift(sibling);
          if (!grouped.has(sibling.id)) {
            grouped.add(sibling.id);
            group.push([sibling.id, sibling]);
          }
        }
      }

      // Records install before their announcements can throw.
      publishedCount += group.length;
      if (publishGroup(s, published, dirty, group, focus, !full)) {
        focus = focusGate(s);
        // A new projection can change the answer for entries already visited.
        for (const entry of checked) retries.push(entry);
        for (const waiters of waiting.values()) for (const entry of waiters) retries.push(entry);
        checked.clear();
        waiting.clear();
        retries.sort((a, b) => compare(b, a));
        continue;
      }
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
      if (publishedCount > 0 || (snapshot.size === 0 && dirty.size === 0)) {
        trace('throttle', `flush: published ${publishedCount}, still held ${dirty.size}`);
        notify(s);
      }
    } finally {
      if (dirty.size > 0) {
        scheduleNextWave(s, publishedCount >= batch ? readyAtStart : undefined);
      }
    }
  }
}

/** Install the whole structural or focus group before announcing any member. */
function publishGroup(
  s: PublisherState,
  published: Map<NodeId, Node>,
  dirty: Map<NodeId, DirtyEntry>,
  group: [NodeId, DirtyEntry][],
  focus: ReturnType<typeof focusGate>,
  trackLinks: boolean,
): boolean {
  const publishedAt = s.clock.now();
  const affectedOrders = new Set<NodeId>();
  const notices = group.map(([id, entry]) => ({
    id,
    entry,
    forced: forcedAt(s, entry, publishedAt, focus),
    removed: !s.truth.has(id),
  }));
  let layoutParents: Set<NodeId> | undefined;
  for (const [id] of group) {
    const node = s.truth.get(id);
    if (trackLinks && s.shown) {
      const previous = published.get(id)?.membership?.parentId;
      const next = node?.membership?.parentId;
      if (next !== undefined && dirty.has(next)) {
        layoutParents ??= new Set();
        layoutParents.add(next);
      }
      if (previous !== undefined && previous !== next && dirty.has(previous)) {
        layoutParents ??= new Set();
        layoutParents.add(previous);
      }
    }
    syncPublishedRecord(published, id, node, affectedOrders);
    if (node) s.publishedLifecycles?.set(id, node.lifecycle);
    else {
      s.publishedLifecycles?.delete(id);
      s.registrationOrder?.delete(id);
    }
    dirty.delete(id);
  }
  projectPublishedOrders(published, affectedOrders);
  s.links = undefined;
  publishGlobals(s);
  s.batchEpisodeEvents(() => {
    for (const { id, entry, removed, forced } of notices) {
      emitPublished(s, id, entry, publishedAt, removed, forced);
    }
  });
  if (layoutParents) for (const id of layoutParents) if (dirty.has(id)) return true;
  return false;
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
  focus: ReturnType<typeof focusGate>,
): [NodeId, DirtyEntry][] {
  const initial = linkedEntries(s, id, entry, dirty, focus.publication);
  if (pendingGroupParents(s, initial).length === 0) return initial;
  const closure = linkedEntries(s, id, entry, dirty, focus.publication, true);
  const components = new Map<NodeId, NodeId>();
  const groups = new Map<NodeId, [NodeId, DirtyEntry][]>();
  for (const [key, member] of closure) {
    if (components.has(key)) continue;
    const group = linkedEntries(s, key, member, dirty, focus.publication);
    groups.set(key, group);
    for (const [related] of group) components.set(related, key);
  }
  const dependents = new Map<NodeId, NodeId[]>();
  for (const [childGroup, members] of groups) {
    for (const parent of pendingGroupParents(s, members)) {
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

/** Measure each publishable group once against the same focus and notify gates. */
function* groupTimings(
  s: PublisherState,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  focus: ReturnType<typeof focusGate>,
  includeParents = false,
) {
  const checked = new Set<NodeId>();
  for (const [id, entry] of dirty) {
    if (checked.has(id)) continue;
    const group = readyGroup(s, id, entry, dirty, focus);
    const waitsForParent = pendingGroupParents(s, group).length > 0;
    const handoffAt = handoffNotifyAt(group, focus);
    let due = -Infinity;
    let stagger = -Infinity;
    for (const [memberId, member] of group) {
      checked.add(memberId);
      due = Math.max(due, Math.min(member.notifyAt, handoffAt));
    }
    const closure =
      includeParents && waitsForParent
        ? linkedEntries(s, id, entry, dirty, focus.publication, true)
        : group;
    for (const [, member] of closure) {
      due = Math.max(due, eligibleAt(s, member, focus));
      if (closure !== group) due = Math.max(due, member.notifyAt);
      stagger = Math.max(stagger, member.staggerAt ?? -Infinity);
    }
    yield { group, due, stagger, waitsForParent };
  }
}

function isStaggerBoundary(due: number, stagger: number, now: number): boolean {
  return stagger >= due && stagger > now;
}

function pendingAncestor(
  nodes: ReadonlyMap<NodeId, Node>,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  parentId: NodeId,
): boolean {
  for (
    let id: NodeId | undefined = parentId;
    id !== undefined;
    id = nodes.get(id)?.membership?.parentId
  ) {
    if (dirty.has(id)) return true;
  }
  return false;
}

/** Layout-dependent links can change independently of their dirty episodes. */
export function layoutInputsChanged(s: PublisherState, parentId: NodeId, settling = false): void {
  const { dirty, publishedNodes } = s;
  if (!s.shown || !dirty?.size) return;
  if (
    !pendingAncestor(s.truth, dirty, parentId) &&
    !(publishedNodes && pendingAncestor(publishedNodes, dirty, parentId))
  )
    return;
  s.revision++;
  if (s.flushing === 0) scheduleNextWave(s, undefined, settling);
}

/**
 * Arm the next wave. After a full one, `overflow` holds what was ready when it
 * began. That and every group ready by now wait out the stagger interval.
 */
function scheduleNextWave(
  s: PublisherState,
  overflow: ReadonlySet<DirtyEntry> | undefined,
  settling = false,
): void {
  const dirty = s.dirty;
  if (!dirty) return;
  const now = s.clock.now();
  const waveMs = s.policy?.stagger?.ms;
  const timings = [...groupTimings(s, dirty, focusGate(s), overflow !== undefined)];
  if (overflow && waveMs !== undefined) {
    const staggerAt = now + waveMs;
    for (const timing of timings) {
      const readyNow = Math.max(timing.due, timing.stagger) <= now;
      for (const [, member] of timing.group) {
        if (!readyNow && !overflow.has(member)) continue;
        member.staggerAt = staggerAt;
        s.staggerUntil = staggerAt;
        timing.stagger = Math.max(timing.stagger, staggerAt);
      }
    }
  }
  let earliest = s.globalsDirty && dirty.size === 0 ? notifyDeadline(s, now) : Infinity;
  let staggerBoundary = Infinity;
  for (const { due, stagger, waitsForParent } of timings) {
    if (waitsForParent) continue;
    earliest = Math.min(earliest, Math.max(due, stagger));
    // A real overflow wave keeps its spacing. A nominal stagger floor
    // buried under a later dwell cannot delay unrelated notify windows.
    if (isStaggerBoundary(due, stagger, now)) staggerBoundary = Math.min(staggerBoundary, stagger);
  }
  const staggered = Number.isFinite(staggerBoundary);
  if (staggered) earliest = Math.max(earliest, staggerBoundary);
  const feedback = Math.max(s.waveFeedback, s.publicationFeedback());
  const kind = staggered ? 'stagger' : earliest > (s.notifyAt ?? now) ? 'dwell' : 'notify';
  reconcileWake(s, kind, earliest, now, feedback, settling);
}

function reconcileWake(
  s: PublisherState,
  kind: ScheduledFlush['kind'],
  at: number,
  now: number,
  feedback: number,
  settling = false,
): void {
  const scheduled = s.scheduled;
  if (scheduled?.kind === kind && scheduled.at === at) {
    keepScheduled(s, scheduled, feedback);
    return;
  }
  cancelScheduled(s);
  if (Number.isFinite(at))
    arm(
      s,
      kind,
      at,
      at <= now && s.policy?.notifyMs === undefined,
      feedback,
      settling && at <= now,
    );
}
