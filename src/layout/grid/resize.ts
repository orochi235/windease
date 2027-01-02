import type { LayoutItem, LayoutStrategy, Size } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { CONFIG_DELTA, type ConfigWriteOptions } from '../../store/options.js';
import { trace } from '../../trace.js';
import { isPinned } from '../capacity.js';
import type { ReservedCell } from '../cell-packer.js';
import { PACK_EPSILON } from '../pack.js';
import { placementOf, withPlacement } from '../placement-of.js';
import { explicitCell, wholeSpan } from './cells.js';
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
  const { cols, rowCap, spanRowCap, itemCap, cells } = geom;
  const dims = readDims(cfg);
  const rowReach =
    geom.fixedPixelRowCap === undefined
      ? rowCap
      : Math.min(rowCap ?? Infinity, geom.fixedPixelRowCap);
  const autoColumns = dims.cols === undefined && fitCols(cfg, dims, container) === undefined;
  const autoColCap = autoColumns ? dims.maxCols : undefined;
  const fitsOrientation = autoColumns && dims.rows === undefined && cfg.orientation === 'fit';
  const growsColumns =
    autoColumns &&
    (fitsOrientation || rowCap !== undefined || items.some((item) => explicitCell(item)));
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
  if (exact && rowReach !== undefined) {
    for (const cell of cells.values()) occupied += cell.cols * cell.rows;
  }
  const spare =
    rowReach === undefined || (growsColumns && autoColCap === undefined)
      ? Infinity
      : Math.max(0, (autoColCap ?? cols) * rowReach - occupied);

  let last: { id: string; cols: number; rows: number } | undefined;
  const resized = (item: LayoutItem, axis: 'cols' | 'rows', value: number) => {
    const changed = withPlacement(item, { span: { ...placementOf(item).span, [axis]: value } });
    return gridGeometry(
      items.map((pane) => (pane === item ? changed : pane)),
      container,
      cfg,
    );
  };
  const settled = (item: LayoutItem, axis: 'cols' | 'rows', value: number) => {
    const next = resized(item, axis, value);
    for (const id of cells.keys()) if (!next.cells.has(id)) return;
    const cell = next.cells.get(item.id);
    if (!cell || cell[axis] !== value) return;
    for (const sibling of resizeLocked) {
      const before = cells.get(sibling.id);
      const after = next.cells.get(sibling.id);
      if (sibling === item || !before || !after) continue;
      if (
        Math.abs(geom.x.length(before.col, before.cols) - next.x.length(after.col, after.cols)) >
          PACK_EPSILON ||
        Math.abs(geom.y.length(before.row, before.rows) - next.y.length(after.row, after.rows)) >
          PACK_EPSILON
      )
        return;
    }
    const along = axis === 'cols' ? next.x : next.y;
    const from = axis === 'cols' ? cell.col : cell.row;
    return along.bounds(from, value).end;
  };
  // At one column, each pane uses at most its requested rows. A wider
  // candidate cannot win once its column width falls below that score.
  const fitGap = cfg.gap ?? 0;
  const oneColumnRows =
    fitsOrientation && rowCap === undefined && fitGap >= 0 && !items.some(explicitCell)
      ? items.reduce(
          (sum, pane) => sum + wholeSpan(placementOf(pane).span?.rows, undefined, pane.id, 'rows'),
          0,
        )
      : 0;
  const oneColumnSide = Math.min(geom.usableW, (geom.usableH + fitGap) / oneColumnRows - fitGap);
  const fittedReach =
    oneColumnRows > 0 && oneColumnSide > 0
      ? Math.max(cols, Math.ceil((geom.usableW + fitGap) / (oneColumnSide + fitGap)) - 1)
      : undefined;

  const max = (item: LayoutItem, axis: 'cols' | 'rows', cell: ReservedCell) => {
    if (fast && (axis === 'cols' || rowCap !== undefined || cell.rows === 1)) {
      if (last?.id !== item.id) last = { id: item.id, ...fast(item.id) };
      return Math.max(cell[axis], last[axis]);
    }
    const at = explicitCell(item);
    const rowStart = compact ? (at ? cell.row : 0) : (at?.row ?? 0);
    const baseRows =
      cell.rows > 1 && rowReach === undefined ? resized(item, 'rows', 1).y.count : geom.y.count;
    const grows = growsColumns && (rowCap !== undefined || at !== undefined);
    const cap =
      axis === 'cols'
        ? Math.min(
            autoColCap ?? Infinity,
            fittedReach ??
              autoColCap ??
              (grows ? cols + items.length : fitsOrientation ? Math.max(cols, items.length) : cols),
          ) - (at?.col ?? 0)
        : rowReach === undefined
          ? Math.max(items.length, baseRows - rowStart)
          : rowReach - rowStart;
    const cross = axis === 'cols' ? cell.rows : cell.cols;
    const top = Math.min(cap, cell[axis] + Math.floor(spare / cross));
    for (let value = top; value > cell[axis]; value--)
      if (settled(item, axis, value) !== undefined) return value;
    return cell[axis];
  };
  const min = (item: LayoutItem, axis: 'cols' | 'rows', cell: ReservedCell) => {
    for (let value = 1; value < cell[axis]; value++) {
      if (settled(item, axis, value) !== undefined) return value;
    }
    return cell[axis];
  };
  return { min, max, settled };
}

type Dispatch = NonNullable<LayoutStrategy<void, string>['dispatchAffordance']>;
type DispatchContext = Parameters<Dispatch>[0];
type DispatchResult = ReturnType<Dispatch>;

export function gridTrackProposal({
  event,
  affordance,
  items,
  container,
  options,
}: Pick<DispatchContext, 'event' | 'affordance' | 'items' | 'container' | 'options'>) {
  if (event.kind !== 'drag' || items.length === 0) return;
  if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
  const seam = parseTrackSeam(affordance.id);
  if (!seam) return;
  const cfg = options as GridConfig;
  const geom = gridGeometry(items, container, cfg);
  const next = draggedTracks(geom, seam.axis, seam.index, event, cfg);
  if (next) return { tracks: { ...cfg.tracks, [seam.axis]: next } };
}

const trackWrite: ConfigWriteOptions = { [CONFIG_DELTA]: true };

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
  const seam = parseTrackSeam(affordance.id);
  if (seam) {
    const patch = gridTrackProposal({ event, affordance, items, container, options });
    if (!patch) return;
    trace(
      'layout',
      `grid: track ${seam.axis}[${seam.index}] → ${JSON.stringify(patch.tracks[seam.axis])}`,
    );
    store.updateContainerConfig(parentId, patch, trackWrite);
    return;
  }

  if (!affordance.childId) return;
  const childId = asNodeId(affordance.childId);
  const axis: 'cols' | 'rows' = affordance.kind === 'resize-x' ? 'cols' : 'rows';
  const drawn = items.find((pane) => pane.id === childId);
  if (!drawn) return;
  const existing =
    store.truth.getNode?.(childId)?.membership?.placement.span ?? placementOf(drawn).span;
  const item =
    existing === undefined || existing === placementOf(drawn).span
      ? drawn
      : withPlacement(drawn, { span: existing });
  const live = item === drawn ? items : items.map((pane) => (pane === drawn ? item : pane));
  const geom = gridGeometry(live, container, cfg);
  const cell = geom.cells.get(childId);
  if (!cell) return;
  // A tracked axis draws its own track seams instead of span handles.
  const along = axis === 'cols' ? geom.x : geom.y;
  if (!along.uniform) return;
  const current = cell[axis];

  const limits = spanLimits(live, container, cfg, geom);
  const { point, grabOffset, press } = event.payload;
  const ceiling = Math.max(limits.max(item, axis, cell), point ? (press?.snap?.value ?? 0) : 0);
  let next = current;
  if (point) {
    const coord = axis === 'cols' ? 'x' : 'y';
    const snap = press?.snap;
    const fromPress =
      press && snap && snap.pixels > 0
        ? snap.value + (point[coord] - press.point[coord]) / snap.pixels
        : undefined;
    const target = point[coord] - (grabOffset?.[coord] ?? 0);
    const from = axis === 'cols' ? cell.col : cell.row;
    const currentEdge = along.bounds(from, current).end;
    let distance = Math.abs(target - currentEdge);
    let pressChoice = current;
    let pressDistance = fromPress === undefined ? Infinity : Math.abs(fromPress - current);
    let previousEdge = -Infinity;
    let advances = true;
    for (let span = 1; span <= ceiling; span++) {
      const edge = span === current ? currentEdge : limits.settled(item, axis, span);
      if (edge === undefined) continue;
      if (edge <= previousEdge + PACK_EPSILON) advances = false;
      previousEdge = edge;
      const near = Math.abs(target - edge);
      if (near < distance || (near === distance && next !== current && span < next)) {
        next = span;
        distance = near;
      }
      if (fromPress !== undefined) {
        const nearPress = Math.abs(fromPress - span);
        if (
          nearPress < pressDistance ||
          (nearPress === pressDistance && pressChoice !== current && span < pressChoice)
        ) {
          pressChoice = span;
          pressDistance = nearPress;
        }
      }
    }
    if (!advances && fromPress !== undefined) next = pressChoice;
  } else {
    // The keyboard steps in cells, in the same units as the bounds.
    const delta = Math.round(axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0));
    if (Math.abs(delta) === 1) {
      for (let span = current + delta; span >= 1 && span <= ceiling; span += delta) {
        if (limits.settled(item, axis, span) === undefined) continue;
        next = span;
        break;
      }
    } else {
      next = Math.max(1, Math.min(current + delta, ceiling));
      while (next !== current && limits.settled(item, axis, next) === undefined) {
        next += Math.sign(current - next);
      }
    }
  }
  if (next === current) return;
  return [{ id: childId, patch: { span: { ...existing, [axis]: next } } }];
}
