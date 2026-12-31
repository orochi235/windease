import type { CSSProperties } from 'react';
import { components } from '../../css-length.js';
import { type FitMode, type PlacedRect, type View, viewTransform } from '../../index.js';
import { physicalEdges, physicalSelfAlignment, type WritingAxes } from './logical.js';

/** The transform that shows a laid-out box at `view`, or nothing for the
 *  identity so an unviewed container carries no transform at all. */
export function viewStyle(view: View): CSSProperties | undefined {
  const transform = viewTransform(view);
  return transform ? { transform, transformOrigin: '0 0' } : undefined;
}

const NO_TRANSFORM = /^(none|inherit|initial|unset|revert|revert-layer)$/i;
const ORIGIN_KEYWORDS: Record<string, string> = {
  left: '0%',
  top: '0%',
  center: '50%',
  right: '100%',
  bottom: '100%',
  '0': '0px',
};

/** The two lengths of a `transform-origin`, whose keywords can come in either order. */
export function originOffsets(origin: string): [x: string, y: string] {
  const [a = 'center', b = 'center'] = components(origin);
  const swapped = /^(top|bottom)$/i.test(a) || /^(left|right)$/i.test(b);
  const [x, y] = swapped ? [b, a] : [a, b];
  return [ORIGIN_KEYWORDS[x.toLowerCase()] ?? x, ORIGIN_KEYWORDS[y.toLowerCase()] ?? y];
}

export interface ComposedStyle {
  origin: string | undefined;
  transform: string | undefined;
  individual: boolean;
}

export function transformValue(value: unknown): string | undefined {
  return value === undefined || value === '' || NO_TRANSFORM.test(String(value))
    ? undefined
    : String(value);
}

/**
 * `style` on a box shown at `view`. An authored transform applies around the view's, about
 * its own origin, as it would to a box holding the viewed one.
 */
export function viewedStyle(
  view: View,
  style: CSSProperties | undefined,
  computed?: ComposedStyle | null,
): CSSProperties {
  const shown = viewStyle(view);
  if (!shown || computed === null) return style ?? {};
  const transform = transformValue(style?.transform ?? computed?.transform);
  if (
    !transform &&
    !computed?.individual &&
    !transformValue(style?.rotate) &&
    !transformValue(style?.scale)
  )
    return { ...style, ...shown };
  const transformOrigin =
    transformValue(computed?.origin) ?? transformValue(style?.transformOrigin) ?? '50% 50%';
  const [x, y] = originOffsets(transformOrigin);
  return {
    ...style,
    // The view is about the top left corner, wherever the shared origin is.
    transform: `${transform ? `${transform} ` : ''}translate(calc(-1 * ${x}), calc(-1 * ${y})) ${shown.transform} translate(${x}, ${y})`,
    ...(computed ? {} : { transformOrigin }),
  };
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

/**
 * `style` without empty declarations, which spread over a generated style would
 * erase it. The same object comes back when there are none.
 */
export function authoredStyle(style: CSSProperties | undefined): CSSProperties | undefined {
  for (const key in style) {
    const value = style[key as keyof CSSProperties];
    if (value === undefined || value === '') {
      return Object.fromEntries(
        Object.entries(style).filter(([, entry]) => entry !== undefined && entry !== ''),
      );
    }
  }
  return style;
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
  'position',
  'inset',
  'insetInline',
  'insetInlineStart',
  'insetInlineEnd',
  'insetBlock',
  'insetBlockStart',
  'insetBlockEnd',
  'top',
  'right',
  'bottom',
  'left',
  'float',
  'clear',
  'shapeOutside',
  'shapeMargin',
  'shapeImageThreshold',
  'transform',
  'transformOrigin',
  'transformBox',
  'translate',
  'rotate',
  'scale',
  'backfaceVisibility',
  'offset',
  'offsetPath',
  'offsetDistance',
  'offsetRotate',
  'offsetAnchor',
  'offsetPosition',
  'scrollMargin',
  'scrollMarginTop',
  'scrollMarginRight',
  'scrollMarginBottom',
  'scrollMarginLeft',
  'scrollMarginInline',
  'scrollMarginInlineStart',
  'scrollMarginInlineEnd',
  'scrollMarginBlock',
  'scrollMarginBlockStart',
  'scrollMarginBlockEnd',
  'scrollSnapAlign',
  'scrollSnapStop',
  'columnSpan',
  'breakBefore',
  'breakAfter',
  'breakInside',
  'mixBlendMode',
]);

/** Whether a declaration is needed on the fitted frame. */
export function frameItemStyle(key: string, value: unknown): boolean {
  return (key === 'display' && value === 'none') || FRAME_ITEM_STYLES.has(key);
}

export function movesToFrame(key: string, value: unknown): boolean {
  return frameItemStyle(key, value) || key.startsWith('transition');
}

/** What `position` resolves to when it leaves the box where the flow puts it. */
const UNPOSITIONED = /^(static|initial|unset|revert|revert-layer)$/i;

/**
 * Divide authored CSS between the frame in the parent layout and its content box. How the
 * container sits in its parent goes on the frame, and the rest stays on the box.
 */
export function splitFrameStyles(
  style: CSSProperties | undefined,
  axes: WritingAxes | null,
  parentAxes: WritingAxes | null = null,
): {
  frameItems: CSSProperties;
  boxStyle: CSSProperties;
} {
  const frame: Record<string, unknown> = {};
  const box: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(style ? physicalEdges(style, axes) : {})) {
    // Hiding the box alone would leave its frame's slot in the parent layout.
    const framed = frameItemStyle(key, value);
    // Either element can hold a property that a transition animates.
    if (movesToFrame(key, value)) frame[key] = physicalSelfAlignment(key, value, axes, parentAxes);
    if (!framed) box[key] = value;
    else if (key.startsWith('margin')) box[key] = 0;
    else if (
      key === 'transform' ||
      key === 'rotate' ||
      key === 'translate' ||
      key === 'scale' ||
      key === 'offset'
    )
      box[key] = 'none';
    else if (key.startsWith('offset')) box[key] = 'initial';
  }
  if (UNPOSITIONED.test(String(frame.position))) {
    // The frame holds the box, so it stays positioned, and insets do nothing to a static box.
    for (const key of ['position', 'inset', 'top', 'right', 'bottom', 'left']) delete frame[key];
  }
  return { frameItems: frame, boxStyle: box };
}
