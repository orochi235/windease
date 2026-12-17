import type { NodeId } from '../node.js';
import { configKey } from './core.js';

/** Resolve the tab a stack displays, including when the configured tab is absent. */
export function effectiveStackActive(
  config: unknown,
  order: readonly NodeId[],
  wasVisible: (id: NodeId) => boolean,
  zoomIsOpen?: (id: NodeId) => boolean,
): NodeId | undefined {
  if (zoomIsOpen) {
    const zoom = configKey(config, 'zoom');
    if (typeof zoom === 'string') {
      const id = zoom as NodeId;
      if (order.includes(id) && wasVisible(id) && zoomIsOpen(id)) return id;
    }
  }
  const configured = configKey(config, 'activeId') as NodeId | undefined;
  return configured !== undefined && order.includes(configured) && wasVisible(configured)
    ? configured
    : order.find(wasVisible);
}

/** Select the active tab after a departure, using the order before it left. */
export function stackFallback(
  config: unknown,
  departing: NodeId,
  before: readonly NodeId[],
  visible: ReadonlySet<NodeId>,
  defaultActive?: NodeId,
): { activeId: NodeId | undefined; mode: 'next' | 'prev' | 'first' } | undefined {
  const configured = configKey(config, 'activeId') as NodeId | undefined;
  const active =
    defaultActive ??
    (configured !== undefined &&
    before.includes(configured) &&
    (configured === departing || visible.has(configured))
      ? configured
      : undefined);
  if (active !== departing) return undefined;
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
