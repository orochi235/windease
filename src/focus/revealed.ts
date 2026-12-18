import type { ContainerCap, Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { focusLayoutInputs, shownChildren } from './strategy-visibility.js';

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

/** Whether a child came into view since the last frame, so its old measurements mean nothing. */
export function isNewlyRevealed(
  store: Store,
  { shown, arrivals, strategies, configs, states }: UndrawnChanges,
  node: Node,
): boolean {
  const parent = store.truth.getParent(node.id);
  const container = parent?.container;
  if (!parent || !container) return false;
  if (shown.has(node.id) || arrivals.get(node.id) === parent.id) {
    const { host, noted } = focusLayoutInputs(store, parent);
    if (host || noted) return true;
  }
  const { id } = parent;
  if (!strategies.has(id) && !configs.has(id) && !states.has(id)) return false;
  const before: Arrangement = {
    strategyId: strategies.get(id) ?? container.strategyId,
    config: configs.has(id) ? configs.get(id) : container.config,
    state: states.has(id) ? states.get(id) : container.state,
  };
  const drawn = shownChildren(store.truth, { ...parent, container: { ...container, ...before } });
  return drawn !== undefined && !drawn.has(node.id);
}
