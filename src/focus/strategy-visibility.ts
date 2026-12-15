import { resolveLiveCollapse } from '../collapse.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { isRecord } from '../same-config.js';
import type { Store } from '../store/index.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';

interface AttachedHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();

/** Use the same strategy registry as the host that owns this container. */
export function registerFocusStrategies(
  store: Store,
  parentId: NodeId,
  registry: StrategyRegistry,
  viewport: () => Size | null,
  natural: () => ReadonlyMap<string, Size>,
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
  const host = { registry, viewport, natural };
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0) containers.delete(parentId);
  };
}

function focusHost(store: Store, parentId: NodeId): AttachedHost | undefined {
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
  if (strategy) return strategy.name === stackStrategy.name;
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

/** The intrinsic measurements used by the attached layout for this container. */
export function focusNaturalSizes(
  store: Store,
  parentId: NodeId,
): ReadonlyMap<string, Size> | undefined {
  return focusHost(store, parentId)?.natural();
}

const fallbackStrategies: StrategyRegistry = new Map([
  [STACK_STRATEGY_ID, stackStrategy as never],
  [SPLIT_STRATEGY_ID, stripStrategy as never],
]);

export interface FocusDeparture {
  departing: NodeId;
  removeSlot: boolean;
}

export interface VisibilityProjection extends Partial<FocusDeparture> {
  order?: readonly NodeId[];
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
  const strategy: LayoutStrategy<unknown, string, unknown> | undefined =
    host?.registry.get(container.strategyId) ?? fallbackStrategies.get(container.strategyId);
  if (!strategy?.shownChildren) return undefined;
  const { departing, order = container.childOrder } = projection;
  const omitted = departing === undefined ? undefined : new Set([departing]);
  const natural = host?.natural();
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
  const items = projected.flatMap((id, index) => {
    const child = id === departing ? undefined : store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') return [];
    const placement = projection.placements?.get(id);
    const item = nodeToLayoutItem(
      placement && child.membership
        ? { ...child, membership: { ...child.membership, placement } }
        : child,
    );
    if (settlePins && typeof item.placement?.pinned === 'number') item.placement.pinned = index;
    const measured = natural?.get(id);
    if (measured && item.hints?.sizing) item.natural = measured;
    const held = resolveLiveCollapse({ store, id, parentId: parent.id }, omitted);
    if (held) item.collapse = held;
    return [item];
  });
  const options = isRecord(container.config) ? container.config : {};
  const viewport = host?.viewport();
  try {
    const state = containerStateFor(store, parent.id, strategy, { items, options });
    const shown = strategy.shownChildren({
      items,
      state,
      options,
      ...(viewport ? { container: viewport } : {}),
    });
    return shown && new Set(shown as readonly NodeId[]);
  } catch (error) {
    trace('workspace', `${strategy.name}.shownChildren threw: ${error}`);
    return undefined;
  }
}
