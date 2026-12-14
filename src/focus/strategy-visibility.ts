import { stackStrategy } from '../layout/stack.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { isRecord } from '../same-config.js';
import type { Store } from '../store/index.js';
import { STACK_STRATEGY_ID } from '../store/options.js';
import { containerStateFor } from '../tear.js';
import { trace } from '../trace.js';

interface AttachedHost {
  registry: StrategyRegistry;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();

/** Use the same strategy registry as the host that owns this container. */
export function registerFocusStrategies(
  store: Store,
  parentId: NodeId,
  registry: StrategyRegistry,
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
  const host = { registry };
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0) containers.delete(parentId);
  };
}

/** Children the strategy can still show after the departing subtree goes. */
export function shownChildren(
  store: Store,
  parent: Node,
  departing: NodeId,
): ReadonlySet<NodeId> | undefined {
  const container = parent.container;
  if (!container || parent.hints?.render === 'flow') return undefined;
  const hosts = attached.get(store)?.get(parent.id);
  const registry = hosts && [...hosts].at(-1)?.registry;
  const strategy: LayoutStrategy<unknown, string, unknown> | undefined =
    registry?.get(container.strategyId) ??
    (container.strategyId === STACK_STRATEGY_ID ? stackStrategy : undefined);
  if (!strategy?.shownChildren) return undefined;
  const items = store
    .getChildren(parent.id)
    .filter((child) => child.id !== departing && child.lifecycle.state === 'visible')
    .map(nodeToLayoutItem);
  const options = isRecord(container.config) ? container.config : {};
  try {
    const state = containerStateFor(store, parent.id, strategy, { items, options });
    const shown = strategy.shownChildren({ items, state, options });
    return shown && new Set(shown as readonly NodeId[]);
  } catch (error) {
    trace('workspace', `${strategy.name}.shownChildren threw: ${error}`);
    return undefined;
  }
}
