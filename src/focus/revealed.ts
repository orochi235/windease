import { resolveCollapse } from '../collapse.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { childrenShowing, measuredCollapsed, measuredUnplaced, usableRect } from '../showing.js';
import type { Store } from '../store/index.js';
import { ProjectedView } from '../store/view.js';
import {
  focusLayoutInputs,
  type HeadlessLayout,
  hasCurrentFocusLayout,
  type VisibilityProjection,
} from './strategy-visibility.js';
import type { GeometrySource } from './types.js';

export type ArrangementChanges = Pick<
  UndrawnChanges,
  'strategies' | 'configs' | 'states' | 'records'
>;

/** A strategy a container had, and the headless layout that drew it, if one did. */
export interface PreviousStrategy {
  container: ContainerCap;
  layouts: readonly HeadlessLayout[];
}

/** `parent` as it was before `changes`, and what else to project its children with. */
export function previousArrangement(
  parent: Node,
  { strategies: strategyChanges, configs, states, records }: ArrangementChanges,
): { parent: Node; projection: Pick<VisibilityProjection, 'records' | 'retired'> } {
  const { id, container } = parent;
  const strategy = strategyChanges.get(id);
  const projection = { records, retired: strategy?.layouts };
  if (!container || !(strategy || configs.has(id) || states.has(id))) return { parent, projection };
  const before: Pick<ContainerCap, 'strategyId' | 'config' | 'state'> = {
    strategyId: strategy?.container.strategyId ?? container.strategyId,
    config: configs.has(id) ? configs.get(id) : container.config,
    state: states.has(id) ? states.get(id) : container.state,
  };
  return {
    parent: {
      ...parent,
      container: {
        ...(strategy?.container ?? container),
        childOrder: container.childOrder,
        ...before,
      },
    },
    projection,
  };
}

/**
 * What has changed since the panes were last drawn, which a geometry source
 * measuring the drawn frame cannot have seen. Kept until the next microtask.
 */
export interface UndrawnChanges {
  /** The first record and machine state written during the undrawn burst. */
  records: Map<NodeId, Node | undefined>;
  lifecycle: Map<object, string>;
  /** Each container's strategy, config, and state before its first change, and each placement. */
  strategies: Map<NodeId, PreviousStrategy>;
  configs: Map<NodeId, unknown>;
  states: Map<NodeId, unknown>;
}

export function createUndrawnChanges(): UndrawnChanges {
  return {
    records: new Map(),
    lifecycle: new Map(),
    strategies: new Map(),
    configs: new Map(),
    states: new Map(),
  };
}

export function clearUndrawnChanges(changes: UndrawnChanges): void {
  for (const each of Object.values(changes)) each.clear();
}

/** Keep the first records from both bursts when a move is deferred again. */
export function carryUndrawnChanges(earlier: UndrawnChanges, later: UndrawnChanges): void {
  function carry<K extends keyof UndrawnChanges>(key: K) {
    const next = later[key] as Map<unknown, unknown>;
    for (const [id, value] of earlier[key]) next.set(id, value);
  }
  for (const key of Object.keys(earlier) as (keyof UndrawnChanges)[]) carry(key);
}

/** The tree the stale geometry describes, including records since removed. */
class DrawnView extends ProjectedView {
  constructor(
    store: Store,
    readonly changes: UndrawnChanges,
  ) {
    super(store.truth, (id) =>
      changes.records.has(id) ? changes.records.get(id) : store.truth.getNode(id),
    );
  }

  override stateOf<S extends string>(machine: { readonly state: S }): S {
    return (this.changes.lifecycle.get(machine) as S | undefined) ?? super.stateOf(machine);
  }
}
/**
 * `geometry`, able to say which of its measurements `changes` has overtaken. A
 * definite source answer takes precedence.
 */
export function undrawnGeometry(
  store: Store,
  geometry: GeometrySource,
  changes: UndrawnChanges,
  comparison = false,
): GeometrySource {
  // All panes in a branch share the same old tree and parent layout comparisons.
  const drawn = new DrawnView(store, changes);
  const { strategies: retiredLayouts } = changes;
  const affected = new Set<NodeId>();
  for (const [id] of changes.records) {
    for (const view of [drawn, store.truth]) {
      for (let node = view.getNode(id); node; node = view.getParent(node.id)) affected.add(node.id);
    }
  }
  const navigation = { drag: geometry.activeDrag?.() };
  const rearranged = new Map<NodeId, (id: NodeId) => boolean>();
  const refusal = (id: NodeId, explicitOnly: boolean) => {
    if (measuredUnplaced(geometry, id)) return 'unplaced';
    if (measuredCollapsed(geometry, id) === true) return 'collapsed';
    if (explicitOnly) return undefined;
    const rect = geometry.rectOf(id);
    return rect !== null && !usableRect(rect) ? 'small' : undefined;
  };
  const pastLayouts = new Map<NodeId, ReturnType<typeof childrenShowing>>();
  const oldLayout = (parent: Node) => {
    let layout = pastLayouts.get(parent.id);
    if (!layout) {
      layout = childrenShowing(drawn, parent, {
        retired: retiredLayouts.get(parent.id)?.layouts,
        navigation,
      });
      pastLayouts.set(parent.id, layout);
    }
    return layout;
  };
  const wasDrawn = new Map<NodeId, boolean>();
  const drawnBranch = (id: NodeId): boolean => {
    const cached = wasDrawn.get(id);
    if (cached !== undefined) return cached;
    const before = drawn.getNode(id);
    const now = store.truth.getNode(id);
    const parent = drawn.getParent(id);
    const locallyVisible =
      before !== undefined &&
      now?.lifecycle === before.lifecycle &&
      now.membership?.parentId === before.membership?.parentId &&
      drawn.stateOf(before.lifecycle) === 'visible';
    let visible = locallyVisible;
    if (visible && parent) {
      visible = drawnBranch(parent.id);
      if (visible && affected.has(parent.id)) {
        const old = oldLayout(parent).get(id);
        visible = old === 'open' || old === 'unknown';
      }
    }
    wasDrawn.set(id, visible);
    return visible;
  };
  const intoView = (id: NodeId, parent: Node): boolean => {
    if (!affected.has(parent.id)) return false;
    let revealed = rearranged.get(parent.id);
    if (!revealed) {
      const before = drawn.getNode(parent.id);
      const old = before?.container ? oldLayout(before) : undefined;
      const now = childrenShowing(store.truth, parent, { navigation });
      revealed = (child) => {
        if (now.get(child) !== 'open') return false;
        const prior = old?.get(child);
        if (prior === 'unknown') return refusal(child, false) !== undefined;
        if (prior !== 'open') return true;
        // A drag can hold an empty branch open while its box still records the resting collapse.
        return (
          measuredCollapsed(geometry, child) === true &&
          resolveCollapse(drawn, { id: child }) !== null &&
          resolveCollapse(store.truth, { id: child }) === null
        );
      };
      rearranged.set(parent.id, revealed);
    }
    return revealed(id);
  };
  const tracked = (id: NodeId): boolean | undefined => {
    const parent = store.truth.getParent(id);
    const before = drawn.getNode(id);
    const now = store.truth.getNode(id);
    const sameRegistration = before?.lifecycle === now?.lifecycle;
    const shown =
      !!now &&
      (!sameRegistration ||
        (before && drawn.stateOf(before.lifecycle) !== 'visible') ||
        (parent && !drawnBranch(parent.id)));
    const arrived = !!parent && before?.membership?.parentId !== parent.id;
    if (shown || arrived) {
      const { host, noted, strategy } = parent ? focusLayoutInputs(store, parent) : {};
      if (host || noted || (parent && hasCurrentFocusLayout(store, parent))) return false;
      const old = refusal(id, true);
      // A known destination lays out its arrivals anew, even before it has a viewport.
      // A newly shown resident, or an arrival in an opaque layout, can still be collapsed.
      return old === 'unplaced' || (old === 'collapsed' && (shown || !strategy))
        ? undefined
        : false;
    }
    // A comparison has its own pair of layouts for inferring which one an undated box describes.
    return !comparison && parent && intoView(id, parent) ? false : undefined;
  };
  return {
    rectOf: (id) => geometry.rectOf(id),
    ...(geometry.isInFocusScope && { isInFocusScope: geometry.isInFocusScope.bind(geometry) }),
    ...(geometry.isPlaced ? { isPlaced: (id) => geometry.isPlaced?.(id) } : {}),
    ...(geometry.isCollapsed ? { isCollapsed: (id) => geometry.isCollapsed?.(id) } : {}),
    ...(geometry.activeDrag ? { activeDrag: () => geometry.activeDrag?.() ?? null } : {}),
    isCurrent: (id, view) =>
      geometry.isCurrent?.(id, view) ?? tracked(id) ?? (comparison ? undefined : true),
  };
}
