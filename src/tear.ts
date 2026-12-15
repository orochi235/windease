import { resolveLiveCollapse } from './collapse.js';
import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from './errors.js';
import {
  FLOAT_SIZE_RECORD,
  type FloatSizeRecord,
  PRIVATE_FLOAT_SIZE_RECORD,
  readFloatSizeRecord,
} from './layout/float-size-record.js';
import { nodeToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Size } from './layout-types.js';
import type { Node, NodeHints, NodeId } from './node.js';
import type { MutateOptions, Store } from './store/index.js';
import { APPLY_DOCK_METADATA } from './store/options.js';
import { ASSERT_STRUCTURAL_CHANGE } from './store-structure.js';
import { trace } from './trace.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;

/** A container's strategy state as its layout would see it: persisted, or seeded. */
export function containerStateFor(
  store: Store,
  parentId: NodeId,
  strategy: AnyStrategy,
  seed?: { items: LayoutItem[]; options: Record<string, unknown> },
): unknown {
  const persisted = store.getContainerState(parentId);
  if (persisted !== undefined || !strategy.initialState) return persisted;
  const items = seed?.items ?? projectFloatItems(store, store.getChildrenTruth(parentId));
  const options =
    seed?.options ??
    ((store.getNodeTruth(parentId)?.container?.config ?? {}) as Record<string, unknown>);
  return strategy.initialState(items, options);
}

function projectFloatItems(
  store: Store,
  children: readonly Node[],
  naturalSizeOf?: (id: NodeId) => Size | undefined,
): LayoutItem[] {
  return children
    .filter((child) => child.lifecycle.state === 'visible')
    .map((child) => {
      const item = nodeToLayoutItem(child);
      const collapse = resolveLiveCollapse({ store, id: child.id });
      if (collapse) item.collapse = collapse;
      const natural = child.hints?.sizing ? naturalSizeOf?.(child.id) : undefined;
      if (natural) item.natural = { ...natural };
      return item;
    });
}

/**
 * The nearest container above `id` whose strategy floats children, or null.
 * `id` itself is not considered.
 */
export function floatAncestor(
  store: Store,
  getStrategy: (strategyId: string) => AnyStrategy | undefined,
  id: NodeId,
): NodeId | null {
  let cursor = store.getNodeTruth(id)?.membership?.parentId;
  while (cursor !== undefined) {
    const node = store.getNodeTruth(cursor);
    const strategyId = node?.container?.strategyId;
    if (strategyId && getStrategy(strategyId)?.float) return cursor;
    cursor = node?.membership?.parentId;
  }
  return null;
}

/** Where a floated child goes and how big it is. */
export interface FloatInput {
  /** Top-left corner, relative to the container. */
  at: { x: number; y: number };
  /** Written to `hints.preferredSize`, which both floating and desktop read. */
  size?: Size;
  container?: Size;
  items?: LayoutItem[];
  /** @internal Use current host measurements when projecting the destination's children. */
  naturalSizeOf?: (id: NodeId) => Size | undefined;
  /** The previous parent's strategy, so a transfer releases its old state. */
  from?: AnyStrategy;
}

/** Prepare release before mutating and apply it to whatever source state survives the move. */
function prepareRelease(
  store: Store,
  id: NodeId,
  source: NodeId | undefined,
  destination: NodeId,
  strategy: AnyStrategy | undefined,
  opts: MutateOptions | undefined,
): (() => void) | undefined {
  const release = strategy?.float?.release;
  if (!source || source === destination || !strategy || !release) return undefined;
  if (opts?.force !== true && store.isLocked(source, 'arrange')) return undefined;
  const sourceNode = store.getNodeTruth(source);
  const strategyId = sourceNode?.container?.strategyId;
  const before = store.getContainerState(source);
  const state = containerStateFor(store, source, strategy);
  const released = release({ id, state });
  return () => {
    const live = store.getNodeTruth(source);
    if (
      !live ||
      live.lifecycle !== sourceNode?.lifecycle ||
      live.container?.strategyId !== strategyId
    )
      return;
    if (opts?.force !== true && store.isLocked(source, 'arrange')) return;
    const remaining = store.getContainerState(source);
    const next =
      remaining === before
        ? released === state
          ? before
          : released
        : remaining === undefined
          ? undefined
          : release({ id, state: remaining });
    if (next !== remaining) store.setContainerState(source, next, opts);
  };
}

/**
 * Move `id` into `parentId` as a floating child with its top-left corner at
 * `at`. `strategy` is `parentId`'s, and must carry a `float` hook: that hook
 * decides where the position lives (placement `x`/`y` for desktop, container
 * state for floating).
 *
 * Validates before it mutates, then runs as one transaction, so a history
 * bracketed on `transaction.begin` / `end` records one undo step.
 */
export function floatNode(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  opts?: MutateOptions,
): void {
  const validate = () => {
    store[ASSERT_STRUCTURAL_CHANGE]('floatNode');
    const node = store.getNodeTruth(id);
    if (!node?.membership) throw new CapabilityMissingError(id, 'membership', 'floatNode');
    const parent = store.getNodeTruth(parentId);
    if (!parent?.container) throw new CapabilityMissingError(parentId, 'container', 'floatNode');
    if (!strategy.float) {
      throw new InvariantViolationError(
        'strategy-cannot-float',
        `strategy ${strategy.name} of ${parentId} does not float children`,
        { id, parentId },
      );
    }
    if (id === parentId || store.getAncestorsTruth(parentId).some((a) => a.id === id)) {
      throw new CycleError(id, parentId);
    }
    const sourceId = node.membership.parentId;
    if (opts?.force !== true) {
      const guards: [NodeId, 'move' | 'accept' | 'dragOut' | 'arrange'][] = [
        [id, 'move'],
        [parentId, 'accept'],
        [parentId, 'arrange'],
        [sourceId, 'dragOut'],
      ];
      for (const [gid, axis] of guards) {
        if (store.isLocked(gid, axis)) throw new LockedError(gid, axis, 'floatNode');
      }
    }
    const children = store.getChildrenTruth(parentId);
    const projected = projectFloatItems(store, children, input.naturalSizeOf);
    return { node, parent, sourceId, source: store.getNodeTruth(sourceId), children, projected };
  };
  const prepare = (context: ReturnType<typeof validate>) => {
    const placement = evaluateFloatPlacement(
      store,
      strategy,
      id,
      parentId,
      input,
      context.projected,
    );
    store.assertPlacementPatch(id, placement.patch, opts);
    const release = prepareRelease(store, id, context.sourceId, parentId, input.from, opts);
    return { ...placement, release };
  };
  const before = validate();
  const planned = prepare(before);

  store.transact(() => {
    // Synchronous transaction.begin listeners may affect the move before its first write.
    const current = validate();
    if (
      current.parent.lifecycle !== before.parent.lifecycle ||
      current.parent.container?.strategyId !== before.parent.container?.strategyId
    ) {
      throw new InvariantViolationError(
        'float-target-changed',
        `floatNode: destination ${parentId} changed before placement`,
        { parentId, id },
      );
    }
    if (
      input.from?.float &&
      (current.sourceId !== before.sourceId ||
        current.source?.lifecycle !== before.source?.lifecycle ||
        current.source?.container?.strategyId !== before.source?.container?.strategyId)
    ) {
      throw new InvariantViolationError(
        'float-source-changed',
        `floatNode: source container of ${id} changed before placement`,
        { id, sourceId: before.sourceId },
      );
    }
    const { patch, state, release } =
      current.node === before.node &&
      current.parent === before.parent &&
      current.source === before.source &&
      current.children.length === before.children.length &&
      current.children.every((child, index) => child === before.children[index]) &&
      current.projected.every((item, index) => {
        const previous = before.projected[index];
        return (
          item.collapse?.extent === previous?.collapse?.extent &&
          item.natural?.w === previous?.natural?.w &&
          item.natural?.h === previous?.natural?.h
        );
      })
        ? planned
        : prepare(current);
    store.assertPlacementPatch(id, patch, opts);
    if (input.size) store.setHints(id, { preferredSize: input.size });
    if (state !== undefined) store.setContainerState(parentId, state, opts);
    store.moveNode(id, parentId, undefined, { ...opts, arrivalPlacement: patch });
    release?.();
  }, 'floatNode');
  trace(
    'store',
    `float: ${id} → ${parentId} at (${input.at.x}, ${input.at.y})${input.size ? ` ${input.size.w}x${input.size.h}` : ''}`,
  );
}

/** The placement and state the floating hook would write, without mutation. */
export function floatPlacementFor(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
): { patch: Record<string, unknown>; state?: unknown } {
  const projected = projectFloatItems(store, store.getChildrenTruth(parentId), input.naturalSizeOf);
  return evaluateFloatPlacement(store, strategy, id, parentId, input, projected);
}

function evaluateFloatPlacement(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  projected: LayoutItem[],
): { patch: Record<string, unknown>; state?: unknown } {
  const options = (store.getNodeTruth(parentId)?.container?.config ?? {}) as Record<
    string,
    unknown
  >;
  const node = store.getNodeTruth(id);
  const incumbent = projected.find((item) => item.id === id);
  const items = input.items ?? projected.filter((item) => item !== incumbent);
  const state = containerStateFor(store, parentId, strategy, {
    items: input.items ?? projected,
    options,
  });
  const placed = strategy.float?.place({
    id,
    at: input.at,
    state,
    options,
    items,
    ...(node?.membership?.parentId === parentId
      ? { incumbent: incumbent ?? nodeToLayoutItem(node) }
      : {}),
    ...(input.container ? { container: input.container } : {}),
  });

  if (!placed) return { patch: {} };
  const placement = node?.membership?.placement ?? {};
  const current = node?.hints?.preferredSize;
  const saved = readFloatSizeRecord(placement);
  const oldRecord = saved?.record;
  const prior =
    oldRecord && sameSize(current, oldRecord.wrote) ? oldRecord.prior : (current ?? null);
  const priorPlacementSize = placement.size ?? oldRecord?.priorPlacementSize;
  const record: FloatSizeRecord | undefined = input.size
    ? {
        wrote: input.size,
        prior,
        ...(priorPlacementSize !== undefined ? { priorPlacementSize } : {}),
      }
    : undefined;
  const recordKey =
    saved?.key ??
    (Object.hasOwn(placement, FLOAT_SIZE_RECORD) ||
    Object.hasOwn(placed.placement, FLOAT_SIZE_RECORD)
      ? PRIVATE_FLOAT_SIZE_RECORD
      : FLOAT_SIZE_RECORD);
  if (
    record &&
    !saved &&
    (Object.hasOwn(placement, recordKey) || Object.hasOwn(placed.placement, recordKey))
  ) {
    throw new InvariantViolationError(
      'float-size-record-reserved',
      `floatNode: placement field ${recordKey} is reserved for floating size metadata`,
      { id, key: recordKey },
    );
  }
  const oldFloatKeys =
    node?.membership?.parentId !== parentId ? (input.from?.float?.keys ?? []) : [];
  const sourceCleanup = Object.fromEntries(
    oldFloatKeys
      .filter((key) => Object.hasOwn(placement, key) && !Object.hasOwn(placed.placement, key))
      .map((key) => [key, undefined]),
  );
  const patch = record
    ? {
        ...sourceCleanup,
        ...placed.placement,
        ...('size' in placed.placement || 'size' in placement ? { size: undefined } : {}),
        [recordKey]: record,
      }
    : { ...sourceCleanup, ...placed.placement };
  return { patch, state: placed.state };
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): { patch: Record<string, unknown>; record: FloatSizeRecord | undefined } {
  const hook = from?.float;
  const placement = store.getNodeTruth(id)?.membership?.placement ?? {};
  const patch: Record<string, unknown> = {};
  const saved = hook ? readFloatSizeRecord(placement) : undefined;
  for (const key of hook?.keys ?? []) {
    // A sized tear cleared the former placement size. Any current size was
    // written later and comes along when docking.
    if (key in placement && !(key === 'size' && saved && placement.size !== undefined)) {
      patch[key] = undefined;
    }
  }
  if (saved) {
    patch[saved.key] = undefined;
    if (placement.size === undefined && saved.record.priorPlacementSize !== undefined) {
      patch.size = saved.record.priorPlacementSize;
    }
  }
  return { patch, record: saved?.record };
}

/** Preferred size a dock actually gives back, if it still owns that size. */
export function dockPreferredSize(
  store: Store,
  id: NodeId,
  record: FloatSizeRecord | undefined,
): Size | null | undefined {
  return record && sameSize(store.getNodeTruth(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
}

/** The source hints a wrapper should inherit when the source docks inside it. */
export function dockedWrapperHints(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): NodeHints | undefined {
  const hints = store.getNodeTruth(id)?.hints;
  if (!from?.float) return hints;
  const { record } = dockPlacementFor(store, id, from);
  const restored = dockPreferredSize(store, id, record);
  if (restored === undefined) return hints;
  const { preferredSize: _floated, ...rest } = hints ?? {};
  return restored === null ? rest : { ...rest, preferredSize: restored };
}

/**
 * Move a floating child into a stack as a tab, clearing the placement keys its
 * current parent's `float` hook wrote and dropping it from that parent's state.
 * A `preferredSize` that `floatNode` replaced is given back, unless something
 * has changed it since. `from` is that parent's strategy; absent, nothing is
 * cleared and this is a plain `moveNode`.
 */
export function dockNode(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  input: { at?: number; from?: AnyStrategy } = {},
  opts?: MutateOptions,
): void {
  const dock = prepareDock(store, id, stackId, input.from, opts);
  store.transact(() => {
    dock.recheck();
    const move = { ...opts, [APPLY_DOCK_METADATA]: dock.applyMetadata };
    store.moveNode(id, stackId, input.at, move);
    dock.release();
  }, 'dockNode');
  trace('store', `dock: ${id} → ${stackId}@${input.at ?? 'append'}`);
}

/** Validate the dock metadata before moving and release the source after departure. */
export function prepareDock(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  from: AnyStrategy | undefined,
  opts?: MutateOptions,
): {
  recheck: (destination?: NodeId) => void;
  applyMetadata: (moved: NodeId) => void;
  release: () => void;
} {
  const source = store.getNodeTruth(id);
  const sourceParent = source?.membership?.parentId;
  const parent = sourceParent === undefined ? undefined : store.getNodeTruth(sourceParent);
  const prepare = (destination: NodeId) => {
    const { patch, record } = dockPlacementFor(store, id, from);
    if (Object.keys(patch).length > 0) store.assertPlacementPatch(id, patch, opts);
    return {
      patch,
      record,
      release: prepareRelease(store, id, sourceParent, destination, from, opts),
    };
  };
  let plan = prepare(stackId);
  return {
    recheck(destination = stackId) {
      const live = store.getNodeTruth(id);
      if (
        from &&
        (live?.lifecycle !== source?.lifecycle || live?.membership?.parentId !== sourceParent)
      ) {
        throw new InvariantViolationError(
          'dock-source-moved',
          `dock: source ${id} changed parents`,
          { id },
        );
      }
      const liveParent = sourceParent === undefined ? undefined : store.getNodeTruth(sourceParent);
      if (
        from?.float &&
        (liveParent?.lifecycle !== parent?.lifecycle ||
          liveParent?.container?.strategyId !== parent?.container?.strategyId)
      ) {
        throw new InvariantViolationError(
          'dock-source-strategy-changed',
          `dock: strategy of source container ${sourceParent} changed before docking`,
          { id, sourceParent },
        );
      }
      if (destination !== stackId || live !== source || liveParent !== parent) {
        plan = prepare(destination);
      } else if (Object.keys(plan.patch).length > 0)
        store.assertPlacementPatch(id, plan.patch, opts);
    },
    applyMetadata(moved) {
      if (moved !== id) return;
      if (Object.keys(plan.patch).length > 0) {
        store.patchPlacement(id, plan.patch, { ...opts, force: true });
      }
      const preferredSize = dockPreferredSize(store, id, plan.record);
      if (preferredSize !== undefined) {
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
      }
    },
    release: () => plan.release?.(),
  };
}

function sameSize(a: unknown, b: Size): boolean {
  const s = a as Size | undefined;
  return s !== undefined && s.w === b.w && s.h === b.h;
}
