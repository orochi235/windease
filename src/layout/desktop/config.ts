import type { RaiseMode } from '../../policies.js';
import { type DesktopControlsConfig, parseControl } from '../desktop-controls.js';
import type { Edge } from './resize.js';

/** The values `container.config.minimize` accepts. */
export const DESKTOP_MINIMIZE = ['shade', 'icon'] as const;

/** The values `container.config.clamp` accepts. */
export const DESKTOP_CLAMP = ['bar', 'all'] as const;

/** The values `container.config.overflowMode` accepts. */
export const DESKTOP_OVERFLOW = ['clip', 'scroll'] as const;

/** The values `drag` accepts, in config or in a window's placement. */
export const DESKTOP_DRAG = [true, false, 'x', 'y'] as const;

/** The corners `container.config.iconFrom` accepts. */
export const DESKTOP_ICON_FROM = ['top-left', 'bottom-left', 'top-right', 'bottom-right'] as const;

/** `container.config` keys {@link desktopStrategy} reads. */
export interface DesktopConfig extends DesktopControlsConfig {
  /** Options for the wrapped icon strategy. */
  inner?: Record<string, unknown>;
  /** `'shade'` rolls a minimized window up in place; `'icon'` hands it to the
   *  icon layer, and shades it when there is none. */
  minimize?: (typeof DESKTOP_MINIMIZE)[number];
  shadeHeight?: number;
  iconWidth?: number;
  iconHeight?: number;
  /** Offset between successive windows that carry no position. */
  cascade?: number;
  /** Raise a window when it receives focus, or also on click. */
  raise?: RaiseMode;
  /** Move windows by their title band: `true` on both axes, `'x'` or `'y'` on
   *  one. A window's own `placement.drag` overrides it. */
  drag?: (typeof DESKTOP_DRAG)[number];
  /** Height of the title band a window is dragged by. */
  handleSize?: number;
  /** Keep windows reachable, on layout and after a drag: `'bar'` keeps the title
   *  band inside the container, `'all'` the whole window where it fits. */
  clamp?: (typeof DESKTOP_CLAMP)[number];
  /** `'scroll'` (the default) reports windows past any edge as `overflow`, so a
   *  host can scroll to them; `'clip'` reports none. */
  overflowMode?: (typeof DESKTOP_OVERFLOW)[number];
  /** @deprecated Renamed `overflowMode`; removed in 3.0. `overflowMode` outranks it. */
  overflow?: (typeof DESKTOP_OVERFLOW)[number];
  /** Resize windows from all edges and corners, or from the listed edges.
   *  A window's own `placement.resizable` overrides it. */
  resizable?: boolean | readonly Edge[];
  /** @deprecated Renamed `resizable`, in config and in placement; removed in 3.0. */
  resize?: boolean;
  /** Thickness of the edges `resizable` grabs; corners are twice it. */
  edgeSize?: number;
  /** The corner the icon layer fills from. `inner` lays icons out from the
   *  top-left as usual, and the desktop mirrors its result into this corner. */
  iconFrom?: (typeof DESKTOP_ICON_FROM)[number];
  /** Restart the cascade at the top-left once the next window would leave the
   *  container. */
  wrap?: boolean;
}

/** {@link desktopStrategy}'s state: only whatever the wrapped strategy keeps. */
export interface DesktopState<TInner = unknown> {
  inner: TInner;
}

export const DEFAULT_SHADE_HEIGHT = 28;
export const DEFAULT_ICON_SIZE = 64;
export const DEFAULT_CASCADE = 24;
export const DEFAULT_HANDLE_SIZE = 22;
export const DEFAULT_EDGE_SIZE = 6;

export {
  DESKTOP_CLOSE_PREFIX,
  DESKTOP_CONTROLS,
  DESKTOP_CONTROLS_SIDE,
  DESKTOP_MINIMIZE_PREFIX,
  DESKTOP_ZOOM_PREFIX,
  type DesktopControl,
  type DesktopControlsConfig,
  ZOOM_RECORD_KEY,
  type ZoomRecord,
} from '../desktop-controls.js';

/** Affordance id prefixes, so dispatch can route without knowing the inner strategy. */
export const DESKTOP_DRAG_PREFIX = 'desktop:drag:';
export const DESKTOP_RESIZE_PREFIX = 'desktop:resize:';

export function isOwnAffordance(id: string): boolean {
  return (
    id.startsWith(DESKTOP_DRAG_PREFIX) ||
    id.startsWith(DESKTOP_RESIZE_PREFIX) ||
    parseControl(id) !== null
  );
}
