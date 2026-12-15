import type { LayoutItem, LayoutStrategy, Size } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { trace } from '../../trace.js';
import { isPinned } from '../capacity.js';
import type { ReservedCell } from '../cell-packer.js';
import { placementOf, withPlacement } from '../placement-of.js';
import { explicitCell } from './cells.js';
import type { GridConfig } from './config.js';
import { fitCols, readDims } from './dims.js';
import { type GridGeometry, gridGeometry } from './geometry.js';
import { spanReacher } from './reach.js';
import { draggedTracks, parseTrackSeam } from './seams.js';

/** Reach needs the real survivor identities once pixels or priority can
 *  change which panes fit. A complete, unpinned packing can use the faster
 *  count-based bound because preserving its count preserves every pane. */
export function spanLimits(
  items: LayoutItem[],
  container: Size,
  cfg: GridConfig,
  geom: GridGeometry,
) {
  const { cols, spanRowCap, itemCap, cells } = geom;
  const dims = readDims(cfg);
  const autoColumns = dims.cols === undefined && fitCols(cfg, dims, container) === undefined;
  const autoColCap = autoColumns ? dims.maxCols : undefined;
  const growsColumns = spanRowCap !== undefined && autoColumns;
  const compact = cfg.compact === 'up';
  const resizeLocked = items.filter((item) => item.lock?.resize);
  const exact =
    cfg.overflowMode === 'unplaced' ||
    cfg.flow === 'column' ||
    compact ||
    growsColumns ||
    autoColCap !== undefined ||
    resizeLocked.length > 0 ||
    cells.size !== items.length ||
    items.some(isPinned);
  const fast = exact
    ? undefined
    : spanReacher(items, cols, spanRowCap, itemCap, false, geom.y.count);
  let occupied = 0;
  if (exact && spanRowCap !== undefined) {
    for (const cell of cells.values()) occupied += cell.cols * cell.rows;
  }
  const spare =
    spanRowCap === undefined || (growsColumns && autoColCap === undefined)
      ? Infinity
      : Math.max(0, (autoColCap ?? cols) * spanRowCap - occupied);

  let last: { id: string; cols: number; rows: number } | undefined;
  const settled = (item: LayoutItem, axis: 'cols' | 'rows', value: number): boolean => {
    const changed = withPlacement(item, { span: { ...placementOf(item).span, [axis]: value } });
    const next = gridGeometry(
      items.map((pane) => (pane === item ? changed : pane)),
      container,
      cfg,
    );
    for (const id of cells.keys()) if (!next.cells.has(id)) return false;
    if (next.cells.get(item.id)?.[axis] !== value) return false;
    for (const sibling of resizeLocked) {
      const before = cells.get(sibling.id);
      const after = next.cells.get(sibling.id);
      if (sibling === item || !before || !after) continue;
      if (
        geom.x.length(before.col, before.cols) !== next.x.length(after.col, after.cols) ||
        geom.y.length(before.row, before.rows) !== next.y.length(after.row, after.rows)
      )
        return false;
    }
    return true;
  };
  const max = (item: LayoutItem, axis: 'cols' | 'rows', cell: ReservedCell) => {
    if (fast) {
      if (last?.id !== item.id) last = { id: item.id, ...fast(item.id) };
      return Math.max(cell[axis], last[axis]);
    }
    const at = explicitCell(item);
    const cap =
      axis === 'cols'
        ? (autoColCap ?? (growsColumns ? cols + items.length : cols)) - (at?.col ?? 0)
        : spanRowCap === undefined
          ? Math.max(items.length, geom.y.count - (compact ? cell.row : (at?.row ?? 0)))
          : spanRowCap - (compact ? cell.row : (at?.row ?? 0));
    const cross = axis === 'cols' ? cell.rows : cell.cols;
    const top = Math.min(cap, cell[axis] + Math.floor(spare / cross));
    for (let value = top; value > cell[axis]; value--) if (settled(item, axis, value)) return value;
    return cell[axis];
  };
  const min = (item: LayoutItem, axis: 'cols' | 'rows', cell: ReservedCell) => {
    for (let value = 1; value < cell[axis]; value++) {
      if (settled(item, axis, value)) return value;
    }
    return cell[axis];
  };
  return { min, max, settled };
}

type Dispatch = NonNullable<LayoutStrategy<void, string>['dispatchAffordance']>;
type DispatchContext = Parameters<Dispatch>[0];
type DispatchResult = ReturnType<Dispatch>;

/** `gridStrategy.dispatchAffordance`: a track seam drag rewrites `tracks`; a
 *  span handle drag writes the child's `placement.span`. */
export function dispatchGrid({
  event,
  affordance,
  store,
  items,
  container,
  options,
  parentId,
}: DispatchContext): DispatchResult {
  if (event.kind !== 'drag') return;
  if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
  if (items.length === 0) return;
  const cfg = options as GridConfig;
  const geom = gridGeometry(items, container, cfg);

  const seam = parseTrackSeam(affordance.id);
  if (seam) {
    const next = draggedTracks(geom, seam.axis, seam.index, event, cfg);
    if (!next) return;
    trace('layout', `grid: track ${seam.axis}[${seam.index}] → ${JSON.stringify(next)}`);
    store.updateContainerConfig(parentId, { tracks: { ...cfg.tracks, [seam.axis]: next } });
    return;
  }

  if (!affordance.childId) return;
  const childId = asNodeId(affordance.childId);
  const axis: 'cols' | 'rows' = affordance.kind === 'resize-x' ? 'cols' : 'rows';
  const cell = geom.cells.get(String(childId));
  const item = items.find((pane) => pane.id === String(childId));
  if (!cell || !item) return;
  // A tracked axis draws track seams instead, so a span seam's axis is uniform.
  const along = axis === 'cols' ? geom.x : geom.y;
  if (!along.uniform) return;
  const { size, stride } = along.uniform;
  if (stride <= 0) return;
  const current = axis === 'cols' ? cell.cols : cell.rows;

  let want: number;
  const { point, grabOffset } = event.payload;
  if (point) {
    // Resolve against the pointer rather than accumulating deltas. A span is
    // quantized, so a few pixels rounds to the span it already has and the
    // drag would never move at all.
    const origin = along.start(axis === 'cols' ? cell.col : cell.row);
    const coord = axis === 'cols' ? 'x' : 'y';
    const extent = point[coord] - (grabOffset?.[coord] ?? 0) - origin;
    // A span of n covers n strides less the space after its last cell.
    want = Math.round((extent + stride - size) / stride);
  } else {
    // No pointer: the host sends steps in the same cells as the bounds.
    const delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
    want = current + Math.round(delta);
  }

  const limits = spanLimits(items, container, cfg, geom);
  const ceiling = limits.max(item, axis, cell);
  let next = Math.max(1, Math.min(want, ceiling));
  // Reach can have holes: a span in the advertised interval can still
  // push a sibling out, even when a larger span packs everyone again.
  while (next !== current && !limits.settled(item, axis, next)) {
    next += Math.sign(current - next);
  }
  if (next === current) return;

  const existing = (store.getNodeTruth?.(childId)?.membership?.placement.span ??
    placementOf(item).span ??
    {}) as {
    cols?: number;
    rows?: number;
  };
  return [{ id: childId, patch: { span: { ...existing, [axis]: next } } }];
}
