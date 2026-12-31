import { focusLayoutInputs, focusLayoutRegistry } from '../focus/strategy-visibility.js';
import { readCount } from '../layout/capacity.js';
import { hasHeldTrack } from '../layout/grid/axis.js';
import type { GridConfig } from '../layout/grid/config.js';
import { type GridGeometry, gridGeometry } from '../layout/grid/geometry.js';
import { gridStrategy } from '../layout/grid/index.js';
import { layoutGrid } from '../layout/grid/layout.js';
import { resolveTiling } from '../layout/grid/tiling.js';
import { listedTracks } from '../layout/grid/tracks.js';
import { explicitAxis } from '../layout/strip/extent.js';
import { stripStrategy } from '../layout/strip/index.js';
import { sizedByHints } from '../layout/strip/row.js';
import { zoomedOf } from '../layout/zoom.js';
import { layoutItem } from '../layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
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
  type StrictView,
  shownChildren,
  strictContext,
  strictLimits,
  strictNatural,
  strictPane,
  strictStripLayout,
  stripFloor,
  viewHost,
} from './limits.js';
import type { SplitMode } from './mode.js';
import {
  flattenFloorShortfall,
  flattenWithheldShortfall,
  type LaidRow,
  layOutRow,
  rowFlattenShortfall,
  siblingFloorShortfall,
  withheldShortfall,
} from './row.js';
import { holderLayout, judgingView, splitArrangement } from './view.js';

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

/** Resolve the renderer before selecting an admission path. */
function resolveSplitLayout(
  store: Store,
  node: Node,
  builtIn: LayoutStrategy<void, string>,
  view?: StrictView,
  retainedRegistry?: StrategyRegistry,
) {
  const { host, registry } = strictContext(store, node.membership?.parentId, view);
  const inputs = focusLayoutInputs(
    store,
    node,
    retainedRegistry ?? registry,
    viewHost(view, node.id),
    undefined,
    true,
    host?.registry,
    true,
  );
  const { strategy } = inputs;
  if (!strategy) return { kind: 'none' } as const;
  return {
    kind: strategy === builtIn ? ('built-in' as const) : ('registered' as const),
    viewport: inputs.viewport,
    layout: (
      size: Size,
      strict: SplitStrict,
      limits: StrictLimits,
      atViewport = false,
      slotPanes?: readonly NodeId[],
    ) =>
      layOutRow(
        store,
        node,
        size,
        strict,
        limits,
        { ...inputs, strategy },
        atViewport,
        view,
        slotPanes,
      ),
  };
}

const undrawn = (axis: 'x' | 'y', needed: number): SplitShortfall => ({
  axis,
  needed: Math.max(1, needed),
  available: 0,
  unit: 'panes',
});

function customShortfall(
  row: LaidRow,
  size: Size,
  axis: 'x' | 'y',
  floor: (pane: StrictPane, key: keyof Size) => number = stripFloor(axis),
): SplitShortfall | null {
  return (
    withheldShortfall(
      row,
      row.items.map(({ id }) => id),
      axis,
    ) ?? placementShortfall(row.items, row.layout, size, axis, floor)
  );
}

function gridFloor(geometry: GridGeometry | undefined) {
  return (pane: StrictPane, key: keyof Size) => {
    const cell = geometry?.cells.get(pane.id);
    const held =
      pane.collapse &&
      cell &&
      (key === 'w'
        ? hasHeldTrack(geometry?.heldCols, cell.col, cell.cols)
        : hasHeldTrack(geometry?.heldRows, cell.row, cell.rows));
    return held ? (pane.requestedFloor?.[key] ?? 0) : pane.hints.minSize[key];
  };
}

/** Check the panes of each split-created container at the slot its holder gives it. */
function nestedPlacementShortfall(
  store: Store,
  parentId: NodeId,
  size: Size,
  strict: SplitStrict,
  limits: StrictLimits,
  view: StrictView | undefined,
  nested: readonly NodeId[],
  builtIn: typeof stripStrategy | typeof gridStrategy = stripStrategy,
): SplitShortfall | null {
  const node = store.truth.getNode(parentId)!;
  const resolved = resolveSplitLayout(store, node, builtIn, view);
  const axis = builtIn === gridStrategy ? 'y' : actualAxis(optionsOf(store, parentId));
  if (resolved.kind === 'none') return undrawn(axis, limits.size);
  const row = resolved.layout(size, strict, limits);
  const floor =
    builtIn === gridStrategy
      ? (pane: StrictPane, key: keyof Size) => pane.hints.minSize[key]
      : stripFloor(axis);
  const short = customShortfall(row, size, axis, floor);
  if (short) return short;
  for (const id of nested) {
    const slot = row.layout.placements.get(id);
    if (!slot) return undrawn(axis, 1);
    const child = nestedPlacementShortfall(store, id, slot, strict, limits, view, []);
    if (child) return child;
  }
  return null;
}

function columnsPlacementShortfall(
  store: Store,
  id: NodeId,
  outerId: NodeId,
  columnIds: readonly NodeId[],
  strict: SplitStrict,
  limits: StrictLimits,
  view?: StrictView,
  registry?: StrategyRegistry,
): SplitShortfall | null {
  const { size } = strict;
  const outer = optionsOf(store, outerId);
  const pane = (child: Node) => strictPane(store, child, strict, limits, view);
  const shown = shownChildren(store, outerId);
  const retained = shown.filter((child) => !columnIds.includes(child.id)).map(pane);
  const context = strictContext(store, outerId, view);
  const projection = { readNatural: strictNatural(strict) };
  const groups = columnIds.map((columnId) =>
    layoutItem(store.truth, store.truth.getNode(columnId)!, context, projection),
  );
  const columns = columnIds.map((columnId) => shownChildren(store, columnId).map(pane));
  const byId = new Map([...retained, ...groups].map((item) => [item.id, item]));
  const outerItems = shown.map((child): LayoutItem => byId.get(child.id)!);
  const outerAxis = actualAxis(outer);
  const resolved = resolveSplitLayout(
    store,
    store.truth.getNode(outerId)!,
    stripStrategy,
    view,
    registry,
  );
  if (resolved.kind === 'none') return undrawn(outerAxis, outerItems.length);
  const custom = resolved.kind === 'registered' ? resolved.layout(size, strict, limits) : undefined;
  if (!custom) assertStripCapacity(id, 'split', outer, outerItems.length, outerAxis);
  const layout = custom?.layout ?? strictStripLayout(outerItems, size, outer);
  const outerShort = custom
    ? customShortfall(custom, size, outerAxis)
    : (rowShortfall(size, outerAxis, [], spacingOf(outer)) ??
      placementShortfall(outerItems, layout, size, outerAxis, stripFloor(outerAxis)));
  if (outerShort) return outerShort;
  for (const [i, group] of groups.entries()) {
    const slot = layout.placements.get(group.id);
    if (!slot) {
      const available = columnIds.filter((columnId) => layout.placements.has(columnId)).length;
      return { axis: outerAxis, needed: columnIds.length, available, unit: 'panes' };
    }
    const panes = columns[i]!;
    if (panes.length === 0) continue;
    const columnId = columnIds[i]!;
    const inner = optionsOf(store, columnId);
    const axis = actualAxis(inner);
    const resolved = resolveSplitLayout(
      store,
      store.truth.getNode(columnId)!,
      stripStrategy,
      view,
      registry,
    );
    if (resolved.kind === 'none') return undrawn(axis, panes.length);
    const column =
      resolved.kind === 'registered' ? resolved.layout(slot, strict, limits) : undefined;
    if (!column) assertStripCapacity(id, 'split', inner, panes.length, axis);
    const actual = column
      ? customShortfall(column, slot, axis)
      : strictStripShortfall(panes, slot, inner);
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
    const spacing = spacingOf(inner);
    const uniform = columnIds.every((other) => {
      if (other === columnId) return true;
      const options = optionsOf(store, other);
      const { gap, padding } = spacingOf(options);
      return actualAxis(options) === 'y' && gap === spacing.gap && padding === spacing.padding;
    });
    if (axis !== 'y' || !uniform) return actual;
    const floors = columns.map((items) => items.map((item) => item.hints.minSize));
    const height = { w: Number.POSITIVE_INFINITY, h: size.h };
    return columnsShortfall(height, floors, spacingOf(outer), spacing) ?? actual;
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
    gridFloor(geometry),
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

export function strictTarget(store: Store, id: NodeId, strict: SplitStrict) {
  const view = judgingView(store, id, strict);
  return {
    view,
    drawn: holderLayout(store, id, strict, view)?.layout.placements.has(id),
    visible: store.truth.getNode(id)?.lifecycle.state === 'visible',
  };
}

function assertReplacementDrawn(
  store: Store,
  id: NodeId,
  operation: string,
  replacement: NodeId,
  axis: 'x' | 'y',
  strict: SplitStrict,
  wasDrawn: boolean | undefined,
  view?: StrictView,
): Size | undefined {
  if (wasDrawn === false) return undefined;
  if (wasDrawn) {
    const slot = holderLayout(store, replacement, strict, view)?.layout.placements.get(replacement);
    if (!slot) {
      refuse(id, operation, { axis, needed: 1, available: 0, unit: 'panes' });
    }
    return slot;
  }
  assertDrawn(
    store,
    id,
    operation,
    store.truth.getParent(replacement)?.id,
    [replacement],
    axis,
    view,
  );
}

/** Hooks must preserve the visible panes promised by the split. */
function assertVisiblePanes(
  store: Store,
  id: NodeId,
  operation: string,
  panes: readonly NodeId[],
  axis: 'x' | 'y',
): void {
  const available = panes.filter(
    (pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible',
  ).length;
  if (available < panes.length) {
    refuse(id, operation, { axis, needed: panes.length, available, unit: 'panes' });
  }
}

/** Hooks can move or remove a pane before the finished split is measured. */
function assertSplitPanes(
  store: Store,
  id: NodeId,
  operation: string,
  parentId: NodeId,
  panes: readonly NodeId[],
  axis: 'x' | 'y',
): void {
  const available = panes.filter((pane) => store.truth.getParent(pane)?.id === parentId).length;
  if (available < panes.length) {
    refuse(id, operation, { axis, needed: panes.length, available, unit: 'panes' });
  }
  assertDrawn(store, id, operation, parentId, panes, axis);
}

/** What a strict split is judged against, read before it changes anything. */
export interface StrictBefore {
  limits: StrictLimits;
  targetDrawn: boolean | undefined;
  registry: StrategyRegistry | undefined;
  targetVisible: boolean;
  view: StrictView | undefined;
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
  view: StrictView | undefined = judgingView(store, id, strict),
): StrictBefore {
  const limits = strictLimits(store, id, input, mode);
  const parent = mode === 'flatten' ? store.truth.getParent(id) : undefined;
  const resolved = parent && resolveSplitLayout(store, parent, stripStrategy, view);
  const rowSize = strict.rowSize;
  const size = rowSize ?? (resolved?.kind !== 'none' ? resolved?.viewport : undefined);
  const row =
    resolved && resolved.kind !== 'none' && size
      ? resolved.layout(size, strict, new Map(), rowSize === undefined)
      : undefined;
  const arrangement = row && parent && splitArrangement(store, parent, view);
  return {
    limits,
    registry:
      mode === 'reconfigure' ? focusLayoutRegistry(store, store.truth.getNode(id)!) : undefined,
    targetVisible: store.truth.getNode(id)?.lifecycle.state === 'visible',
    targetDrawn:
      mode === 'wrap'
        ? holderLayout(store, id, strict, view)?.layout.placements.has(id)
        : undefined,
    view,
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
  const { limits, view } = before;
  let short: SplitShortfall | null;
  const capAxis = {
    x: 'x',
    y: 'y',
    both: mode === 'reconfigure' ? 'x' : 'y',
    grid: undefined,
  } as const;
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  const axis = input.direction === 'y' ? 'y' : 'x';
  const visible =
    mode !== 'reconfigure' && before.targetVisible ? [id, ...input.newIds] : input.newIds;
  assertVisiblePanes(store, id, 'split', visible, axis);
  const settled =
    mode === 'wrap'
      ? assertReplacementDrawn(store, id, 'split', groupId!, axis, strict, before.targetDrawn, view)
      : undefined;
  if (input.direction === 'both') {
    const [wrapper, ...columnIds] = input.groupIds;
    assertVisiblePanes(store, id, 'split', columnIds, axis);
    const outerId = mode === 'reconfigure' ? id : wrapper!;
    assertSplitPanes(store, id, 'split', outerId, columnIds, axis);
    const panes = mode === 'wrap' ? [id, ...input.newIds] : input.newIds;
    const rows = input.into[1];
    for (const [i, columnId] of columnIds.entries()) {
      assertSplitPanes(store, id, 'split', columnId, panes.slice(i * rows, (i + 1) * rows), 'y');
    }
    assertCapsAllow(store, id, 'split', capAxis.both, strict, limits, view);
    short = columnsPlacementShortfall(
      store,
      id,
      outerId,
      columnIds,
      strict,
      limits,
      view,
      before.registry,
    );
  } else if (mode === 'flatten') {
    assertCapsAllow(store, id, 'split', capAxis[input.direction], strict, limits, view);
    short = flattenShortfall(store, id, input.direction as 'x' | 'y', input.newIds, strict, before);
  } else {
    const parentId = mode === 'reconfigure' ? id : input.groupId!;
    const panes = mode === 'wrap' ? [id, ...input.newIds] : input.newIds;
    assertSplitPanes(store, id, 'split', parentId, panes, axis);
    assertCapsAllow(store, id, 'split', capAxis[input.direction], strict, limits, view);
    const options = optionsOf(store, parentId);
    const items = shownChildren(store, parentId).map((child) =>
      strictPane(store, child, strict, limits, view),
    );
    const grid = input.direction === 'grid';
    const resolved = resolveSplitLayout(
      store,
      store.truth.getNode(parentId)!,
      grid ? gridStrategy : stripStrategy,
      view,
      before.registry,
    );
    const layoutAxis = grid ? 'y' : actualAxis(options);
    if (resolved.kind === 'none') {
      short = undrawn(layoutAxis, items.length);
    } else if (resolved.kind === 'registered') {
      const row = resolved.layout(strict.size, strict, limits);
      const floor = grid
        ? (pane: StrictPane, key: keyof Size) => {
            const held = pane.collapse?.extent;
            const drawn = row.layout.placements.get(pane.id)?.[key];
            return held !== undefined && drawn !== undefined && Math.abs(drawn - held) <= 1e-6
              ? (pane.requestedFloor?.[key] ?? 0)
              : pane.hints.minSize[key];
          }
        : stripFloor(layoutAxis);
      short = customShortfall(row, strict.size, layoutAxis, floor);
    } else if (grid) {
      short = gridPlacementShortfall(items, strict.size, options as GridConfig);
    } else {
      assertStripCapacity(id, 'split', options, items.length, actualAxis(options));
      short = strictStripShortfall(items, strict.size, options);
    }
  }
  if (short) refuse(id, 'split', short);
  if (settled && (settled.w !== strict.size.w || settled.h !== strict.size.h)) {
    const short = nestedPlacementShortfall(
      store,
      groupId!,
      settled,
      strict,
      limits,
      view,
      input.direction === 'both' ? input.groupIds.slice(1) : [],
      input.direction === 'grid' ? gridStrategy : stripStrategy,
    );
    if (short) refuse(id, 'split', short);
  }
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
  { limits, row: before, tiledBefore, view }: StrictBefore,
): SplitShortfall | null {
  const parent = store.truth.getParent(id)!;
  const row = splitArrangement(store, parent, view);
  const parentConfig = row?.options ?? {};
  const shown = shownChildren(store, parent.id, view);
  const parentItems = (row ? shown.filter(row.tiles) : shown).map((child) =>
    strictPane(store, child, strict, limits, view),
  );
  const own = [id, ...newIds].filter(
    (pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible',
  );
  const ownSet = new Set<string>(own);
  const items = parentItems.filter((item) => ownSet.has(item.id));
  const capacity = parentItems.length;
  const resolved = resolveSplitLayout(store, parent, stripStrategy, view);
  if (resolved.kind === 'none') return undrawn(axis, capacity);
  const usesStrip = row?.strategy.layout === stripStrategy.layout;
  const viewport = strict.rowSize ?? resolved.viewport;
  const after = viewport && resolved.layout(viewport, strict, limits, strict.rowSize === undefined);
  if (!after && usesStrip && zoomedOf(parentItems, parentConfig.zoom)) {
    return { axis, needed: capacity, available: 1, unit: 'panes' };
  }
  if (!after && usesStrip) {
    assertStripCapacity(id, 'split', parentConfig, capacity, axis);
  }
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
      usesStrip ? spacingOf(parentConfig) : { gap: 0, padding: 0 },
      usesStrip && scrolls,
    );
  }
  if (usesStrip) {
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
      { ...parentConfig, axis, padding: 0, zoom: undefined },
      sizedByHints(parentItems, axis),
    );
    if (short || !after) return short;
  } else if (!after) {
    return customShortfall(
      resolved.layout(strict.size, strict, limits, false, own),
      strict.size,
      axis,
    );
  }
  const withheld =
    before && tiledBefore
      ? flattenWithheldShortfall(own, after, before, tiled, tiledBefore, axis)
      : withheldShortfall(after, own, axis);
  if (withheld) return withheld;
  return (
    flattenFloorShortfall(ownSet, after, axis) ??
    (before && tiledBefore ? siblingFloorShortfall(own, after, before, tiledBefore, axis) : null)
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
  limits: StrictLimits,
  target: ReturnType<typeof strictTarget>,
  sourceId: NodeId,
  sourceWrapperId: NodeId | undefined,
): void {
  const { view, drawn, visible } = target;
  assertVisiblePanes(
    store,
    ontoId,
    'splitInto',
    [
      ...(visible ? [ontoId] : []),
      sourceId,
      ...(sourceWrapperId === undefined ? [] : [sourceWrapperId]),
    ],
    axis,
  );
  assertSplitPanes(
    store,
    ontoId,
    'splitInto',
    wrapperId,
    [ontoId, sourceWrapperId ?? sourceId],
    axis,
  );
  if (sourceWrapperId !== undefined) {
    assertSplitPanes(store, ontoId, 'splitInto', sourceWrapperId, [sourceId], axis);
  }
  assertCapsAllow(store, ontoId, 'splitInto', axis, strict, limits, view);
  const settled = assertReplacementDrawn(
    store,
    ontoId,
    'splitInto',
    wrapperId,
    axis,
    strict,
    drawn,
    view,
  );
  const nested = sourceWrapperId === undefined ? [] : [sourceWrapperId];
  for (const slot of [sourceWrapperId === undefined ? undefined : strict.size, settled]) {
    if (!slot) continue;
    const short = nestedPlacementShortfall(store, wrapperId, slot, strict, limits, view, nested);
    if (short) refuse(ontoId, 'splitInto', short);
  }
  const resolved = resolveSplitLayout(store, store.truth.getNode(wrapperId)!, stripStrategy, view);
  if (resolved.kind === 'none') refuse(ontoId, 'splitInto', undrawn(axis, limits.size));
  if (resolved.kind === 'registered') {
    const short = customShortfall(resolved.layout(strict.size, strict, limits), strict.size, axis);
    if (short) refuse(ontoId, 'splitInto', short);
    return;
  }
  const options = optionsOf(store, wrapperId);
  const panes = shownChildren(store, wrapperId).map((node) =>
    strictPane(store, node, strict, limits, view),
  );
  assertStripCapacity(ontoId, 'splitInto', options, panes.length, axis);
  const short = strictStripShortfall(panes, strict.size, options);
  if (short) refuse(ontoId, 'splitInto', short);
}
