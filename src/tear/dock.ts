import { effectiveStack } from '../focus/arrangement.js';
import { layoutContextOf, layoutItem } from '../layout-node-adapter.js';
import type { NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { backingStore } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { APPLY_DOCK_METADATA, STACK_ARRIVAL, type WrapperMoveOptions } from '../store/options.js';
import { trace } from '../trace.js';
import { departureInto, prepareRelease } from './departure.js';
import { assertDockUnlocked, dockPlacementFor, dockPreferredSize, holdsFloat } from './metadata.js';
import type { AnyStrategy } from './types.js';

/**
 * Move a floating child into a stack as a tab, clearing the placement keys its
 * current parent's `float` hook wrote and dropping it from that parent's state.
 * A `preferredSize` that `floatNode` replaced is given back, unless something
 * has changed it since. `from` is that parent's strategy; absent, nothing is
 * cleared and this is a plain `moveNode`. A pane floating over the stack its own
 * parent tiles docks in place, as a tab arriving there. A move that would dissolve `stackId`,
 * by emptying and pruning what `id` leaves, throws, and nothing changes.
 */
export function dockNode(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  input: { at?: number; from?: AnyStrategy } = {},
  opts?: Pick<WrapperMoveOptions, 'force' | typeof STACK_ARRIVAL>,
): void {
  dockNodeWithMoveOptions(store, id, stackId, input, opts);
}

export function dockNodeWithMoveOptions(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  input: { at?: number; from?: AnyStrategy },
  opts?: Pick<WrapperMoveOptions, 'force' | 'clearCell' | typeof STACK_ARRIVAL>,
): void {
  store = backingStore(store);
  const dock = prepareDock(store, id, stackId, input.from, opts);
  store.transact(() => {
    const move = {
      ...opts,
      ...(dock.inPlace ? { [STACK_ARRIVAL]: true } : {}),
      [APPLY_DOCK_METADATA]: dock.applyMetadata,
    };
    store.moveNode(id, stackId, input.at, move);
    dock.release();
  }, 'dockNode');
  trace('store', `dock: ${id} → ${stackId}@${input.at ?? 'append'}`);
}

/** Whether `from` floats `id` over a stack that it also draws, for the pane to join. */
function docksInPlace(store: Store, id: NodeId, from: AnyStrategy | undefined): boolean {
  const pane = store.truth.getNode(id);
  const parent = store.truth.getParent(id);
  if (!from?.float || !pane?.membership || !parent?.container) return false;
  const { config } = parent.container;
  return (
    effectiveStack(store.truth, parent, config, from) !== undefined &&
    holdsFloat(
      from,
      pane.membership.placement,
      () => layoutItem(store.truth, pane, layoutContextOf(store, parent)),
      strategyOptions(config),
    )
  );
}

/** Validate the dock metadata before moving and release the source after departure. */
export function prepareDock(
  store: Store,
  id: NodeId,
  stackId: NodeId,
  from: AnyStrategy | undefined,
  opts?: MutateOptions,
): {
  inPlace: boolean;
  applyMetadata: (moved: NodeId) => void;
  release: () => void;
} {
  const sourceParent = store.truth.getNode(id)?.membership?.parentId;
  const inPlace = stackId === sourceParent && docksInPlace(store, id, from);
  if (stackId === sourceParent && !inPlace)
    return { inPlace, applyMetadata: () => {}, release: () => {} };
  if (!inPlace) departureInto(store, id, stackId, 'dockNode');
  const cleanup = dockPlacementFor(store, id, from);
  assertDockUnlocked(store, id, cleanup, opts);
  const { patch, record } = cleanup;
  const release = prepareRelease(store, id, sourceParent, stackId, from, opts, inPlace);
  return {
    inPlace,
    applyMetadata(moved) {
      if (moved !== id) return;
      if (Object.keys(patch).length > 0) {
        store.patchPlacement(id, patch, { ...opts, force: true });
      }
      const preferredSize = dockPreferredSize(store, id, record);
      if (preferredSize !== undefined) {
        store.setHints(id, { preferredSize: preferredSize ?? undefined });
      }
    },
    release: () => release?.(),
  };
}
