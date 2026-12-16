import { InvariantViolationError, NodeNotFoundError } from '../../errors.js';
import { guardTransitions, observeTransitions } from '../../fsm.js';
import type { TransitEvent } from '../../machines/transit.js';
import type { Node, NodeId, TransitCap } from '../../node.js';
import { runStoreCallback, type StoreCore } from '../core.js';
import { stageDirty } from '../transaction.js';
import { noteMachine, writeNode } from '../write.js';

export function advanceTransit(c: StoreCore, transit: TransitCap, event: TransitEvent): void {
  runStoreCallback(c, () => transit.send(event));
}

const ownedReleases = new WeakSet<TransitCap>();

/** Hold the release phase until validation finishes and the move can install its parent links. */
export function releaseForMove(
  c: StoreCore,
  transits: readonly TransitCap[],
  validate: () => void,
): void {
  const releases = new Map<TransitCap, () => void>();
  let accepted = false;
  try {
    for (const transit of transits) {
      if (ownedReleases.has(transit)) {
        throw new InvariantViolationError(
          'move-release-in-progress',
          'cannot move a pane while it is already releasing',
          {},
        );
      }
      ownedReleases.add(transit);
      if (transit.state !== 'idle') advanceTransit(c, transit, 'settle');
      releases.set(
        transit,
        guardTransitions(transit, (event) => event === 'beginRelease'),
      );
      advanceTransit(c, transit, 'beginRelease');
    }
    validate();
    accepted = true;
  } finally {
    for (const [transit, unguard] of releases) {
      unguard();
      if (!accepted && transit.state !== 'idle') advanceTransit(c, transit, 'settle');
      ownedReleases.delete(transit);
    }
  }
}

export function assertMoveSource(c: StoreCore, source: Node): void {
  const live = c.nodes.get(source.id);
  if (
    live?.lifecycle !== source.lifecycle ||
    live.lifecycle.state === 'destroyed' ||
    live.membership?.parentId !== source.membership?.parentId
  ) {
    throw new InvariantViolationError(
      'move-source-unavailable',
      `source ${source.id} is no longer a live member of its original parent`,
      { id: source.id },
    );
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
    noteMachine(c, transit, from);
    const live = c.nodes.get(id);
    if (live?.membership?.transit !== transit) return;
    writeNode(c, id, { ...live });
    const reportPending = stageDirty(c, id, {
      machine: { name: 'transit', machine: transit, from },
      bypass: event === 'settle',
    });
    c.store.events.emit('node.transitioned', { id, machine: 'transit', from, to });
    reportPending();
  });
}
