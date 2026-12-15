import { createNode } from './constructors.js';
import {
  CapabilityMissingError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  NoSpaceError,
} from './errors.js';
import { readCount } from './layout/capacity.js';
import type { GridConfig } from './layout/grid/config.js';
import { layoutGrid } from './layout/grid/layout.js';
import { resolveTiling } from './layout/grid/tiling.js';
import { listedTracks } from './layout/grid/tracks.js';
import { layoutStrip } from './layout/strip/layout.js';
import { sizedByHints } from './layout/strip/row.js';
import { childToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, Size } from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import { placeRunRespectingPins } from './pinning.js';
import { isRecord } from './same-config.js';
import {
  columnsShortfall,
  gridShortfall,
  placementShortfall,
  rowShortfall,
  type SplitShortfall,
  type SplitSpacing,
} from './split-fit.js';
import type { SplitInput, SplitStrict } from './split-types.js';
import { assertStructuralChange, runStructuralChange, type StoreCore } from './store/core.js';
import { type MutateOptions, STACK_STRATEGY_ID, type Store } from './store/index.js';
import { RESTORE_REPLACEMENT_SLOT } from './store-structure.js';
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
  const node = store.getNodeTruth(id);
  if (!node?.membership) return 'reconfigure';
  if (input.direction === 'x' || input.direction === 'y') {
    const parent = store.getNodeTruth(node.membership.parentId);
    const cfg = parent?.container?.config as { axis?: string } | undefined;
    if (parent?.container?.strategyId === 'strip' && (cfg?.axis ?? 'x') === input.direction) {
      return 'flatten';
    }
  }
  return 'wrap';
}

export function validateSplit(store: Store, id: NodeId, input: SplitInput): SplitMode {
  if (!store.getNodeTruth(id)) {
    throw new NodeNotFoundError(id);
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
    if (store.getNodeTruth(mid)) throw new DuplicateNodeError(mid);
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

/** Strip config for an axis, with the caller's config merged over it.
 *  `fill` defaults on: strip's own default is off, which sizes hintless
 *  children to zero — right for a toolbar, wrong for a split pane. */
function stripConfig(axis: 'x' | 'y', extra?: Record<string, unknown>): Record<string, unknown> {
  return { axis, fill: true, ...extra };
}

function columnConfig(axis: 'x' | 'y', extra?: Record<string, unknown>): Record<string, unknown> {
  return { ...stripConfig(axis, extra), axis };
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
function registerGroup(
  store: Store,
  input: {
    id: NodeId;
    parentId: NodeId;
    strategyId: string;
    config: unknown;
    placement?: Record<string, unknown> | undefined;
    allowsPinning?: boolean | undefined;
  },
): void {
  const node = createNode({
    id: input.id,
    parentId: input.parentId,
    container: {
      strategyId: input.strategyId,
      config: input.config,
      allowsPinning: input.allowsPinning,
    },
    placement: input.placement,
    kind: 'group',
  });
  store.registerNode(node);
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
  const hadContainer = store.getNodeTruth(id)?.container !== undefined;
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
): void {
  let cursor = 0;
  columnIds.forEach((columnId, col) => {
    registerGroup(store, {
      id: columnId,
      parentId: outerId,
      strategyId: 'strip',
      config: columnConfig('y', extra),
    });
    store.showNode(columnId);
    for (let row = 0; row < rows; row += 1) {
      if (col === 0 && row === 0) {
        moveIntoSplit(store, id, columnId);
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
function moveIntoSplit(store: Store, id: NodeId, parentId: NodeId): void {
  const old = store.getNodeTruth(id)?.membership?.placement ?? {};
  const arrivalPlacement = Object.fromEntries(
    Object.keys(old)
      .filter((key) => key !== 'pinned')
      .map((key) => [key, undefined]),
  );
  store.moveNode(id, parentId, 0, { arrivalPlacement });
  store.unpin(id);
}

/** Lock axes `split` enforces itself. Internal calls then run suspended, so a
 *  guard on a public method cannot fire partway and leave a half-built tree. */
function assertSplitUnlocked(store: Store, id: NodeId, mode: SplitMode, force: boolean): void {
  if (force) return;
  const node = store.getNodeTruth(id);
  const check = (target: NodeId, axis: 'move' | 'arrange' | 'dragOut') => {
    if (store.isLocked(target, axis)) {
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
    if (store.isLocked(groupId, axis)) throw new LockedError(groupId, axis, 'unsplit');
  }
  if (store.isLocked(parentId, 'arrange')) throw new LockedError(parentId, 'arrange', 'unsplit');
}

/** The larger of each axis. */
function floorOf(...sizes: (Partial<Size> | undefined)[]): Size {
  return {
    w: Math.max(0, ...sizes.map((s) => s?.w ?? 0)),
    h: Math.max(0, ...sizes.map((s) => s?.h ?? 0)),
  };
}

/** A strict split cannot demand more than an existing pane can draw. */
function checkedFloor(
  id: NodeId,
  operation: string,
  node: Node | undefined,
  minSize: Partial<Size> | undefined,
): Size {
  const floor = floorOf(node?.hints?.minSize, minSize);
  for (const axis of ['x', 'y'] as const) {
    const key = axis === 'x' ? 'w' : 'h';
    const max = node?.hints?.maxSize?.[key];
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
      minSize: floorOf(store.getNodeTruth(id)?.hints?.minSize, strict.minSize),
    });
  }
}

function fixedExtent(node: Node, key: keyof Size): number | undefined {
  const size = node.membership?.placement.size;
  const value = isRecord(size) ? size[key] : undefined;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function retainedFloors(id: NodeId, nodes: readonly Node[], axis: 'x' | 'y'): Size[] {
  const key = axis === 'x' ? 'w' : 'h';
  return nodes.map((child) => {
    const floor = floorOf(child.hints?.minSize);
    const fixed = fixedExtent(child, key);
    if (fixed !== undefined && fixed < floor[key]) {
      refuse(id, 'split', { axis, needed: floor[key], available: fixed });
    }
    const max = child.hints?.maxSize?.[key];
    const capped =
      typeof max === 'number' && Number.isFinite(max) && max >= 0
        ? Math.min(fixed ?? 0, max)
        : (fixed ?? 0);
    return { ...floor, [key]: Math.max(floor[key], capped) };
  });
}

function proposedPane(
  store: Store,
  node: Node,
  floor: Size,
  retainPlacement: boolean,
): LayoutItem & { hints: { minSize: Size } } {
  const { placement, meta: _meta, ...item } = childToLayoutItem(store, node);
  return {
    ...item,
    hints: { ...item.hints, minSize: floor },
    ...(retainPlacement && placement ? { placement, meta: placement } : {}),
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

function stripPlacementShortfall(
  items: LayoutItem[],
  size: Size,
  options: Record<string, unknown>,
  hinted?: boolean,
): SplitShortfall | null {
  const layout = strictStripLayout(items, size, options, hinted);
  return placementShortfall(items, layout, size, actualAxis(options));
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

function spacingOf(config: Record<string, unknown> | undefined): SplitSpacing {
  const finite = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return { gap: finite(config?.gap), padding: Math.max(0, finite(config?.padding)) };
}

function actualAxis(config: Record<string, unknown>): 'x' | 'y' {
  return config.axis === undefined || config.axis === 'x' ? 'x' : 'y';
}

/** Throw when a strict split's panes would not fit their floors. */
function assertSplitFits(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
  strict: SplitStrict,
): void {
  const node = store.getNodeTruth(id);
  const retained = mode === 'reconfigure' ? node?.container?.config : undefined;
  const extra = { ...(isRecord(retained) ? retained : {}), ...input.config };
  const newFloor = floorOf(strict.minSize);
  const existing =
    mode === 'reconfigure'
      ? store.getChildrenTruth(id).filter((child) => child.lifecycle.state === 'visible')
      : node
        ? [node]
        : [];
  const floors = [
    ...existing.map((child) =>
      checkedFloor(id, 'split', child, mode === 'reconfigure' ? undefined : strict.minSize),
    ),
    ...input.newIds.map(() => newFloor),
  ];
  const items = [
    ...existing.map((child, index) => proposedPane(store, child, floors[index]!, mode !== 'wrap')),
    ...input.newIds.map((id) => ({ id, hints: { minSize: newFloor } })),
  ];
  let short: SplitShortfall | null;
  if (input.direction === 'both') {
    const [cols, rows] = input.into;
    const columnFloors = mode === 'reconfigure' ? input.newIds.map(() => newFloor) : floors;
    const columns = Array.from({ length: cols }, (_, c) =>
      columnFloors.slice(c * rows, (c + 1) * rows),
    );
    const retained = mode === 'reconfigure' ? retainedFloors(id, existing, 'x') : [];
    const outerConfig = columnConfig('x', extra);
    const innerConfig = columnConfig('y', input.config);
    assertStripCapacity(id, 'split', outerConfig, cols + retained.length, 'x');
    for (const column of columns) assertStripCapacity(id, 'split', innerConfig, column.length, 'y');
    short = columnsShortfall(
      strict.size,
      columns,
      spacingOf(outerConfig),
      spacingOf(innerConfig),
      retained,
    );
    if (!short) {
      const groups = input.groupIds.slice(1).map((id) => ({ id }));
      const retainedItems = mode === 'reconfigure' ? items.slice(0, existing.length) : [];
      const outerItems = [...retainedItems, ...groups];
      const layout = strictStripLayout(outerItems, strict.size, outerConfig);
      const outerShort = placementShortfall(outerItems, layout, strict.size, 'x');
      if (outerShort) refuse(id, 'split', outerShort);
      const columnItems = mode === 'reconfigure' ? items.slice(existing.length) : items;
      for (const [i, group] of groups.entries()) {
        const widest = Math.max(0, ...columns[i]!.map((floor) => floor.w));
        const needed = widest + 2 * spacingOf(innerConfig).padding;
        const slot = layout.placements.get(group.id);
        const available = slot?.w ?? 0;
        if (needed > available + 1e-6) refuse(id, 'split', { axis: 'x', needed, available });
        if (!slot) refuse(id, 'split', { axis: 'x', needed: 1, available: 0, unit: 'panes' });
        const column = columnItems.slice(i * rows, (i + 1) * rows);
        const lack = stripPlacementShortfall(column, slot, innerConfig);
        if (lack) refuse(id, 'split', lack);
      }
    }
  } else if (input.direction === 'grid') {
    const grid = gridConfig(input.cols, input.config);
    const cfg = mode === 'reconfigure' ? reconfiguredGridPatch(grid, retained) : grid;
    const options = { ...(isRecord(retained) ? retained : {}), ...cfg };
    const { cols, rows, cells } = resolveTiling(items, options as GridConfig, strict.size);
    if (cells.size !== items.length) {
      refuse(id, 'split', {
        axis: 'y',
        needed: items.length,
        available: cells.size,
        unit: 'panes',
      });
    }
    const cell = isRecord(options.cell) ? options.cell : {};
    const positive = (v: unknown): v is number =>
      typeof v === 'number' && Number.isFinite(v) && v > 0;
    short = gridShortfall(strict.size, cols, floors, spacingOf(options), {
      rows,
      spans: items.map((item) => cells.get(item.id)!),
      tracked: {
        x: listedTracks(options as GridConfig, 'cols') !== undefined,
        y: listedTracks(options as GridConfig, 'rows') !== undefined,
      },
      cell: {
        ...(positive(cell.w) ? { w: cell.w } : {}),
        ...(positive(cell.h) ? { h: cell.h } : {}),
      },
    });
    if (!short) {
      const layout = layoutGrid(items, strict.size, options as GridConfig, true);
      short = placementShortfall(items, layout, strict.size, 'y');
    }
  } else if (mode === 'flatten') {
    // New siblings share the original slot. The spacing between them belongs
    // to the existing parent strip, and the slot has no padding of its own.
    const parentId = node?.membership?.parentId as NodeId;
    const parentConfig = store.getNodeTruth(parentId)?.container?.config;
    const spacing = {
      gap: spacingOf(isRecord(parentConfig) ? parentConfig : undefined).gap,
      padding: 0,
    };
    const axis = input.direction;
    const visible = store
      .getChildrenTruth(parentId)
      .filter((child) => child.lifecycle.state === 'visible');
    const capacity = visible.length + input.newIds.length;
    const zoom = isRecord(parentConfig) ? parentConfig.zoom : undefined;
    if (visible.some((child) => child.id === zoom)) {
      refuse(id, 'split', { axis, needed: capacity, available: 1, unit: 'panes' });
    }
    assertStripCapacity(
      id,
      'split',
      isRecord(parentConfig) ? parentConfig : undefined,
      capacity,
      axis,
    );
    short = rowShortfall(strict.size, axis, floors, spacing);
    const key = axis === 'x' ? 'w' : 'h';
    const fixed = node ? fixedExtent(node, key) : undefined;
    const floor = floors[0]?.[key] ?? 0;
    if (!short && fixed !== undefined && fixed < floor) {
      short = { axis, needed: floor, available: fixed };
    }
    if (!short) {
      const parentItems = visible.flatMap((child) =>
        child.id === id ? items : [childToLayoutItem(store, child)],
      );
      // Share only the original slot, using the sizing mode of the full row.
      // Preferred sizes still describe the drawing geometry of turned panes.
      short = stripPlacementShortfall(
        items,
        strict.size,
        { ...(isRecord(parentConfig) ? parentConfig : {}), padding: 0 },
        sizedByHints(parentItems, axis),
      );
    }
  } else {
    const cfg = stripConfig(input.direction, input.config);
    const options = { ...(isRecord(retained) ? retained : {}), ...cfg };
    const axis = actualAxis(options);
    assertStripCapacity(id, 'split', options, floors.length, axis);
    if (mode === 'reconfigure') {
      const key = axis === 'x' ? 'w' : 'h';
      for (const [index, child] of existing.entries()) {
        const fixed = fixedExtent(child, key);
        const floor = floors[index]![key];
        if (fixed !== undefined && fixed < floor) {
          refuse(id, 'split', { axis, needed: floor, available: fixed });
        }
      }
    }
    short = rowShortfall(strict.size, axis, floors, spacingOf(options));
    short ??= stripPlacementShortfall(items, strict.size, options);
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

/** Throw when `splitInto` under `strict` would leave either pane below its floor
 *  in the slot `ontoId` holds. */
export function assertSplitIntoFits(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  axis: 'x' | 'y',
  edge: 'start' | 'end',
  config: Record<string, unknown> | undefined,
  strict: SplitStrict,
): void {
  assertStripCapacity(ontoId, 'splitInto', config, 2, axis);
  const ids = edge === 'start' ? [sourceId, ontoId] : [ontoId, sourceId];
  const panes = ids.map((id) => {
    const node = store.getNodeTruth(id)!;
    return proposedPane(store, node, checkedFloor(id, 'splitInto', node, strict.minSize), false);
  });
  let short = rowShortfall(
    strict.size,
    axis,
    panes.map((pane) => pane.hints.minSize),
    spacingOf(config),
  );
  short ??= stripPlacementShortfall(panes, strict.size, columnConfig(axis, config));
  if (short) refuse(ontoId, 'splitInto', short);
}

function preflightSplit(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const mode = validateSplit(store, id, input);
  assertSplitUnlocked(store, id, mode, input.force === true);
  if (input.strict) assertSplitFits(store, id, input, mode, input.strict);
  return mode;
}

export function splitNode(store: Store, id: NodeId, input: SplitInput): void {
  preflightSplit(store, id, input);

  store.transact(() => {
    // Begin listeners can change locks or layout constraints before any writes.
    const mode = preflightSplit(store, id, input);
    store.withLocksSuspended(() => {
      if (mode !== 'reconfigure') applyStrictFloor(store, id, input.strict);
      if (mode === 'flatten') {
        applyFlatten(store, id, input);
      } else if (mode === 'wrap') {
        applyWrap(store, id, input);
      } else {
        applyReconfigure(store, id, input);
      }
    });
  }, 'split');
}

function applyFlatten(store: Store, id: NodeId, input: SplitInput): void {
  const node = store.getNodeTruth(id);
  const parentId = node?.membership?.parentId;
  if (!parentId) {
    throw new InvariantViolationError(
      'split-invariant',
      `flatten requires membership on ${id}; resolveMode should have chosen wrap or reconfigure`,
      { id },
    );
  }
  const order = store.getContainerView(parentId)?.childOrder ?? [];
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
  const withNew = store.getContainerView(parentId)?.childOrder ?? [];
  const placed = placeRunRespectingPins(withNew, input.newIds, at + 1, (id) =>
    store.getPinnedIndex(id),
  );
  store.setChildOrder(parentId, placed);
  for (const newId of input.newIds) store.showNode(newId);
  trace(
    'store',
    `split: flatten ${id} → ${parentId}@${order.indexOf(id)} (${input.direction}, +${input.newIds.length})`,
  );
}

function applyWrap(store: Store, id: NodeId, input: SplitInput): void {
  const node = store.getNodeTruth(id);
  const parentId = node?.membership?.parentId;
  const groupId = input.direction === 'both' ? input.groupIds[0] : input.groupId;
  if (!parentId || !groupId) {
    throw new InvariantViolationError(
      'split-invariant',
      `wrap requires a parent and a groupId for ${id}; validateSplit should have caught this`,
      { id },
    );
  }

  const order = store.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(id);
  const placement = { ...(node?.membership?.placement ?? {}) };
  const pinned = store.getPinnedIndex(id);
  const selection = selectedSlot(store, parentId, id);
  delete placement.pinned;

  const outerConfig =
    input.direction === 'both'
      ? columnConfig('x', input.config)
      : input.direction === 'grid'
        ? gridConfig(input.cols, input.config)
        : stripConfig(input.direction, input.config);

  registerGroup(store, {
    id: groupId,
    parentId,
    strategyId: input.direction === 'grid' ? 'grid' : 'strip',
    config: outerConfig,
    placement,
  });
  store.showNode(groupId);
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
    );
  } else {
    moveIntoSplit(store, id, groupId);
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
  store[RESTORE_REPLACEMENT_SLOT](parentId, groupId, order, at, pinned);
  selectReplacement(store, parentId, groupId, selection);

  trace(
    'store',
    `split: wrap ${id} → ${groupId}@${at} (${input.direction}, ${input.newIds.length + 1} children)`,
  );
}

/** Capture both selectors before a departure can run stack fallback. */
function selectedSlot(store: Store, parentId: NodeId, id: NodeId): ('activeId' | 'zoom')[] {
  const parent = store.getNodeTruth(parentId)?.container;
  if (!isRecord(parent?.config)) return [];
  const selected: ('activeId' | 'zoom')[] = [];
  if (parent.strategyId === STACK_STRATEGY_ID && parent.config.activeId === id) {
    selected.push('activeId');
  }
  if (
    (parent.strategyId === 'strip' || parent.strategyId === STACK_STRATEGY_ID) &&
    parent.config.zoom === id
  ) {
    selected.push('zoom');
  }
  return selected;
}

function selectReplacement(
  store: Store,
  parentId: NodeId,
  newId: NodeId,
  selection: ReturnType<typeof selectedSlot>,
): void {
  if (selection.length > 0 && store.getNodeTruth(newId)?.membership?.parentId === parentId) {
    store.updateContainerConfig(parentId, Object.fromEntries(selection.map((key) => [key, newId])));
  }
}

function applyReconfigure(store: Store, id: NodeId, input: SplitInput): void {
  const hints = strictHints(input.strict);
  if (input.direction === 'both') {
    const config = columnConfig('x', input.config);
    becomeContainer(store, id, 'strip', config);
    let cursor = 0;
    for (const columnId of input.groupIds.slice(1)) {
      registerGroup(store, {
        id: columnId,
        parentId: id,
        strategyId: 'strip',
        config: columnConfig('y', input.config),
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
          store.getNodeTruth(id)?.container?.config,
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
  const group = store.getNodeTruth(groupId);
  if (!group) {
    throw new NodeNotFoundError(groupId);
  }
  if (!group.container) throw new CapabilityMissingError(groupId, 'container', 'unsplit');
  if (!group.membership) throw new CapabilityMissingError(groupId, 'membership', 'unsplit');

  const parentId = group.membership.parentId;
  assertUnsplitUnlocked(store, groupId, parentId, opts?.force === true);

  const children = [...group.container.childOrder];
  const order = store.getContainerView(parentId)?.childOrder ?? [];
  const at = order.indexOf(groupId);
  const groupPlacement = { ...group.membership.placement };
  const groupPinnedIndex = store.getPinnedIndex(groupId);
  const selection = selectedSlot(store, parentId, groupId);
  return { group, parentId, children, order, at, groupPlacement, groupPinnedIndex, selection };
}

/** Dissolve `groupId` into its parent, keeping the slot for a sole surviving child. */
export function unsplitNode(c: StoreCore, groupId: NodeId, opts?: MutateOptions): void {
  const store = c.store;
  assertStructuralChange(c, 'unsplit');
  const initial = planUnsplit(store, groupId, opts);
  const perform = () => {
    const plan = planUnsplit(store, groupId, opts);
    const { group, parentId, children, order, at, groupPlacement, groupPinnedIndex, selection } =
      plan;
    if (group.lifecycle !== initial.group.lifecycle || parentId !== initial.parentId) {
      throw new InvariantViolationError(
        'unsplit-target-moved',
        `unsplit: ${groupId} changed before it could be dissolved`,
        { groupId },
      );
    }
    store.withLocksSuspended(() => {
      // One batch, so the group settles once, emptied: moved a child at a time,
      // an autoUnsplit group dissolves itself after the first.
      store.moveNodes(children, parentId, at);
      // Free the wrapper's pin before the survivor claims the same slot.
      // An emptied autoPrune group has already been removed by the move.
      if (store.getNodeTruth(groupId)) store.unregisterNode(groupId);
      else trace('store', `unsplit: ${groupId} pruned when emptied`);
      // Removing an inner group can coalesce the parent, whose outer slot
      // already superseded the vanished inner slot.
      if (
        children.length === 1 &&
        children[0] !== undefined &&
        store.getNodeTruth(children[0])?.membership?.parentId === parentId
      ) {
        const childId = children[0];
        const { pinned: _pinned, ...rest } = groupPlacement;
        store[RESTORE_REPLACEMENT_SLOT](parentId, childId, order, at, groupPinnedIndex);
        store.patchPlacement(childId, {
          size: undefined,
          share: undefined,
          span: undefined,
          page: undefined,
          ...rest,
        });
        selectReplacement(store, parentId, childId, selection);
      }
    });
    trace('store', `unsplit: ${groupId} → ${parentId}@${at} (${children.length} children)`);
  };
  store.transact(() => runStructuralChange(c, 'unsplit', perform), 'unsplit');
}
