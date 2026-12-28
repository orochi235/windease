import type { Node } from '../node.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import { copyPlain } from './copy-plain.js';

/** A node with each machine replaced by the state it is in, which a machine keeps private. */
function plainNode(node: Node): Record<string, unknown> {
  const { lifecycle, focus, membership, ...rest } = node;
  return copyPlain({
    ...rest,
    lifecycle: lifecycle.state,
    focus: focus?.state,
    membership: membership && { ...membership, transit: membership.transit.state },
  });
}

// Weak keys let snapshots retain identity without keeping the original objects alive.
const identityTokens = new WeakMap<object, number>();
let nextIdentityToken = 0;
function identityToken(value: object): number {
  let id = identityTokens.get(value);
  if (id === undefined) {
    id = nextIdentityToken++;
    identityTokens.set(value, id);
  }
  return id;
}

/**
 * Machine and attachment identities, for comparing snapshots of the same store across
 * rollback. Attachments include any left over for a node that is gone.
 */
export function captureStoreMachineIdentities(store: Store) {
  const { lifecycleSubscriptions } = coreOf(store);
  return {
    machines: [...store.truth.nodes.values()].map(({ id, lifecycle, focus, membership }) => ({
      id,
      lifecycle: identityToken(lifecycle),
      focus: focus && identityToken(focus),
      transit: membership && identityToken(membership.transit),
    })),
    subscriptions: [...lifecycleSubscriptions.keys()]
      .sort()
      .map((id) => [id, identityToken(lifecycleSubscriptions.get(id)!)]),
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
  const { turning, publisher, populating, version, lifecycleSubscriptions } = coreOf(store);
  return {
    order: ids,
    version,
    lifecycleSubscriptions: [...lifecycleSubscriptions.keys()].sort(),
    populating: [...populating.keys()].sort().map((id) => [id, identityToken(populating.get(id)!)]),
    nodes: [...store.truth.nodes.values()].map(plainNode),
    // Copied: a turn with nothing to undo is edited in place.
    turns: copyPlain([...turning]),
    rootIds: [...store.truth.rootIds],
    focusedId: store.truth.focusedId,
    published: {
      nodes: [...store.nodes.values()].map(plainNode),
      rootIds: [...store.rootIds],
      focusedId: store.focusedId,
      pending: copyPlain(publisher.pendingEntries()),
      schedule: publisher.pendingSchedule(),
    },
  };
}

/** Records restored by ordinary undo, which still invalidates truth-dependent caches. */
export function captureStoreContents(store: Store) {
  const { version: _cacheVersion, ...contents } = captureStoreState(store);
  return contents;
}
