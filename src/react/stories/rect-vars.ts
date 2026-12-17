import type { CSSProperties } from 'react';
import type { Rect } from '../../index.js';

/** A rect as custom properties; the stylesheet positions the element with them. */
export const rectVars = ({ x, y, w, h }: Rect) =>
  ({ '--x': `${x}px`, '--y': `${y}px`, '--w': `${w}px`, '--h': `${h}px` }) as CSSProperties;
