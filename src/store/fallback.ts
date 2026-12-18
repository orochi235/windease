import type { NodeId } from '../node.js';
import type { STACK_FALLBACK } from '../policies.js';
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

/** `recent` once a stack that showed `from` shows `to`. */
export function recentAfter(
  recent: readonly NodeId[] = [],
  from: NodeId | undefined,
  to: NodeId | undefined,
): readonly NodeId[] {
  const rest = recent.filter((id) => id !== from && id !== to);
  return from === undefined || from === to ? rest : [from, ...rest];
}

/** Select the active tab after a departure, using the order before it left
 *  and, for `'recent'`, the tabs shown before it. */
export function stackFallback(
  config: unknown,
  departing: NodeId,
  before: readonly NodeId[],
  visible: ReadonlySet<NodeId>,
  defaultActive?: NodeId,
  recent?: readonly NodeId[],
): { activeId: NodeId | undefined; mode: (typeof STACK_FALLBACK)[number] } | undefined {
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
  if (mode !== 'next' && mode !== 'prev' && mode !== 'first' && mode !== 'recent') return undefined;
  if (mode === 'first') return { activeId: undefined, mode };
  const eligible = (id: NodeId) => id !== departing && visible.has(id);
  if (mode === 'recent') {
    const activeId = recent?.find(eligible);
    return activeId === undefined ? undefined : { activeId, mode };
  }
  const at = before.indexOf(departing);
  const next = before.slice(at + 1).find(eligible);
  const prev = before.slice(0, Math.max(at, 0)).reverse().find(eligible);
  return { activeId: mode === 'next' ? (next ?? prev) : (prev ?? next), mode };
}
