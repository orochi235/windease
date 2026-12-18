import type { Size } from '../../layout-types.js';
import type { FrameSpec } from '../frame-fields.js';
import type { DesktopConfig } from './config.js';

/** Which axes `iconFrom` flips the icon layer on. */
export function mirrorAxes({ iconFrom }: DesktopConfig): { x: boolean; y: boolean } {
  return {
    x: iconFrom === 'top-right' || iconFrom === 'bottom-right',
    y: iconFrom === 'bottom-left' || iconFrom === 'bottom-right',
  };
}

/** The desktop's frame around its icon layer: the same box, seen in a mirror. */
export function mirrorFrame(cfg: DesktopConfig, container: Size): FrameSpec {
  const { x, y } = mirrorAxes(cfg);
  return { inner: container, flipX: x, flipY: y };
}

export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;
