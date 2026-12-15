import type { ContainerCap, NodeId } from '../../node.js';
import { configKey } from '../core.js';
import { STACK_STRATEGY_ID } from '../options.js';

/** Config written when an arriving child activates itself in a stack. */
export function arrivalConfig(
  container: ContainerCap,
  id: NodeId,
  stacked = false,
): { activeId: NodeId } | undefined {
  if (
    ((stacked && container.strategyId === STACK_STRATEGY_ID) ||
      configKey(container.config, 'show') === 'dropped') &&
    container.childOrder.includes(id)
  ) {
    return { activeId: id };
  }
  return undefined;
}
