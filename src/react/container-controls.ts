import type { AcceptPolicy } from '../drag-engine/index.js';
import { type ChildOrderCommit, type NodeId, type Store, trace } from '../index.js';

/** What a mounted container decides about its own children, each answer read when asked. */
export interface ContainerControls {
  available?: () => boolean;
  acceptPolicy?: () => AcceptPolicy | undefined;
  commitOrder?: () => ChildOrderCommit | undefined;
}

const byStore = new WeakMap<Store, Map<NodeId, ContainerControls[]>>();

/**
 * Register a container's own say over its children, by store. A drag controller holds
 * the same callbacks for drops, but a keyboard move happens with none mounted.
 */
export function registerContainerControls(
  store: Store,
  id: NodeId,
  controls: ContainerControls,
): () => void {
  const parents = byStore.get(store) ?? new Map<NodeId, ContainerControls[]>();
  byStore.set(store, parents);
  const layers = parents.get(id) ?? [];
  parents.set(id, layers);
  layers.push(controls);
  trace('store', `container controls: ${id} (${layers.length} registered)`);
  return () => {
    const at = layers.indexOf(controls);
    if (at < 0) return;
    layers.splice(at, 1);
    if (layers.length === 0 && parents.get(id) === layers) parents.delete(id);
  };
}

/** The latest registration's answer, or the one before's where it has none. */
export function containerControl<K extends Exclude<keyof ContainerControls, 'available'>>(
  store: Store,
  id: NodeId,
  key: K,
): ReturnType<NonNullable<ContainerControls[K]>> | undefined {
  const layers = byStore.get(store)?.get(id);
  let anyAvailable = false;
  for (let i = (layers?.length ?? 0) - 1; i >= 0; i--) {
    const layer = layers![i]!;
    const read = layer[key];
    if (!read || layer.available?.() === false) continue;
    anyAvailable = true;
    const answer = read.call(layer);
    if (answer) return answer as ReturnType<NonNullable<ContainerControls[K]>>;
  }
  if (anyAvailable) return undefined;
  for (let i = (layers?.length ?? 0) - 1; i >= 0; i--) {
    const answer = layers![i]![key]?.();
    if (answer) return answer as ReturnType<NonNullable<ContainerControls[K]>>;
  }
}
