/** `tilt`: one-point perspective, table space in, screen space out. */

import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import { invertInFrame, mapResult, seamOwners, splitGridSeams } from './map-result.js';
import { atLeastZero, clamp01, finiteOr, fractionOr } from './options.js';
import {
  desktopResizeEdge,
  INVERT_FLOAT_GRAB,
  INVERT_PANE_EDGE,
  INVERT_TRANSLATION,
  type Pass,
  type PassArgs,
  SPLIT_GRID_SEAMS,
  seamCenter,
  type TiltPass,
  type TranslatingPass,
} from './pass.js';

/**
 * Where the eye is. `tilt` 0 is top-down and leaves every rect untouched;
 * larger values push the far edge further toward the horizon. `horizon` is
 * where the far edge converges, as a fraction of container height, and
 * `vanishX` defaults to the container's midline.
 *
 * Every key is also a config key of the composed strategy, so a container can
 * override what the camera was constructed with.
 */
export interface Camera {
  tilt?: number;
  horizon?: number;
  vanishX?: number;
}

/** Where the far edge converges when `horizon` is absent or out of range. */
export const DEFAULT_HORIZON = 0.25;

interface Lens {
  /** Perspective strength: 0 is top-down. */
  c: number;
  /** Vanishing point. */
  vx: number;
  vy: number;
  /** Container height; the near edge is `y = h`. */
  h: number;
}

const strengthOf = (camera: Camera, options: PassArgs['options']) =>
  atLeastZero(options.tilt, atLeastZero(camera.tilt, 0));

function lensOf(camera: Camera, args: PassArgs): Lens {
  const c = strengthOf(camera, args.options);
  const horizon = fractionOr(args.options.horizon, fractionOr(camera.horizon, DEFAULT_HORIZON));
  const vx = finiteOr(args.options.vanishX, finiteOr(camera.vanishX, args.container.w / 2));
  return { c, vx, vy: horizon * args.container.h, h: args.container.h };
}

/** Depth of table-space `y`: 0 at the near edge, 1 at the far one. Unclamped,
 *  so the map stays invertible outside the container. */
function depthOf(y: number, lens: Lens): number {
  return lens.h > 0 ? (lens.h - y) / lens.h : 0;
}

// Past a viewport beyond the far edge, extend the projection at fixed scale.
const MAX_PERSPECTIVE_DEPTH = 2;

/** How much a table-space point at depth `d` shrinks. `s(0) = 1`, so nothing
 *  at the near edge moves. */
function scaleAt(d: number, lens: Lens): number {
  return 1 / (1 + lens.c * Math.min(d, MAX_PERSPECTIVE_DEPTH));
}

/** A table-space point in screen space. */
function project(point: LayoutPoint, lens: Lens): LayoutPoint & { s: number; d: number } {
  if (point.y >= lens.h) return { ...point, s: 1, d: 0 };
  const d = depthOf(point.y, lens);
  const s = scaleAt(d, lens);
  return {
    x: lens.vx + s * (point.x - lens.vx),
    y: lens.vy + s * (point.y - lens.vy),
    s,
    d,
  };
}

/**
 * A screen-space point back in table space — closed form, no numeric solve.
 *
 * Inverting `y' = vy + s(y)·(y − vy)` with `s(y) = H / (H + c·(H − y))` gives
 * `y = (H(1+c)(y' − vy) + H·vy) / (H + c(y' − vy))`, and `x` follows from the
 * scale at the recovered depth. A dragged point above the pane's near edge
 * uses that edge's depth, offset by its unscaled distance `below`.
 */
function unproject(point: LayoutPoint, lens: Lens, below = 0): LayoutPoint {
  const { h, c, vx, vy } = lens;
  if (h <= 0 || c === 0 || point.y + below >= h) return { x: point.x, y: point.y };
  const farScale = scaleAt(MAX_PERSPECTIVE_DEPTH, lens);
  const farY = h * (1 - MAX_PERSPECTIVE_DEPTH) - below;
  const farScreen = vy + farScale * (farY - vy);
  const aboveHorizon = point.y - vy;
  const denominator = h + c * aboveHorizon;
  if (point.y <= farScreen || denominator <= 1e-9) {
    return { x: vx + (point.x - vx) / farScale, y: vy + aboveHorizon / farScale };
  }
  const y = ((h * (1 + c) - c * below) * aboveHorizon + h * vy) / denominator;
  const s = scaleAt(depthOf(y + below, lens), lens);
  return { x: vx + (point.x - vx) / s, y };
}

const multipleGrabRoots = ({ c, h, vy }: Lens, below: number) =>
  c > 0 && h > 0 && h + c * (h - vy - below) <= 0;

/** Among the near extension, perspective and far extension, keep the closest near edge. */
function unprojectNear(point: LayoutPoint, lens: Lens, below: number, near: number): LayoutPoint {
  const { h, c, vx, vy } = lens;
  const above = point.y - vy;
  const farScale = scaleAt(MAX_PERSPECTIVE_DEPTH, lens);
  const farLimit = h * (1 - MAX_PERSPECTIVE_DEPTH);
  let best = point.y + below >= h ? point.y : NaN;
  const far = vy + above / farScale;
  if (far + below <= farLimit && !(Math.abs(best + below - near) <= Math.abs(far + below - near))) {
    best = far;
  }
  const denominator = h + c * above;
  const middle =
    Math.abs(denominator) > 1e-9
      ? ((h * (1 + c) - c * below) * above + h * vy) / denominator
      : h + c * (h - vy - below) === 0
        ? Math.min(h, Math.max(farLimit, near)) - below
        : NaN;
  if (
    middle + below >= farLimit &&
    middle + below <= h &&
    !(Math.abs(best + below - near) <= Math.abs(middle + below - near))
  ) {
    best = middle;
  }
  if (!Number.isFinite(best)) return unproject(point, lens, below);
  const s = project({ x: vx, y: best + below }, lens).s;
  return { x: vx + (point.x - vx) / s, y: best };
}

/**
 * Draws the layout in one-point perspective: table space in, screen space out.
 *
 * The near edge (`y = container.h`) is fixed, scale falls monotonically with
 * depth, and `z` carries the depth in 0..1 with far = 1. Each rect keeps its
 * own near edge, so a child sitting on the near edge is untouched.
 *
 * Channels: `scale`, the child's own shrink factor, and `keystone`, the
 * far-edge-to-near-edge width ratio of its quad — a host that wants true
 * trapezoid fidelity builds a `matrix3d` from the two, and one that does not
 * uses `scale` alone.
 *
 * @group Layout
 */
export function tilt(camera: Camera = {}): Pass {
  const invertPaneGrab: TranslatingPass[typeof INVERT_TRANSLATION] = (
    point,
    previous,
    pane,
    args,
    grab,
  ) => {
    const lens = lensOf(camera, args);
    const near = pane.y + pane.h;
    const below = near - previous.y;
    // Far enough above the near edge, the grab draws lower as the pane moves up, so a
    // screen point has several inverses. Follow the pointer at the pane's scale instead.
    if (multipleGrabRoots(lens, below)) {
      const { s } = project({ x: 0, y: near }, lens);
      return {
        x: previous.x + (point.x - grab.screen.x) / s,
        y: previous.y + (point.y - grab.screen.y) / s,
      };
    }
    return unproject(point, lens, below);
  };
  const pass: TiltPass = {
    name: 'tilt',
    pressSignature: JSON.stringify([camera.tilt, camera.horizon, camera.vanishX]),
    moves: true,
    crossSizeAxis: (options) => (strengthOf(camera, options) > 0 ? 'y' : undefined),
    affectsOverflow: false,
    [SPLIT_GRID_SEAMS](args) {
      return lensOf(camera, args).c > 0 && args.container.h > 0;
    },
    configSpec: { tilt: 'number', horizon: 'number', vanishX: 'number' },
    apply(result, args) {
      const lens = lensOf(camera, args);
      if (lens.c === 0 || lens.h <= 0) {
        trace('layout', `tilt: 0, ${result.placements.size} rects unchanged`);
        return result;
      }
      // A desktop or custom strategy can already rank its panes. Keep that
      // order rather than sorting its windows by their projected depth.
      let ranked = false;
      for (const [id, rect] of result.placements) {
        if (rect.z !== 0 && !result.sticky?.has(id)) {
          ranked = true;
          break;
        }
      }
      const next = mapResult(
        splitGridSeams(result),
        (rect) => {
          const near = project({ x: rect.x, y: rect.y + rect.h }, lens);
          const far = project({ x: rect.x, y: rect.y }, lens).s;
          const w = rect.w * near.s;
          const h = rect.h * near.s;
          return {
            rect: {
              ...rect,
              x: near.x,
              y: near.y - h,
              z: ranked ? rect.z : clamp01(near.d),
              w,
              h,
              ...(rect.turn
                ? { turn: { ...rect.turn, w: rect.turn.w * near.s, h: rect.turn.h * near.s } }
                : {}),
            },
            collapsedScale: near.s,
            channels: { scale: near.s, keystone: near.s > 0 ? far / near.s : 1 },
          };
        },
        true,
        true,
      );
      trace(
        'layout',
        `tilt: ${result.placements.size} rects at tilt ${lens.c}, horizon ${lens.vy}/${lens.h}, vanish x ${lens.vx}`,
      );
      return next;
    },
    invert(point, args) {
      return unproject(point, lensOf(camera, args));
    },
    // A grab that moves with the near edge keeps its distance from that edge.
    [INVERT_TRANSLATION]: invertPaneGrab,
    // A north edge leaves the near edge, and so the pane's depth, where it is.
    [INVERT_PANE_EDGE](point, previous, pane, args, grab) {
      const edge = desktopResizeEdge(grab.affordance);
      if (!edge?.startsWith('s')) return undefined;
      const lens = lensOf(camera, args);
      const corner = edge.length === 2;
      const flat = { x: pane.x + (edge === 'se' ? pane.w : 0), y: pane.y + pane.h };
      const shown = project(flat, lens);
      const target = unproject(
        {
          x: shown.x + point.x - grab.screen.x,
          y: shown.y + point.y - grab.screen.y,
        },
        lens,
      );
      return {
        x: previous.x + (corner ? target.x - flat.x : 0),
        y: previous.y + target.y - flat.y,
      };
    },
    [INVERT_FLOAT_GRAB](point, size, ratio, args, flat, drawn) {
      const lens = lensOf(camera, args);
      const below = size.h * (1 - ratio.y);
      if (!flat || !drawn || !multipleGrabRoots(lens, below)) return unproject(point, lens, below);
      if (Math.abs(size.h - flat.h) > 1e-7)
        return unprojectNear(point, lens, below, flat.y + flat.h);
      const { s } = project({ x: flat.x, y: flat.y + flat.h }, lens);
      return {
        x: flat.x + flat.w * ratio.x + (point.x - drawn.x - drawn.w * ratio.x) / s,
        y: flat.y + flat.h * ratio.y + (point.y - drawn.y - drawn.h * ratio.y) / s,
      };
    },
    invertAffordance(point, original, shown, args, affordance) {
      const affine = invertInFrame(point, original, shown);
      if (
        !args ||
        desktopResizeEdge(affordance) !== undefined ||
        (affordance?.kind !== 'resize-y' && affordance?.kind !== 'resize-xy')
      ) {
        return affine;
      }
      const lens = lensOf(camera, args);
      const center = seamCenter(original, 'y', affordance.seamSlice);
      if (!seamOwners.has(shown))
        return { ...affine, y: unproject(point, lens, original.y + original.h - center).y };
      const projectedCenter = project({ x: original.x, y: center }, lens).y;
      const y = point.y - seamCenter(shown, 'y', affordance.seamSlice) + projectedCenter;
      return { ...affine, y: unproject({ x: point.x, y }, lens).y };
    },
  };
  return pass;
}
