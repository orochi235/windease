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
export function desktopResizeAnchor(edge: string, rect: Rect, shownPane?: Rect) {
  const xSide = edge.at(-1);
  const ySide = edge[0];
  const startX = shownPane
    ? Math.abs(rect.x - shownPane.x) <= Math.abs(rect.x + rect.w - shownPane.x - shownPane.w)
    : xSide === 'w';
  const startY = shownPane
    ? Math.abs(rect.y - shownPane.y) <= Math.abs(rect.y + rect.h - shownPane.y - shownPane.h)
    : ySide === 'n';
  return {
    x: rect.x + (xSide === 'w' || xSide === 'e' ? (startX ? 0 : rect.w) : rect.w / 2),
    y: rect.y + (ySide === 'n' || ySide === 's' ? (startY ? 0 : rect.h) : rect.h / 2),
  };
}
