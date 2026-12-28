import { type CollapseDrag, resolveCollapse } from '../collapse.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { measuredUnplaced, shownChildren } from '../showing.js';
import type { Store } from '../store/index.js';
import {
  focusLayoutInputs,
  type HeadlessLayout,
  hasCurrentFocusLayout,
  type VisibilityProjection,
} from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

export type ArrangementChanges = Pick<
  UndrawnChanges,
  'strategies' | 'configs' | 'states' | 'placements'
>;

/** A strategy a container had, and the headless layout that drew it, if one did. */
export interface PreviousStrategy {
  id: string;
  layout: HeadlessLayout | undefined;
}

/** `parent` as it was before `changes`, and what else to project its children with. */
export function previousArrangement(
  parent: Node,
  { strategies: strategyChanges, configs, states, placements }: ArrangementChanges,
): { parent: Node; projection: Pick<VisibilityProjection, 'placements' | 'retired'> } {
  const { id, container } = parent;
  const strategy = strategyChanges.get(id);
  const projection = { placements, retired: strategy?.layout };
  if (!container || !(strategy || configs.has(id) || states.has(id))) return { parent, projection };
  const before: Pick<ContainerCap, 'strategyId' | 'config' | 'state'> = {
    strategyId: strategy?.id ?? container.strategyId,
    config: configs.has(id) ? configs.get(id) : container.config,
    state: states.has(id) ? states.get(id) : container.state,
  };
  return { parent: { ...parent, container: { ...container, ...before } }, projection };
}

/**
 * What has changed since the panes were last drawn, which a geometry source
 * measuring the drawn frame cannot have seen. Kept until the next microtask.
 */
export interface UndrawnChanges {
  /** Nodes that became visible. */
  shown: Map<NodeId, true>;
  /** Where each moved node arrived. */
  arrivals: Map<NodeId, NodeId>;
  /** Each container's strategy, config, and state before its first change, and each placement. */
  strategies: Map<NodeId, PreviousStrategy>;
  configs: Map<NodeId, unknown>;
  states: Map<NodeId, unknown>;
  placements: Map<NodeId, Readonly<Record<string, unknown>>>;
}

export function createUndrawnChanges(): UndrawnChanges {
  return {
    shown: new Map(),
    arrivals: new Map(),
    strategies: new Map(),
    configs: new Map(),
    states: new Map(),
    placements: new Map(),
  };
}

export function clearUndrawnChanges(changes: UndrawnChanges): void {
  for (const each of Object.values(changes)) each.clear();
}

/** The children a new strategy, config, or state, or a patched placement, brought into view. */
function rearrangedIntoView(
  store: Store,
  changes: UndrawnChanges,
  parent: Node,
  drag: CollapseDrag | null | undefined,
): (id: NodeId) => boolean {
  const { placements } = changes;
  const { parent: before, projection } = previousArrangement(parent, changes);
  const patched = (id: NodeId) => {
    const was = placements.get(id);
    return was !== undefined && was !== store.truth.getNode(id)?.membership?.placement;
  };
  if (before === parent && !(placements.size > 0 && parent.container?.childOrder.some(patched)))
    return () => false;
  const navigation = { drag };
  const drawn = shownChildren(store.truth, before, { ...projection, navigation });
  if (!drawn) return () => false;
  const shown = shownChildren(store.truth, parent, { navigation });
  return (id) => !drawn.has(id) && shown?.has(id) !== false;
}

/**
 * `geometry`, able to say which of its measurements `changes` has overtaken. A
 * definite source answer takes precedence. `returned` names a pane that
 * left and came back to the parent it was drawn in, so its box still holds.
 */
export function undrawnGeometry(
  store: Store,
  geometry: GeometrySource,
  changes: UndrawnChanges,
  returned?: NodeId,
): GeometrySource {
  // Every pane of a container asks, and answering lays the container out.
  const rearranged = new Map<NodeId, (id: NodeId) => boolean>();
  const intoView = (id: NodeId, parent: Node): boolean => {
    let asked = rearranged.get(parent.id);
    if (!asked) {
      asked = rearrangedIntoView(store, changes, parent, geometry.activeDrag?.());
      rearranged.set(parent.id, asked);
    }
    return asked(id);
  };
  const tracked = (id: NodeId): boolean => {
    const parent = store.truth.getParent(id);
    const unplaced = measuredUnplaced(geometry, id);
    if (
      changes.shown.has(id) ||
      (id !== returned && parent !== undefined && changes.arrivals.get(id) === parent.id)
    ) {
      // With no layout to contradict it, a source that leaves the pane out is believed.
      const { host, noted } = parent ? focusLayoutInputs(store, parent) : {};
      if (!unplaced || host || noted || (parent && hasCurrentFocusLayout(store, parent)))
        return false;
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
    return !parent || !intoView(id, parent);
  };
  return {
    rectOf: (id) => geometry.rectOf(id),
    ...(geometry.isPlaced ? { isPlaced: (id) => geometry.isPlaced?.(id) } : {}),
    ...(geometry.isCollapsed ? { isCollapsed: (id) => geometry.isCollapsed?.(id) } : {}),
    ...(geometry.activeDrag ? { activeDrag: () => geometry.activeDrag?.() ?? null } : {}),
    isCurrent: (id, view) => geometry.isCurrent?.(id, view) ?? tracked(id),
  };
}
