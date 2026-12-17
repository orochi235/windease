import type { LayoutItem, LayoutStrategyHooks } from './layout-types.js';
import type { ContainerCap } from './node.js';

/** The state a container's strategy lays out with: the stored state, else the strategy's seed. */
export function strategyStateFor(
  container: Pick<ContainerCap, 'state'>,
  strategy: Pick<LayoutStrategyHooks<unknown, string, unknown>, 'initialState'>,
  items: LayoutItem[],
  options: Record<string, unknown>,
): unknown {
  return container.state === undefined ? strategy.initialState?.(items, options) : container.state;
}
