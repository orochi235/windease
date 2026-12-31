import { type DepartureReplacement, projectDeparture } from '../drop-departure.js';
import { InvariantViolationError } from '../errors.js';
import type { LifecycleCap, NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { captureContainerStrategy } from '../store/installation.js';
import { writeIdentity } from '../store/write.js';
import { trace } from '../trace.js';
import { containerStateFor } from './hosts.js';
import type { AnyStrategy } from './types.js';

const floatVisits = new WeakMap<LifecycleCap, object>();

/** Start a new stay even when floating an existing child in the same container. */
export function recordFloatVisit(store: Store, id: NodeId): void {
  const lifecycle = store.truth.getNode(id)?.lifecycle;
  if (lifecycle) writeIdentity(coreOf(store), floatVisits, lifecycle, {});
}

/** Prepare release before mutating and apply it to whatever source state survives the move. */
export function prepareRelease(
  store: Store,
  id: NodeId,
  source: NodeId | undefined,
  destination: NodeId,
  strategy: AnyStrategy | undefined,
  opts: MutateOptions | undefined,
  inPlace = false,
): (() => void) | undefined {
  const hook = strategy?.float;
  const release = hook?.release;
  if (source === undefined || (!inPlace && source === destination) || !strategy || !release)
    return undefined;
  const isCurrent = captureContainerStrategy(store, source);
  const lifecycle = inPlace ? store.truth.getNode(id)?.lifecycle : undefined;
  const visit = lifecycle && floatVisits.get(lifecycle);
  const before = store.truth.getContainerState(source);
  const state = containerStateFor(store.truth, source, strategy);
  const released = release.call(hook, { id, state });
  return () => {
    if (!isCurrent()) return;
    const current = store.truth.getNode(id);
    if (
      current?.membership?.parentId === source &&
      (!inPlace || current.lifecycle !== lifecycle || floatVisits.get(current.lifecycle) !== visit)
    )
      return;
    const remaining = store.truth.getContainerState(source);
    let next = released === state ? before : released;
    if (remaining !== before) {
      if (remaining === undefined) return;
      try {
        next = release.call(hook, { id, state: remaining });
      } catch (error) {
        trace(
          'store',
          `float release: could not update ${source} after ${id} left`,
          error instanceof Error ? error.message : error,
        );
        return;
      }
    }
    // Removing a departed position is bookkeeping independent of arrange locks.
    if (next !== remaining && isCurrent()) {
      store.setContainerState(source, next, { ...opts, force: true });
    }
  };
}

/** What the departure of `id` into `destination` promotes. Throws when it would dissolve the
 *  destination, whose caller named it as the place to land. */
export function departureInto(
  store: Store,
  id: NodeId,
  destination: NodeId,
  operation: 'floatNode' | 'dockNode',
): DepartureReplacement | undefined {
  const { replacement } = projectDeparture(store.truth, id, destination);
  if (replacement?.group.id !== destination) return replacement;
  throw new InvariantViolationError(
    operation === 'floatNode' ? 'float-coalesces-target' : 'dock-coalesces-target',
    `${operation}: moving ${id} would dissolve its destination ${destination}`,
    { id, parentId: destination },
  );
}
