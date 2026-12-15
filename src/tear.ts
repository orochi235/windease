import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from './errors.js';
import { nodeToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Size } from './layout-types.js';
import type { NodeId } from './node.js';
import type { MutateOptions, Store } from './store/index.js';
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
  const items =
    seed?.items ??
    store
      .getChildren(parentId)
      .filter((c) => c.lifecycle.state === 'visible')
      .map(nodeToLayoutItem);
  const options =
    seed?.options ??
    ((store.getNodeTruth(parentId)?.container?.config ?? {}) as Record<string, unknown>);
  return strategy.initialState(items, options);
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

/** Placement key `floatNode` stashes the `preferredSize` it replaced under, so
 *  `dockNode` can give it back. */
const SIZE_RECORD_KEY = 'sizeRecord';

interface SizeRecord {
  wrote: Size;
  prior: Size | null;
  priorPlacementSize?: unknown;
}

/** Where a floated child goes and how big it is. */
export interface FloatInput {
  /** Top-left corner, relative to the container. */
  at: { x: number; y: number };
  /** Written to `hints.preferredSize`, which both floating and desktop read. */
  size?: Size;
  container?: Size;
  items?: LayoutItem[];
  /** The previous parent's strategy, so a transfer releases its old state. */
  from?: AnyStrategy;
}

/** Compute the source's next state before any part of the move is visible. */
function sourceRelease(
  store: Store,
  id: NodeId,
  source: NodeId | undefined,
  destination: NodeId,
  strategy: AnyStrategy | undefined,
  opts: MutateOptions | undefined,
): { id: NodeId; state: unknown } | undefined {
  if (!source || source === destination || !strategy?.float?.release) return undefined;
  if (opts?.force !== true && store.isLocked(source, 'arrange')) return undefined;
  const state = containerStateFor(store, source, strategy);
  const next = strategy.float.release({ id, state });
  return next === state ? undefined : { id: source, state: next };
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
    if (id === parentId || store.getAncestors(parentId).some((a) => a.id === id)) {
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
    return { node, parent, sourceId, source: store.getNodeTruth(sourceId) };
  };
  const prepare = (sourceId: NodeId) => {
    const placement = floatPlacementFor(store, strategy, id, parentId, input);
    store.assertPlacementPatch(id, placement.patch, opts);
    const release = sourceRelease(store, id, sourceId, parentId, input.from, opts);
    return { ...placement, release };
  };
  const before = validate();
  const planned = prepare(before.sourceId);

  store.transact(() => {
    // Synchronous transaction.begin listeners may affect the move before its first write.
    const current = validate();
    const { patch, state, release } =
      current.node === before.node &&
      current.parent === before.parent &&
      current.source === before.source
        ? planned
        : prepare(current.sourceId);
    store.assertPlacementPatch(id, patch, opts);
    if (input.size) store.setHints(id, { preferredSize: input.size });
    store.patchPlacement(id, patch, opts);
    if (state !== undefined) store.setContainerState(parentId, state, opts);
    store.moveNode(id, parentId, undefined, opts);
    // An auto-pruned source has no state left to update.
    if (release && store.getNodeTruth(release.id))
      store.setContainerState(release.id, release.state, opts);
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
  const options = (store.getNodeTruth(parentId)?.container?.config ?? {}) as Record<
    string,
    unknown
  >;
  const state = containerStateFor(store, parentId, strategy);
  const node = store.getNodeTruth(id);
  const items =
    input.items ??
    store
      .getChildren(parentId)
      .filter((child) => child.id !== id && child.lifecycle.state === 'visible')
      .map(nodeToLayoutItem);
  const placed = strategy.float?.place({
    id,
    at: input.at,
    state,
    options,
    items,
    ...(node?.membership?.parentId === parentId ? { incumbent: nodeToLayoutItem(node) } : {}),
    ...(input.container ? { container: input.container } : {}),
  });

  if (!placed) return { patch: {} };
  const placement = node?.membership?.placement ?? {};
  const current = node?.hints?.preferredSize;
  const oldRecord = placement[SIZE_RECORD_KEY] as SizeRecord | undefined;
  const prior =
    oldRecord && sameSize(current, oldRecord.wrote) ? oldRecord.prior : (current ?? null);
  const priorPlacementSize = oldRecord?.priorPlacementSize ?? placement.size;
  const record: SizeRecord | undefined = input.size
    ? {
        wrote: input.size,
        prior,
        ...(priorPlacementSize !== undefined ? { priorPlacementSize } : {}),
      }
    : undefined;
  const patch = record
    ? {
        ...placed.placement,
        ...('size' in placed.placement || 'size' in placement ? { size: undefined } : {}),
        [SIZE_RECORD_KEY]: record,
      }
    : placed.placement;
  return { patch, state: placed.state };
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): { patch: Record<string, unknown>; record: SizeRecord | undefined } {
  const hook = from?.float;
  const placement = store.getNodeTruth(id)?.membership?.placement ?? {};
  const patch: Record<string, unknown> = {};
  for (const key of hook?.keys ?? []) if (key in placement) patch[key] = undefined;
  const record = hook ? (placement[SIZE_RECORD_KEY] as SizeRecord | undefined) : undefined;
  if (record) {
    patch[SIZE_RECORD_KEY] = undefined;
    if (record.priorPlacementSize !== undefined) patch.size = record.priorPlacementSize;
  }
  return { patch, record };
}

/** Preferred size a dock actually gives back, if it still owns that size. */
export function dockPreferredSize(
  store: Store,
  id: NodeId,
  record: SizeRecord | undefined,
): Size | null | undefined {
  return record && sameSize(store.getNodeTruth(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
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
  const finish = prepareDock(store, id, stackId, input.from, opts);
  store.transact(() => {
    store.moveNode(id, stackId, input.at, opts);
    finish();
  }, 'dockNode');
  trace('store', `dock: ${id} → ${stackId}@${input.at ?? 'append'}`);
}

/** Validate a dock's placement cleanup before moving the pane. The returned
 *  function applies the cleanup after the move in the same transaction. */
export function prepareDock(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  from: AnyStrategy | undefined,
  opts?: MutateOptions,
): () => void {
  const hook = from?.float;
  const { patch: clear, record } = dockPlacementFor(store, id, from);
  const fromId = store.getNodeTruth(id)?.membership?.parentId;
  const hasCleanup = Object.keys(clear).length > 0;
  if (hasCleanup) store.assertPlacementPatch(id, clear, opts);
  const fromBefore = fromId === undefined ? undefined : store.getContainerState(fromId);
  const release = sourceRelease(store, id, fromId, stackId, from, opts);
  return () => {
    if (hasCleanup) store.patchPlacement(id, clear, opts);
    const preferredSize = dockPreferredSize(store, id, record);
    if (preferredSize !== undefined)
      store.setHints(id, { preferredSize: preferredSize ?? undefined });

    // A mounted host may already have released the child during the move:
    // then release what remains rather than overwrite it with the earlier answer.
    // An auto-pruned source has no state left to update.
    if (release && store.getNodeTruth(release.id)) {
      const remaining = store.getContainerState(release.id);
      if (remaining === fromBefore) {
        store.setContainerState(release.id, release.state, opts);
      } else if (remaining !== undefined && hook?.release) {
        const next = hook.release({ id, state: remaining });
        if (next !== remaining) store.setContainerState(release.id, next, opts);
      }
    }
  };
}

function sameSize(a: unknown, b: Size): boolean {
  const s = a as Size | undefined;
  return s !== undefined && s.w === b.w && s.h === b.h;
}
