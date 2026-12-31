/** Screen-space points and events carried back through the passes to table space. */

import type {
  Affordance,
  LayoutEvent,
  LayoutResult,
  PlacedRect,
  Rect,
  Size,
  StickyInset,
} from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import { DESKTOP_DRAG_PREFIX } from '../desktop/config.js';
import {
  applyResizeAxis,
  DESKTOP_RESIZE_PLAN,
  type DesktopResizeAffordance,
  limitResize,
} from '../desktop/resize.js';
import { desktopResizeAnchor } from '../desktop/resize-edge.js';
import { mapLayoutViewport, unscopedAffordanceId } from '../forward.js';
import {
  desktopResizeEdge,
  type FloatGrabPass,
  INVERT_FLOAT_GRAB,
  INVERT_PANE_EDGE,
  INVERT_TRANSLATION,
  type Pass,
  type PassArgs,
  type SwellPass,
  type TiltPass,
  type TranslatingPass,
} from './pass.js';

/** Every pass's input-space pointer, innermost first: entry `i` is what pass
 *  `i` sees, and entry `0` is what the base strategy sees. */
export function pointersFor(
  passes: readonly Pass[],
  pointer: LayoutPoint | undefined,
  args: PassArgs,
): (LayoutPoint | undefined)[] {
  const out: (LayoutPoint | undefined)[] = new Array(passes.length + 1);
  out[passes.length] = pointer;
  for (let i = passes.length - 1; i >= 0; i--) {
    const outer = out[i + 1];
    const pass = passes[i];
    out[i] = outer && pass?.invert ? pass.invert(outer, { ...args, pointer: outer }) : outer;
  }
  return out;
}

/** `point` carried from screen space back to the base strategy's table space. */
export function invertPoint(
  passes: readonly Pass[],
  point: LayoutPoint,
  args: PassArgs,
  frames?: Rect[],
  affordance?: Affordance,
  translation?: {
    previous: LayoutPoint;
    panes: readonly (Rect | undefined)[];
    ratio?: LayoutPoint | undefined;
    resize?: boolean;
    previousArgs: PassArgs;
  },
): LayoutPoint {
  const pointers = pointersFor(passes, args.pointer, args);
  const previousPointers = translation
    ? translation.previousArgs === args
      ? pointers
      : pointersFor(passes, translation.previousArgs.pointer, translation.previousArgs)
    : undefined;
  let at = point;
  let previous = translation?.previous;
  for (let i = passes.length - 1; i >= 0; i--) {
    const pass = passes[i];
    const original = frames?.[i];
    const shown = frames?.[i + 1];
    const passArgs = { ...args, pointer: pointers[i] };
    const invert = (p: LayoutPoint) =>
      pass?.invertAffordance && original && shown
        ? pass.invertAffordance(p, original, shown, passArgs, affordance)
        : (pass?.invert?.(p, passArgs) ?? p);
    const previousScreen = previous;
    if (previous) previous = invert(previous);
    const pane = translation?.panes[i];
    const move = translation?.resize
      ? (pass as Partial<TiltPass & SwellPass> | undefined)?.[INVERT_PANE_EDGE]
      : (pass as Partial<TranslatingPass> | undefined)?.[INVERT_TRANSLATION];
    const moved =
      pane && previous && previousScreen
        ? move?.(at, previous, pane, passArgs, {
            screen: previousScreen,
            previousPointer: previousPointers?.[i],
            ratio: translation?.ratio,
            affordance,
          })
        : undefined;
    at = moved ?? invert(at);
  }
  return at;
}

/** Reverse a point on a floating rect using the size each pass received. */
export function invertFloatPoint(
  passes: readonly Pass[],
  point: LayoutPoint,
  args: PassArgs,
  size: Size | undefined,
  id: string,
  ratio: LayoutPoint = { x: 0, y: 0 },
  panes?: WarpFrames['panes'],
): LayoutPoint {
  const pointers = pointersFor(passes, args.pointer, args);
  const passArgs = passes.map((_, i) => ({ ...args, pointer: pointers[i] }));
  const reverse = (extents?: readonly Size[]) => {
    let at = point;
    for (let i = passes.length - 1; i >= 0; i--) {
      const pass = passes[i] as Partial<FloatGrabPass>;
      const extent = extents?.[i] ?? size;
      const flat = panes?.[i];
      const drawn = panes?.[i + 1];
      at =
        (extent && pass[INVERT_FLOAT_GRAB]?.(at, extent, ratio, passArgs[i]!, flat, drawn)) ??
        pass.invert?.(at, passArgs[i]!) ??
        at;
    }
    return at;
  };
  let at = reverse();
  let outer = passes.length - 1;
  while (outer > 0 && !(INVERT_FLOAT_GRAB in passes[outer]!)) outer--;
  if (!size || outer < 1) return at;
  // The inner passes can change the depth the outer pass saw. Reproject the
  // candidate between inversions until its intermediate extents settle.
  for (let attempt = 0; attempt < 24; attempt++) {
    const frame = {
      x: at.x - size.w * ratio.x,
      y: at.y - size.h * ratio.y,
      z: 0,
      w: size.w,
      h: size.h,
    };
    let result: LayoutResult<string> = { placements: new Map([[id, frame]]), affordances: [] };
    const extents: Size[] = [size];
    for (let i = 0; i < outer; i++) {
      result = passes[i]!.apply(result, passArgs[i]!);
      const next = result.placements.get(id);
      if (!next) return at;
      extents.push(next);
    }
    const next = reverse(extents);
    if (Math.hypot(next.x - at.x, next.y - at.y) < 1e-7) return next;
    at = next;
  }
  return at;
}

/** Where the pointer would be had a desktop handle kept up with it, which is
 *  what a drag past a bound is measured from. */
function desktopGrip(
  { payload: { grabOffset, grabRatio, edgeGrabOffset, handleGrabRatioY } }: LayoutEvent,
  affordance: Affordance | undefined,
  mapped: WarpFrames | undefined,
): LayoutPoint | undefined {
  if (!affordance || !mapped) return undefined;
  const edge = desktopResizeEdge(affordance);
  if (edge !== undefined && edgeGrabOffset) {
    const anchor = desktopResizeAnchor(edge, affordance.rect, mapped.panes?.at(-1));
    return { x: anchor.x + edgeGrabOffset.x, y: anchor.y + edgeGrabOffset.y };
  }
  if (!grabOffset) return undefined;
  const moves = unscopedAffordanceId(affordance.id).startsWith(DESKTOP_DRAG_PREFIX);
  if (!moves && desktopResizeEdge(affordance) === undefined) return undefined;
  const { x, y, w, h } = affordance.rect;
  const pane = moves ? mapped.panes?.at(-1) : undefined;
  return {
    x: pane && grabRatio ? pane.x + grabRatio.x * pane.w : x + w / 2 + grabOffset.x,
    y:
      moves && handleGrabRatioY !== undefined ? y + h * handleGrabRatioY : y + h / 2 + grabOffset.y,
  };
}

/** Reproject the pane desktop can commit when a corner hits a limit. */
function settleDesktopCorner(
  passes: readonly Pass[],
  args: PassArgs,
  mapped: WarpFrames,
  payload: LayoutEvent['payload'],
  target: LayoutPoint,
  previous: LayoutPoint,
  edge: string,
): void {
  const original = mapped.original as DesktopResizeAffordance;
  const plan = original[DESKTOP_RESIZE_PLAN];
  const id = original.childId;
  const pane = mapped.panes?.[0];
  const shown = mapped.panes?.at(-1);
  if (!plan || !pane || !shown || id === undefined || !payload.point) return;
  const offset = payload.edgeGrabOffset;
  const anchor = desktopResizeAnchor(edge, pane);
  const dx = offset ? payload.point.x - anchor.x - offset.x : (payload.dx ?? 0);
  const dy = offset ? payload.point.y - anchor.y - offset.y : (payload.dy ?? 0);
  const delta = { x: limitResize(plan.x, dx), y: limitResize(plan.y, dy) };
  const heldX = !plan.x || Math.abs(dx - delta.x) > 1e-9;
  const heldY = !plan.y || Math.abs(dy - delta.y) > 1e-9;
  if (!heldX && !heldY) return;
  if (heldX !== heldY && passes.every((pass) => !pass.moves || INVERT_PANE_EDGE in pass)) {
    const free = heldX ? 'y' : 'x';
    const range = plan[free];
    const shownAnchor = desktopResizeAnchor(edge, shown);
    const wanted = shownAnchor[free] + target[free] - previous[free];
    const pointers = pointersFor(passes, args.pointer, args);
    const passArgs = passes.map((_, i) => ({ ...args, pointer: pointers[i] }));
    const project = (value: number) => {
      const rect = { ...pane };
      applyResizeAxis(rect, plan.x, free === 'x' ? value : delta.x);
      applyResizeAxis(rect, plan.y, free === 'y' ? value : delta.y);
      let result: LayoutResult<string> = { placements: new Map([[id, rect]]), affordances: [] };
      for (const [i, pass] of passes.entries()) result = pass.apply(result, passArgs[i]!);
      return desktopResizeAnchor(edge, result.placements.get(id) ?? rect)[free];
    };
    // Solve the remaining edge in base coordinates using the projected, settled pane.
    let value = delta[free];
    for (let i = 0; i < 8; i++) {
      const position = project(value);
      const error = wanted - position;
      if (Math.abs(error) < 1e-7) break;
      const sample = limitResize(range, value + (error > 0 ? 0.01 : -0.01));
      if (sample === value) break;
      const slope = (project(sample) - position) / (sample - value);
      if (slope <= 1e-9) break;
      const next = limitResize(range, value + error / slope);
      if (next === value) break;
      value = next;
    }
    delta[free] = value;
  }
  payload.dx = delta.x;
  payload.dy = delta.y;
  payload.point = { x: payload.point.x + delta.x - dx, y: payload.point.y + delta.y - dy };
}

/**
 * A `LayoutEvent` with its screen-space coordinates carried back into table
 * space. `point` is inverted directly; a delta is inverted as the difference
 * between the pointer's two positions, since the map is not linear and a
 * delta alone has no anchor. Without a `point` there is no anchor at all, so
 * the delta passes through — which is what a keyboard-synthesized drag wants,
 * its units being the strategy's own.
 */
export function invertEvent(
  passes: readonly Pass[],
  event: LayoutEvent,
  args: PassArgs,
  mapped?: WarpFrames,
  affordance?: Affordance,
): LayoutEvent {
  const { point, rawPoint, dx, dy, grabOffset, grabRatio, press } = event.payload;
  const at: PassArgs = { ...args, pointer: args.pointer ?? event.layoutPointer };
  const innerPointer = pointersFor(passes, at.pointer, at)[0];
  if (!point && !rawPoint && !innerPointer && !event.layoutViewport) return event;
  const forwarded = {
    ...event,
    ...(innerPointer ? { layoutPointer: innerPointer } : {}),
    ...(event.layoutViewport
      ? {
          layoutViewport: mapLayoutViewport(event.layoutViewport, (p) =>
            invertPoint(passes, p, at),
          ),
        }
      : {}),
  };
  const payload: LayoutEvent['payload'] = { ...event.payload };
  if (rawPoint) payload.rawPoint = invertPoint(passes, rawPoint, at);
  if (!point) return rawPoint ? { ...forwarded, payload } : forwarded;
  const frames = mapped?.frames;
  const grip = desktopGrip(event, affordance, mapped);
  const previous =
    grip ??
    (dx !== undefined || dy !== undefined
      ? { x: point.x - (dx ?? 0), y: point.y - (dy ?? 0) }
      : undefined);
  const gesturePointer = rawPoint ?? point;
  const followsGesture = at.pointer?.x === gesturePointer.x && at.pointer.y === gesturePointer.y;
  const panes = mapped?.panes;
  const edge = desktopResizeEdge(affordance);
  if (
    grip &&
    edge &&
    event.payload.edgeGrabOffset &&
    (edge === 'n' || edge === 's' || Math.abs(point.x - grip.x) <= 1e-9) &&
    (edge === 'e' || edge === 'w' || Math.abs(point.y - grip.y) <= 1e-9)
  ) {
    const { point: _point, ...rest } = event.payload;
    return { ...forwarded, payload: { ...rest, dx: 0, dy: 0 } };
  }
  const previousAt =
    previous && followsGesture && (edge === undefined || !grip)
      ? {
          ...at,
          pointer: rawPoint ? { x: rawPoint.x - (dx ?? 0), y: rawPoint.y - (dy ?? 0) } : previous,
        }
      : at;
  const to = invertPoint(
    passes,
    point,
    at,
    frames,
    affordance,
    previous && panes
      ? { previous, panes, ratio: grabRatio, resize: edge !== undefined, previousArgs: previousAt }
      : undefined,
  );
  payload.point = to;
  if (press) {
    const pressedAt = followsGesture ? { ...at, pointer: press.point } : at;
    payload.press = {
      ...press,
      point: invertPoint(passes, press.point, pressedAt, frames, affordance),
    };
  }
  if (grabOffset) {
    const center = invertPoint(
      passes,
      { x: point.x - grabOffset.x, y: point.y - grabOffset.y },
      at,
      frames,
      affordance,
    );
    payload.grabOffset = { x: to.x - center.x, y: to.y - center.y };
  }
  if (previous) {
    const isResize = affordance?.kind.startsWith('resize-');
    const from = invertPoint(
      passes,
      previous,
      !grip && isResize ? previousAt : at,
      frames,
      affordance,
    );
    if (dx !== undefined || Math.abs(to.x - from.x) > 1e-9) payload.dx = to.x - from.x;
    if (dy !== undefined || Math.abs(to.y - from.y) > 1e-9) payload.dy = to.y - from.y;
    if (grip && mapped) {
      // `to` follows the pane, so the grip is measured the same way.
      const at = mapped.original.rect;
      payload.grabOffset = { x: from.x - at.x - at.w / 2, y: from.y - at.y - at.h / 2 };
      if (edge !== undefined && event.payload.edgeGrabOffset) {
        const anchor = desktopResizeAnchor(edge, mapped.panes?.[0] ?? at);
        payload.edgeGrabOffset = { x: from.x - anchor.x, y: from.y - anchor.y };
      }
    }
  }
  if (edge && previous && mapped)
    settleDesktopCorner(passes, at, mapped, payload, point, previous, edge);
  return { ...forwarded, payload };
}

export const WARPED_AFFORDANCE = Symbol('warpedAffordance');
export interface WarpFrames {
  original: Affordance;
  frames: Rect[];
  panes?: (Rect | undefined)[];
  shown?: ReadonlyMap<string, PlacedRect>;
  sticky?: ReadonlyMap<string, StickyInset>;
}
export interface WarpedAffordance extends Affordance {
  [WARPED_AFFORDANCE]?: WarpFrames;
}
