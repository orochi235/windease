import type { NodeId, PlacementCommit, Store } from '../index.js';

export type RegisterPlacementControl = (id: NodeId, commit: PlacementCommit) => () => void;

interface PlacementHosts {
  parents: Map<NodeId, Set<RegisterPlacementControl>>;
  listeners: Set<(parentId: NodeId) => void>;
}

const byStore = new WeakMap<Store, PlacementHosts>();

function registry(store: Store): PlacementHosts {
  let value = byStore.get(store);
  if (!value) {
    value = { parents: new Map(), listeners: new Set() };
    byStore.set(store, value);
  }
  return value;
}

/** A parent can have more than one mounted view of its layout. */
export function registerPlacementHost(
  store: Store,
  parentId: NodeId,
  register: RegisterPlacementControl,
): () => void {
  const { parents, listeners } = registry(store);
  const hosts = parents.get(parentId) ?? new Set<RegisterPlacementControl>();
  hosts.add(register);
  parents.set(parentId, hosts);
  const update = () => {
    for (const listener of listeners) listener(parentId);
  };
  update();
  return () => {
    if (!hosts.delete(register)) return;
    if (hosts.size === 0) parents.delete(parentId);
    update();
  };
}

export function placementHostsFor(
  store: Store,
  parentId: NodeId,
): ReadonlySet<RegisterPlacementControl> | undefined {
  return byStore.get(store)?.parents.get(parentId);
}

export function subscribePlacementHosts(
  store: Store,
  listener: (parentId: NodeId) => void,
): () => void {
  const { listeners } = registry(store);
  listeners.add(listener);
  return () => listeners.delete(listener);
}
