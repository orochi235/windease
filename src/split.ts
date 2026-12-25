import { createNode } from './constructors.js';
import {
  CapabilityMissingError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  NoSpaceError,
} from './errors.js';
import { arrangementOf } from './focus/arrangement.js';
import { focusHost, focusLayoutInputs } from './focus/strategy-visibility.js';
import { readCount } from './layout/capacity.js';
import { hasHeldTrack } from './layout/grid/axis.js';
import type { GridConfig } from './layout/grid/config.js';
import { gridGeometry } from './layout/grid/geometry.js';
import { layoutGrid } from './layout/grid/layout.js';
import { resolveTiling } from './layout/grid/tiling.js';
import { listedTracks } from './layout/grid/tracks.js';
import { explicitAxis } from './layout/strip/extent.js';
import { layoutStrip } from './layout/strip/layout.js';
import { sizedByHints } from './layout/strip/row.js';
import { zoomedOf } from './layout/zoom.js';
import { layoutItem, limitHints, UNHOSTED } from './layout-node-adapter.js';
import type { LayoutItem, Size } from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { placeRunRespectingPins } from './pinning.js';
import { isRecord, strategyOptions } from './same-config.js';
import {
  columnsShortfall,
  floorOf,
  gridShortfall,
  placementShortfall,
  rowShortfall,
  type SplitShortfall,
  type SplitSpacing,
} from './split-fit.js';
import type { SplitInput, SplitStrict } from './split-types.js';
import type { StoreCore } from './store/core.js';
import type { MutateOptions, Store } from './store/index.js';
import { registerVisibleWrapper } from './store/lifecycle.js';
import {
  APPLY_DOCK_METADATA,
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  REPLACE_GROUP_SLOT,
  type WrapperMoveOptions,
} from './store/options.js';
import { captureSlot } from './store/replace-slot.js';
import { prepareWrapDock } from './tear.js';
import { trace } from './trace.js';

export type SplitMode = 'wrap' | 'flatten' | 'reconfigure';

/** Total children the split produces, including the target. */
function totalChildren(input: SplitInput): number {
  if (input.direction === 'both') return input.into[0] * input.into[1];
  if (input.direction === 'grid') return input.into;
  return input.into ?? 2;
}

/** Ids this call will actually register, which depends on the mode: a
 *  `groupId` is unused when flattening or reconfiguring. */
function mintedIds(input: SplitInput, mode: SplitMode): NodeId[] {
  if (input.direction === 'both') {
    const groups = mode === 'reconfigure' ? input.groupIds.slice(1) : [...input.groupIds];
    return [...groups, ...input.newIds];
  }
  const group = mode === 'wrap' && input.groupId ? [input.groupId] : [];
  return [...group, ...input.newIds];
}

export function resolveMode(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const node = store.truth.getNode(id);
  if (!node?.membership) return 'reconfigure';
  if (input.direction === 'x' || input.direction === 'y') {
    const parent = store.truth.getNode(node.membership.parentId);
    const row = parent && arrangementOf(store.truth, parent);
    if (
      row?.arranges === 'row' &&
      (row.options.axis ?? 'x') === input.direction &&
      // A flowed pager could put the new panes on another page.
      !row.flowed &&
      row.tiles(node) &&
      // The new panes carry no placement, so the row must also tile a child without one.
      row.tiles({ ...node, membership: { ...node.membership, placement: {} } })
    ) {
      return 'flatten';
    }
  }
  return 'wrap';
}

export function validateSplit(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const node = store.truth.getNode(id);
  if (!node) throw new NodeNotFoundError(id);
  if (node.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'split-destroyed-target',
      `cannot split destroyed target ${id}`,
      { id },
    );
  }

  const mode = resolveMode(store, id, input);

  const total = totalChildren(input);
  if (input.direction === 'both') {
    const [cols, rows] = input.into;
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) {
      throw new InvariantViolationError(
        'split-arity',
        `into must be two positive integers, got [${cols}, ${rows}]`,
        { into: input.into },
      );
    }
  }
  if (input.direction === 'both' && mode === 'reconfigure' && input.into[1] === 1) {
    throw new InvariantViolationError(
      'split-arity',
      "use direction 'x' for a one-row split at a root",
      { id, into: input.into },
    );
  }
  if (total < 2 || !Number.isInteger(total)) {
    throw new InvariantViolationError(
      'split-arity',
      `into must produce at least 2 children, got ${total}`,
      { into: input.into },
    );
  }
  if (input.newIds.length !== total - 1) {
    throw new InvariantViolationError(
      'split-arity',
      `newIds must have ${total - 1} entries for a split into ${total}, got ${input.newIds.length}`,
      { expected: total - 1, actual: input.newIds.length },
    );
  }

  const minted = mintedIds(input, mode);
  const seen = new Set<NodeId>();
  for (const mid of minted) {
    if (seen.has(mid)) {
      throw new DuplicateNodeError(mid);
    }
    seen.add(mid);
    if (store.truth.getNode(mid)) throw new DuplicateNodeError(mid);
  }

  // 'both' needs its column groups validated in every mode, not only wrap.
  if (input.direction === 'both') {
    const needed = 1 + input.into[0];
    if (input.groupIds.length !== needed) {
      throw new InvariantViolationError(
        'split-missing-group-id',
        `direction 'both' into [${input.into[0]}, ${input.into[1]}] needs ${needed} groupIds, got ${input.groupIds.length}`,
        { expected: needed, actual: input.groupIds.length },
      );
    }
    if (mode === 'wrap' && !input.groupIds[0]) {
      throw new InvariantViolationError(
        'split-missing-group-id',
        `split of ${id} needs a nonempty outer groupId`,
        { id },
      );
    }
  } else if (mode === 'wrap' && !input.groupId) {
    throw new InvariantViolationError(
      'split-missing-group-id',
      `split of ${id} wraps it in a new group and needs a groupId`,
      { id },
    );
  }
  return mode;
}

/** Strip config for the requested split axis.
 *  `fill` defaults on: strip's own default is off, which sizes hintless
 *  children to zero — right for a toolbar, wrong for a split pane. */
function stripConfig(axis: 'x' | 'y', extra?: Record<string, unknown>): Record<string, unknown> {
  return { fill: true, ...extra, axis };
}

const strictHints = (strict: SplitStrict | undefined): NodeHints | undefined =>
  strict?.minSize ? { minSize: { ...strict.minSize } } : undefined;

/** Grid config with the caller's config merged over it; `cols` omitted when unset. */
function gridConfig(
  cols: number | undefined,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  return cols === undefined ? { ...extra } : { cols, ...extra };
}

/** An explicit grid cap supersedes an incompatible cap carried by the root. */
function reconfiguredGridPatch(
  config: Record<string, unknown>,
  before: unknown,
): Record<string, unknown> {
  if (!isRecord(before)) return config;
  if (readCount(config.maxItems) !== undefined) {
    return {
      ...('maxRows' in before ? { maxRows: undefined } : {}),
      ...('maxCols' in before ? { maxCols: undefined } : {}),
      ...config,
    };
  }
  if (
    'maxItems' in before &&
    (readCount(config.maxRows) !== undefined || readCount(config.maxCols) !== undefined)
  ) {
    return { maxItems: undefined, ...config };
  }
  return config;
}

/** A `split`-interposed group is a parented zone with `kind: 'group'`, so
 *  consumer `ChromeMap`s dispatching on that kind still fire. */
function createGroup(input: {
  id: NodeId;
  parentId: NodeId;
  strategyId: string;
  config: unknown;
  placement?: Record<string, unknown> | undefined;
  hints?: NodeHints | undefined;
  allowsPinning?: boolean | undefined;
}): Node {
  return createNode({
    id: input.id,
    parentId: input.parentId,
    container: {
      strategyId: input.strategyId,
      config: input.config,
      allowsPinning: input.allowsPinning,
    },
    placement: input.placement,
    hints: input.hints,
    kind: 'group',
  });
}

function registerGroup(store: Store, input: Parameters<typeof createGroup>[0]): void {
  store.registerNode(createGroup(input));
}

/** Give `id` a container with `strategyId`/`config`, whether it had one already.
 *  Skips the redundant setStrategy/updateContainerConfig writes when
 *  `ensureContainer` just created the container with this exact config. */
function becomeContainer(
  store: Store,
  id: NodeId,
  strategyId: string,
  config: Record<string, unknown>,
): void {
  const hadContainer = store.truth.getNode(id)?.container !== undefined;
  store.ensureContainer(id, strategyId, config);
  // Under flow no strategy runs, so the one installed here would never draw.
  if (store.truth.getNode(id)?.hints?.render === 'flow') store.setHints(id, { render: undefined });
  if (hadContainer) {
    store.updateContainerConfig(id, config);
    store.setStrategy(id, strategyId);
  }
}

/** Build the nested column groups for `direction: 'both'` under `outerId`,
 *  with `id` already sitting at column 0 row 0. */
function buildColumns(
  store: Store,
  id: NodeId,
  outerId: NodeId,
  columnIds: readonly NodeId[],
  newIds: readonly NodeId[],
  rows: number,
  extra: Record<string, unknown> | undefined,
  hints: NodeHints | undefined,
  applyDockMetadata: ((id: NodeId) => void) | undefined,
): void {
  let cursor = 0;
  columnIds.forEach((columnId, col) => {
    registerGroup(store, {
      id: columnId,
      parentId: outerId,
      strategyId: 'strip',
      config: stripConfig('y', extra),
    });
    store.showNode(columnId);
    for (let row = 0; row < rows; row += 1) {
      if (col === 0 && row === 0) {
        moveIntoSplit(store, id, columnId, applyDockMetadata);
        continue;
      }
      const newId = newIds[cursor];
      cursor += 1;
      if (newId === undefined) {
        throw new InvariantViolationError(
          'split-invariant',
          `buildColumns ran out of newIds at col ${col} row ${row}; validateSplit should have caught this`,
          { col, row },
        );
      }
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: newId,
          parentId: columnId,
          hints,
        }),
      );
      store.showNode(newId);
    }
  });
}

/** The wrapper owns the previous slot, including the pane's strategy-specific placement. */
function moveIntoSplit(
  store: Store,
  id: NodeId,
  parentId: NodeId,
  applyDockMetadata?: (id: NodeId) => void,
): void {
  const membership = store.truth.getNode(id)?.membership;
  const old = membership?.placement ?? {};
  const arrivalPlacement = Object.fromEntries(
    Object.keys(old)
      .filter((key) => key !== 'pinned')
      .map((key) => [key, undefined]),
  );
  const options: WrapperMoveOptions = {
    arrivalPlacement,
    [APPLY_DOCK_METADATA]: applyDockMetadata,
    ...(membership ? { [KEEP_REPLACED_SLOT_PARENT]: new Set([membership.parentId]) } : {}),
  };
  store.moveNode(id, parentId, 0, options);
  store.unpin(id);
}

/** Lock axes `split` enforces itself. Internal calls then run suspended, so a
 *  guard on a public method cannot fire partway and leave a half-built tree. */
function assertSplitUnlocked(store: Store, id: NodeId, mode: SplitMode, force: boolean): void {
  if (force) return;
  const node = store.truth.getNode(id);
  const check = (target: NodeId, axis: 'move' | 'arrange' | 'dragOut') => {
    if (store.truth.isLocked(target, axis)) {
      throw new LockedError(target, axis, 'split');
    }
  };
  if (mode === 'reconfigure') {
    check(id, 'arrange');
    return;
  }
  const parentId = node?.membership?.parentId;
  if (!parentId) return;
  if (mode === 'flatten') {
    check(parentId, 'arrange');
    return;
  }
  check(id, 'move');
  check(parentId, 'dragOut');
  check(parentId, 'arrange');
}

/** Lock axes `unsplit` enforces itself, checked up front so an internal
 *  guard cannot fire partway through `withLocksSuspended`. */
function assertUnsplitUnlocked(
  store: Store,
  groupId: NodeId,
  parentId: NodeId,
  force: boolean,
): void {
  if (force) return;
  for (const axis of ['destroy', 'dragOut'] as const) {
    if (store.truth.isLocked(groupId, axis)) throw new LockedError(groupId, axis, 'unsplit');
  }
  if (store.truth.isLocked(parentId, 'arrange'))
    throw new LockedError(parentId, 'arrange', 'unsplit');
}

/** A strict split cannot demand more than an existing pane can draw. */
function checkedFloor(
  store: Store,
  id: NodeId,
  operation: string,
  node: Node | undefined,
  minSize: Partial<Size> | undefined,
  axes: readonly ('x' | 'y')[],
): Size {
  const limits = node && limitHints(store.truth, node);
  // A turned pane's floor limits the slot it occupies, as the strip reads it, so it meets the cap
  // in the same units as any other pane's.
  const floor = floorOf(limits?.minSize, minSize);
  for (const axis of axes) {
    const key = axis === 'x' ? 'w' : 'h';
    const max = limits?.maxSize?.[key];
    if (typeof max === 'number' && Number.isFinite(max) && max >= 0 && floor[key] > max) {
      refuse(id, operation, { axis, needed: floor[key], available: max });
    }
  }
  return floor;
}

/** Apply the same strict floor used for admission to an existing pane. */
export function applyStrictFloor(store: Store, id: NodeId, strict: SplitStrict | undefined): void {
  if (strict?.minSize) {
    store.setHints(id, {
      // biome-ignore lint/plugin: this raises the pane's own floor, and writing a derived one would copy it.
      minSize: floorOf(store.truth.getNode(id)?.hints?.minSize, strict.minSize),
    });
  }
}

type SplitLayoutItem = LayoutItem & { requestedFloor?: Partial<Size> };
type StrictPane = SplitLayoutItem & { hints: { minSize: Size } };

/** What a strict split asks of a pane it keeps, read before the split raises the pane's own floor. */
interface PaneLimits {
  floor: Size;
  requestedFloor?: Partial<Size>;
}
export type StrictLimits = ReadonlyMap<NodeId, PaneLimits>;

/** The floors of `ids`, each raised to `minSize`. Throws for one its own maximum forbids. */
function paneLimits(
  store: Store,
  id: NodeId,
  operation: string,
  ids: readonly NodeId[],
  minSize: Partial<Size> | undefined,
  axes: readonly ('x' | 'y')[],
): StrictLimits {
  const limits = new Map<NodeId, PaneLimits>();
  for (const pane of ids) {
    const node = store.truth.getNode(pane);
    if (node?.lifecycle.state !== 'visible') {
      if (minSize) checkedFloor(store, id, operation, node, minSize, ['x', 'y']);
      continue;
    }
    const floor = checkedFloor(store, id, operation, node, minSize, axes);
    limits.set(pane, {
      floor,
      ...(minSize ? { requestedFloor: minSize } : {}),
    });
  }
  return limits;
}

/** The visible children `parentId` lays out: its host's `includeChild` can leave some out. */
function shownChildren(store: Store, parentId: NodeId): Node[] {
  const parent = store.truth.getNode(parentId);
  const includeChild = parent && focusLayoutInputs(store, parent).includeChild;
  return store.truth
    .getChildren(parentId)
    .filter((child) => child.lifecycle.state === 'visible' && includeChild?.(child) !== false);
}

/** Throw when the host drawing `parentId` leaves out one of `panes`, which has no slot then. */
function assertDrawn(
  store: Store,
  id: NodeId,
  operation: string,
  parentId: NodeId | undefined,
  panes: readonly NodeId[],
  axis: 'x' | 'y',
): void {
  if (parentId === undefined) return;
  const drawn = new Set(shownChildren(store, parentId).map((child) => child.id));
  const visible = panes.filter((pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible');
  const available = visible.filter((pane) => drawn.has(pane)).length;
  if (available < visible.length) {
    refuse(id, operation, { axis, needed: visible.length, available, unit: 'panes' });
  }
}

/** A pane as the finished split holds it, at the floor the split promised. */
function strictPane(
  store: Store,
  node: Node,
  strict: SplitStrict,
  limits: StrictLimits,
): StrictPane {
  // A strict split is judged by the measurements it was handed, not by whatever is mounted.
  const item = layoutItem(store.truth, node, UNHOSTED, {
    readNatural: () => strict.naturalSizes?.get(node.id),
  });
  const { floor = floorOf(item.hints?.minSize), ...requested } = limits.get(node.id) ?? {};
  return { ...item, hints: { ...item.hints, minSize: floor }, ...requested };
}

function strictStripLayout(
  items: LayoutItem[],
  size: Size,
  options: Record<string, unknown>,
  hinted?: boolean,
) {
  return layoutStrip(
    { items, container: size, options: { ...options, resizable: false }, state: undefined },
    hinted,
  );
}

function stripFloor(axis: 'x' | 'y') {
  return (pane: SplitLayoutItem, key: keyof Size) => {
    const collapsed = pane.collapse?.extent;
    // An explicit floor on this split is still part of its admission request.
    const explicit = pane.requestedFloor?.[key] ?? 0;
    if (collapsed === 0) return explicit;
    if (collapsed !== undefined && key === (axis === 'x' ? 'w' : 'h')) return explicit;
    return pane.hints?.minSize?.[key] ?? 0;
  };
}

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

function spacingOf(config: { gap?: unknown; padding?: unknown } | undefined): SplitSpacing {
  const finite = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { gap: finite(config?.gap), padding: Math.max(0, finite(config?.padding)) };
}

function actualAxis(config: Record<string, unknown>): 'x' | 'y' {
  return config.axis === undefined || config.axis === 'x' ? 'x' : 'y';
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

const optionsOf = (store: Store, parentId: NodeId): Record<string, unknown> =>
  strategyOptions(store.truth.getNode(parentId)?.container?.config);

/** What a strict split owes the panes it keeps. Read before the split. */
function strictLimits(store: Store, id: NodeId, input: SplitInput, mode: SplitMode): StrictLimits {
  const root = mode === 'reconfigure';
  const axes: readonly ('x' | 'y')[] =
    input.direction === 'grid'
      ? []
      : [input.direction === 'both' ? (root ? 'x' : 'y') : input.direction];
  return paneLimits(
    store,
    id,
    'split',
    root ? shownChildren(store, id).map((child) => child.id) : [id],
    root ? undefined : input.strict?.minSize,
    axes,
  );
}

/** Throw when a finished strict split's panes don't fit their floors, which takes the split back. */
function assertSplitFits(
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

function refuse(id: NodeId, operation: string, short: SplitShortfall): never {
  trace(
    'store',
    `${operation}: ${id} refused, needs ${short.needed} ${short.unit ?? 'px'}, has ${short.available}`,
  );
  throw new NoSpaceError(id, operation, short.axis, short.needed, short.available, short.unit);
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

export function splitNode(c: StoreCore, id: NodeId, input: SplitInput): void {
  const store = c.store;
  const mode = validateSplit(store, id, input);
  assertSplitUnlocked(store, id, mode, input.force === true);
  const { strict } = input;
  const limits = strict && strictLimits(store, id, input, mode);
  store.transact(() => {
    store.withLocksSuspended(() => {
      if (mode === 'flatten') {
        applyStrictFloor(store, id, strict);
        applyFlatten(store, id, input);
      } else if (mode === 'wrap') {
        applyWrap(c, id, input);
      } else {
        applyReconfigure(store, id, input);
      }
    });
    if (strict && limits) assertSplitFits(store, id, input, mode, strict, limits);
  }, 'split');
}

function applyFlatten(store: Store, id: NodeId, input: SplitInput): void {
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  if (!parentId) {
    throw new InvariantViolationError(
      'split-invariant',
      `flatten requires membership on ${id}; resolveMode should have chosen wrap or reconfigure`,
      { id },
    );
  }
  const order = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(id);
  const hints = strictHints(input.strict);
  for (const newId of input.newIds) {
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: newId,
        parentId,
        hints,
      }),
    );
  }
  const withNew = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const placed = placeRunRespectingPins(withNew, input.newIds, at + 1, (id) =>
    store.truth.getPinnedIndex(id),
  );
  store.setChildOrder(parentId, placed);
  for (const newId of input.newIds) store.showNode(newId);
  trace(
    'store',
    `split: flatten ${id} → ${parentId}@${order.indexOf(id)} (${input.direction}, +${input.newIds.length})`,
  );
}

function applyWrap(c: StoreCore, id: NodeId, input: SplitInput): void {
  const store = c.store;
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  if (!parentId || !groupId) {
    throw new InvariantViolationError(
      'split-invariant',
      `wrap requires a parent and a groupId for ${id}; validateSplit should have caught this`,
      { id },
    );
  }

  const slot = captureSlot(c, id, groupId, { strict: input.strict });
  const dock = prepareWrapDock(store, [id], groupId, true);

  const outerConfig =
    input.direction === 'both'
      ? stripConfig('x', input.config)
      : input.direction === 'grid'
        ? gridConfig(input.cols, input.config)
        : stripConfig(input.direction, input.config);

  const wrapper = createGroup({
    id: groupId,
    parentId,
    strategyId: input.direction === 'grid' ? 'grid' : 'strip',
    config: outerConfig,
    placement: slot.placement,
    hints: slot.hints,
  });
  const activate = registerVisibleWrapper(c, wrapper);
  applyStrictFloor(store, id, input.strict);
  // Before the pane leaves, whose departure would choose another.
  slot.transfer();
  const hints = strictHints(input.strict);

  if (input.direction === 'both') {
    buildColumns(
      store,
      id,
      groupId,
      input.groupIds.slice(1),
      input.newIds,
      input.into[1],
      input.config,
      hints,
      dock.applyMetadata,
    );
  } else {
    moveIntoSplit(store, id, groupId, dock.applyMetadata);
    for (const newId of input.newIds) {
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: newId,
          parentId: groupId,
          hints,
        }),
      );
      store.showNode(newId);
    }
  }
  dock.release();
  slot.restore();
  activate();

  trace(
    'store',
    `split: wrap ${id} → ${groupId}@${slot.at} (${input.direction}, ${input.newIds.length + 1} children)`,
  );
}

function applyReconfigure(store: Store, id: NodeId, input: SplitInput): void {
  const hints = strictHints(input.strict);
  if (input.direction === 'both') {
    const config = stripConfig('x', input.config);
    becomeContainer(store, id, 'strip', config);
    let cursor = 0;
    for (const columnId of input.groupIds.slice(1)) {
      registerGroup(store, {
        id: columnId,
        parentId: id,
        strategyId: 'strip',
        config: stripConfig('y', input.config),
      });
      store.showNode(columnId);
      for (let row = 0; row < input.into[1]; row += 1) {
        const newId = input.newIds[cursor];
        cursor += 1;
        if (newId === undefined) break;
        store.registerNode(
          createNode({
            kind: 'panel',
            focus: true,
            id: newId,
            parentId: columnId,
            hints,
          }),
        );
        store.showNode(newId);
      }
    }
    trace('store', `split: reconfigure ${id} (both ${input.into[0]}x${input.into[1]})`);
    return;
  }

  const strategyId = input.direction === 'grid' ? 'grid' : 'strip';
  const config =
    input.direction === 'grid'
      ? reconfiguredGridPatch(
          gridConfig(input.cols, input.config),
          store.truth.getNode(id)?.container?.config,
        )
      : stripConfig(input.direction, input.config);
  becomeContainer(store, id, strategyId, config);
  for (const newId of input.newIds) {
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: newId,
        parentId: id,
        hints,
      }),
    );
    store.showNode(newId);
  }
  trace(
    'store',
    `split: reconfigure ${id} (${strategyId} ${input.direction}, +${input.newIds.length})`,
  );
}

function planUnsplit(store: Store, groupId: NodeId, opts?: MutateOptions) {
  const group = store.truth.getNode(groupId);
  if (!group) {
    throw new NodeNotFoundError(groupId);
  }
  if (!group.container) throw new CapabilityMissingError(groupId, 'container', 'unsplit');
  if (!group.membership) throw new CapabilityMissingError(groupId, 'membership', 'unsplit');

  const parentId = group.membership.parentId;
  assertUnsplitUnlocked(store, groupId, parentId, opts?.force === true);

  const children = [...group.container.childOrder];
  const at = store.truth.getContainerView(parentId)?.childOrder.indexOf(groupId) ?? -1;
  return { parentId, children, at };
}

/** Dissolve `groupId` into its parent, keeping the slot for a sole surviving child. */
export function unsplitNode(c: StoreCore, groupId: NodeId, opts?: MutateOptions): void {
  const store = c.store;
  const { parentId, children, at } = planUnsplit(store, groupId, opts);
  store.transact(() => {
    store.withLocksSuspended(() => {
      const survivor = children.length === 1 ? children[0] : undefined;
      const slot = survivor === undefined ? undefined : captureSlot(c, groupId, survivor);
      const arrival: GroupReplacementMoveOptions =
        survivor === undefined || !slot
          ? { [REPLACE_GROUP_SLOT]: { groupId } }
          : {
              arrivalPlacement: {
                ...Object.fromEntries(
                  Object.keys(store.truth.getPlacement(survivor))
                    .filter((key) => key !== 'pinned')
                    .map((key) => [key, undefined]),
                ),
                ...slot.placement,
              },
              [REPLACE_GROUP_SLOT]: {
                groupId,
                promote: () => {
                  if (slot.hints) store.setHints(survivor, slot.hints);
                  slot.transfer();
                },
              },
            };
      // One batch, so the group settles once, emptied: moved a child at a time,
      // an autoUnsplit group dissolves itself after the first.
      store.moveNodes(children, parentId, at, arrival);
      // An emptied autoPrune group has already been removed by the move.
      if (store.truth.getNode(groupId)) store.unregisterNode(groupId);
      else trace('store', `unsplit: ${groupId} pruned when emptied`);
      // Does nothing when removing an inner group coalesced the parent, whose
      // outer slot already superseded the vanished inner one.
      slot?.restore();
    });
    trace('store', `unsplit: ${groupId} → ${parentId}@${at} (${children.length} children)`);
  }, 'unsplit');
}
