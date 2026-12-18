import { holdsRenderedSize } from '../container-host/placement.js';
import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
  REQUIRES_UNLOCKED_MOVE,
} from '../layout/placement-proposal.js';
import { unwarpedPlacement } from '../layout/warp.js';
import type { LayoutStrategy, PlacementProposal } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { mutate } from '../store/transaction.js';

/** Drive a strategy directly against fixture geometry, applying its proposed patches. */
export function dispatchStrategyAffordance<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const run = () => dispatch(strategy, context);
  if (context.store instanceof Store) mutate(coreOf(context.store), run);
  else run();
}

function dispatch<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  // Some layout tests use a minimal spy in place of a real Store.
  const store: Pick<Store, 'patchPlacement' | 'transact'> &
    Partial<Pick<Store, 'assertPlacementPatch' | 'truth'>> = context.store;
  const { parentId, items, container, options, hidden } = context;
  if (
    store.truth?.isLocked(parentId, 'arrange') ||
    context.affordance.affects?.some((id) => store.truth?.isLocked(id as NodeId, 'resize'))
  )
    return;
  const rendered = items.some(({ id }) => store.truth?.isLocked(id as NodeId, 'resize'))
    ? strategy.layout({
        items,
        container,
        options,
        state: (context.state === undefined
          ? strategy.initialState?.(items, options)
          : context.state) as TState,
        ...(hidden ? { hidden } : {}),
        ...(context.event.layoutPointer ? { pointer: context.event.layoutPointer } : {}),
      })
    : undefined;
  const proposals: AtomicPlacementProposals = strategy.dispatchAffordance?.(context) ?? [];
  const patches = new Map<NodeId, Record<string, unknown>>();
  for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
  const writes: (PlacementProposal & { lifecycle: Node['lifecycle'] | undefined })[] = [];
  for (const [id, patch] of patches) {
    const node = store.truth?.getNode(id);
    if (store.truth && node?.membership?.parentId !== parentId) return;
    writes.push({ id, patch, lifecycle: node?.lifecycle });
  }
  const isCurrent = ({ id, lifecycle }: (typeof writes)[number]) => {
    const live = store.truth?.getNode(id);
    return (
      !store.truth || (live?.lifecycle === lifecycle && live?.membership?.parentId === parentId)
    );
  };
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  const moving = proposals[REQUIRES_UNLOCKED_MOVE];
  const commit = () => {
    if (store.truth?.isLocked(parentId, 'arrange')) return;
    if (moving !== undefined && store.truth?.isLocked(moving, 'move')) return;
    if (!writes.every(isCurrent)) return;
    for (const { id, patch } of writes) {
      const placement = store.truth?.getNode(id)?.membership?.placement;
      const hold =
        store.truth?.isLocked(id, 'resize') &&
        placement &&
        holdsRenderedSize(placement, patch, rendered && unwarpedPlacement(rendered, id));
      store.assertPlacementPatch?.(id, patch, hold ? { force: true } : undefined);
    }
    const write = () => {
      if (store.truth?.isLocked(parentId, 'arrange')) return;
      for (const proposal of writes) {
        if (!isCurrent(proposal)) continue;
        const { id, patch } = proposal;
        if (store.assertPlacementPatch) store.patchPlacement(id, patch, { force: true });
        else store.patchPlacement(id, patch);
      }
    };
    if (atomic) atomic(write);
    else write();
  };
  if ((atomic || writes.length > 1) && store.transact) {
    store.transact(commit, context.event.affordanceId);
  } else commit();
}
