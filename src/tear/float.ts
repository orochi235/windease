import {
  CapabilityMissingError,
  CycleError,
  InvariantViolationError,
  LockedError,
} from '../errors.js';
import { noteHeadlessStrategy } from '../focus/strategy-visibility.js';
import {
  FLOAT_SIZE_RECORD,
  floatSizeRecordFor,
  PRIVATE_FLOAT_SIZE_RECORD,
  readFloatSizeRecord,
} from '../layout/float-size-record.js';
import {
  type LayoutContext,
  layoutContextOf,
  layoutItem,
  layoutRow,
} from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { captureContainerStrategy } from '../store/container.js';
import { assertUnlocked, coreOf } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { PLACE_ARRIVAL, type WrapperMoveOptions } from '../store/options.js';
import { readTrialSize } from '../store/trial.js';
import { writeIdentity } from '../store/write.js';
import { trace } from '../trace.js';
import { departureInto, prepareRelease } from './departure.js';
import {
  containerStateFor,
  floatDestinationHost,
  floatViewport,
  holdMeasured,
  lastFloat,
  measuredSize,
} from './hosts.js';
import { floatWrittenKeys, unzoomedItem, withoutZoom } from './metadata.js';
import type { AnyStrategy, FloatInput, Measure } from './types.js';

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
    (container, child) => measuredSize(store, container, child, input.naturalSizeOf),
  );
  const measured: Measure = (child) => sizeIn(sourceId, child);
  const promotedSize: Measure | undefined =
    group === undefined ? undefined : (child) => sizeIn(group, child);
  const release = prepareRelease(store, id, sourceId, parentId, input.from, opts);
  const isCurrent = captureContainerStrategy(store, parentId);
  const host = floatDestinationHost(store, parent, strategy);
  const destination = host
    ? {
        natural: (id: NodeId) => readTrialSize(store, () => host.natural().get(id)),
        drag: host.drag(),
        includeChild: host.includeChild,
        pointer: host.pointer(),
      }
    : layoutContextOf(store, parent);
  const ctx = { ...destination, drag: input.drag ?? destination.drag };
  const viewport = input.container ?? floatViewport(store, parent, strategy, host ?? null);

  store.transact(() => {
    const admitted = { ...opts, force: true };
    const move: WrapperMoveOptions = {
      ...admitted,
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
          floatResidents(store, parentId, residents, input, ctx, (child) =>
            child === promoted?.survivor.id ? promotedSize?.(child) : undefined,
          ),
          sourceId,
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
        if (state !== undefined) store.setContainerState(parentId, state, admitted);
      },
    };
    store.moveNode(id, parentId, undefined, move);
    release?.();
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
  input: FloatInput,
  ctx: LayoutContext,
  promotedSize: Measure,
): LayoutItem[] {
  const natural = ctx.natural;
  return layoutRow(
    store.truth,
    parentId,
    {
      ...ctx,
      natural: (id) =>
        promotedSize(id) ??
        (typeof natural === 'function' ? natural(id) : undefined) ??
        input.naturalSizeOf?.(parentId, id) ??
        (typeof natural === 'function' ? undefined : natural?.get(id)),
    },
    { children },
  ).items;
}

function evaluateFloatPlacement(
  store: Store,
  strategy: AnyStrategy,
  id: NodeId,
  parentId: NodeId,
  input: FloatInput,
  projected: LayoutItem[],
  originalParent: NodeId,
  measured: Measure,
  ctx: LayoutContext,
  container: Size | undefined,
): { patch: Record<string, unknown>; state?: unknown } {
  const options = strategyOptions(store.truth.getNode(parentId)?.container?.config);
  const node = store.truth.getNode(id);
  const source = originalParent === parentId ? strategy : input.from;
  // The hook is asked about the pane as it will be drawn, which is with no zoom.
  const resting = (item: LayoutItem) => (item.id === id ? unzoomedItem(source, item) : item);
  const row = projected.map(resting);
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
  const { patch: unzoom, placement } = withoutZoom(source, node?.membership?.placement ?? {});
  const saved = readFloatSizeRecord(placement);
  const oldRecord = saved?.record;
  const oldFloatKeys =
    originalParent !== parentId
      ? floatWrittenKeys(input.from?.float?.keys ?? [], placement, oldRecord)
      : [];
  const clearSize =
    originalParent === parentId
      ? floatWrittenKeys(strategy.float?.keys ?? [], placement, oldRecord).includes('size')
      : oldFloatKeys.includes('size');
  const currentPlacementSize = clearSize ? undefined : placement.size;
  const record = input.size && floatSizeRecordFor(input.size, node, currentPlacementSize);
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
  const sourceCleanup = Object.fromEntries(
    oldFloatKeys
      .filter((key) => !Object.hasOwn(placed.placement, key))
      .map((key) => [key, undefined]),
  );
  const patch: Record<string, unknown> = record
    ? {
        ...unzoom,
        ...sourceCleanup,
        ...placed.placement,
        ...('size' in placed.placement || 'size' in placement ? { size: undefined } : {}),
        [recordKey]: record,
      }
    : { ...unzoom, ...sourceCleanup, ...placed.placement };
  if (!record && saved && Object.hasOwn(placed.placement, 'size')) {
    patch[saved.key] = {
      ...saved.record,
      strategyPlacementSize: strategy.float?.keys.includes('size')
        ? placed.placement.size
        : undefined,
    };
  }
  return { patch, state: placed.state };
}
