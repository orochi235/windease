import type { LayoutStrategy } from '../layout-types.js';
import type { Store } from '../store/index.js';

/** Drive a strategy directly against fixture geometry, applying its proposed patches. */
export function dispatchStrategyAffordance<TState, TMeta>(
  strategy: LayoutStrategy<TState, string, TMeta>,
  context: Parameters<NonNullable<typeof strategy.dispatchAffordance>>[0] & { store: Store },
): void {
  const proposals = strategy.dispatchAffordance?.(context) ?? [];
  for (const { id, patch } of proposals) context.store.patchPlacement(id, patch);
}
