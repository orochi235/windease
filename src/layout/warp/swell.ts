/** `swell`: a run magnified and parted around the cursor. */

import type { Rect, Size } from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import { frameScale, invertInFrame, mapResult, seamOwners, splitGridSeams } from './map-result.js';
import { finiteOr, positiveOr } from './options.js';
import {
  desktopResizeEdge,
  INVERT_FLOAT_GRAB,
  INVERT_PANE_EDGE,
  INVERT_TRANSLATION,
  type Pass,
  type PassArgs,
  SWELL_AXIS,
  SWELL_SPLIT_AXIS,
  type SwellPass,
  seamCenter,
} from './pass.js';

/**
 * How a run parts and magnifies under the cursor. `reach` is the falloff
 * radius in px along the main axis, `gain` the peak scale multiplier, `lift`
 * the peak displacement along the cross axis (toward the leading edge — up,
 * for a horizontal run).
 *
 * Dock magnification is `gain` with no `lift`; a card hand parting around the
 * pointer is `lift` with a small `gain`.
 */
export interface SwellOptions {
  reach?: number;
  gain?: number;
  lift?: number;
  axis?: 'x' | 'y';
}

/** Falloff radius when `reach` is absent or unusable. */
export const DEFAULT_REACH = 120;

interface Field {
  axis: 'x' | 'y';
  cursor: number;
  reach: number;
  /** Peak growth: `gain − 1`, so 0 is no magnification. */
  k: number;
  lift: number;
}

const axisOf = (options: SwellOptions, config: PassArgs['options']) =>
  (config.swellAxis ?? options.axis) === 'y' ? 'y' : 'x';
const gainOf = (options: SwellOptions, config: PassArgs['options']) =>
  positiveOr(config.gain, positiveOr(options.gain, 1));
const liftOf = (options: SwellOptions, args: PassArgs) =>
  finiteOr(args.options.lift, finiteOr(options.lift, 0));

function fieldOf(options: SwellOptions, args: PassArgs): Field | null {
  const { pointer } = args;
  if (!pointer) return null;
  const gain = gainOf(options, args.options);
  const lift = liftOf(options, args);
  if (gain === 1 && lift === 0) return null;
  const axis = axisOf(options, args.options);
  const reach = positiveOr(args.options.reach, positiveOr(options.reach, DEFAULT_REACH));
  return { axis, cursor: axis === 'x' ? pointer.x : pointer.y, reach, k: gain - 1, lift };
}

/** The falloff at distance `r` from the cursor: 1 under it, 0 at `reach`. */
function focusAt(r: number, field: Field): number {
  return r >= field.reach ? 0 : 1 - r / field.reach;
}

/**
 * The main-axis map: a coordinate is carried away from the cursor by the
 * growth of everything between it and the cursor. Its derivative is the local
 * scale `1 + k·focus`, so the cursor is a fixed point and a symmetric run's
 * displacements cancel.
 */
function swellMain(u: number, field: Field): number {
  const { cursor, reach, k } = field;
  const sign = u < cursor ? -1 : 1;
  const r = Math.abs(u - cursor);
  const grown = r >= reach ? r + (k * reach) / 2 : r * (1 + k) - (k * r * r) / (2 * reach);
  return cursor + sign * grown;
}

/** `swellMain` inverted — the quadratic's near root, in closed form. */
function swellMainInverse(u: number, field: Field): number {
  const { cursor, reach, k } = field;
  const sign = u < cursor ? -1 : 1;
  const grown = Math.abs(u - cursor);
  if (grown >= reach * (1 + k / 2)) return cursor + sign * (grown - (k * reach) / 2);
  if (Math.abs(k) < 1e-12) return cursor + sign * (grown / (1 + k));
  const disc = Math.max(0, (1 + k) * (1 + k) - (2 * k * grown) / reach);
  return cursor + (sign * (reach * (1 + k - Math.sqrt(disc)))) / k;
}

/** The flat top-left of a pane of `size` whose drawn point at `ratio` across it is `point`. */
function swelledOrigin(
  point: LayoutPoint,
  size: Size,
  ratio: LayoutPoint,
  field: Field,
  drawnGap?: number,
): LayoutPoint {
  const mainAxis = field.axis;
  const crossAxis = mainAxis === 'x' ? 'y' : 'x';
  const mainExtent = mainAxis === 'x' ? size.w : size.h;
  const crossExtent = mainAxis === 'x' ? size.h : size.w;
  const mainRatio = ratio[mainAxis];
  const padding = mainRatio < 0 ? mainRatio : Math.max(0, mainRatio - 1);
  const maximumScale = Math.max(1, 1 + field.k);
  const minimumScale = Math.min(1, 1 + field.k);
  const difference = Math.abs(field.k) * Math.min(1, mainExtent / field.reach);
  // Extrapolation is monotone while the edge slope exceeds the padding's
  // contribution. Otherwise follow the nearest edge with a fixed drawn gap.
  let main: number;
  if (Math.abs(padding) * difference >= minimumScale) {
    const gap = drawnGap ?? padding * mainExtent;
    main = swellMainInverse(point[mainAxis] - gap, field) - (padding > 0 ? mainExtent : 0);
  } else {
    const bound = padding * mainExtent * maximumScale;
    let hi = swellMainInverse(point[mainAxis] - Math.min(0, bound), field);
    let lo =
      (bound === 0 ? hi : swellMainInverse(point[mainAxis] - Math.max(0, bound), field)) -
      mainExtent;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const start = swellMain(mid, field);
      const end = swellMain(mid + mainExtent, field);
      if (start + (end - start) * mainRatio < point[mainAxis]) lo = mid;
      else hi = mid;
    }
    main = (lo + hi) / 2;
  }
  const focus = focusAt(Math.abs(main + mainExtent / 2 - field.cursor), field);
  const cross =
    point[crossAxis] -
    crossExtent / 2 +
    field.lift * focus -
    (ratio[crossAxis] - 0.5) * crossExtent * (1 + field.k * focus);
  return mainAxis === 'x' ? { x: main, y: cross } : { x: cross, y: main };
}

/**
 * Magnifies and parts a run around the cursor.
 *
 * With no `pointer` — or with neither `gain` nor `lift` set — it returns the
 * result untouched, so the static layout is the no-cursor case and needs no
 * separate path. A pointer outside the container is not special-cased: the
 * falloff handles it.
 *
 * Channels: `focus`, the falloff's own value for that child (0 at the edge of
 * `reach`, 1 under the cursor), and `lift`, the cross-axis displacement it was
 * given in px.
 *
 * @group Layout
 */
export function swell(options: SwellOptions = {}): Pass {
  const at = (point: LayoutPoint, field: Field) => (field.axis === 'x' ? point.x : point.y);
  const pass: SwellPass = {
    name: 'swell',
    pressSignature: JSON.stringify(Object.entries(options).sort(([a], [b]) => a.localeCompare(b))),
    moves: true,
    crossSizeAxis: (config) =>
      gainOf(options, config) !== 1 ? axisOf(options, config) : undefined,
    [SWELL_AXIS]: (args) => fieldOf(options, args)?.axis,
    [SWELL_SPLIT_AXIS]: (args) => {
      if (gainOf(options, args.options) === 1 && liftOf(options, args) === 0) return undefined;
      return axisOf(options, args.options) === 'x' ? 'y' : 'x';
    },
    configSpec: { reach: 'number', gain: 'number', lift: 'number', swellAxis: ['x', 'y'] },
    apply(result, args) {
      const field = fieldOf(options, args);
      const empty =
        result.placements.size === 0 &&
        result.affordances.length === 0 &&
        !(result.channelRects?.length && result.channels?.size);
      if (!field || empty) {
        const why = field ? 'nothing placed' : args.pointer ? 'no gain or lift' : 'no pointer';
        trace('layout', `swell: identity (${why})`);
        return result;
      }
      const next = mapResult(
        splitGridSeams(result, field.axis === 'x' ? 'y' : 'x'),
        (rect) => {
          const main = field.axis === 'x' ? rect.x + rect.w / 2 : rect.y + rect.h / 2;
          const cross = field.axis === 'x' ? rect.y + rect.h / 2 : rect.x + rect.w / 2;
          const focus = focusAt(Math.abs(main - field.cursor), field);
          const scale = 1 + field.k * focus;
          const w = rect.w * scale;
          const h = rect.h * scale;
          const extent = field.axis === 'x' ? rect.w : rect.h;
          const start = swellMain(main - extent / 2, field);
          const end = swellMain(main + extent / 2, field);
          const nextCross = cross - field.lift * focus;
          const shown =
            field.axis === 'x'
              ? { x: start, y: nextCross - h / 2, w: end - start, h }
              : { x: nextCross - w / 2, y: start, w, h: end - start };
          const drawingScale = Math.min(frameScale(rect.w, shown.w), frameScale(rect.h, shown.h));
          return {
            rect: {
              ...rect,
              ...shown,
              ...(rect.turn
                ? {
                    turn: {
                      ...rect.turn,
                      w: rect.turn.w * drawingScale,
                      h: rect.turn.h * drawingScale,
                    },
                  }
                : {}),
            },
            collapsedScale: scale,
            channels: { focus, lift: field.lift * focus },
          };
        },
        true,
        true,
      );
      trace(
        'layout',
        `swell: ${result.placements.size} rects around ${field.axis}=${field.cursor} (reach ${field.reach}, gain ${1 + field.k}, lift ${field.lift})`,
      );
      return next;
    },
    invert(point, args) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const main = swellMainInverse(at(point, field), field);
      const focus = focusAt(Math.abs(main - field.cursor), field);
      const cross = (field.axis === 'x' ? point.y : point.x) + field.lift * focus;
      return field.axis === 'x' ? { x: main, y: cross } : { x: cross, y: main };
    },
    [INVERT_TRANSLATION](point, previous, pane, args, grab) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const mainAxis = field.axis;
      const crossAxis = mainAxis === 'x' ? 'y' : 'x';
      const mainExtent = mainAxis === 'x' ? pane.w : pane.h;
      const crossExtent = mainAxis === 'x' ? pane.h : pane.w;
      if (mainExtent <= 0 || crossExtent <= 0) return point;

      const oldField = fieldOf(options, { ...args, pointer: grab.previousPointer }) ?? field;
      const oldStart = swellMain(pane[mainAxis], oldField);
      const oldLength = swellMain(pane[mainAxis] + mainExtent, oldField) - oldStart;
      const mainRatio = grab.ratio?.[mainAxis] ?? (grab.screen[mainAxis] - oldStart) / oldLength;
      const gap = (mainRatio < 0 ? mainRatio : Math.max(0, mainRatio - 1)) * oldLength;
      const oldFocus = focusAt(
        Math.abs(pane[mainAxis] + mainExtent / 2 - oldField.cursor),
        oldField,
      );
      const oldCrossLength = crossExtent * (1 + oldField.k * oldFocus);
      const oldCrossCenter = pane[crossAxis] + crossExtent / 2 - oldField.lift * oldFocus;
      const crossRatio =
        grab.ratio?.[crossAxis] ?? (grab.screen[crossAxis] - oldCrossCenter) / oldCrossLength + 0.5;

      const ratio =
        mainAxis === 'x' ? { x: mainRatio, y: crossRatio } : { x: crossRatio, y: mainRatio };
      const origin = swelledOrigin(point, pane, ratio, field, gap);
      return {
        x: previous.x + origin.x - pane.x,
        y: previous.y + origin.y - pane.y,
      };
    },
    [INVERT_FLOAT_GRAB](point, size, ratio, args, _flat, drawn) {
      const field = fieldOf(options, args);
      if (!field) return point;
      const across = ratio[field.axis];
      const padding = across < 0 ? across : Math.max(0, across - 1);
      const drawnGap = drawn ? padding * (field.axis === 'x' ? drawn.w : drawn.h) : undefined;
      const origin = swelledOrigin(point, size, ratio, field, drawnGap);
      return { x: origin.x + size.w * ratio.x, y: origin.y + size.h * ratio.y };
    },
    [INVERT_PANE_EDGE](point, previous, pane, args, grab) {
      const field = fieldOf(options, args);
      const edge = desktopResizeEdge(grab.affordance);
      if (!field || !edge) return undefined;
      const main = field.axis;
      const cross = main === 'x' ? 'y' : 'x';
      const mainSpan = main === 'x' ? pane.w : pane.h;
      const crossSpan = cross === 'x' ? pane.w : pane.h;
      const movesMain = main === 'x' ? /[ew]/.test(edge) : /[ns]/.test(edge);
      const movesCross = cross === 'x' ? /[ew]/.test(edge) : /[ns]/.test(edge);
      const mainSign = edge.includes(main === 'x' ? 'w' : 'n') ? -1 : 1;
      const crossSign = edge.includes(cross === 'x' ? 'w' : 'n') ? -1 : 1;
      const near = (axis: 'x' | 'y', span: number, sign: number) =>
        pane[axis] + (sign > 0 ? span : 0);
      const mainEdge = near(main, mainSpan, mainSign);
      const farMain = near(main, mainSpan, -mainSign);
      const farCross = near(cross, crossSpan, -crossSign);
      const shift = (axis: 'x' | 'y') => point[axis] - grab.screen[axis];
      const nextMain = movesMain
        ? swellMainInverse(swellMain(mainEdge, field) + shift(main), field)
        : mainEdge;
      const focusAtCenter = (edge: number) =>
        focusAt(Math.abs((edge + farMain) / 2 - field.cursor), field);
      const oldFocus = focusAtCenter(mainEdge);
      const nextFocus = focusAtCenter(nextMain);
      const projectedCross =
        farCross + crossSign * crossSpan * (1 + (field.k * oldFocus) / 2) - field.lift * oldFocus;
      const nextSpan =
        (crossSign * (projectedCross + shift(cross) - farCross + field.lift * nextFocus)) /
        (1 + (field.k * nextFocus) / 2);
      const mainPosition = previous[main] + nextMain - mainEdge;
      const crossPosition = movesCross
        ? previous[cross] + crossSign * (nextSpan - crossSpan)
        : previous[cross];
      return main === 'x'
        ? { x: mainPosition, y: crossPosition }
        : { x: crossPosition, y: mainPosition };
    },
    invertAffordance(point, original, shown, args, affordance) {
      const affine = invertInFrame(point, original, shown);
      const field = args && fieldOf(options, args);
      if (!field) return affine;
      const owner = seamOwners.get(shown);
      const main = field.axis;
      if (affordance?.kind === `resize-${main}` || affordance?.kind === 'resize-xy') {
        const coordinate = point[main];
        // A desktop grip is measured from the window edge, which the field maps exactly.
        if (desktopResizeEdge(affordance) !== undefined)
          return { ...affine, [main]: swellMainInverse(coordinate, field) };
        const extent = main === 'x' ? 'w' : 'h';
        const center = seamCenter(original, main, affordance.seamSlice);
        const shownCenter = seamCenter(shown, main, affordance.seamSlice);
        if (!owner) {
          const drawnGap = affordance.seamSlice ? shownCenter - swellMain(center, field) : 0;
          return { ...affine, [main]: swellMainInverse(coordinate - drawnGap, field) };
        }
        const atEnd = center >= owner.flat[main] + owner.flat[extent] / 2;
        const flatEdge = owner.flat[main] + (atEnd ? owner.flat[extent] : 0);
        const drawnEdge = owner.drawn[main] + (atEnd ? owner.drawn[extent] : 0);
        const drawnGap = shownCenter - drawnEdge;
        return {
          ...affine,
          [main]: swellMainInverse(coordinate - drawnGap, field) + center - flatEdge,
        };
      }
      const cross = main === 'x' ? 'y' : 'x';
      if (affordance?.kind !== `resize-${cross}`) return affine;
      const extent = cross === 'x' ? 'w' : 'h';
      const center = (rect: Rect) => seamCenter(rect, cross, affordance.seamSlice);
      // The owner center moves half as far as the dragged edge.
      const travel = owner ? (1 + frameScale(owner.flat[extent], owner.drawn[extent])) / 2 : 1;
      return { ...affine, [cross]: center(original) + (point[cross] - center(shown)) / travel };
    },
  };
  return pass;
}
