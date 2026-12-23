import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';

/**
 * A caller's registry as the `getStrategy` callback a drop world or drag controller takes. That
 * callback is only the caller's own source: `containerStrategy` (src/focus/strategy-visibility.ts)
 * ranks it among the host, headless notes, the store's registry, and the built-ins. This is the one
 * place outside that module allowed to read a registry, which `scripts/one-strategy-lookup.grit` enforces.
 */
export function strategyGetter(
  registry: StrategyRegistry | null | undefined,
): ((id: string) => LayoutStrategy<unknown, string, unknown> | undefined) | undefined {
  return registry ? (id: string) => registry.get(id) : undefined;
}
