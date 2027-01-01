import type { Node, NodeId } from '../../node.js';
import type { PendingPublish } from '../payloads.js';
import type { MachineName } from '../policy.js';
import { reset as drainAll, flushNow as drainNow } from './drain.js';
import { layoutInputsChanged, schedule as scheduleFlush } from './flush.js';
import { emitPending, focusGate, settledAt } from './gate.js';
import {
  commitChanges as commitAll,
  joinStructuralChanges as joinChanges,
  markGlobalsDirty as markGlobals,
  markDirty as markNode,
  type PendingChange,
  pendingOf,
  type StructuralLink,
} from './mark.js';
import {
  createPublisherState,
  type DirtyEntry,
  nodesOf,
  type PublisherDeps,
  type PublisherState,
} from './state.js';

function markOf(opts: { machine?: MachineName; bypass?: boolean } = {}) {
  const { machine, bypass = false } = opts;
  return machine ? { machines: [machine], bypass } : { bypass };
}

/**
 * Owns the published projection of the store.
 *
 * With no policy the Publisher is in **passthrough**: `nodes` returns the
 * truth map by identity, dirty marking is a no-op, and scheduling is the
 * plain `queueMicrotask` the Store has always used. Nothing is allocated
 * and nothing is tracked, so an un-throttled Store pays no cost.
 */
export class Publisher {
  readonly passthrough: boolean;

  private readonly state: PublisherState;
  private readonly deferLayoutInputs: PublisherDeps['deferLayoutInputs'];

  constructor(deps: PublisherDeps) {
    this.state = createPublisherState(deps);
    this.deferLayoutInputs = deps.deferLayoutInputs;
    this.passthrough = this.state.passthrough;
  }

  // ===== Published reads =====

  get nodes(): ReadonlyMap<NodeId, Node> {
    return nodesOf(this.state);
  }

  get rootIds(): readonly NodeId[] {
    const s = this.state;
    return s.passthrough ? s.readGlobals().rootIds : s.publishedRootIds;
  }

  get focusedId(): NodeId | null {
    const s = this.state;
    return s.passthrough ? s.readGlobals().focusedId : s.publishedFocusedId;
  }

  /** See {@link pendingOf}. */
  getPending(id: NodeId): PendingPublish | null {
    return pendingOf(this.state, id);
  }

  /** @internal Keep transaction reads on the committed publication episodes. */
  snapshotPending(): ReadonlyMap<NodeId, PendingPublish> | undefined {
    const s = this.state;
    if (!s.dirty?.size) return undefined;
    const gate = focusGate(s);
    const pending = new Map<NodeId, PendingPublish>();
    for (const id of s.dirty.keys()) {
      const episode = pendingOf(s, id, gate);
      if (episode) pending.set(id, episode);
    }
    return pending;
  }

  /** @internal Snapshot the withheld publications in the order they will be considered. */
  snapshotWithheld() {
    const { passthrough, dirty, scheduled, notifyAt, globalsDirty, focusEpisode } = this.state;
    const pending: [NodeId, PendingPublish][] = [];
    const entries = [...(dirty?.values() ?? [])].map(({ group, ...entry }) => {
      const episode = this.getPending(entry.id);
      if (episode) pending.push([entry.id, episode]);
      const members =
        group &&
        [...group]
          .filter((member) => dirty?.get(member.id) === member)
          .map(({ id }) => id)
          .sort();
      return { ...entry, unfocused: { ...entry.unfocused }, group: members };
    });
    return {
      pending,
      withheld: passthrough
        ? undefined
        : {
            entries,
            focusEpisode: focusEpisode && { ...focusEpisode },
          },
      schedule: passthrough
        ? undefined
        : {
            scheduled: scheduled && {
              kind: scheduled.kind,
              at: scheduled.at,
              hasTimer: scheduled.timer !== undefined,
            },
            notifyAt,
            globalsDirty,
          },
    };
  }

  // ===== Dirty marking =====

  /** Marks `id` for the next publish; see `mark.ts` for when the debounce restarts. */
  markDirty(id: NodeId, opts?: { machine?: MachineName; bypass?: boolean }): void {
    markNode(this.state, id, markOf(opts));
  }

  /** Reconsider dirty groups drawn using a changed layout input. */
  layoutInputsChanged(parentId: NodeId): void {
    if (!this.state.dirty?.size || this.deferLayoutInputs?.(parentId)) return;
    layoutInputsChanged(this.state, parentId);
  }

  /** @internal Recheck layout inputs after the transaction tree has settled. */
  settleLayoutInputs(parents: ReadonlySet<NodeId> | undefined): void {
    if (parents) for (const id of parents) layoutInputsChanged(this.state, id, true);
  }

  /** Stage publication before a mutation event, then report a still-pending episode. */
  stageDirty(id: NodeId, opts?: { machine?: MachineName; bypass?: boolean }): () => void {
    const state = this.state;
    const episode = markNode(state, id, markOf(opts), true);
    return () => {
      if (episode && state.dirty?.get(id) === episode) emitPending(state, episode);
    };
  }

  /** Publish the already-marked records of one structural mutation together. */
  joinStructuralChanges(ids: readonly NodeId[]): void {
    joinChanges(this.state, ids);
  }

  /** Take in what a committed mutation changed, each node once. */
  commitChanges(
    changes: readonly PendingChange[],
    links: readonly StructuralLink[],
    globals: boolean,
  ): void {
    commitAll(this.state, changes, links, globals);
  }

  markGlobalsDirty(): void {
    markGlobals(this.state);
  }

  // ===== Scheduling =====

  schedule(): void {
    scheduleFlush(this.state);
  }

  /** Publish everything pending right now, bypassing every gate. */
  flushNow(): void {
    drainNow(this.state);
  }

  captureResetDwells(): ReadonlyMap<DirtyEntry, number> | undefined {
    const s = this.state;
    if (s.passthrough) return undefined;
    const settled = new Map<DirtyEntry, number>();
    if (s.dirty?.size) {
      const focus = focusGate(s);
      for (const entry of s.dirty.values()) settled.set(entry, settledAt(s, entry, focus));
    }
    return settled;
  }

  /**
   * Drop all pending state and resync published to truth. Used by
   * `deserialize`. Notifies synchronously and unconditionally, so callers
   * must not notify a second time after calling this. See `drain.ts`.
   */
  reset(settled?: ReadonlyMap<DirtyEntry, number>): void {
    drainAll(this.state, settled);
  }
}
