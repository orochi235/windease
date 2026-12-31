import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from '../errors.js';
import { noteHeadlessStrategy } from '../focus/strategy-visibility.js';
import {
  claimStrategySize,
  floatSizeRecordFor,
  freeRecordKey,
  paneFixedSize,
  readFloatSizeRecord,
} from '../layout/float-size-record.js';
import { type LayoutContext, layoutItem, layoutRow } from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { assertUnlocked, backingStore, coreOf } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { captureContainerStrategy } from '../store/installation.js';
import { DEPARTED, PLACE_ARRIVAL, type WrapperMoveOptions } from '../store/options.js';
import { readTrialSize } from '../store/trial.js';
import { writeIdentity } from '../store/write.js';
import { trace } from '../trace.js';
import { departureInto, prepareRelease, recordFloatVisit } from './departure.js';
import {
  containerStateFor,
  floatLayoutContext,
  floatViewport,
  holdMeasured,
  lastFloat,
  measuredSize,
} from './hosts.js';
import { floatWrittenKeys, ownedFloatSource, withoutZoom } from './metadata.js';
import type { AnyStrategy, DragFloatInput, FloatInput, Measure } from './types.js';

/**
 * Move `id` into `parentId` as a floating child with its top-left corner at
 * `at`. `strategy` is `parentId`'s, and must carry a `float` hook: that hook
 * decides where the position lives (placement `x`/`y` for desktop, container
 * state for floating).
 *
 * Runs as one transaction, so a history bracketed on `transaction.begin` /
 * `end` records one undo step, and a refusal takes all of it back. The hook
 * runs once, after what `id` left behind has been pruned or unsplit. A move
 * that would dissolve `parentId` that way throws, and nothing changes.
 */
export function floatNode(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  opts?: MutateOptions,
): void {
  floatNodeWithDrag(store, strategy, id, parentId, input, opts);
}

export function floatNodeWithDrag(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: DragFloatInput,
  opts?: MutateOptions,
): void {
  store = backingStore(store);
  const node = store.truth.getNode(id);
  if (!node?.membership) throw new CapabilityMissingError(id, 'membership', 'floatNode');
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) throw new CapabilityMissingError(parentId, 'container', 'floatNode');
  if (!strategy.float) {
    throw new InvariantViolationError(
      'strategy-cannot-float',
      `strategy ${strategy.name} of ${parentId} does not float children`,
      { id, parentId },
    );
  }
  if (id === parentId || store.truth.getAncestors(parentId).some((a) => a.id === id)) {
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
      if (store.truth.isLocked(gid, axis)) throw new LockedError(gid, axis, 'floatNode');
    }
  }
  const promoted =
    sourceId === parentId ? undefined : departureInto(store, id, parentId, 'floatNode');
  // Both are measured where they were, which the move may prune.
  const group = promoted?.group.id;
  const sizeIn = holdMeasured(
    store,
    [
      { parent: sourceId, id },
      ...(promoted ? [{ parent: promoted.group.id, id: promoted.survivor.id }] : []),
    ],
    // The caller's reader may already answer for its own drag, which another drag must not.
    (container, child) =>
      input.naturalSizeOf?.(container, child) ?? measuredSize(store, container, child),
  );
  const measured: Measure = (child) => sizeIn(sourceId, child);
  const promotedSize: Measure | undefined =
    group === undefined ? undefined : (child) => sizeIn(group, child);
  const from = sourceId === parentId ? undefined : ownedFloatSource(store, id, input.from);
  const release = prepareRelease(store, id, sourceId, parentId, input.from, opts);
  const isCurrent = captureContainerStrategy(store, parentId);
  const destination = floatLayoutContext(store, parent, strategy, input.naturalSizeOf);
  const ctx = {
    ...destination,
    drag: input.drag === undefined ? destination.drag : (input.drag ?? undefined),
  };
  const viewport = input.container ?? floatViewport(store, parent, strategy);

  store.transact(() => {
    const admitted = { ...opts, force: true };
    const move: WrapperMoveOptions = {
      ...admitted,
      [DEPARTED]: release?.departed,
      [PLACE_ARRIVAL]: () => {
        // Leaving the source can replace the strategy this float was planned for.
        if (!isCurrent()) {
          throw new InvariantViolationError(
            'float-strategy-replaced',
            `floatNode: ${parentId} left ${strategy.name} while ${id} was on its way there`,
            { id, parentId },
          );
        }
        const residents = store.truth
          .getChildren(parentId)
          .filter((child) => sourceId === parentId || child.id !== id);
        const { patch, state } = evaluateFloatPlacement(
          store,
          strategy,
          id,
          parentId,
          input,
          floatResidents(store, parentId, residents, ctx, (child) =>
            child === promoted?.survivor.id ? promotedSize?.(child) : undefined,
          ),
          sourceId,
          from,
          measured,
          ctx,
          viewport,
        );
        // The pane's own permissions: only the steps around this one are forced.
        if (input.size && !('size' in patch)) {
          assertUnlocked(coreOf(store), id, 'resize', 'floatNode', opts);
        }
        store.assertPlacementPatch(id, patch, opts);
        if (Object.keys(patch).length > 0) store.patchPlacement(id, patch, admitted);
        if (input.size) store.setHints(id, { preferredSize: input.size });
        recordFloatVisit(store, id);
        if (state !== undefined) store.setContainerState(parentId, state, admitted);
      },
    };
    store.moveNode(id, parentId, undefined, move);
    release?.release();
    if (isCurrent()) {
      writeIdentity(coreOf(store), lastFloat, parent.lifecycle, { isCurrent, strategy, viewport });
      // Every lookup, not just a later float, names this container's strategy the same way.
      noteHeadlessStrategy(store, parent, strategy);
    }
  }, 'floatNode');
  trace(
    'store',
    `float: ${id} → ${parentId} at (${input.at.x}, ${input.at.y})${input.size ? ` ${input.size.w}x${input.size.h}` : ''}`,
  );
}

/** Layout items for `children` of `parentId`, measured and filtered as its host does. */
function floatResidents(
  store: Store,
  parentId: NodeId,
  children: readonly Node[],
  ctx: LayoutContext & { natural: Measure },
  promotedSize: Measure,
): LayoutItem[] {
  return layoutRow(
    store.truth,
    parentId,
    {
      ...ctx,
      natural: (id) => promotedSize(id) ?? ctx.natural(id),
    },
    { children, readNatural: (read) => readTrialSize(store, read) },
  ).items;
}

function evaluateFloatPlacement(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: Pick<FloatInput, 'at' | 'from' | 'items' | 'size'>,
  projected: LayoutItem[],
  originalParent: NodeId,
  from: AnyStrategy | undefined,
  measured: Measure,
  ctx: LayoutContext,
  container: Size | undefined,
): { patch: Record<string, unknown>; state?: unknown } {
  const options = strategyOptions(store.truth.getNode(parentId)?.container?.config);
  const node = store.truth.getNode(id);
  const source = originalParent === parentId ? strategy : from;
  const held = node?.membership?.placement ?? {};
  const { patch: cleanup, placement } = withoutZoom(source, held);
  const saved = readFloatSizeRecord(placement);
  if (from) {
    for (const key of floatWrittenKeys(from.float?.keys ?? [], placement, saved?.record)) {
      cleanup[key] = undefined;
    }
    // The old hook's fixed size stays behind. A tear size keeps the pane's own size in its record.
    if (saved && 'size' in cleanup && cleanup.size === undefined) {
      const { strategyPlacementSize: _left, ...kept } = saved.record;
      if (!kept.wrote) cleanup.size = kept.priorPlacementSize;
      cleanup[saved.key] = kept.wrote ? kept : undefined;
    }
  }
  const changes = Object.entries(cleanup);
  let restingPlacement = held;
  if (changes.length) {
    const cleaned = { ...held };
    for (const [key, value] of changes) {
      if (value === undefined) delete cleaned[key];
      else cleaned[key] = value;
    }
    restingPlacement = cleaned;
  }
  const resting = (item: LayoutItem) =>
    item.id === id && changes.length ? { ...item, placement: restingPlacement } : item;
  const row = changes.length && originalParent === parentId ? projected.map(resting) : projected;
  const incumbent = row.find((item) => item.id === id);
  const items = input.items ?? row.filter((item) => item !== incumbent);
  const state = containerStateFor(store.truth, parentId, strategy, {
    items: input.items ?? row,
    options,
  });
  const arriving =
    node && resting(layoutItem(store.truth, node, { ...ctx, natural: measured }, { parentId }));
  const placed = strategy.float?.place({
    id,
    at: input.at,
    ...(ctx.pointer ? { pointer: ctx.pointer } : {}),
    ...(input.size ? { size: input.size } : {}),
    state,
    options,
    items,
    ...(arriving
      ? originalParent === parentId
        ? { incumbent: incumbent ?? arriving }
        : { incoming: arriving }
      : {}),
    ...(container ? { container } : {}),
  });

  if (!placed) return { patch: {} };
  const record =
    input.size && floatSizeRecordFor(input.size, node, paneFixedSize(placement, saved?.record));
  const written = record
    ? placed.placement
    : claimStrategySize(strategy.float?.keys ?? [], restingPlacement, placed.placement);
  const recordKey = saved?.key ?? freeRecordKey(placement, placed.placement);
  if (
    (record || written !== placed.placement) &&
    !saved &&
    (Object.hasOwn(placement, recordKey) || Object.hasOwn(placed.placement, recordKey))
  ) {
    throw new InvariantViolationError(
      'float-size-record-reserved',
      `floatNode: placement field ${recordKey} is reserved for floating size metadata`,
      { id, key: recordKey },
    );
  }
  const patch: Record<string, unknown> = record
    ? {
        ...cleanup,
        ...placed.placement,
        ...('size' in placed.placement || 'size' in placement ? { size: undefined } : {}),
        [recordKey]: record,
      }
    : { ...cleanup, ...written };
  return { patch, state: placed.state };
}
