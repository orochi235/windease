import type { Node, NodeId } from '../../node.js';
import type { PendingPublish, ThrottlePendingPayload } from '../payloads.js';
import type { MachineName } from '../policy.js';
import { reset as drainAll, flushNow as drainNow } from './drain.js';
import { schedule as scheduleFlush } from './flush.js';
import {
  joinStructuralChanges as joinChanges,
  markGlobalsDirty as markGlobals,
  markDirty as markNode,
  pendingOf,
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
  stageDirty(id: NodeId): () => void {
    const state = this.state;
    let pending: ThrottlePendingPayload | undefined;
    markNode(state, id, undefined, (event) => {
      pending = event;
    });
    const episode = state.dirty?.get(id);
    return () => {
      if (pending && state.dirty?.get(id) === episode) state.onPending?.(pending);
    };
  }

  /** Link a registration and its parent before notifying pending observers. */
  markRegistration(id: NodeId, parentId: NodeId | undefined): void {
    const state = this.state;
    const pending: ThrottlePendingPayload[] = [];
    const defer = (event: ThrottlePendingPayload) => pending.push(event);
    markNode(state, id, { bypass: true }, defer);
    if (parentId === undefined) {
      markGlobals(state);
    } else {
      markNode(state, parentId, { bypass: true }, defer);
      // A burst into one parent still staggers after the first linked child.
      if (!state.dirty?.get(parentId)?.group) joinChanges(state, [id, parentId]);
    }
    for (const event of pending) state.onPending?.(event);
  }

  /** Publish the already-marked records of one structural mutation together. */
  joinStructuralChanges(ids: readonly NodeId[]): void {
    joinChanges(this.state, ids);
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
