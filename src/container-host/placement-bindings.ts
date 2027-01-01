import { releasePlacementHandoff } from '../drag-log.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { PlacementCommit } from './types.js';

interface BindingControl {
  commit: PlacementCommit;
  owns(node: Node): boolean;
}

interface BindingControls {
  byId: Map<NodeId, BindingControl>;
  listeners: Map<NodeId, Set<() => void>>;
}

const bindings = new WeakMap<Store, BindingControls>();

function controlsFor(store: Store): BindingControls {
  let controls = bindings.get(store);
  if (!controls) {
    controls = { byId: new Map(), listeners: new Map() };
    bindings.set(store, controls);
  }
  return controls;
}

export function watchPlacementBindings(store: Store, parent: NodeId, listener: () => void) {
  const { listeners } = controlsFor(store);
  const group = listeners.get(parent) ?? new Set();
  group.add(listener);
  listeners.set(parent, group);
  return () => {
    if (group.delete(listener) && group.size === 0) listeners.delete(parent);
  };
}

export function bindPlacementControl(
  store: Store,
  id: NodeId,
  owns: BindingControl['owns'],
  commit: PlacementCommit,
): () => void {
  const { byId, listeners } = controlsFor(store);
  const previous = byId.get(id);
  const binding = { owns, commit };
  byId.set(id, binding);
  if (previous) releasePlacementHandoff(store, id, previous);
  const update = () => {
    if (!store.truth.isLocked(id, 'resize')) return;
    const parent = store.truth.getNode(id)?.membership?.parentId;
    if (parent === undefined) return;
    const group = listeners.get(parent);
    if (group) for (const listener of group) listener();
  };
  update();
  return () => {
    if (byId.get(id) !== binding) return;
    byId.delete(id);
    releasePlacementHandoff(store, id, binding);
    update();
  };
}

/** A mounted binding controls only its own live pane in the host writing the proposal. */
export function placementBinding(store: Store, parent: NodeId, id: NodeId) {
  const binding = bindings.get(store)?.byId.get(id);
  if (!binding) return;
  const node = store.truth.getNode(id);
  return node?.membership?.parentId === parent && binding.owns(node) ? binding : undefined;
}

export function hasPlacementBindings(store: Store): boolean {
  return (bindings.get(store)?.byId.size ?? 0) > 0;
}
