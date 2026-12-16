import { InvariantViolationError, NodeNotFoundError } from '../../errors.js';
import { observeTransitions } from '../../fsm.js';
import type { TransitEvent } from '../../machines/transit.js';
import type { NodeId, TransitCap } from '../../node.js';
import { runStoreCallback, type StoreCore } from '../core.js';

export function advanceTransit(c: StoreCore, transit: TransitCap, event: TransitEvent): void {
  runStoreCallback(c, () => transit.send(event));
}

/** A destination can become invalid while release listeners run. */
export function releaseForMove(
  c: StoreCore,
  transits: readonly TransitCap[],
  validateDestination: () => void,
): void {
  const releasing: TransitCap[] = [];
  try {
    for (const transit of transits) {
      if (transit.state !== 'idle') advanceTransit(c, transit, 'settle');
      releasing.push(transit);
      advanceTransit(c, transit, 'beginRelease');
    }
    validateDestination();
  } catch (error) {
    for (const transit of releasing) {
      if (transit.state === 'releasing') advanceTransit(c, transit, 'settle');
    }
    throw error;
  }
}

export function isUnavailableMoveTarget(
  c: StoreCore,
  target: NodeId,
  error: unknown,
): error is NodeNotFoundError | InvariantViolationError {
  const live = c.nodes.get(target);
  if (!live) return error instanceof NodeNotFoundError && error.id === target;
  return (
    error instanceof InvariantViolationError &&
    error.context.newParentId === target &&
    ((!live.container && error.code === 'parent-not-container') ||
      (live.lifecycle.state === 'destroyed' && error.code === 'move-destroyed-parent'))
  );
}

export function observeTransit(c: StoreCore, id: NodeId, transit: TransitCap): () => void {
  return observeTransitions(transit, (to, from, event) => {
    const live = c.nodes.get(id);
    if (live?.membership?.transit !== transit) return;
    c.nodes.set(id, { ...live });
    const reportPending = c.publisher.stageDirty(id, {
      machine: 'transit',
      bypass: event === 'settle',
    });
    c.store.events.emit('node.transitioned', { id, machine: 'transit', from, to });
    reportPending();
  });
}
