import type { Node } from '../node.js';
import { serialize } from '../snapshot/index.js';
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
 * what a throttled store has published.
 */
export function captureStoreState(store: Store): unknown {
  const ids = [...store.nodesTruth.keys()];
  const { turning } = coreOf(store);
  return {
    snapshot: serialize(store),
    order: ids,
    nodes: [...store.nodesTruth.values()].map(plainNode),
    // Copied: a turn with nothing to undo is edited in place.
    turns: ids.map((id) => turning.has(id) && { ...turning.get(id) }),
    rootIds: [...store.rootIdsTruth],
    focusedId: store.focusedIdTruth,
    published: {
      nodes: [...store.nodes.values()].map(plainNode),
      rootIds: [...store.rootIds],
      focusedId: store.focusedId,
      pending: ids.map((id) => store.getPending(id)),
    },
  };
}
