import type { NodeId } from '../../node.js';
import { configKey } from '../core.js';

/** Config written when an arriving child activates itself in a stack. */
export function arrivalConfig(
  config: unknown,
  id: NodeId,
  stacked = false,
): { activeId: NodeId } | undefined {
  if (stacked || configKey(config, 'show') === 'dropped') {
    return { activeId: id };
  }
  return undefined;
}
