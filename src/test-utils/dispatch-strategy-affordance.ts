import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
} from '../layout/placement-proposal.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';

/** Drive a strategy directly against fixture geometry, applying its proposed patches. */
export function dispatchStrategyAffordance<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const proposals: AtomicPlacementProposals = strategy.dispatchAffordance?.(context) ?? [];
  // Some layout tests use a minimal spy in place of a real Store.
  const store: Pick<Store, 'patchPlacement' | 'transact'> &
    Partial<Pick<Store, 'assertPlacementPatch' | 'getNodeTruth'>> = context.store;
  const { parentId } = context;
  const patches = new Map<NodeId, Record<string, unknown>>();
  for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  const commit = () => {
    for (const [id, patch] of patches) store.assertPlacementPatch?.(id, patch);
    const write = () => {
      for (const [id, patch] of patches) {
        if (store.getNodeTruth && store.getNodeTruth(id)?.membership?.parentId !== parentId)
          continue;
        if (store.assertPlacementPatch) store.patchPlacement(id, patch, { force: true });
        else store.patchPlacement(id, patch);
      }
    };
    if (atomic) atomic(write);
    else write();
  };
  if (atomic) store.transact(commit, context.event.affordanceId);
  else commit();
}
