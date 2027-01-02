import type { Affordance, LayoutItem, Rect, Size } from '../../layout-types.js';
import type { LayoutPoint } from '../../space.js';
import { placementOf } from '../placement-of.js';
import {
  DEFAULT_EDGE_SIZE,
  DEFAULT_HANDLE_SIZE,
  DESKTOP_RESIZE_PREFIX,
  type DesktopConfig,
} from './config.js';

export const EDGES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;
export type Edge = (typeof EDGES)[number];
const EDGE_CURSOR: Record<Edge, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  w: 'ew-resize',
  e: 'ew-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
};

export function resizeEdges(item: LayoutItem, cfg: DesktopConfig): readonly Edge[] {
  if (item.lock?.resize) return [];
  const own = placementOf(item).resizable;
  const value = own === undefined ? cfg.resizable : own;
  if (value === true) return EDGES;
  return Array.isArray(value) ? EDGES.filter((edge) => value.includes(edge)) : [];
}

/** Which side an edge moves on each axis, or null where it moves none. */
export function sidesOf(
  edge: Edge,
  moveLocked?: boolean,
): { x: 'w' | 'e' | null; y: 'n' | 's' | null } {
  const x = edge.includes('w') ? 'w' : edge.includes('e') ? 'e' : null;
  const y = edge.startsWith('n') ? 'n' : edge.startsWith('s') ? 's' : null;
  return { x: moveLocked && x === 'w' ? null : x, y: moveLocked && y === 'n' ? null : y };
}

interface EdgeRange {
  now: number;
  min: number;
  max: number;
}

/**
 * Where one side of a window may go, as a position on its axis: far enough to
 * leave the window its floor, near enough to keep it under `maxSize`, and no
 * further out than the container unless it is already past it. Always contains
 * where the side is now.
 */
export function edgeRange(
  side: 'w' | 'e' | 'n' | 's',
  rect: Rect,
  item: LayoutItem,
  container: Size,
  cfg: DesktopConfig,
  requestedPoint: LayoutPoint,
  moveLocked = item.lock?.move,
): EdgeRange {
  const edgeSize = cfg.edgeSize ?? DEFAULT_EDGE_SIZE;
  const horizontal = side === 'w' || side === 'e';
  const start = horizontal ? rect.x : rect.y;
  const extent = horizontal ? rect.w : rect.h;
  const end = start + extent;
  const limit = horizontal ? container.w : container.h;
  const floor = horizontal ? item.hints?.minSize?.w : item.hints?.minSize?.h;
  const cap = horizontal ? item.hints?.maxSize?.w : item.hints?.maxSize?.h;
  const hi = cap ?? Number.POSITIVE_INFINITY;
  const lo = Math.max(1, floor ?? Math.min(2 * edgeSize, hi));
  if (side === 'e' || side === 's') {
    const max = Math.min(start + hi, Math.max(limit, end));
    const wanted = moveLocked && cfg.clamp ? requestedPoint : undefined;
    const requested = horizontal ? wanted?.x : wanted?.y;
    // Shrinking a clamped window can otherwise move its locked leading edge.
    const anchored = requested !== undefined && requested > start ? limit - start : 0;
    return {
      now: end,
      min: Math.min(start + Math.max(lo, anchored), end),
      max: Math.max(max, end),
    };
  }
  const min = Math.max(end - hi, Math.min(0, start));
  let max = end - lo;
  // A leading edge can only move while placement can still leave the far
  // edge anchored. A bar-clamped window only needs its title band to fit.
  if (cfg.clamp && end > limit) {
    const lastStart =
      side === 'n' && cfg.clamp === 'bar'
        ? Math.max(0, limit - (cfg.handleSize ?? DEFAULT_HANDLE_SIZE))
        : 0;
    max = Math.min(max, lastStart);
  }
  return { now: start, min: Math.min(min, start), max: Math.max(max, start) };
}

type Side = NonNullable<ReturnType<typeof sidesOf>['x' | 'y']>;
export interface ResizeAxis extends EdgeRange {
  side: Side;
}
export interface ResizePlan {
  x?: ResizeAxis | undefined;
  y?: ResizeAxis | undefined;
}

export const DESKTOP_RESIZE_PLAN = Symbol('desktopResizePlan');
export type DesktopResizeAffordance = Affordance & {
  [DESKTOP_RESIZE_PLAN]?: ResizePlan;
};

/** The desktop's movable edges and the coordinates it can commit. */
export function resizePlan(
  edge: Edge,
  rect: Rect,
  item: LayoutItem,
  container: Size,
  cfg: DesktopConfig,
  requestedPoint: LayoutPoint,
  moveLocked = item.lock?.move,
): ResizePlan {
  const sides = sidesOf(edge, moveLocked);
  const range = (side: Side | null) =>
    side
      ? { side, ...edgeRange(side, rect, item, container, cfg, requestedPoint, moveLocked) }
      : undefined;
  return { x: range(sides.x), y: range(sides.y) };
}

export function limitResize(range: ResizeAxis | undefined, delta: number): number {
  return range ? Math.max(range.min - range.now, Math.min(range.max - range.now, delta)) : 0;
}

/** Move one edge, retaining the coordinate of its opposite. */
export function applyResizeAxis(next: Rect, range: ResizeAxis | undefined, delta: number): void {
  if (!range || delta === 0) return;
  switch (range.side) {
    case 'e':
      next.w += delta;
      break;
    case 's':
      next.h += delta;
      break;
    case 'w':
      next.x += delta;
      next.w -= delta;
      break;
    case 'n':
      next.y += delta;
      next.h -= delta;
      break;
  }
}

function edgeRect(
  edge: Edge,
  rect: Rect,
  edgeSize: number,
  active: ReadonlySet<Edge>,
  titleBand: number,
  hasControls: boolean,
): Rect | null {
  const e = Math.min(edgeSize, rect.w / 2, rect.h / 2);
  const c = Math.min(2 * edgeSize, rect.w / 2, rect.h / 2);
  if (e <= 0) return null;
  const { x, y, z, w, h } = rect;
  // Keep the title band's center reachable even at the minimum window size.
  const keepCenter = titleBand > 0 || hasControls;
  const side = keepCenter ? Math.min(e, w / 4) : e;
  const cornerWidth = (bottom: boolean) =>
    Math.min(keepCenter ? w / 4 : w / 2, c, active.has(bottom ? 's' : 'n') ? (w - e) / 2 : c);
  const cornerHeight = (right: boolean) =>
    Math.min(c, active.has(right ? 'e' : 'w') ? (h - e) / 2 : c);
  switch (edge) {
    case 'n':
    case 's': {
      const before = active.has(edge === 'n' ? 'nw' : 'sw') ? cornerWidth(edge === 's') : 0;
      const after = active.has(edge === 'n' ? 'ne' : 'se') ? cornerWidth(edge === 's') : 0;
      const width = w - before - after;
      const height =
        titleBand > 0 ? Math.min(e, edge === 'n' ? titleBand / 3 : h - (2 * titleBand) / 3) : e;
      return width <= 0
        ? null
        : { x: x + before, y: edge === 'n' ? y : y + h - height, z, w: width, h: height };
    }
    case 'w':
    case 'e': {
      const before = active.has(edge === 'w' ? 'nw' : 'ne') ? cornerHeight(edge === 'e') : 0;
      const after = active.has(edge === 'w' ? 'sw' : 'se') ? cornerHeight(edge === 'e') : 0;
      const height = h - before - after;
      return height <= 0
        ? null
        : { x: edge === 'w' ? x : x + w - side, y: y + before, z, w: side, h: height };
    }
    default: {
      const width = cornerWidth(edge.startsWith('s'));
      const height = cornerHeight(edge.endsWith('e'));
      return {
        x: edge.endsWith('w') ? x : x + w - width,
        y: edge.startsWith('n') ? y : y + h - height,
        z,
        w: width,
        h: height,
      };
    }
  }
}

export function resizeAffordances(
  item: LayoutItem,
  rect: Rect,
  container: Size,
  cfg: DesktopConfig,
  requestedPoint: LayoutPoint,
  edges: readonly Edge[],
  titleBand: number,
  hasControls: boolean,
): Affordance[] {
  const edgeSize = cfg.edgeSize ?? DEFAULT_EDGE_SIZE;
  const out: Affordance[] = [];
  const active = new Set(
    edges.filter((edge) => !item.lock?.move || (edge !== 'n' && edge !== 'w' && edge !== 'nw')),
  );
  for (const edge of active) {
    const at = edgeRect(edge, rect, edgeSize, active, titleBand, hasControls);
    if (!at) continue;
    const { x, y } = sidesOf(edge, item.lock?.move);
    if (!x && !y) continue;
    const aff = {
      id: `${DESKTOP_RESIZE_PREFIX}${edge}:${item.id}`,
      kind: x && y ? 'resize-xy' : x ? 'resize-x' : 'resize-y',
      rect: at,
      cursor: EDGE_CURSOR[x && y ? edge : (x ?? y)!],
      label: 'resize',
      childId: item.id,
      affects: [item.id],
    } as DesktopResizeAffordance;
    if (edge.length === 2)
      aff[DESKTOP_RESIZE_PLAN] = resizePlan(edge, rect, item, container, cfg, requestedPoint);
    if (x && y) aff.travel = { x: true, y: true };
    const side = x ?? y;
    if (side && !(x && y)) {
      const r = edgeRange(side, rect, item, container, cfg, requestedPoint);
      aff.bounds = {
        orientation: x ? 'horizontal' : 'vertical',
        valueNow: r.now,
        valueMin: r.min,
        valueMax: r.max,
        atMin: r.now <= r.min,
        atMax: r.now >= r.max,
      };
    }
    out.push(aff);
  }
  return out;
}
