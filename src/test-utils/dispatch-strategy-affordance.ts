import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
} from '../layout/placement-proposal.js';
import type { LayoutStrategy } from '../layout-types.js';
import type { Store } from '../store/index.js';

/** Drive a strategy directly against fixture geometry, applying its proposed patches. */
export function dispatchStrategyAffordance<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const proposals: AtomicPlacementProposals = strategy.dispatchAffordance?.(context) ?? [];
  const write = () => {
    // Some layout tests use a minimal spy in place of a real Store.
    for (const { id, patch } of proposals) context.store.assertPlacementPatch?.(id, patch);
    for (const { id, patch } of proposals) context.store.patchPlacement(id, patch);
  };
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  if (atomic) context.store.transact(() => atomic(write), context.event.affordanceId);
  else write();
}
