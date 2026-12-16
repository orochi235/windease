import { type CollapseDrag, resolveCollapse, resolveLiveCollapse } from '../collapse.js';
import type { DepartureReplacement } from '../drop-departure.js';
import { gridStrategy } from '../layout/grid/index.js';
import { wrappedStrategy } from '../layout/inner-config.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { HiddenItem, LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { isRecord, strategyOptions } from '../same-config.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import type { Store } from '../store/index.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';

interface AttachedHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
  drag: () => CollapseDrag | undefined;
  pointer: () => { x: number; y: number } | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();

/** Use the same strategy registry as the host that owns this container. */
export function registerFocusStrategies(
  store: Store,
  parentId: NodeId,
  host: AttachedHost,
): () => void {
  let containers = attached.get(store);
  if (!containers) {
    containers = new Map();
    attached.set(store, containers);
  }
  let hosts = containers.get(parentId);
  if (!hosts) {
    hosts = new Set();
    containers.set(parentId, hosts);
  }
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0) containers.delete(parentId);
  };
}

export function focusHost(store: Store, parentId: NodeId): AttachedHost | undefined {
  const hosts = attached.get(store)?.get(parentId);
  return hosts && [...hosts].at(-1);
}

const nonStackStrategies = new Set([
  SPLIT_STRATEGY_ID,
  'grid',
  'desktop',
  'floating',
  'shelf',
  'skyline',
  'column',
  'justified',
  'page',
]);

/** Recognize a stack registered under a host-specific strategy ID. */
export function usesStackStrategy(store: Store, node: Node): boolean {
  const container = node.container;
  if (!container) return false;
  const { strategyId, config } = container;
  const strategy = focusHost(store, node.id)?.registry.get(strategyId);
  if (strategy) {
    let inner: object = strategy;
    let wrapper = wrappedStrategy(inner);
    while (wrapper?.options === 'shared') {
      inner = wrapper.inner;
      wrapper = wrappedStrategy(inner);
    }
    return 'name' in inner && inner.name === stackStrategy.name;
  }
  if (strategyId === STACK_STRATEGY_ID) return true;
  if (nonStackStrategies.has(strategyId) || !isRecord(config)) return false;
  // A headless host can pass an aliased strategy directly to layout. With
  // no binding to resolve its name, explicit stack policy opts that alias in.
  return (
    config.show === 'dropped' ||
    config.fallback === 'next' ||
    config.fallback === 'prev' ||
    config.fallback === 'first'
  );
}

const fallbackStrategies: StrategyRegistry = new Map([
  [STACK_STRATEGY_ID, stackStrategy as never],
  [SPLIT_STRATEGY_ID, stripStrategy as never],
  ['grid', gridStrategy as never],
]);

export interface FocusDeparture {
  departing: NodeId;
  removeSlot: boolean;
}

export interface VisibilityProjection extends Partial<FocusDeparture> {
  published?: boolean;
  order?: readonly NodeId[];
  replacement?: DepartureReplacement;
  placements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

/** Children the strategy can show in the current or projected arrangement. */
export function shownChildren(
  store: Store,
  parent: Node,
  projection: VisibilityProjection = {},
): ReadonlySet<NodeId> | undefined {
  const container = parent.container;
  if (!container || parent.hints?.render === 'flow') return undefined;
  const host = focusHost(store, parent.id);
  const strategy: LayoutStrategy<unknown, string, unknown> | undefined = host
    ? host.registry.get(container.strategyId)
    : (fallbackStrategies.get(container.strategyId) ??
      (usesStackStrategy(store, parent) ? stackStrategy : undefined));
  if (host && !strategy) return new Set();
  const viewport = host?.viewport();
  if (!strategy || (!strategy.shownChildren && !viewport)) return undefined;
  const { departing, order = container.childOrder, published } = projection;
  const read = published
    ? (id: NodeId) => store.getNode(id)
    : (id: NodeId) => store.getNodeTruth(id);
  const collapse = published ? resolveCollapse : resolveLiveCollapse;
  const drag = host?.drag();
  const omitted = departing === undefined ? undefined : new Set([departing]);
  const natural = host?.natural();
  const replacement = projection.replacement;
  const sourceNatural = replacement && focusHost(store, replacement.group.id)?.natural();
  const settlePins =
    projection.removeSlot === true &&
    container.allowsPinning &&
    departing !== undefined &&
    order.includes(departing);
  const projected = settlePins
    ? preservePinsAfterRemoval(
        order.filter((id) => id !== departing),
        (id) => store.getPinnedIndex(id),
      )
    : order;
  const hidden: HiddenItem[] = [];
  let visibleCount = 0;
  const items = projected.flatMap((id, index) => {
    const promoted = replacement?.survivor.id === id;
    const child =
      id === departing && projection.removeSlot
        ? undefined
        : promoted
          ? replacement.survivor
          : read(id);
    if (!child || host?.includeChild?.(child) === false) return [];
    const placement = projection.placements?.get(id) ?? child.membership?.placement;
    if (child.lifecycle.state === 'hidden') {
      hidden.push({ id, before: visibleCount, ...(placement ? { placement } : {}) });
    }
    if (child.lifecycle.state !== 'visible' || id === departing) return [];
    visibleCount++;
    const item = nodeToLayoutItem(
      placement !== child.membership?.placement && placement && child.membership
        ? { ...child, membership: { ...child.membership, placement } }
        : child,
    );
    if (settlePins && typeof item.placement?.pinned === 'number') item.placement.pinned = index;
    const measured = (promoted ? sourceNatural?.get(id) : undefined) ?? natural?.get(id);
    if (measured && item.hints?.sizing) item.natural = measured;
    const held = collapse(
      { store, id, parentId: parent.id, ...(drag ? { drag } : {}) },
      omitted,
      replacement,
    );
    if (held) item.collapse = held;
    return [item];
  });
  let options = strategyOptions(container.config);
  if (replacement) {
    const { group, survivor } = replacement;
    const stack = container.strategyId === STACK_STRATEGY_ID;
    if (stack && options.activeId === group.id) options = { ...options, activeId: survivor.id };
    if ((stack || container.strategyId === SPLIT_STRATEGY_ID) && options.zoom === group.id) {
      options = { ...options, zoom: survivor.id };
    }
  }
  if (
    projection.removeSlot &&
    departing !== undefined &&
    order.includes(departing) &&
    read(departing)?.lifecycle.state === 'visible' &&
    usesStackStrategy(store, parent)
  ) {
    const visible = new Set(
      order.filter((id) => id !== departing && read(id)?.lifecycle.state === 'visible'),
    );
    const active = effectiveStackActive(
      options,
      order,
      (id) => id === departing || visible.has(id),
    );
    const selection = stackFallback(options, departing, order, visible, active);
    if (selection) options = { ...options, activeId: selection.activeId };
  }
  try {
    const persisted = published ? container.state : store.getContainerState(parent.id);
    const state =
      projection.removeSlot &&
      departing !== undefined &&
      container.childOrder.includes(departing) &&
      read(departing)?.lifecycle.state !== 'destroyed' &&
      persisted !== undefined &&
      strategy.depart
        ? strategy.depart(departing, persisted)
        : published
          ? container.state === undefined
            ? strategy.initialState?.(items, options)
            : container.state
          : containerStateFor(store, parent.id, strategy, { items, options });
    // With a viewport, focus eligibility comes from actual placements and
    // extents. Headless hosts can still use the strategy's visibility query.
    if (!viewport) {
      const shown = strategy.shownChildren?.({ items, state, options });
      return shown ? new Set(shown as readonly NodeId[]) : undefined;
    }
    const pointer = host?.pointer();
    const result = strategy.layout({
      items,
      state,
      options,
      container: viewport,
      ...(hidden.length ? { hidden } : {}),
      ...(pointer ? { pointer } : {}),
    });
    return new Set(
      [...result.placements]
        .filter(([, r]) => !r.collapsed && r.w >= MIN_NAVIGABLE_PX && r.h >= MIN_NAVIGABLE_PX)
        .map(([id]) => id as NodeId),
    );
  } catch (error) {
    trace('workspace', `${strategy.name} focus projection threw: ${error}`);
    return undefined;
  }
}
