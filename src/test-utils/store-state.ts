import type { Node } from '../node.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';

/** A node with each machine replaced by the state it is in, which a machine keeps private. */
function plainNode(node: Node): Record<string, unknown> {
  const { lifecycle, focus, membership, ...rest } = node;
  return {
    ...rest,
    lifecycle: lifecycle.state,
    focus: focus?.state,
    membership: membership && { ...membership, transit: membership.transit.state },
  };
}

/**
 * Everything a store holds, as a value two reads can be compared by. A
 * rolled-back operation must leave it as it was; unlike `serialize`, it includes
 * the order of the node map, machine states, pending turns, destroyed nodes and
 * what a throttled store has published. Includes the validity of cached drop trials.
 */
export function captureStoreState(store: Store) {
  const ids = [...store.truth.nodes.keys()];
  const { turning, publisher, populating, version } = coreOf(store);
  return {
    order: ids,
    version,
    populating: [...populating.keys()].sort(),
    nodes: [...store.truth.nodes.values()].map(plainNode),
    // Copied: a turn with nothing to undo is edited in place.
    turns: [...turning].map(([id, turn]) => [id, { ...turn }]),
    rootIds: [...store.truth.rootIds],
    focusedId: store.truth.focusedId,
    published: {
      nodes: [...store.nodes.values()].map(plainNode),
      rootIds: [...store.rootIds],
      focusedId: store.focusedId,
      pending: publisher.pendingEntries(),
    },
  };
}

/** Records restored by ordinary undo, which still invalidates truth-dependent caches. */
export function captureStoreContents(store: Store) {
  const { version: _cacheVersion, ...contents } = captureStoreState(store);
  return contents;
}
