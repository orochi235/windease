import type { NodeId } from '../../node.js';
import { trace } from '../../trace.js';
import type { PendingPublish } from '../payloads.js';
import type { MachineName } from '../policy.js';
import { schedule } from './flush.js';
import { eligibleAt, emitPending, focusGate } from './gate.js';
import { linkedEntries, updateFocusEpisode } from './globals.js';
import { type DirtyEntry, notifyDeadline, type PublisherState } from './state.js';

/**
 * What is currently being withheld for `id`, or `null` if nothing is —
 * either the node is clean, or this Publisher is in passthrough, which
 * tracks nothing and so can never withhold anything. Covers node
 * updates only — withheld global state (`rootIds`, `focusedId`) is
 * tracked separately and is not reflected here.
 */
export function pendingOf(
  s: PublisherState,
  id: NodeId,
  committedGate?: ReturnType<typeof focusGate>,
): PendingPublish | null {
  if (s.passthrough) return null;
  const dirty = s.dirty as Map<NodeId, DirtyEntry>;
  const entry = dirty.get(id);
  if (entry === undefined) return null;
  const focus = committedGate ?? focusGate(s);
  return {
    since: entry.since,
    touched: entry.touched,
    dwellMs: entry.dwellMs,
    machine: entry.machine,
    bypass: entry.bypass,
    coalesced: entry.coalesced,
    eligibleAt: linkedEntries(s, id, entry, dirty, focus.publication, true).reduce(
      (latest, [, member]) => Math.max(latest, eligibleAt(s, member, focus)),
      eligibleAt(s, entry, focus),
    ),
  };
}

/**
 * Only a dwell-gated FSM transition restarts the debounce clock
 * (`touched`). A call with no machines — or whose machines have no
 * configured dwell — still marks the node dirty (so it publishes on the
 * usual window/dwell schedule) but must NOT push the deadline out, or a
 * dwelling node fed a steady stream of ordinary field writes (activity,
 * placement, meta) would never go quiet and would ride `maxWaitMs`
 * instead of `dwellMs`. `since` (which drives `maxWaitMs`) is never
 * touched here either way.
 */
export function markDirty(
  s: PublisherState,
  id: NodeId,
  opts?: { machines?: readonly MachineName[]; bypass?: boolean },
  deferred = false,
): DirtyEntry | undefined {
  let created: DirtyEntry | undefined;
  if (!s.passthrough) {
    s.revision++;
    const dirty = s.dirty as Map<NodeId, DirtyEntry>;
    if (s.truth.has(id) && !s.registrationOrder?.has(id)) {
      s.registrationOrder?.set(id, s.nextRegistration++);
    }
    const now = s.clock.now();
    const machines = opts?.machines ?? [];
    let entry = dirty.get(id);
    if (entry) entry.coalesced++;
    else {
      entry = {
        id,
        since: now,
        notifyAt: notifyDeadline(s, now),
        pendingAnnounced: false,
        touched: now,
        dwellMs: 0,
        unfocused: { touched: now, dwellMs: 0 },
        machine: null,
        bypass: false,
        coalesced: 0,
      };
      dirty.set(id, entry);
      created = entry;
      // Name the mark that started the episode. Its gate can later grow
      // when additional changes join.
      trace(
        'throttle',
        `pending: ${id} withheld from ${now} (mark: ${machines.join('+') || 'untagged'}${opts?.bypass ? ', bypass' : ''})`,
      );
    }
    if (opts?.bypass) entry.bypass = true;
    for (const machine of machines) {
      const dwellMs = s.policy?.dwell?.[machine] ?? 0;
      if (dwellMs === 0) continue;
      // A node dwells for the longest gate that applies to it.
      entry.touched = now;
      if (dwellMs > entry.dwellMs) {
        entry.dwellMs = dwellMs;
        entry.machine = machine;
      }
      if (machine === 'focus') continue;
      entry.unfocused.touched = now;
      entry.unfocused.dwellMs = Math.max(entry.unfocused.dwellMs, dwellMs);
    }
  }
  schedule(s, !deferred);
  if (created && !deferred) emitPending(s, created);
  return created;
}

/** Publish the already-marked records of one structural mutation together. */
export function joinStructuralChanges(s: PublisherState, ids: readonly NodeId[]): void {
  if (!s.dirty) return;
  let group: Set<DirtyEntry> | undefined;
  for (const id of ids) {
    const entry = s.dirty.get(id);
    if (!entry || (group && entry.group === group)) continue;
    if (!group) {
      group = entry.group ?? new Set([entry]);
      entry.group = group;
      continue;
    }
    let smaller = entry.group ?? new Set([entry]);
    if (smaller.size > group.size) [group, smaller] = [smaller, group];
    for (const member of smaller) {
      group.add(member);
      member.group = group;
    }
  }
}

/** What one committed mutation changed about a node. */
export interface PendingChange {
  readonly id: NodeId;
  readonly bypass: boolean;
  /** The machines whose state differs from when the mutation began. */
  readonly machines: readonly MachineName[];
}

/** Records that publish together. */
export interface StructuralLink {
  readonly ids: readonly NodeId[];
  /** The node this link registers, which joins a parent only if nothing else has. */
  readonly registers?: NodeId;
}

/** Take in everything one mutation changed, then announce the nodes it left withheld. */
export function commitChanges(
  s: PublisherState,
  changes: readonly PendingChange[],
  links: readonly StructuralLink[],
  globals: boolean,
): void {
  const episodes: DirtyEntry[] = [];
  for (const { id, bypass, machines } of changes) {
    const episode = markDirty(s, id, { bypass, machines }, true);
    if (episode) episodes.push(episode);
  }
  for (const { ids, registers } of links) {
    if (registers !== undefined) s.registrationOrder?.set(registers, s.nextRegistration++);
    if (ids.length < 2) continue;
    // Later children in a burst can stagger once this parent order publishes.
    if (registers === undefined || !s.dirty?.get(ids[1]!)?.group) joinStructuralChanges(s, ids);
  }
  if (globals) markGlobalsDirty(s);
  else schedule(s);
  s.batchEpisodeEvents(() => {
    for (const episode of episodes) emitPending(s, episode);
  });
}

export function markGlobalsDirty(s: PublisherState): void {
  if (!s.passthrough) {
    s.globalsDirty = true;
    updateFocusEpisode(s, s.readGlobals().focusedId);
  }
  schedule(s);
}
