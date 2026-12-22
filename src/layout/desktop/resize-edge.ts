import type { Rect } from '../../layout-types.js';
import { unscopedAffordanceId } from '../forward.js';
import { DESKTOP_RESIZE_PREFIX } from './config.js';

/** The window edge a desktop resize handle's id names, such as `'se'`. */
export function desktopResizeEdge(id: string): string | undefined {
  const unscoped = unscopedAffordanceId(id);
  return unscoped.startsWith(DESKTOP_RESIZE_PREFIX)
    ? unscoped.slice(DESKTOP_RESIZE_PREFIX.length).split(':', 1)[0]
    : undefined;
}

/** The dragged edges of a handle coincide with the corresponding pane edges. */
export function desktopResizeAnchor(edge: string, rect: Rect) {
  return {
    x: rect.x + (edge.endsWith('e') ? rect.w : edge.endsWith('w') ? 0 : rect.w / 2),
    y: rect.y + (edge.startsWith('s') ? rect.h : edge.startsWith('n') ? 0 : rect.h / 2),
  };
}
