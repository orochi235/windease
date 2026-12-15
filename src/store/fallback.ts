import type { NodeId } from '../node.js';
import { configKey } from './core.js';

/** Select the active tab after a departure, using the order before it left. */
export function stackFallback(
  config: unknown,
  departing: NodeId,
  before: readonly NodeId[],
  visible: ReadonlySet<NodeId>,
  defaultActive?: NodeId,
): { activeId: NodeId | undefined; mode: 'next' | 'prev' | 'first' } | undefined {
  if ((configKey(config, 'activeId') ?? defaultActive) !== departing) return undefined;
  const mode = configKey(config, 'fallback');
  // Selection changes, including clearing the stale ID, are opt-in.
  if (mode !== 'next' && mode !== 'prev' && mode !== 'first') return undefined;
  if (mode === 'first') return { activeId: undefined, mode };
  const at = before.indexOf(departing);
  const eligible = (id: NodeId) => id !== departing && visible.has(id);
  const next = before.slice(at + 1).find(eligible);
  const prev = before.slice(0, Math.max(at, 0)).reverse().find(eligible);
  return { activeId: mode === 'next' ? (next ?? prev) : (prev ?? next), mode };
}
