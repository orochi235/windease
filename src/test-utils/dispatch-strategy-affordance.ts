import {
  affectsResizeLocked,
  applyPlacements,
  mutateAffordance,
} from '../container-host/placement.js';
import { createHostState } from '../container-host/state.js';
import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
} from '../layout/placement-proposal.js';
import { unwarpedPlacement } from '../layout/warp.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { captureContainerStrategy } from '../store/installation.js';

/** Drive a strategy directly against fixture geometry, applying its proposed patches. */
export function dispatchStrategyAffordance<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const run = () => dispatch(strategy, context);
  if (context.store instanceof Store) mutateAffordance(coreOf(context.store), run);
  else run();
}

function dispatch<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const { store, parentId, items, container, options, hidden } = context;
  const realStore = store instanceof Store ? store : undefined;
  if (
    realStore &&
    (realStore.truth.isLocked(parentId, 'arrange') ||
      affectsResizeLocked(realStore, context.affordance.affects))
  )
    return;
  const state =
    context.state === undefined ? strategy.initialState?.(items, options) : context.state;
  const resolved = { ...context, state };
  if (realStore) {
    const parent = () => realStore.truth.getNode(parentId);
    const isInstalled = captureContainerStrategy(realStore, parentId);
    const order = parent()?.container?.childOrder;
    const isRunning = () => isInstalled() && parent()?.hints?.render !== 'flow';
    if (!isRunning() || realStore.truth.isLocked(parentId, 'arrange')) return;
    // The hook can add a lock, so what is drawn is read before it whatever is locked now.
    const rendered = strategy.layout({
      items,
      container,
      options,
      state: state as TState,
      ...(hidden ? { hidden } : {}),
      ...(context.event.layoutPointer ? { pointer: context.event.layoutPointer } : {}),
    });
    const proposals = strategy.dispatchAffordance?.(resolved) ?? [];
    if (!isRunning() || (!proposals.length && realStore.truth.isLocked(parentId, 'arrange')))
      return;
    // The hook's own config write is part of the dispatch; a later one supersedes it.
    const config = parent()?.container?.config;
    applyPlacements(
      createHostState(realStore, parentId, new Map(), false),
      proposals,
      context.event.affordanceId,
      (id) => unwarpedPlacement(rendered, id),
      () => isRunning() && Object.is(parent()?.container?.config, config),
      () => parent()?.container?.childOrder === order,
    );
    return;
  }

  // Layout tests can supply a spy that only records placement writes.
  const proposals: AtomicPlacementProposals = strategy.dispatchAffordance?.(resolved) ?? [];
  const patches = new Map<NodeId, Record<string, unknown>>();
  for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  const write = () => {
    for (const [id, patch] of patches) store.patchPlacement(id, patch);
  };
  const commit = () => {
    if (atomic) atomic(write);
    else write();
  };
  if ((atomic || patches.size > 1) && store.transact)
    store.transact(commit, context.event.affordanceId);
  else commit();
}
