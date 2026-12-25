import { arrangementOf } from '../focus/arrangement.js';
import { focusHost } from '../focus/strategy-visibility.js';
import { readCount } from '../layout/capacity.js';
import { hasHeldTrack } from '../layout/grid/axis.js';
import type { GridConfig } from '../layout/grid/config.js';
import { gridGeometry } from '../layout/grid/geometry.js';
import { layoutGrid } from '../layout/grid/layout.js';
import { resolveTiling } from '../layout/grid/tiling.js';
import { listedTracks } from '../layout/grid/tracks.js';
import { explicitAxis } from '../layout/strip/extent.js';
import { sizedByHints } from '../layout/strip/row.js';
import { zoomedOf } from '../layout/zoom.js';
import { layoutItem, UNHOSTED } from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import {
  columnsShortfall,
  gridShortfall,
  placementShortfall,
  rowShortfall,
  type SplitShortfall,
} from '../split-fit.js';
import type { SplitInput, SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { actualAxis, optionsOf, spacingOf } from './config.js';
import {
  assertDrawn,
  paneLimits,
  refuse,
  type StrictLimits,
  type StrictPane,
  shownChildren,
  strictPane,
  strictStripLayout,
  stripFloor,
} from './limits.js';
import type { SplitMode } from './mode.js';

function assertStripCapacity(
  id: NodeId,
  operation: string,
  config: Record<string, unknown> | undefined,
  count: number,
  axis: 'x' | 'y',
): void {
  const limit = readCount(config?.maxItems);
  if (limit !== undefined && count > limit) {
    refuse(id, operation, { axis, needed: count, available: limit, unit: 'panes' });
  }
}

/** Use the rendered geometry for admission. For an ordinary row, report its
 * total floor budget when the actual placement falls short of that budget. */
function strictStripShortfall(
  items: StrictPane[],
  size: Size,
  options: Record<string, unknown>,
  hinted?: boolean,
): SplitShortfall | null {
  const padding = rowShortfall(size, actualAxis(options), [], spacingOf(options));
  if (padding) return padding;
  const axis = actualAxis(options);
  const actual = placementShortfall(
    items,
    strictStripLayout(items, size, options, hinted),
    size,
    axis,
    stripFloor(axis),
  );
  if (!actual || options.overflowMode === 'overlap' || items.some((item) => item.collapse))
    return actual;
  return (
    rowShortfall(
      size,
      actualAxis(options),
      items.map((item) => item.hints.minSize),
      spacingOf(options),
    ) ?? actual
  );
}

function columnsPlacementShortfall(
  store: Store,
  id: NodeId,
  outerId: NodeId,
  columnIds: readonly NodeId[],
  strict: SplitStrict,
  limits: StrictLimits,
): SplitShortfall | null {
  const { size } = strict;
  const outer = optionsOf(store, outerId);
  const pane = (child: Node) => strictPane(store, child, strict, limits);
  const shown = shownChildren(store, outerId);
  const retained = shown.filter((child) => !columnIds.includes(child.id)).map(pane);
  const groups = columnIds.map((columnId) =>
    layoutItem(store.truth, store.truth.getNode(columnId)!, UNHOSTED),
  );
  const columns = columnIds.map((columnId) => shownChildren(store, columnId).map(pane));
  const byId = new Map([...retained, ...groups].map((item) => [item.id, item]));
  const outerItems = shown.map((child): LayoutItem => byId.get(child.id)!);
  const inner = optionsOf(store, columnIds[0]!);
  assertStripCapacity(id, 'split', outer, outerItems.length, 'x');
  for (const column of columns) assertStripCapacity(id, 'split', inner, column.length, 'y');
  const layout = strictStripLayout(outerItems, size, outer);
  const outerAxis = actualAxis(outer);
  const outerShort =
    rowShortfall(size, outerAxis, [], spacingOf(outer)) ??
    placementShortfall(outerItems, layout, size, outerAxis, stripFloor(outerAxis));
  if (outerShort) return outerShort;
  for (const [i, group] of groups.entries()) {
    if (columns[i]!.length === 0) continue;
    const slot = layout.placements.get(group.id)!;
    const actual = strictStripShortfall(columns[i]!, slot, inner);
    if (!actual) continue;
    if (
      outer.overflowMode === 'overlap' ||
      inner.overflowMode === 'overlap' ||
      outer.step !== undefined ||
      inner.step !== undefined ||
      [...retained, ...columns.flat(), ...groups].some((item) => item.collapse)
    )
      return actual;
    return (
      columnsShortfall(
        size,
        columns.map((items) => items.map((item) => item.hints.minSize)),
        spacingOf(outer),
        spacingOf(inner),
        retained.map((item) => {
          const floor = item.hints.minSize;
          const fixed = Math.min(explicitAxis(item, 'x') ?? 0, item.hints.maxSize?.w ?? Infinity);
          return { ...floor, w: Math.max(floor.w, fixed) };
        }),
      ) ?? actual
    );
  }
  return null;
}

function gridPlacementShortfall(
  items: StrictPane[],
  size: Size,
  options: GridConfig,
): SplitShortfall | null {
  const hasCollapse = items.some((item) => item.collapse);
  const geometry = hasCollapse ? gridGeometry(items, size, options) : undefined;
  const actual = placementShortfall(
    items,
    layoutGrid(items, size, options, true, geometry),
    size,
    'y',
    (pane, key) => {
      const cell = geometry?.cells.get(pane.id);
      const held =
        pane.collapse &&
        cell &&
        (key === 'w'
          ? hasHeldTrack(geometry?.heldCols, cell.col, cell.cols)
          : hasHeldTrack(geometry?.heldRows, cell.row, cell.rows));
      return held ? (pane.requestedFloor?.[key] ?? 0) : pane.hints.minSize[key];
    },
  );
  if (
    !actual ||
    actual.unit ||
    options.justify === 'between' ||
    options.align === 'between' ||
    hasCollapse
  )
    return actual;
  const { cols, rows, cells } = resolveTiling(items, options, size);
  const cell = options.cell;
  const positive = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0;
  return (
    gridShortfall(
      size,
      cols,
      items.map((item) => item.hints.minSize),
      spacingOf(options),
      {
        rows,
        spans: items.map((item) => cells.get(item.id)!),
        tracked: {
          x: listedTracks(options, 'cols') !== undefined,
          y: listedTracks(options, 'rows') !== undefined,
        },
        cell: {
          ...(positive(cell?.w) ? { w: cell.w } : {}),
          ...(positive(cell?.h) ? { h: cell.h } : {}),
        },
      },
    ) ?? actual
  );
}

/** Throw when a finished strict split's panes don't fit their floors, which takes the split back. */
export function assertSplitFits(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
  strict: SplitStrict,
  limits: StrictLimits,
): void {
  let short: SplitShortfall | null;
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  const [holder, made] =
    mode === 'wrap'
      ? [store.truth.getParent(groupId!)?.id, [groupId!]]
      : mode === 'flatten'
        ? [store.truth.getParent(id)?.id, [id, ...input.newIds]]
        : [id, input.direction === 'both' ? input.groupIds.slice(1) : input.newIds];
  assertDrawn(store, id, 'split', holder, made, input.direction === 'y' ? 'y' : 'x');
  if (input.direction === 'both') {
    const [wrapper, ...columnIds] = input.groupIds;
    const outerId = mode === 'reconfigure' ? id : wrapper!;
    short = columnsPlacementShortfall(store, id, outerId, columnIds, strict, limits);
  } else if (mode === 'flatten') {
    short = flattenShortfall(store, id, input.direction as 'x' | 'y', input.newIds, strict, limits);
  } else {
    const parentId = mode === 'reconfigure' ? id : input.groupId!;
    const options = optionsOf(store, parentId);
    const items = shownChildren(store, parentId).map((child) =>
      strictPane(store, child, strict, limits),
    );
    if (input.direction === 'grid') {
      short = gridPlacementShortfall(items, strict.size, options as GridConfig);
    } else {
      assertStripCapacity(id, 'split', options, items.length, actualAxis(options));
      short = strictStripShortfall(items, strict.size, options);
    }
  }
  if (short) refuse(id, 'split', short);
}

/** Judge a flattened split by the row it leaves, given the row's size. */
function rowFlattenShortfall(
  items: StrictPane[],
  rowItems: StrictPane[],
  size: Size,
  axis: 'x' | 'y',
  options: Record<string, unknown>,
): SplitShortfall | null {
  const layout = strictStripLayout(rowItems, size, options);
  const placements = new Map(
    items.flatMap(({ id }) => {
      const rect = layout.placements.get(id);
      return rect ? [[id, rect] as const] : [];
    }),
  );
  const key = axis === 'x' ? 'w' : 'h';
  // Only a scrolling row may run past its edge. Overflow across the row is the
  // siblings' own, since the split's panes are checked against the row below.
  const scrolls = options.overflowMode === 'scroll';
  const overflow = { w: 0, h: 0, [key]: scrolls ? 0 : (layout.overflow?.[key] ?? 0) };
  const room = scrolls ? { ...size, [key]: Number.POSITIVE_INFINITY } : size;
  return placementShortfall(items, { placements, overflow }, room, axis, stripFloor(axis));
}

/** New siblings share the original slot unless the caller gave the row's size.
 *  The spacing between them belongs to the existing parent strip, and the slot
 *  has no padding of its own. */
function flattenShortfall(
  store: Store,
  id: NodeId,
  axis: 'x' | 'y',
  newIds: readonly NodeId[],
  strict: SplitStrict,
  limits: StrictLimits,
): SplitShortfall | null {
  const parent = store.truth.getParent(id)!;
  const row = arrangementOf(store.truth, parent);
  const parentConfig = row?.options ?? {};
  const shown = shownChildren(store, parent.id);
  const parentItems = (row ? shown.filter(row.tiles) : shown).map((child) =>
    strictPane(store, child, strict, limits),
  );
  const items = parentItems.filter((item) => item.id === id || newIds.includes(item.id as NodeId));
  const capacity = parentItems.length;
  if (zoomedOf(parentItems, parentConfig.zoom)) {
    refuse(id, 'split', { axis, needed: capacity, available: 1, unit: 'panes' });
  }
  assertStripCapacity(id, 'split', parentConfig, capacity, axis);
  if (strict.rowSize) {
    const rowSize = row?.area(strict.rowSize) ?? strict.rowSize;
    return rowFlattenShortfall(items, parentItems, rowSize, axis, { ...parentConfig, axis });
  }
  const key = axis === 'x' ? 'w' : 'h';
  const original = items.find((item) => item.id === id);
  const fixed = original && !original.collapse ? explicitAxis(original, axis) : undefined;
  const floor = original?.hints.minSize[key] ?? 0;
  if (fixed !== undefined && fixed < floor) {
    refuse(id, 'split', { axis, needed: floor, available: fixed });
  }
  // Share only the original slot, using the sizing mode of the full row.
  const short = strictStripShortfall(
    items,
    strict.size,
    { ...parentConfig, axis, padding: 0 },
    sizedByHints(parentItems, axis),
  );
  const viewport = focusHost(store, parent.id)?.viewport();
  const parentSize = viewport && (row?.area(viewport) ?? viewport);
  if (short || !parentSize || parentConfig.overflowMode !== 'unplaced') return short;
  const { placements } = strictStripLayout(parentItems, parentSize, parentConfig);
  const available = items.filter((item) => placements.has(item.id)).length;
  return available < items.length ? { axis, needed: items.length, available, unit: 'panes' } : null;
}

/** Read the panes’ limits before applying the strict floor to their own hints. */
export function splitIntoLimits(
  store: Store,
  ids: readonly NodeId[],
  axis: 'x' | 'y',
  strict: SplitStrict,
): StrictLimits {
  return new Map(
    ids.flatMap((id) => [...paneLimits(store, id, 'splitInto', [id], strict.minSize, [axis])]),
  );
}

/** Throw when a finished strict `splitInto` leaves either pane below its floor
 *  in the slot `ontoId` held, which takes the split back. */
export function assertSplitIntoFits(
  store: Store,
  ontoId: NodeId,
  wrapperId: NodeId,
  axis: 'x' | 'y',
  strict: SplitStrict,
  ids: readonly NodeId[],
  limits: StrictLimits,
): void {
  const holder = store.truth.getParent(wrapperId)?.id;
  assertDrawn(store, ontoId, 'splitInto', holder, [wrapperId], axis);
  const options = optionsOf(store, wrapperId);
  const panes = ids
    .filter((id) => limits.has(id))
    .map((id) => store.truth.getNode(id)!)
    .filter((node) => node.lifecycle.state === 'visible')
    .map((node) => strictPane(store, node, strict, limits));
  assertStripCapacity(ontoId, 'splitInto', options, panes.length, axis);
  const short = strictStripShortfall(panes, strict.size, options);
  if (short) refuse(ontoId, 'splitInto', short);
}
