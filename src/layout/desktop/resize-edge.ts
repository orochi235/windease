import { unscopedAffordanceId } from '../forward.js';
import { DESKTOP_RESIZE_PREFIX } from './config.js';

/** The window edge a desktop resize handle's id names, such as `'se'`. */
export function desktopResizeEdge(id: string): string | undefined {
  const unscoped = unscopedAffordanceId(id);
  return unscoped.startsWith(DESKTOP_RESIZE_PREFIX)
    ? unscoped.slice(DESKTOP_RESIZE_PREFIX.length).split(':', 1)[0]
    : undefined;
}
