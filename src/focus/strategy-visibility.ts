import { resolveLiveCollapse } from '../collapse.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { isRecord } from '../same-config.js';
import type { Store } from '../store/index.js';
import { arrivalConfig } from '../store/move/arrival-config.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';

interface AttachedHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();

/** Use the same strategy registry as the host that owns this container. */
export function registerFocusStrategies(
  store: Store,
  parentId: NodeId,
  registry: StrategyRegistry,
  viewport: () => Size | null,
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
  const host = { registry, viewport };
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0) containers.delete(parentId);
  };
}

const fallbackStrategies: StrategyRegistry = new Map([
  [STACK_STRATEGY_ID, stackStrategy as never],
  [SPLIT_STRATEGY_ID, stripStrategy as never],
]);

/** Children the strategy can show in the current or projected arrangement. */
export function shownChildren(
  store: Store,
  parent: Node,
  projection: { departing?: NodeId; arrival?: NodeId; order?: readonly NodeId[] } = {},
): ReadonlySet<NodeId> | undefined {
  const container = parent.container;
  if (!container || parent.hints?.render === 'flow') return undefined;
  const hosts = attached.get(store)?.get(parent.id);
  const host = hosts && [...hosts].at(-1);
  const strategy: LayoutStrategy<unknown, string, unknown> | undefined =
    host?.registry.get(container.strategyId) ?? fallbackStrategies.get(container.strategyId);
  if (!strategy?.shownChildren) return undefined;
  const { departing, arrival, order = container.childOrder } = projection;
  const omitted = departing === undefined ? undefined : new Set([departing]);
  const items = order.flatMap((id) => {
    const child = id === departing ? undefined : store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') return [];
    const item = nodeToLayoutItem(child);
    const held = resolveLiveCollapse({ store, id }, omitted);
    if (held) item.collapse = held;
    return [item];
  });
  const config = isRecord(container.config) ? container.config : {};
  const active = arrival === undefined ? undefined : arrivalConfig(container, arrival);
  const options = active ? { ...config, ...active } : config;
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
