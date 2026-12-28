import type { CSSProperties } from 'react';
import { type FitMode, type PlacedRect, type View, viewTransform } from '../../index.js';

/** The transform that shows a laid-out box at `view`, or nothing for the
 *  identity so an unviewed container carries no transform at all. */
export function viewStyle(view: View): CSSProperties | undefined {
  const transform = viewTransform(view);
  return transform ? { transform, transformOrigin: '0 0' } : undefined;
}

/**
 * The frame a fitted container is shown in: it takes the space it is given
 * and clips, and the scaled box sits at its top-left. Under `'width'` the
 * height follows the scaled viewport, since nothing else would give it one.
 *
 * `unclipped` drops the crop and keeps everything else. The frame still
 * measures the space it was given, so the `view` it derives is unchanged.
 */
export function fitFrameStyle(
  fit: FitMode,
  viewport: { w: number; h: number } | undefined,
  view: View,
  unclipped = false,
): CSSProperties {
  return {
    position: 'relative',
    overflow: unclipped ? 'visible' : 'hidden',
    width: '100%',
    height: fit === 'width' && viewport ? viewport.h * view.scale : '100%',
  };
}

/** Takes a fitted box out of the frame's flow, so the frame's size is the
 *  space it was given rather than the unscaled box's. */
export const FITTED_BOX: CSSProperties = { position: 'absolute', left: 0, top: 0 };

/** Clips a child the collapse policy holds to its rect. See `PlacedRect.collapsed`. */
export function collapsedStyle(rect: PlacedRect): CSSProperties | undefined {
  return rect.collapsed ? { overflow: 'hidden' } : undefined;
}

/** Draw a placement in the reserved slot, centered at its own size when turned. */
export function placedPaneStyle(rect: PlacedRect): CSSProperties {
  const { turn } = rect;
  return turn
    ? {
        position: 'absolute',
        left: rect.x + (rect.w - turn.w) / 2,
        top: rect.y + (rect.h - turn.h) / 2,
        width: turn.w,
        height: turn.h,
        transform: `rotate(${turn.deg}deg)`,
        ...collapsedStyle(rect),
      }
    : {
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        ...collapsedStyle(rect),
      };
}

/** How long a child takes to move between placements unless `settleMs` says otherwise. */
export const DEFAULT_SETTLE_MS = 150;

/**
 * The CSS transition that animates a child between placements. A sticky child
 * animates its size only: its position tracks the scroll every frame, and an
 * eased `left` would trail behind it.
 */
export function settleTransition(ms: number, sticky: boolean): string {
  const size = `width ${ms}ms ease, height ${ms}ms ease`;
  return sticky ? size : `left ${ms}ms ease, top ${ms}ms ease, ${size}`;
}

const FRAME_ITEM_STYLES = new Set([
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginInline',
  'marginInlineStart',
  'marginInlineEnd',
  'marginBlock',
  'marginBlockStart',
  'marginBlockEnd',
  'order',
  'alignSelf',
  'justifySelf',
  'placeSelf',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'gridArea',
  'gridColumn',
  'gridColumnStart',
  'gridColumnEnd',
  'gridRow',
  'gridRowStart',
  'gridRowEnd',
  'zIndex',
]);

/** Divide authored CSS between the frame in the parent layout and its content box. */
export function splitFrameStyles(style?: CSSProperties): {
  frameItems: CSSProperties;
  boxStyle: CSSProperties;
} {
  const authored = Object.entries(style ?? {}).filter(([, value]) => value !== undefined);
  // Hiding the box alone would leave its frame's slot in the parent layout.
  const hides = (key: string, value: unknown) => key === 'display' && value === 'none';
  return {
    frameItems: Object.fromEntries(
      authored.filter(([key, value]) => FRAME_ITEM_STYLES.has(key) || hides(key, value)),
    ),
    boxStyle: Object.fromEntries(authored.filter(([key]) => !FRAME_ITEM_STYLES.has(key))),
  };
}
