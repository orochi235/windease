import { containerStrategy } from '../focus/strategy-visibility.js';
import type { NodeId, StrategyRegistry } from '../index.js';
import { strategyInstallation } from '../store/container.js';
import type { Store } from '../store/index.js';

const bindingIds = new WeakMap<object, number>();
let nextBindingId = 0;

/** A number standing for one object, so a press can compare it inside a string. */
export function bindingId(binding: object | undefined): number | undefined {
  if (!binding) return undefined;
  const id = bindingIds.get(binding) ?? ++nextBindingId;
  bindingIds.set(binding, id);
  return id;
}

const definitions = new Map<string, number>();
const definitionIds = new WeakMap<object, number>();

/**
 * A number standing for what a strategy does rather than for its object. A host
 * may call `desktopStrategy()` in its render, and that new object lays out as the
 * last one did, so a held press outlives it. A strategy with another name or
 * another hook is a replacement.
 */
function strategyDefinition(strategy: { name: string } | undefined): number | undefined {
  if (!strategy) return undefined;
  let id = definitionIds.get(strategy);
  if (id === undefined) {
    const source = JSON.stringify([
      strategy.name,
      Object.entries(strategy)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([key, value]) => [key, typeof value === 'function' ? String(value) : typeof value]),
    ]);
    id = definitions.get(source) ?? definitions.size;
    definitions.set(source, id);
    definitionIds.set(strategy, id);
  }
  return id;
}

/** The strategy that lays `parentId` out now, as {@link strategyDefinition} numbers it. */
export function resolvedStrategy(
  store: Store,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): number | undefined {
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  if (!parent?.container || !registry) return undefined;
  return strategyDefinition(containerStrategy(store, parent, { drawnBy: registry }));
}

/** What a custom handle or a click press is bound to in its container. It changes
 *  when the store, the parent's registration or the strategy laying it out does. */
export function containerBinding(
  store: Store,
  parentId: NodeId | undefined,
  registry: StrategyRegistry | null,
): readonly unknown[] {
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  return [
    bindingId(store),
    parentId,
    parent?.container?.strategyId,
    ...(parent ? strategyInstallation(parent.lifecycle).map(bindingId) : []),
    resolvedStrategy(store, parentId, registry),
  ];
}
