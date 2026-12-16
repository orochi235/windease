import type {
  Affordance,
  AffordanceBury,
  LayoutEvent,
  LayoutResult,
  Rect,
  Size,
  StickyInset,
} from '../../layout-types.js';
import { mapChannelRects } from '../channel-rects.js';
import { unscopedAffordanceId } from '../forward.js';
import { GRID_SEAM_BANDS, type GridSeam } from '../grid/seams.js';
import { DESKTOP_RESIZE_PREFIX, type DesktopConfig } from './config.js';
import type { Point } from './place.js';

/** Which axes `iconFrom` flips the icon layer on; null when it flips none. */
interface Mirror {
  x: boolean;
  y: boolean;
}

export function mirrorOf(cfg: DesktopConfig): Mirror | null {
  const x = cfg.iconFrom === 'top-right' || cfg.iconFrom === 'bottom-right';
  const y = cfg.iconFrom === 'bottom-left' || cfg.iconFrom === 'bottom-right';
  return x || y ? { x, y } : null;
}

export const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;

function flipRect(r: Rect, m: Mirror | null, c: Size): Rect {
  if (!m) return r;
  return { ...r, x: m.x ? c.w - r.x - r.w : r.x, y: m.y ? c.h - r.y - r.h : r.y };
}

export function flipPoint(p: Point, m: Mirror | null, c: Size): Point {
  if (!m) return p;
  return { x: m.x ? c.w - p.x : p.x, y: m.y ? c.h - p.y : p.y };
}

function flipSticky(inset: StickyInset, mirror: Mirror): StickyInset {
  return {
    ...inset,
    ...(mirror.x && inset.x !== undefined ? { trailingX: !inset.trailingX } : {}),
    ...(mirror.y && inset.y !== undefined ? { trailingY: !inset.trailingY } : {}),
  };
}

function flipBury({ atMin, atMax, ...bury }: AffordanceBury): AffordanceBury {
  return {
    ...bury,
    ...(atMax !== undefined ? { atMin: atMax } : {}),
    ...(atMin !== undefined ? { atMax: atMin } : {}),
  };
}

export function desktopResizeEdge(id: string): string | undefined {
  const unscoped = unscopedAffordanceId(id);
  return unscoped.startsWith(DESKTOP_RESIZE_PREFIX)
    ? unscoped.slice(DESKTOP_RESIZE_PREFIX.length).split(':', 1)[0]
    : undefined;
}

/** An affordance in the other frame. On a flipped axis a seam's value is
 *  reflected within its range, so it grows the way the seam moves on screen and
 *  Home / End reach the ends they name. Its own inverse, like the rect's flip. */
export function flipAffordance(a: Affordance, m: Mirror | null, c: Size): Affordance {
  if (!m) return a;
  const out: GridSeam = { ...a, rect: flipRect(a.rect, m, c) };
  const bands = out[GRID_SEAM_BANDS];
  if (bands) {
    out[GRID_SEAM_BANDS] = bands.map(({ sticky, ...rect }) => ({
      ...flipRect(rect, m, c),
      ...(sticky ? { sticky: flipSticky(sticky, m) } : {}),
    }));
  }
  const originalEdge = desktopResizeEdge(a.id);
  const edge = a.hitEdge ?? originalEdge;
  if (edge) {
    const flippedEdge = edge.replace(/[wesn]/g, (side) => {
      if (m.x && (side === 'w' || side === 'e')) return side === 'w' ? 'e' : 'w';
      if (m.y && (side === 'n' || side === 's')) return side === 'n' ? 's' : 'n';
      return side;
    });
    if (flippedEdge === originalEdge) delete out.hitEdge;
    else out.hitEdge = flippedEdge;
  }
  if (m.x !== m.y) {
    if (a.cursor === 'nwse-resize') out.cursor = 'nesw-resize';
    if (a.cursor === 'nesw-resize') out.cursor = 'nwse-resize';
  }
  if (a.sticky) out.sticky = flipSticky(a.sticky, m);
  if (a.reveal && (a.kind === 'resize-x' || a.kind === 'drag-x' ? m.x : m.y)) {
    out.reveal = { ...a.reveal, direction: a.reveal.direction === 1 ? -1 : 1 };
  }
  const flipsAxis = a.kind === 'resize-x' || a.kind === 'drag-x' ? m.x : m.y;
  if (a.seamSlice && flipsAxis) {
    const { index, count } = a.seamSlice;
    out.seamSlice = { index: count - 1 - index, count };
  }
  if (a.buryTravel && flipsAxis) out.buryTravel = { min: a.buryTravel.max, max: a.buryTravel.min };
  const b = a.bounds;
  if (b && (b.orientation === 'horizontal' ? m.x : m.y)) {
    out.bounds = {
      ...b,
      valueNow: b.valueMin + b.valueMax - b.valueNow,
      atMin: b.atMax,
      atMax: b.atMin,
    };
    if (a.bury) out.bury = flipBury(a.bury);
    if (a.join) out.join = flipBury(a.join);
  }
  return out;
}

/** A mirror is its own inverse, so this maps the inner strategy's frame to the
 *  desktop's and back. */
export function flipResult(
  r: LayoutResult<string>,
  m: Mirror | null,
  c: Size,
): LayoutResult<string> {
  if (!m) return r;
  const out: LayoutResult<string> = {
    ...r,
    placements: new Map([...r.placements].map(([id, rect]) => [id, flipRect(rect, m, c)])),
    affordances: r.affordances.map((a) => flipAffordance(a, m, c)),
  };
  const channels = mapChannelRects(r, (rect) => flipRect(rect, m, c));
  if (channels) out.channels = channels;
  if (r.sticky) {
    out.sticky = new Map([...r.sticky].map(([id, inset]) => [id, flipSticky(inset, m)]));
  }
  if (r.overflow) {
    const { w, h, left = 0, top = 0 } = r.overflow;
    const over = { w: m.x ? left : w, h: m.y ? top : h };
    const near = { left: m.x ? w : left, top: m.y ? h : top };
    out.overflow = over;
    if (near.left > 0) out.overflow.left = near.left;
    if (near.top > 0) out.overflow.top = near.top;
  }
  return out;
}

export function flipEvent(e: LayoutEvent, m: Mirror | null, c: Size): LayoutEvent {
  if (!m) return e;
  const { dx, dy, point, rawPoint, grabOffset, grabRatio } = e.payload;
  const payload = {
    ...e.payload,
    ...(dx !== undefined ? { dx: m.x ? -dx : dx } : {}),
    ...(dy !== undefined ? { dy: m.y ? -dy : dy } : {}),
    ...(point ? { point: flipPoint(point, m, c) } : {}),
    ...(rawPoint ? { rawPoint: flipPoint(rawPoint, m, c) } : {}),
    ...(grabOffset
      ? {
          grabOffset: {
            x: m.x ? -grabOffset.x : grabOffset.x,
            y: m.y ? -grabOffset.y : grabOffset.y,
          },
        }
      : {}),
    ...(grabRatio
      ? {
          grabRatio: {
            x: m.x ? 1 - grabRatio.x : grabRatio.x,
            y: m.y ? 1 - grabRatio.y : grabRatio.y,
          },
        }
      : {}),
  };
  return {
    ...e,
    payload,
    ...(e.layoutPointer ? { layoutPointer: flipPoint(e.layoutPointer, m, c) } : {}),
    ...(e.layoutViewport
      ? {
          layoutViewport: {
            ...e.layoutViewport,
            x: m.x ? c.w - e.layoutViewport.x - e.layoutViewport.w : e.layoutViewport.x,
            y: m.y ? c.h - e.layoutViewport.y - e.layoutViewport.h : e.layoutViewport.y,
          },
        }
      : {}),
  };
}
