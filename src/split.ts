import { type CollapseInput, collapseProjection, resolveCollapse } from './collapse.js';
import { createNode } from './constructors.js';
import { projectDeparture } from './drop-departure.js';
import {
  CapabilityMissingError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  NoSpaceError,
} from './errors.js';
import { focusHost, wrappedSelectionConfig } from './focus/strategy-visibility.js';
import { readCount } from './layout/capacity.js';
import { readFloatSizeRecord } from './layout/float-size-record.js';
import { hasHeldTrack } from './layout/grid/axis.js';
import type { GridConfig } from './layout/grid/config.js';
import { gridGeometry } from './layout/grid/geometry.js';
import { layoutGrid } from './layout/grid/layout.js';
import { resolveTiling } from './layout/grid/tiling.js';
import { listedTracks } from './layout/grid/tracks.js';
import { mergeConfigRecord } from './layout/inner-config.js';
import { explicitAxis } from './layout/strip/extent.js';
import { layoutStrip } from './layout/strip/layout.js';
import { sizedByHints } from './layout/strip/row.js';
import { turns } from './layout/turn.js';
import { zoomedOf } from './layout/zoom.js';
import { nodeToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, Size } from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { placeRunRespectingPins } from './pinning.js';
import { isRecord } from './same-config.js';
import {
  columnsShortfall,
  floorOf,
  gridShortfall,
  placementShortfall,
  replacementSizingHints,
  rowShortfall,
  type SplitShortfall,
  type SplitSpacing,
} from './split-fit.js';
import type { SplitInput, SplitStrict } from './split-types.js';
import type { StoreCore } from './store/core.js';
import { effectiveStackActive } from './store/fallback.js';
import type { MutateOptions, Store } from './store/index.js';
import { registerVisibleWrapper } from './store/lifecycle.js';
import {
  APPLY_DOCK_METADATA,
  type GroupReplacementMoveOptions,
  KEEP_REPLACED_SLOT_PARENT,
  REPLACE_GROUP_SLOT,
  type WrapperMoveOptions,
} from './store/options.js';
import { RESTORE_REPLACEMENT_SLOT } from './store-structure.js';
import { prepareFloatWrap, splitDockProjection } from './tear.js';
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
    const cfg = parent?.container?.config as { axis?: string } | undefined;
    if (parent?.container?.strategyId === 'strip' && (cfg?.axis ?? 'x') === input.direction) {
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
  id: NodeId,
  operation: string,
  node: Node | undefined,
  minSize: Partial<Size> | undefined,
  axes: readonly ('x' | 'y')[],
): Size {
  const floor = floorOf(node?.hints?.minSize, minSize);
  const footprintFloor = turns(node?.hints?.turn) ? floorOf(minSize) : floor;
  for (const axis of axes) {
    const key = axis === 'x' ? 'w' : 'h';
    const max = node?.hints?.maxSize?.[key];
    if (typeof max === 'number' && Number.isFinite(max) && max >= 0 && footprintFloor[key] > max) {
      refuse(id, operation, { axis, needed: footprintFloor[key], available: max });
    }
  }
  return floor;
}

/** Apply the same strict floor used for admission to an existing pane. */
export function applyStrictFloor(store: Store, id: NodeId, strict: SplitStrict | undefined): void {
  if (strict?.minSize) {
    store.setHints(id, {
      minSize: floorOf(store.truth.getNode(id)?.hints?.minSize, strict.minSize),
    });
  }
}

type SplitLayoutItem = LayoutItem & {
  expandedFloor?: Partial<Size>;
  requestedFloor?: Partial<Size>;
};
type StrictPane = SplitLayoutItem & { hints: { minSize: Size } };
type ProspectiveParent = Required<Pick<CollapseInput, 'parentId' | 'parent'>>;

function proposedPane(
  store: Store,
  node: Node,
  floor: Size,
  retainPlacement: boolean,
  naturalSizes: SplitStrict['naturalSizes'],
  departure?: ReturnType<typeof projectDeparture>,
  prospective?: ProspectiveParent,
  requestedFloor?: Partial<Size>,
  readCollapse?: ReturnType<typeof collapseProjection>,
): StrictPane {
  const { placement, ...item } = nodeToLayoutItem(node);
  const dock = retainPlacement ? undefined : splitDockProjection(store, node.id);
  const hints = dock ? dock.hints : item.hints;
  const query = { id: node.id, ...prospective };
  const collapse = readCollapse
    ? readCollapse(query)
    : resolveCollapse(store.truth, query, departure?.removed, departure?.replacement);
  const natural = hints?.sizing ? naturalSizes?.get(node.id) : undefined;
  return {
    ...item,
    hints: { ...hints, minSize: floor },
    ...(retainPlacement && placement ? { placement } : {}),
    ...(natural ? { natural } : {}),
    ...(collapse ? { collapse } : {}),
    ...(requestedFloor ? { requestedFloor, expandedFloor: node.hints?.minSize ?? {} } : {}),
  };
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
  return (pane: SplitLayoutItem, key: keyof Size, turned: boolean) => {
    const collapsed = pane.collapse?.extent;
    // An explicit floor on this split is still part of its admission request.
    const explicit = pane.requestedFloor?.[key] ?? 0;
    if (collapsed === 0) return explicit;
    if (collapsed !== undefined && key === (axis === 'x' ? 'w' : 'h')) return explicit;
    return (turned && pane.requestedFloor ? pane.expandedFloor : pane.hints?.minSize)?.[key] ?? 0;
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
    (item, key) => item.requestedFloor?.[key] ?? 0,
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
  input: Extract<SplitInput, { direction: 'both' }>,
  mode: SplitMode,
  size: Size,
  outerOptions: Record<string, unknown>,
  existing: StrictPane[],
  added: StrictPane[],
): SplitShortfall | null {
  const [, rows] = input.into;
  const columnIds = input.groupIds.slice(1);
  const retained = mode === 'reconfigure' ? existing : [];
  // Keep row zero reserved for the wrapped target even if it is hidden.
  const children = mode === 'reconfigure' ? added : [existing[0], ...added];
  const columns = columnIds.map((_, i) =>
    children.slice(i * rows, (i + 1) * rows).filter((item) => item !== undefined),
  );
  const outer = outerOptions;
  const inner = stripConfig('y', input.config);
  const outerId = mode === 'reconfigure' ? id : input.groupIds[0]!;
  const parent = { strategyId: 'strip', config: outer };
  const outerRecord = store.truth.getNode(outerId);
  const groups = columnIds.map((columnId, i): LayoutItem => {
    if (columns[i]!.length > 0) return { id: columnId };
    const group = createGroup({
      id: columnId,
      parentId: outerId,
      strategyId: 'strip',
      config: inner,
    });
    const childOrder = i === 0 && mode !== 'reconfigure' ? [id] : [];
    const projected = { ...group, container: { ...group.container!, childOrder } };
    const query = collapseProjection(store.truth, (nodeId) => {
      if (nodeId === columnId) return projected;
      if (nodeId === outerId) {
        const node =
          outerRecord ??
          createGroup({
            id: outerId,
            parentId: store.truth.getNode(id)!.membership!.parentId,
            strategyId: 'strip',
            config: outer,
          });
        return {
          ...node,
          container: {
            ...node.container!,
            ...parent,
            childOrder: [...retained.map(({ id }) => id as NodeId), ...columnIds],
          },
        };
      }
      return store.truth.getNode(nodeId);
    });
    const collapse = query({ id: columnId, parentId: outerId, parent });
    return { id: columnId, ...(collapse ? { collapse } : {}) };
  });
  const outerItems = [...retained, ...groups];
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
      [...existing, ...groups].some((item) => item.collapse)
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

/** Throw when a strict split's panes would not fit their floors. */
function assertSplitFits(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
  strict: SplitStrict,
  liveWrapper?: NonNullable<Node['container']>,
): void {
  const node = store.truth.getNode(id);
  const retained = mode === 'reconfigure' ? node?.container?.config : undefined;
  const retainedOptions = isRecord(retained) ? retained : {};
  const expectedStrategy = input.direction === 'grid' ? 'grid' : 'strip';
  const config =
    input.direction === 'grid'
      ? gridConfig(input.cols, input.config)
      : stripConfig(input.direction === 'both' ? 'x' : input.direction, input.config);
  const prospectiveConfig = liveWrapper
    ? isRecord(liveWrapper.config)
      ? liveWrapper.config
      : {}
    : mode === 'reconfigure'
      ? mergeConfigRecord(
          retainedOptions,
          expectedStrategy === 'grid' ? reconfiguredGridPatch(config, retained) : config,
        )
      : config;
  const prospective: ProspectiveParent | undefined =
    mode === 'flatten'
      ? undefined
      : mode === 'reconfigure'
        ? { parentId: id, parent: { strategyId: expectedStrategy, config: prospectiveConfig } }
        : {
            parentId: input.direction === 'both' ? input.groupIds[1]! : input.groupId!,
            parent: {
              strategyId: expectedStrategy,
              config:
                input.direction === 'both' ? stripConfig('y', input.config) : prospectiveConfig,
            },
          };
  const newFloor = floorOf(strict.minSize);
  const floorAxes: readonly ('x' | 'y')[] =
    input.direction === 'grid'
      ? []
      : [input.direction === 'both' ? (mode === 'reconfigure' ? 'x' : 'y') : input.direction];
  if (mode !== 'reconfigure' && node?.lifecycle.state !== 'visible' && strict.minSize) {
    checkedFloor(id, 'split', node, strict.minSize, ['x', 'y']);
  }
  const existing =
    mode === 'reconfigure'
      ? store.truth.getChildren(id).filter((child) => child.lifecycle.state === 'visible')
      : node?.lifecycle.state === 'visible'
        ? [node]
        : [];
  const existingItems = existing.map((child) =>
    proposedPane(
      store,
      child,
      checkedFloor(
        id,
        'split',
        child,
        mode === 'reconfigure' ? undefined : strict.minSize,
        floorAxes,
      ),
      mode !== 'wrap',
      strict.naturalSizes,
      undefined,
      prospective,
      mode === 'reconfigure' ? undefined : strict.minSize,
    ),
  );
  const newItems = input.newIds.map((id) => ({ id, hints: { minSize: newFloor } }));
  const items = [...existingItems, ...newItems];
  let short: SplitShortfall | null;
  if (input.direction === 'both') {
    short = columnsPlacementShortfall(
      store,
      id,
      input,
      mode,
      strict.size,
      prospectiveConfig,
      existingItems,
      newItems,
    );
  } else if (input.direction === 'grid') {
    short = gridPlacementShortfall(items, strict.size, prospectiveConfig as GridConfig);
  } else if (mode === 'flatten') {
    // New siblings share the original slot. The spacing between them belongs
    // to the existing parent strip, and the slot has no padding of its own.
    const parentId = node?.membership?.parentId as NodeId;
    const parentConfig = store.truth.getNode(parentId)?.container?.config;
    const axis = input.direction;
    const visible = store.truth
      .getChildren(parentId)
      .filter((child) => child.lifecycle.state === 'visible');
    const capacity = visible.length + input.newIds.length;
    const parentItems = visible.flatMap((child) =>
      child.id === id
        ? items
        : [proposedPane(store, child, floorOf(child.hints?.minSize), true, strict.naturalSizes)],
    );
    const zoom = isRecord(parentConfig) ? parentConfig.zoom : undefined;
    if (zoomedOf(parentItems, zoom)) {
      refuse(id, 'split', { axis, needed: capacity, available: 1, unit: 'panes' });
    }
    assertStripCapacity(
      id,
      'split',
      isRecord(parentConfig) ? parentConfig : undefined,
      capacity,
      axis,
    );
    const key = axis === 'x' ? 'w' : 'h';
    const original = existingItems[0];
    const fixed = original && !original.collapse ? explicitAxis(original, axis) : undefined;
    const floor = original?.hints.minSize[key] ?? 0;
    if (fixed !== undefined && fixed < floor) {
      refuse(id, 'split', { axis, needed: floor, available: fixed });
    }
    // Share only the original slot, using the sizing mode of the full row.
    short = strictStripShortfall(
      items,
      strict.size,
      { ...(isRecord(parentConfig) ? parentConfig : {}), axis, padding: 0 },
      sizedByHints(parentItems, axis),
    );
    const parentSize = focusHost(store, parentId)?.viewport();
    if (
      !short &&
      parentSize &&
      isRecord(parentConfig) &&
      parentConfig.overflowMode === 'unplaced'
    ) {
      const order = store.truth.getContainerView(parentId)?.childOrder ?? [];
      const placed = placeRunRespectingPins(
        [...order, ...input.newIds],
        input.newIds,
        order.indexOf(id) + 1,
        (childId) => store.truth.getPinnedIndex(childId),
      );
      const byId = new Map([...parentItems, ...newItems].map((item) => [item.id, item]));
      const row = placed.flatMap((childId) => {
        const item = byId.get(childId);
        return item ? [item] : [];
      });
      const { placements } = strictStripLayout(row, parentSize, parentConfig);
      const available = items.filter((item) => placements.has(item.id)).length;
      if (available < items.length)
        short = { axis, needed: items.length, available, unit: 'panes' };
    }
  } else {
    assertStripCapacity(
      id,
      'split',
      prospectiveConfig,
      items.length,
      actualAxis(prospectiveConfig),
    );
    short = strictStripShortfall(items, strict.size, prospectiveConfig);
  }
  if (short) refuse(id, 'split', short);
}

function refuse(id: NodeId, operation: string, short: SplitShortfall): never {
  trace(
    'store',
    `${operation}: ${id} refused, needs ${short.needed} ${short.unit ?? 'px'}, has ${short.available}`,
  );
  throw new NoSpaceError(id, operation, short.axis, short.needed, short.available, short.unit);
}

function splitIntoCollapseProjection(
  store: Store,
  sourceId: NodeId,
  targetId: NodeId,
  wrapperId: NodeId,
  childOrder: NodeId[],
  config: Record<string, unknown>,
  departure: ReturnType<typeof projectDeparture>,
) {
  const target = store.truth.getNode(targetId)!;
  const wrapper = createNode({
    id: wrapperId,
    kind: 'group',
    parentId: target.membership!.parentId,
    container: { strategyId: 'strip', config, autoUnsplit: true },
  });
  wrapper.lifecycle.send('show');
  const parent = {
    ...wrapper,
    container: { ...wrapper.container!, childOrder },
  };
  const landed = (node: Node): Node => {
    const membership = node.membership!;
    const {
      cell: _cell,
      pinned: _pinned,
      share: _share,
      size: _size,
      ...placement
    } = membership.placement;
    return { ...node, membership: { ...membership, parentId: wrapperId, placement } };
  };
  const child = landed(store.truth.getNode(sourceId)!);
  const onto = landed(target);
  return collapseProjection(
    store.truth,
    (id) => {
      if (id === wrapperId) return parent;
      if (id === sourceId) return child;
      if (id === targetId) return onto;
      return store.truth.getNode(id);
    },
    departure.removed,
    departure.replacement,
    { parent, child },
  );
}

/** Throw when `splitInto` under `strict` would leave either pane below its floor
 *  in the slot `ontoId` holds. */
export function assertSplitIntoFits(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  wrapperId: NodeId,
  axis: 'x' | 'y',
  edge: 'start' | 'end',
  config: Record<string, unknown> | undefined,
  strict: SplitStrict,
): void {
  const ids = edge === 'start' ? [sourceId, ontoId] : [ontoId, sourceId];
  const departure = projectDeparture(store.truth, sourceId, ontoId);
  const options = stripConfig(axis, config);
  const prospective = { parentId: wrapperId, parent: { strategyId: 'strip', config: options } };
  const readCollapse = store.collapsePolicy
    ? splitIntoCollapseProjection(store, sourceId, ontoId, wrapperId, ids, options, departure)
    : undefined;
  const panes = ids.flatMap((id) => {
    const node = store.truth.getNode(id)!;
    if (node.lifecycle.state !== 'visible') {
      if (strict.minSize) checkedFloor(id, 'splitInto', node, strict.minSize, ['x', 'y']);
      return [];
    }
    return [
      proposedPane(
        store,
        node,
        checkedFloor(id, 'splitInto', node, strict.minSize, [axis]),
        false,
        strict.naturalSizes,
        departure,
        prospective,
        strict.minSize,
        readCollapse,
      ),
    ];
  });
  assertStripCapacity(ontoId, 'splitInto', config, panes.length, axis);
  const short = strictStripShortfall(panes, strict.size, options);
  if (short) refuse(ontoId, 'splitInto', short);
}

function preflightSplit(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const mode = validateSplit(store, id, input);
  assertSplitUnlocked(store, id, mode, input.force === true);
  if (input.strict) assertSplitFits(store, id, input, mode, input.strict);
  return mode;
}

export function splitNode(c: StoreCore, id: NodeId, input: SplitInput): void {
  const store = c.store;
  const mode = preflightSplit(store, id, input);
  store.transact(() => {
    store.withLocksSuspended(() => {
      if (mode === 'flatten') {
        applyStrictFloor(store, id, input.strict);
        applyFlatten(store, id, input);
      } else if (mode === 'wrap') {
        applyWrap(c, id, input);
      } else {
        applyReconfigure(store, id, input);
      }
    });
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

  const order = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(id);
  const placement = { ...(node?.membership?.placement ?? {}) };
  const pinned = store.truth.getPinnedIndex(id);
  const floating = prepareFloatWrap(store, id, id, groupId, true);
  delete placement.pinned;
  floating.applyWrapperRecord(placement);
  const hintsForSlot = replacementSizingHints(store, node, input.strict);
  const outerHints = floating.size
    ? { ...hintsForSlot, preferredSize: floating.size }
    : hintsForSlot;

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
    placement,
    hints: outerHints,
  });
  const activate = registerVisibleWrapper(c, wrapper);
  floating.replaceSlot?.();
  applyStrictFloor(store, id, input.strict);
  // Before the pane leaves, whose departure would choose another.
  transferReplacementSelection(store, parentId, id, groupId);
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
      floating.applyMetadata,
    );
  } else {
    moveIntoSplit(store, id, groupId, floating.applyMetadata);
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
  floating.release();
  store[RESTORE_REPLACEMENT_SLOT](parentId, groupId, order, at, pinned);
  activate();

  trace(
    'store',
    `split: wrap ${id} → ${groupId}@${at} (${input.direction}, ${input.newIds.length + 1} children)`,
  );
}

/**
 * Transfer the selected slot using the options and items recognized by the
 * installed strategy. Promotion has already put the survivor in the slot.
 */
function transferReplacementSelection(
  store: Store,
  parentId: NodeId,
  oldId: NodeId,
  newId: NodeId,
  promoting = false,
): void {
  const node = store.truth.getNode(parentId);
  const parent = node?.container;
  if (!node || !parent || store.truth.getNode(newId)?.membership?.parentId !== parentId) return;
  const selection = wrappedSelectionConfig(store.truth, node);
  if (!selection) return;
  const patch: Record<string, unknown> = {};
  if (selection.options.zoom === oldId) patch.zoom = newId;
  if (selection.stack) {
    const tabs = promoting
      ? parent.childOrder.filter((tab) => tab !== oldId).map((tab) => (tab === newId ? oldId : tab))
      : parent.childOrder.filter((tab) => tab !== newId);
    const active =
      selection.options.activeId === oldId
        ? oldId
        : effectiveStackActive(selection.options, tabs, (tab) => {
            const child = store.truth.getNode(tab);
            return child?.lifecycle.state === 'visible' && selection.includes(child);
          });
    if (active === oldId) patch.activeId = newId;
  }
  if (Object.keys(patch).length) store.updateContainerConfig(parentId, selection.patch(patch));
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
  const order = store.truth.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(groupId);
  const groupPlacement = { ...group.membership.placement };
  const groupPinnedIndex = store.truth.getPinnedIndex(groupId);
  return { group, parentId, children, order, at, groupPlacement, groupPinnedIndex };
}

/** Dissolve `groupId` into its parent, keeping the slot for a sole surviving child. */
export function unsplitNode(c: StoreCore, groupId: NodeId, opts?: MutateOptions): void {
  const store = c.store;
  const plan = planUnsplit(store, groupId, opts);
  const { parentId, children, order, at, groupPlacement, groupPinnedIndex } = plan;
  store.transact(() => {
    store.withLocksSuspended(() => {
      const survivor = children.length === 1 ? children[0] : undefined;
      const floating =
        survivor === undefined
          ? undefined
          : prepareFloatWrap(store, groupId, groupId, survivor, false);
      const floatRecord = readFloatSizeRecord(groupPlacement);
      const promotedSize = floatRecord ? floating?.size : undefined;
      if (survivor !== undefined && floatRecord && promotedSize) {
        const prior = store.truth.getNode(survivor)?.hints?.preferredSize ?? null;
        groupPlacement[floatRecord.key] = { ...floatRecord.record, wrote: promotedSize, prior };
      }
      const arrival: GroupReplacementMoveOptions =
        survivor === undefined
          ? { [REPLACE_GROUP_SLOT]: { groupId } }
          : {
              arrivalPlacement: {
                ...Object.fromEntries(
                  Object.keys(store.truth.getPlacement(survivor))
                    .filter((key) => key !== 'pinned')
                    .map((key) => [key, undefined]),
                ),
                ...Object.fromEntries(
                  Object.entries(groupPlacement).filter(([key]) => key !== 'pinned'),
                ),
              },
              [REPLACE_GROUP_SLOT]: {
                groupId,
                promote: () => {
                  if (promotedSize) store.setHints(survivor, { preferredSize: promotedSize });
                  floating?.replaceSlot?.();
                  transferReplacementSelection(store, parentId, groupId, survivor, true);
                },
              },
            };
      // One batch, so the group settles once, emptied: moved a child at a time,
      // an autoUnsplit group dissolves itself after the first.
      store.moveNodes(children, parentId, at, arrival);
      // An emptied autoPrune group has already been removed by the move.
      if (store.truth.getNode(groupId)) store.unregisterNode(groupId);
      else trace('store', `unsplit: ${groupId} pruned when emptied`);
      // Removing an inner group can coalesce the parent, whose outer slot
      // already superseded the vanished inner slot.
      if (
        survivor !== undefined &&
        store.truth.getNode(survivor)?.membership?.parentId === parentId
      ) {
        store[RESTORE_REPLACEMENT_SLOT](parentId, survivor, order, at, groupPinnedIndex);
      }
    });
    trace('store', `unsplit: ${groupId} → ${parentId}@${at} (${children.length} children)`);
  }, 'unsplit');
}
