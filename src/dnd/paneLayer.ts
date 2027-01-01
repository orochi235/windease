import type { StickyInset } from '../layout-types.js';

/** A box on screen or in layout pixels, as long as the point is in the same. */
type Box = { x: number; y: number; z: number; w: number; h: number };

const EPSILON = 1e-6;

type StickyGutter = { held: 'x' | 'y'; before: string };

/** What a point in a container with sticky panes is over. */
export type PaneLayer =
  /** The frontmost pane there. */
  | { pane: string }
  /** The space between two panes of a frozen row (`held: 'y'`) or column (`'x'`), and the one before it. */
  | StickyGutter;

/**
 * The layer a point is on: the frontmost pane of all under it, else the frozen row or column
 * that holds the gutter it is in. Undefined over the scrolling content between panes.
 *
 * `quarter` says the rects and point are on a screen the container is a quarter turn from,
 * where a pane held on its y is held on the screen's x. The pane in flight, `source`, keeps
 * its place in a frozen row but is never the one aimed at.
 */
export function paneLayerAt(
  panes: readonly { id: string; rect: Box }[],
  sticky: ReadonlyMap<string, StickyInset>,
  point: { x: number; y: number },
  gap: number,
  source?: string,
  quarter = false,
  gapY = gap,
): PaneLayer | undefined {
  let front: { id: string; z: number; stuck: boolean } | undefined;
  for (const { id, rect } of panes) {
    if (!within(rect, point, 'x') || !within(rect, point, 'y')) continue;
    const stuck = sticky.has(id);
    if (id === source && !stuck) continue;
    // A sticky pane is drawn over those that scroll beneath it at its own depth.
    if (!front || rect.z > front.z || (rect.z === front.z && (stuck || !front.stuck)))
      front = { id, z: rect.z, stuck };
  }
  if (front) {
    if (front.id !== source) return { pane: front.id };
    return stickySlot(sticky, front.id);
  }
  return stickyGutterAt(panes, sticky, point, quarter, gap, gapY);
}

/** The track held by the pane itself, with the frozen row taking precedence. */
export function stickySlot(sticky: ReadonlyMap<string, StickyInset>, id: string): StickyGutter {
  return { held: sticky.get(id)?.y === undefined ? 'x' : 'y', before: id };
}

/** The frozen track holding the point when no pane but the one in flight is under it. */
export function stickyGutterAt(
  panes: readonly { id: string; rect: Box }[],
  sticky: ReadonlyMap<string, StickyInset>,
  point: { x: number; y: number },
  quarter: boolean,
  gapX: number,
  gapY = gapX,
): StickyGutter | undefined {
  for (const held of ['y', 'x'] as const) {
    const across = quarter ? (held === 'x' ? 'y' : 'x') : held;
    const along = across === 'x' ? 'y' : 'x';
    const extent = along === 'x' ? 'w' : 'h';
    const gap = along === 'x' ? gapX : gapY;
    const cursor = point[along];
    let before: string | undefined;
    let end = -Infinity;
    let depth = -Infinity;
    let start = Infinity;
    for (const { id, rect } of panes) {
      if (sticky.get(id)?.[held] === undefined || !within(rect, point, across)) continue;
      const at = rect[along];
      const far = at + rect[extent];
      // The dragged pane's own slot still belongs to the frozen track.
      const size = rect[extent];
      if (size > 0 && at <= cursor && cursor <= far) return { held, before: id };
      if (size > 0 && far < cursor && far >= end - EPSILON) {
        if (far > end + EPSILON || rect.z >= depth) {
          before = id;
          depth = rect.z;
        }
        end = Math.max(end, far);
      }
      if ((at > cursor || (size === 0 && at === cursor)) && at < start) start = at;
    }
    if (before !== undefined && start <= end + gap + EPSILON) return { held, before };
  }
  return undefined;
}

function within(rect: Box, point: { x: number; y: number }, axis: 'x' | 'y'): boolean {
  const extent = axis === 'x' ? rect.w : rect.h;
  return extent > 0 && point[axis] >= rect[axis] && point[axis] <= rect[axis] + extent;
}
