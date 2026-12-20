import { resolveCollapse } from '../collapse.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { measuredUnplaced, shownChildren } from '../showing.js';
import type { Store } from '../store/index.js';
import { focusLayoutInputs } from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

type Arrangement = Pick<ContainerCap, 'strategyId' | 'config' | 'state'>;

/**
 * What has changed since the panes were last drawn, which a geometry source
 * measuring the drawn frame cannot have seen. Kept until the next microtask.
 */
export interface UndrawnChanges {
  /** Nodes that became visible. */
  shown: Map<NodeId, true>;
  /** Where each moved node arrived. */
  arrivals: Map<NodeId, NodeId>;
  /** Each container's strategy, config, and state before its first change. */
  strategies: Map<NodeId, string>;
  configs: Map<NodeId, unknown>;
  states: Map<NodeId, unknown>;
}

export function createUndrawnChanges(): UndrawnChanges {
  return {
    shown: new Map(),
    arrivals: new Map(),
    strategies: new Map(),
    configs: new Map(),
    states: new Map(),
  };
}

export function clearUndrawnChanges(changes: UndrawnChanges): void {
  for (const each of Object.values(changes)) each.clear();
}

/** Whether a container's new strategy, config, or state brought this child into view. */
function rearrangedIntoView(
  store: Store,
  { strategies, configs, states }: UndrawnChanges,
  id: NodeId,
  parent: Node,
): boolean {
  const { container } = parent;
  if (!container) return false;
  if (![strategies, configs, states].some((changed) => changed.has(parent.id))) return false;
  const before: Arrangement = {
    strategyId: strategies.get(parent.id) ?? container.strategyId,
    config: configs.has(parent.id) ? configs.get(parent.id) : container.config,
    state: states.has(parent.id) ? states.get(parent.id) : container.state,
  };
  const drawn = shownChildren(store.truth, { ...parent, container: { ...container, ...before } });
  return drawn !== undefined && !drawn.has(id);
}

/**
 * `geometry`, able to say which of its measurements `changes` has overtaken. A
 * source with its own `isCurrent` already knows. `returned` names a pane that
 * left and came back to the parent it was drawn in, so its box still holds.
 */
export function undrawnGeometry(
  store: Store,
  geometry: GeometrySource,
  changes: UndrawnChanges,
  returned?: NodeId,
): GeometrySource {
  if (geometry.isCurrent) return geometry;
  const isCurrent = (id: NodeId): boolean => {
    const parent = store.truth.getParent(id);
    const unplaced = measuredUnplaced(geometry, id);
    if (
      changes.shown.has(id) ||
      (id !== returned && parent !== undefined && changes.arrivals.get(id) === parent.id)
    ) {
      // With no layout to contradict it, a source that leaves the pane out is believed.
      const { host, noted } = parent ? focusLayoutInputs(store, parent) : {};
      if (!unplaced || host || noted) return false;
    }
    // A container that was held collapsed because it was empty opens for an arrival.
    if (
      !unplaced &&
      store.collapsePolicy &&
      [...changes.arrivals.values()].includes(id) &&
      store.truth.getNode(id)?.container?.childOrder.length &&
      resolveCollapse(store.truth, { id }) === null
    )
      return false;
    return !parent || !rearrangedIntoView(store, changes, id, parent);
  };
  return {
    rectOf: (id) => geometry.rectOf(id),
    ...(geometry.isPlaced ? { isPlaced: (id) => geometry.isPlaced?.(id) } : {}),
    ...(geometry.isCollapsed ? { isCollapsed: (id) => geometry.isCollapsed?.(id) } : {}),
    ...(geometry.activeDrag ? { activeDrag: () => geometry.activeDrag?.() ?? null } : {}),
    isCurrent,
  };
}
