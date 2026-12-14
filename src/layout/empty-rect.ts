import type { Rect, Size } from '../layout-types.js';
import { PACK_EPSILON } from './pack.js';

/** Sorted grid edges and the index of each original coordinate. */
function coordinates(xs: number[]): { edges: number[]; index: Map<number, number> } {
  const sorted = [...xs].sort((a, b) => a - b);
  const edges: number[] = [];
  const index = new Map<number, number>();
  for (const x of sorted) {
    const last = edges[edges.length - 1];
    if (last === undefined || x - last > PACK_EPSILON) edges.push(x);
    index.set(x, edges.length - 1);
  }
  return { edges, index };
}

/**
 * The largest axis-aligned rectangle inside `container` that none of
 * `obstacles` covers, or null when nothing is left. Each obstacle is grown by
 * `gap` on every side first, so the result never sits closer than `gap` to
 * what is already placed, and is clipped to the container, so an obstacle
 * running past an edge bounds the search without moving it.
 *
 * Equal areas break toward the greatest `y`, then the greatest `x` — the
 * direction the packing strategies flow — so the result sits after the
 * content rather than above it.
 *
 * The obstacles' edges are the only candidate edges, so the search runs over
 * the grid they cut the container into: O(n²) cells for n obstacles, each
 * scanned once by the usual largest-rectangle-under-a-histogram sweep.
 * Arithmetic only; nothing here reads the DOM.
 */
export function largestEmptyRect(obstacles: Iterable<Rect>, container: Size, gap = 0): Rect | null {
  if (!(container.w > 0) || !(container.h > 0)) return null;

  const blocks: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (const o of obstacles) {
    const x0 = Math.max(0, o.x - gap);
    const y0 = Math.max(0, o.y - gap);
    const x1 = Math.min(container.w, o.x + o.w + gap);
    const y1 = Math.min(container.h, o.y + o.h + gap);
    if (x1 - x0 > PACK_EPSILON && y1 - y0 > PACK_EPSILON) blocks.push({ x0, y0, x1, y1 });
  }
  if (blocks.length === 0) {
    return { x: 0, y: 0, z: 0, w: container.w, h: container.h };
  }

  const { edges: xs, index: xIndex } = coordinates([
    0,
    container.w,
    ...blocks.flatMap((b) => [b.x0, b.x1]),
  ]);
  const { edges: ys, index: yIndex } = coordinates([
    0,
    container.h,
    ...blocks.flatMap((b) => [b.y0, b.y1]),
  ]);
  const cols = xs.length - 1;
  const rows = ys.length - 1;
  if (cols < 1 || rows < 1) return null;

  // Enter and leave each obstacle's column interval at its two row edges.
  // Summing column differences gives the number of active obstacles at a cell.
  const changes: { left: number; right: number; delta: number }[][] = Array.from(
    { length: rows + 1 },
    () => [],
  );
  for (const b of blocks) {
    const left = xIndex.get(b.x0)!;
    const right = xIndex.get(b.x1)!;
    changes[yIndex.get(b.y0)!]!.push({ left, right, delta: 1 });
    changes[yIndex.get(b.y1)!]!.push({ left, right, delta: -1 });
  }

  let best: Rect | null = null;
  const better = (candidate: Rect): boolean => {
    if (best === null) return true;
    const area = candidate.w * candidate.h;
    const bestArea = best.w * best.h;
    if (area - bestArea > PACK_EPSILON) return true;
    if (bestArea - area > PACK_EPSILON) return false;
    if (candidate.y - best.y > PACK_EPSILON) return true;
    if (best.y - candidate.y > PACK_EPSILON) return false;
    return candidate.x - best.x > PACK_EPSILON;
  };

  // Keep the first row of each free run. Starts order heights exactly even
  // when rows have different sizes. Pop each run when a shorter bar closes
  // its widest interval. Each start enters and leaves the stack once per row.
  const differences = new Array<number>(cols + 1).fill(0);
  const starts = new Array<number>(cols).fill(0);
  for (let r = 0; r < rows; r++) {
    for (const { left, right, delta } of changes[r]!) {
      differences[left]! += delta;
      differences[right]! -= delta;
    }
    let occupied = 0;
    for (let c = 0; c < cols; c++) {
      occupied += differences[c]!;
      if (occupied > 0) starts[c] = r + 1;
    }
    const stack: { left: number; start: number }[] = [];
    for (let c = 0; c <= cols; c++) {
      const start = starts[c] ?? r + 1;
      let left = c;
      let open = stack.at(-1);
      while (open && open.start < start) {
        stack.pop();
        left = open.left;
        const x = xs[left]!;
        const y = ys[open.start]!;
        const candidate = { x, y, z: 0, w: xs[c]! - x, h: ys[r + 1]! - y };
        if (better(candidate)) best = candidate;
        open = stack.at(-1);
      }
      if (start <= r && open?.start !== start) stack.push({ left, start });
    }
  }
  return best;
}
