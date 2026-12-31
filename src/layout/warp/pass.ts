/** The pass contract, and the symbol-keyed hooks passes offer `warp`'s inverses. */

import type { Affordance, LayoutItem, LayoutResult, Rect, Size } from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import type { ConfigSpec } from '../config-check.js';
import { desktopResizeEdge as edgeFromId } from '../desktop/resize-edge.js';
import type { CrossSizeAxis } from '../inner-config.js';

/**
 * What a pass sees: exactly the arguments the base strategy was called with.
 *
 * `pointer` is the transient hover position `layout()` takes, already carried
 * back into *this* pass's input space by `warp` — a pass reads it without
 * knowing how many passes run after it.
 */
export interface PassArgs {
  items: LayoutItem[];
  container: Size;
  state: unknown;
  options: Record<string, unknown>;
  pointer?: LayoutPoint | undefined;
}

/**
 * One deformation. `apply` maps a result into this pass's output space;
 * `invert` maps a point in that output space back to its input space, which is
 * what gestures run so a screen-space drag reaches the base strategy in table
 * space.
 *
 * `moves` says whether the pass changes any rect. A pass that moves nothing
 * (`bow`) inverts as the identity and may omit `invert`; one that claims a
 * deformation without supplying its inverse is refused by `warp`, at
 * composition time rather than at gesture time.
 */
export interface Pass {
  name: string;
  /** Stable signature of behavior captured by the pass factory. */
  pressSignature?: string;
  /** Config keys this pass reads, merged into the composed strategy's spec. */
  configSpec?: ConfigSpec;
  moves: boolean;
  /** The axis along which an item’s position can change its cross-axis size.
   * A moving pass without this declaration is assumed to couple both axes.
   * Return undefined when the pass preserves axis independence. */
  crossSizeAxis?(options: Record<string, unknown>): CrossSizeAxis | undefined;
  /** A viewport-only transform leaves the scrollable content extent alone. */
  affectsOverflow?: false;
  /** Invert a point on a drawn rect using the rect's input and output frames. */
  invertAffordance?(
    point: LayoutPoint,
    original: Rect,
    shown: Rect,
    args?: PassArgs,
    affordance?: Affordance,
  ): LayoutPoint;
  /**
   * A moving pass maps placements, affordance rectangles, sticky insets, and
   * rectangles declared in channelRects, respecting their enclosing frames.
   * Warp carries the geometry returned by the pass.
   *
   * Carry the input overflow by retaining its reference, for example by spreading the result.
   * Return a fresh overflow object to state an extent, or omit the previous object to clear it.
   */
  apply(result: LayoutResult<string>, args: PassArgs): LayoutResult<string>;
  invert?(point: LayoutPoint, args: PassArgs): LayoutPoint;
}

/** Where a strip seam sits, wherever its slice of a band shared with others is drawn. */
export function seamCenter(
  rect: Rect,
  axis: 'x' | 'y',
  seamSlice?: Affordance['seamSlice'],
): number {
  const at = seamSlice ? seamSlice.count / 2 - seamSlice.index : 0.5;
  return rect[axis] + rect[axis === 'x' ? 'w' : 'h'] * at;
}

export const SPLIT_GRID_SEAMS = Symbol('splitGridSeams');
export const FLAT_TRACK_SEAM = Symbol('flatTrackSeam');
export const INVERT_TRANSLATION = Symbol('invertTranslation');
export const SWELL_AXIS = Symbol('swellAxis');
export const SWELL_SPLIT_AXIS = Symbol('swellSplitAxis');
export interface TranslatingPass extends Pass {
  [INVERT_TRANSLATION](
    point: LayoutPoint,
    previous: LayoutPoint,
    pane: Rect,
    args: PassArgs,
    grab: {
      screen: LayoutPoint;
      previousPointer?: LayoutPoint | undefined;
      ratio?: LayoutPoint | undefined;
      affordance?: Affordance | undefined;
    },
  ): LayoutPoint;
}
export const INVERT_PANE_EDGE = Symbol('invertPaneEdge');
export const INVERT_FLOAT_GRAB = Symbol('invertFloatGrab');
/** Invert the point at `ratio` across a pane of known size, by that pane's own deformation. */
export interface FloatGrabPass extends Pass {
  [INVERT_FLOAT_GRAB](
    point: LayoutPoint,
    size: Size,
    ratio: LayoutPoint,
    args: PassArgs,
    flat?: Rect,
    drawn?: Rect,
  ): LayoutPoint;
}
/** Add the flat edge displacement to the previous flat grab. The drawn edge
 *  moves by the pointer delta, preserving the drawn press offset. Return undefined
 *  when the handle's frame already supplies that inverse. */
export type InvertPaneEdge = (
  ...input: Parameters<TranslatingPass[typeof INVERT_TRANSLATION]>
) => LayoutPoint | undefined;
export interface SwellPass extends TranslatingPass, FloatGrabPass {
  [SWELL_AXIS](args: PassArgs): 'x' | 'y' | undefined;
  [SWELL_SPLIT_AXIS](args: PassArgs): 'x' | 'y' | undefined;
  [INVERT_PANE_EDGE]: InvertPaneEdge;
}
export interface TiltPass extends TranslatingPass, FloatGrabPass {
  [INVERT_PANE_EDGE]: InvertPaneEdge;
  [SPLIT_GRID_SEAMS](args: PassArgs): boolean;
}
export interface TrackBand extends Affordance {
  [FLAT_TRACK_SEAM]: Affordance;
}

export function desktopResizeEdge(affordance: Affordance | undefined): string | undefined {
  if (!affordance?.kind.startsWith('resize-')) return undefined;
  const edge = edgeFromId(affordance.id);
  return edge === undefined ? undefined : (affordance.hitEdge ?? edge);
}
