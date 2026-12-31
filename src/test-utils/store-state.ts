import type { Node } from '../node.js';
import { coreOf, type StoreCore } from '../store/core.js';
import type { Store } from '../store/index.js';
import { strategyInstallation } from '../store/installation.js';
import { copyPlain } from './copy-plain.js';

// Every new core field needs a decision about what a rollback capture compares.
type CoversStoreCore<Fields extends Record<keyof StoreCore, string>> = Fields;

export type StoreCoreCapture = CoversStoreCore<{
  store: 'facade for the core';
  nodes: 'captured by value and machine and installation identity';
  ranks: 'derived from node order';
  journal: 'rollback bookkeeping';
  rootIds: 'captured';
  rootRemovalBatch: 'scoped teardown bookkeeping with journaled pending order';

  focusedId: 'captured';
  transaction: 'active transaction bookkeeping';
  delivery: 'active event delivery bookkeeping';
  question: 'active policy callback';
  trial: 'active trial flag';
  version: 'captured for rollback';
  nextVersion: 'monotonic allocator including discarded versions';
  changes: 'notification channel';
  emitter: 'event channel';
  recentTabChanges: 'scoped visit bookkeeping';
  captureRecentTab: 'visit bookkeeping method';
  captureParentRecentTab: 'visit bookkeeping method';
  recordRecentTabChanges: 'visit bookkeeping method';
  machineOwner: 'store-owned machine adapter';
  focusDepartures: 'scoped removal bookkeeping';
  coalescing: 'scoped removal bookkeeping';
  subscribers: 'external listeners';
  publisher: 'captured as published records and withheld work';
  scheduledPublicationResponses: 'notification scheduling bookkeeping';
  locksSuspended: 'scoped lock override';
  turning: 'captured in order';
  turnRanks: 'derived from turn order';
  turnTickGeneration: 'captured';
  populating: 'captured by identity';
  lifecycleSubscriptions: 'captured by key and identity';
  successorPolicy: 'store configuration';
}>;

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
    machines: [...store.truth.nodes.values()].map(({ id, lifecycle, focus, membership }) => {
      const [, container, strategy] = strategyInstallation(lifecycle);
      return {
        id,
        lifecycle: identityToken(lifecycle),
        focus: focus && identityToken(focus),
        transit: membership && identityToken(membership.transit),
        container: container && identityToken(container),
        strategy: strategy && identityToken(strategy),
      };
    }),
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
  const { turning, turnTickGeneration, publisher, populating, version, lifecycleSubscriptions } =
    coreOf(store);
  return {
    order: ids,
    version,
    turnTickGeneration,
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
      ...publisher.snapshotWithheld(),
    },
  };
}

/** Records restored by ordinary undo, which still invalidates truth-dependent caches. */
export function captureStoreContents(store: Store) {
  const { version: _cacheVersion, ...contents } = captureStoreState(store);
  return contents;
}
