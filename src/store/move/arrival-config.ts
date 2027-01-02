import type { NodeId } from '../../node.js';
import { configKey } from '../core.js';

export function opensOnArrival(config: unknown, stacked: boolean): boolean {
  return stacked || configKey(config, 'show') === 'dropped';
}

/** Config written when an arriving child activates itself in a stack. */
export function arrivalConfig(
  config: unknown,
  id: NodeId,
  stacked = false,
): { activeId: NodeId } | undefined {
  if (opensOnArrival(config, stacked)) {
    return { activeId: id };
  }
  return undefined;
}
