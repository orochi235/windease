import { createNode } from './constructors.js';
import {
  CapabilityMissingError,
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
  NoSpaceError,
} from './errors.js';
import { gridTiling } from './layout/grid/index.js';
import type { Size } from './layout-types.js';
import type { NodeHints, NodeId } from './node.js';
import { placeRunRespectingPins } from './pinning.js';
import { isRecord } from './same-config.js';
import {
  columnsShortfall,
  gridShortfall,
  rowShortfall,
  type SplitShortfall,
  type SplitSpacing,
} from './split-fit.js';
import type { SplitInput, SplitStrict } from './split-types.js';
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
    store.setStrategy(id, strategyId);
    store.updateContainerConfig(id, config);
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
        store.moveNode(id, columnId, 0);
        store.patchPlacement(id, { size: undefined, share: undefined, span: undefined });
        store.unpin(id);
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
      ? store.getChildren(id).filter((child) => child.lifecycle.state === 'visible')
      : node
        ? [node]
        : [];
  const floors = [
    ...existing.map((child) =>
      floorOf(child.hints?.minSize, mode === 'reconfigure' ? undefined : strict.minSize),
    ),
    ...input.newIds.map(() => newFloor),
  ];
  let short: SplitShortfall | null;
  if (input.direction === 'both') {
    const [cols, rows] = input.into;
    const columnFloors = mode === 'reconfigure' ? input.newIds.map(() => newFloor) : floors;
    const columns = Array.from({ length: cols }, (_, c) =>
      columnFloors.slice(c * rows, (c + 1) * rows),
    );
    short = columnsShortfall(strict.size, columns, spacingOf(extra));
    if (!short && mode === 'reconfigure' && existing.length > 0) {
      const widest =
        Math.max(0, ...columns.flat().map((floor) => floor.w)) + 2 * spacingOf(extra).padding;
      const tallest =
        Math.max(
          0,
          ...columns.map(
            (column) =>
              column.reduce((sum, floor) => sum + floor.h, 0) +
              spacingOf(extra).gap * Math.max(0, column.length - 1),
          ),
        ) +
        2 * spacingOf(extra).padding;
      short = rowShortfall(
        strict.size,
        'x',
        [
          ...existing.map((child) => floorOf(child.hints?.minSize)),
          ...columns.map(() => ({ w: widest, h: tallest })),
        ],
        spacingOf(extra),
      );
    }
  } else if (input.direction === 'grid') {
    const cfg = gridConfig(input.cols, input.config);
    const options = { ...(isRecord(retained) ? retained : {}), ...cfg };
    const items = [
      ...existing.map((child) => ({
        id: child.id,
        ...(mode === 'reconfigure' && child.membership
          ? { placement: child.membership.placement }
          : {}),
      })),
      ...input.newIds.map((id) => ({ id })),
    ];
    const { cols, rows } = gridTiling(items, options, strict.size);
    const cell = isRecord(options.cell) ? options.cell : {};
    const positive = (v: unknown): v is number =>
      typeof v === 'number' && Number.isFinite(v) && v > 0;
    short = gridShortfall(strict.size, cols, floors, spacingOf(options), {
      rows,
      cell: {
        ...(positive(cell.w) ? { w: cell.w } : {}),
        ...(positive(cell.h) ? { h: cell.h } : {}),
      },
    });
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
    short = rowShortfall(strict.size, axis, floors, spacing);
    const key = axis === 'x' ? 'w' : 'h';
    const size = node?.membership?.placement.size;
    const fixed = isRecord(size) ? size[key] : undefined;
    const floor = floors[0]?.[key] ?? 0;
    if (
      !short &&
      typeof fixed === 'number' &&
      Number.isFinite(fixed) &&
      fixed >= 0 &&
      fixed < floor
    ) {
      short = { axis, needed: floor, available: fixed };
    }
  } else {
    const cfg = stripConfig(input.direction, input.config);
    const options = { ...(isRecord(retained) ? retained : {}), ...cfg };
    short = rowShortfall(strict.size, actualAxis(options), floors, spacingOf(options));
  }
  if (short) refuse(id, 'split', short);
}

function refuse(id: NodeId, operation: string, short: SplitShortfall): never {
  trace(
    'store',
    `${operation}: ${id} refused, needs ${short.needed}px on ${short.axis}, has ${short.available}`,
  );
  throw new NoSpaceError(id, operation, short.axis, short.needed, short.available);
}

/** Throw when `splitInto` under `strict` would leave either pane below its floor
 *  in the slot `ontoId` holds. */
export function assertSplitIntoFits(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  axis: 'x' | 'y',
  config: Record<string, unknown> | undefined,
  strict: SplitStrict,
): void {
  const floor = (nid: NodeId) => floorOf(store.getNodeTruth(nid)?.hints?.minSize, strict.minSize);
  const short = rowShortfall(
    strict.size,
    axis,
    [floor(sourceId), floor(ontoId)],
    spacingOf(config),
  );
  if (short) refuse(ontoId, 'splitInto', short);
}

export function splitNode(store: Store, id: NodeId, input: SplitInput): void {
  const mode = validateSplit(store, id, input);
  assertSplitUnlocked(store, id, mode, input.force === true);
  if (input.strict) assertSplitFits(store, id, input, mode, input.strict);

  store.transact(() => {
    store.withLocksSuspended(() => {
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
    store.moveNode(id, groupId, 0);
    store.patchPlacement(id, { size: undefined, share: undefined, span: undefined });
    store.unpin(id);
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
  replaceActiveTab(store, parentId, id, groupId);

  trace(
    'store',
    `split: wrap ${id} → ${groupId}@${at} (${input.direction}, ${input.newIds.length + 1} children)`,
  );
}

function replaceActiveTab(store: Store, parentId: NodeId, oldId: NodeId, newId: NodeId): void {
  const parent = store.getNodeTruth(parentId)?.container;
  const config = parent?.config;
  if (
    parent?.strategyId === STACK_STRATEGY_ID &&
    isRecord(config) &&
    config.activeId === oldId &&
    store.getNodeTruth(newId)?.membership?.parentId === parentId
  ) {
    store.updateContainerConfig(parentId, { activeId: newId });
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
      ? gridConfig(input.cols, input.config)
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

/** Dissolve `groupId` into its parent: its children move up to the group's
 *  index in order, then the group is unregistered. A sole surviving child
 *  inherits the group's placement (the slot it now occupies); with several
 *  children there is no single right owner, so the group's placement is dropped. */
export function unsplitNode(store: Store, groupId: NodeId, opts?: MutateOptions): void {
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

  store.transact(() => {
    store.withLocksSuspended(() => {
      // One batch, so the group settles once, emptied: moved a child at a time,
      // an autoUnsplit group dissolves itself after the first.
      store.moveNodes(children, parentId, at);
      // Free the wrapper's pin before the survivor claims the same slot.
      // An emptied autoPrune group has already been removed by the move.
      if (store.getNodeTruth(groupId)) store.unregisterNode(groupId);
      else trace('store', `unsplit: ${groupId} pruned when emptied`);
      if (children.length === 1 && children[0] !== undefined) {
        const childId = children[0];
        const { pinned: _pinned, ...rest } = groupPlacement;
        store[RESTORE_REPLACEMENT_SLOT](parentId, childId, order, at, groupPinnedIndex);
        store.patchPlacement(childId, {
          size: undefined,
          share: undefined,
          span: undefined,
          ...rest,
        });
        replaceActiveTab(store, parentId, groupId, childId);
      }
    });
  }, 'unsplit');

  trace('store', `unsplit: ${groupId} → ${parentId}@${at} (${children.length} children)`);
}
