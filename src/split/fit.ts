import { arrangementOf } from '../focus/arrangement.js';
import { focusLayoutInputs } from '../focus/strategy-visibility.js';
import { readCount } from '../layout/capacity.js';
import { hasHeldTrack } from '../layout/grid/axis.js';
import type { GridConfig } from '../layout/grid/config.js';
import { gridGeometry } from '../layout/grid/geometry.js';
import { gridStrategy } from '../layout/grid/index.js';
import { layoutGrid } from '../layout/grid/layout.js';
import { resolveTiling } from '../layout/grid/tiling.js';
import { listedTracks } from '../layout/grid/tracks.js';
import { explicitAxis } from '../layout/strip/extent.js';
import { stripStrategy } from '../layout/strip/index.js';
import { sizedByHints } from '../layout/strip/row.js';
import { zoomedOf } from '../layout/zoom.js';
import { layoutItem } from '../layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Size } from '../layout-types.js';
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
  assertCapsAllow,
  assertDrawn,
  refuse,
  type StrictLimits,
  type StrictPane,
  shownChildren,
  strictContext,
  strictLimits,
  strictPane,
  strictStripLayout,
  stripFloor,
} from './limits.js';
import type { SplitMode } from './mode.js';
import {
  flattenWithheldShortfall,
  type LaidRow,
  layOutRow,
  rowFlattenShortfall,
  withheldShortfall,
} from './row.js';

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

function customLayout(
  store: Store,
  id: NodeId,
  size: Size,
  strict: SplitStrict,
  limits: StrictLimits,
  builtIn: LayoutStrategy<void, string>,
): LaidRow | undefined {
  const node = store.truth.getNode(id)!;
  const { registry } = strictContext(store, node.membership?.parentId);
  const inputs = focusLayoutInputs(store, node, registry);
  if (!inputs.strategy || inputs.strategy === builtIn) return undefined;
  return layOutRow(store, node, size, strict, limits, inputs);
}

function customShortfall(row: LaidRow, size: Size, axis: 'x' | 'y'): SplitShortfall | null {
  return (
    withheldShortfall(
      row,
      row.items.map(({ id }) => id),
      axis,
    ) ?? placementShortfall(row.items, row.layout, size, axis)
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
    layoutItem(store.truth, store.truth.getNode(columnId)!, strictContext(store, outerId)),
  );
  const columns = columnIds.map((columnId) => shownChildren(store, columnId).map(pane));
  const byId = new Map([...retained, ...groups].map((item) => [item.id, item]));
  const outerItems = shown.map((child): LayoutItem => byId.get(child.id)!);
  const inner = optionsOf(store, columnIds[0]!);
  const outerAxis = actualAxis(outer);
  const custom = customLayout(store, outerId, size, strict, limits, stripStrategy);
  if (!custom) assertStripCapacity(id, 'split', outer, outerItems.length, 'x');
  const layout = custom?.layout ?? strictStripLayout(outerItems, size, outer);
  const outerShort = custom
    ? customShortfall(custom, size, outerAxis)
    : (rowShortfall(size, outerAxis, [], spacingOf(outer)) ??
      placementShortfall(outerItems, layout, size, outerAxis, stripFloor(outerAxis)));
  if (outerShort) return outerShort;
  for (const [i, group] of groups.entries()) {
    if (columns[i]!.length === 0) continue;
    const slot = layout.placements.get(group.id)!;
    const column = customLayout(store, columnIds[i]!, slot, strict, limits, stripStrategy);
    if (!column) assertStripCapacity(id, 'split', inner, columns[i]!.length, 'y');
    const actual = column
      ? customShortfall(column, slot, 'y')
      : strictStripShortfall(columns[i]!, slot, inner);
    if (column && actual) return actual;
    if (!actual) continue;
    if (
      // The outer row fits, so a pane too narrow for its floor is short in its own column.
      actual.axis === 'x' ||
      inner.overflowMode === 'overlap' ||
      inner.step !== undefined ||
      columns.flat().some((item) => item.collapse)
    )
      return actual;
    const floors = columns.map((items) => items.map((item) => item.hints.minSize));
    const height = { w: Number.POSITIVE_INFINITY, h: size.h };
    return columnsShortfall(height, floors, spacingOf(outer), spacingOf(inner)) ?? actual;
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

/** Read the target's holder at the renderer's viewport, when it has one. */
function holderLayout(store: Store, id: NodeId, strict: SplitStrict): LaidRow | undefined {
  const holder = store.truth.getParent(id);
  if (!holder) return undefined;
  const inputs = focusLayoutInputs(store, holder);
  if (!inputs.viewport) return undefined;
  return layOutRow(store, holder, inputs.viewport, strict, new Map(), inputs);
}

export function targetWasDrawn(store: Store, id: NodeId, strict: SplitStrict): boolean | undefined {
  return holderLayout(store, id, strict)?.layout.placements.has(id);
}

function assertReplacementDrawn(
  store: Store,
  id: NodeId,
  operation: string,
  replacement: NodeId,
  axis: 'x' | 'y',
  strict: SplitStrict,
  wasDrawn: boolean | undefined,
): void {
  if (wasDrawn === false) return;
  if (wasDrawn) {
    const layout = holderLayout(store, replacement, strict);
    if (!layout?.layout.placements.has(replacement)) {
      refuse(id, operation, { axis, needed: 1, available: 0, unit: 'panes' });
    }
    return;
  }
  assertDrawn(store, id, operation, store.truth.getParent(replacement)?.id, [replacement], axis);
}

/** What a strict split is judged against, read before it changes anything. */
export interface StrictBefore {
  limits: StrictLimits;
  targetDrawn: boolean | undefined;
  /** The row a flatten joins, at the size the caller gave or the renderer's viewport. */
  row: LaidRow | undefined;
  tiledBefore: ReadonlySet<string> | undefined;
}

export function strictBefore(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
  strict: SplitStrict,
): StrictBefore {
  const limits = strictLimits(store, id, input, mode);
  const parent = mode === 'flatten' ? store.truth.getParent(id) : undefined;
  const inputs = parent && focusLayoutInputs(store, parent);
  const size = strict.rowSize ?? inputs?.viewport;
  const row =
    parent && size ? layOutRow(store, parent, size, strict, new Map(), inputs) : undefined;
  const arrangement = row && parent && arrangementOf(store.truth, parent);
  return {
    limits,
    targetDrawn: mode === 'wrap' ? targetWasDrawn(store, id, strict) : undefined,
    row,
    tiledBefore:
      row &&
      new Set(
        row.items
          .filter(({ id }) => !arrangement || arrangement.tiles(store.truth.getNode(id as NodeId)!))
          .map(({ id }) => id),
      ),
  };
}

/** Throw when a finished strict split's panes don't fit their floors, which takes the split back. */
export function assertSplitFits(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
  strict: SplitStrict,
  before: StrictBefore,
): void {
  const { limits } = before;
  let short: SplitShortfall | null;
  const capAxis = {
    x: 'x',
    y: 'y',
    both: mode === 'reconfigure' ? 'x' : 'y',
    grid: undefined,
  } as const;
  assertCapsAllow(store, id, 'split', capAxis[input.direction], strict, limits);
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  const axis = input.direction === 'y' ? 'y' : 'x';
  if (mode === 'wrap') {
    assertReplacementDrawn(store, id, 'split', groupId!, axis, strict, before.targetDrawn);
  } else if (mode === 'reconfigure') {
    const made = input.direction === 'both' ? input.groupIds.slice(1) : input.newIds;
    assertDrawn(store, id, 'split', id, made, axis);
  }
  if (input.direction === 'both') {
    const [wrapper, ...columnIds] = input.groupIds;
    const outerId = mode === 'reconfigure' ? id : wrapper!;
    short = columnsPlacementShortfall(store, id, outerId, columnIds, strict, limits);
  } else if (mode === 'flatten') {
    short = flattenShortfall(store, id, input.direction as 'x' | 'y', input.newIds, strict, before);
  } else {
    const parentId = mode === 'reconfigure' ? id : input.groupId!;
    const options = optionsOf(store, parentId);
    const items = shownChildren(store, parentId).map((child) =>
      strictPane(store, child, strict, limits),
    );
    const grid = input.direction === 'grid';
    const custom = customLayout(
      store,
      parentId,
      strict.size,
      strict,
      limits,
      grid ? gridStrategy : stripStrategy,
    );
    if (custom) {
      short = customShortfall(custom, strict.size, grid ? 'y' : actualAxis(options));
    } else if (grid) {
      short = gridPlacementShortfall(items, strict.size, options as GridConfig);
    } else {
      assertStripCapacity(id, 'split', options, items.length, actualAxis(options));
      short = strictStripShortfall(items, strict.size, options);
    }
  }
  if (short) refuse(id, 'split', short);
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
  { limits, row: before, tiledBefore }: StrictBefore,
): SplitShortfall | null {
  const parent = store.truth.getParent(id)!;
  const row = arrangementOf(store.truth, parent);
  const parentConfig = row?.options ?? {};
  const shown = shownChildren(store, parent.id);
  const parentItems = (row ? shown.filter(row.tiles) : shown).map((child) =>
    strictPane(store, child, strict, limits),
  );
  const own = [id, ...newIds].filter(
    (pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible',
  );
  const items = parentItems.filter((item) => own.includes(item.id as NodeId));
  const capacity = parentItems.length;
  if (zoomedOf(parentItems, parentConfig.zoom)) {
    refuse(id, 'split', { axis, needed: capacity, available: 1, unit: 'panes' });
  }
  const inputs = focusLayoutInputs(store, parent);
  const viewport = strict.rowSize ?? inputs.viewport;
  const after = viewport && layOutRow(store, parent, viewport, strict, limits, inputs);
  if (!after) assertStripCapacity(id, 'split', parentConfig, capacity, axis);
  if (items.length < own.length) {
    refuse(id, 'split', { axis, needed: own.length, available: items.length, unit: 'panes' });
  }
  const tiled = new Set<string>(parentItems.map(({ id }) => id));
  if (strict.rowSize && after && before && tiledBefore) {
    const area = row?.area(strict.rowSize) ?? { size: strict.rowSize, dy: 0 };
    const scrolls = parentConfig.overflowMode === 'scroll';
    return rowFlattenShortfall(
      own,
      after,
      before,
      tiled,
      tiledBefore,
      area,
      axis,
      spacingOf(parentConfig),
      scrolls,
    );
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
  if (short || !after) return short;
  return before && tiledBefore
    ? flattenWithheldShortfall(own, after, before, tiled, tiledBefore, axis)
    : withheldShortfall(after, own, axis);
}

/** Throw when a finished strict `splitInto` leaves either pane below its floor
 *  in the slot `ontoId` held, which takes the split back. */
export function assertSplitIntoFits(
  store: Store,
  ontoId: NodeId,
  wrapperId: NodeId,
  axis: 'x' | 'y',
  strict: SplitStrict,
  limits: StrictLimits,
  wasDrawn: boolean | undefined,
): void {
  assertCapsAllow(store, ontoId, 'splitInto', axis, strict, limits);
  assertReplacementDrawn(store, ontoId, 'splitInto', wrapperId, axis, strict, wasDrawn);
  const custom = customLayout(store, wrapperId, strict.size, strict, limits, stripStrategy);
  if (custom) {
    const short = customShortfall(custom, strict.size, axis);
    if (short) refuse(ontoId, 'splitInto', short);
    return;
  }
  const options = optionsOf(store, wrapperId);
  const panes = [...limits.keys()]
    .map((id) => store.truth.getNode(id)!)
    .filter((node) => node.lifecycle.state === 'visible')
    .map((node) => strictPane(store, node, strict, limits));
  assertStripCapacity(ontoId, 'splitInto', options, panes.length, axis);
  const short = strictStripShortfall(panes, strict.size, options);
  if (short) refuse(ontoId, 'splitInto', short);
}
