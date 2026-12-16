import type { Node, NodeId } from '../../node.js';
import type { PendingPublish } from '../payloads.js';
import type { MachineName } from '../policy.js';
import { reset as drainAll, flushNow as drainNow } from './drain.js';
import { schedule as scheduleFlush } from './flush.js';
import { emitPending } from './gate.js';
import {
  commitChanges as commitAll,
  joinStructuralChanges as joinChanges,
  markGlobalsDirty as markGlobals,
  markDirty as markNode,
  type PendingChange,
  pendingOf,
  type StructuralLink,
} from './mark.js';
import { createPublisherState, nodesOf, type PublisherDeps, type PublisherState } from './state.js';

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

  constructor(deps: PublisherDeps) {
    this.state = createPublisherState(deps);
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

  // ===== Dirty marking =====

  /** Marks `id` for the next publish; see `mark.ts` for when the debounce restarts. */
  markDirty(id: NodeId, opts?: { machine?: MachineName; bypass?: boolean }): void {
    markNode(this.state, id, opts);
  }

  /** Stage publication before a mutation event, then report a still-pending episode. */
  stageDirty(id: NodeId, opts?: { machine?: MachineName; bypass?: boolean }): () => void {
    const state = this.state;
    const episode = markNode(state, id, opts, true);
    return () => {
      if (episode && state.dirty?.get(id) === episode) emitPending(state, episode);
    };
  }

  /** Link a registration and its parent before emitting the registration event. */
  stageRegistration(id: NodeId, parentId: NodeId | undefined): () => void {
    const state = this.state;
    state.registrationOrder?.set(id, state.nextRegistration++);
    const reportChild = this.stageDirty(id, { bypass: true });
    if (parentId === undefined) {
      markGlobals(state);
      return reportChild;
    }
    const reportParent = this.stageDirty(parentId, { bypass: true });
    // Later children in a burst can stagger once this parent order publishes.
    if (!state.dirty?.get(parentId)?.group) joinChanges(state, [id, parentId]);
    return () => {
      reportChild();
      reportParent();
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

  /**
   * Drop all pending state and resync published to truth. Used by
   * `deserialize`. Notifies synchronously and unconditionally, so callers
   * must not notify a second time after calling this. See `drain.ts`.
   */
  reset(): void {
    drainAll(this.state);
  }
}
