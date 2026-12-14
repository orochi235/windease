import { createContext, type ReactNode, useContext, useInsertionEffect, useRef } from 'react';
import type { LayoutStrategy, StrategyRegistry } from '../index.js';

export type { StrategyRegistry };

const StrategyRegistryContext = createContext<StrategyRegistry | null>(null);

/** Props for {@link StrategyRegistryProvider}. */
export interface StrategyRegistryProviderProps {
  strategies: Record<string, LayoutStrategy<unknown, string, unknown>>;
  children: ReactNode;
}

function sameEntries(
  registry: StrategyRegistry,
  strategies: Record<string, LayoutStrategy<unknown, string, unknown>>,
): boolean {
  const keys = Object.keys(strategies);
  if (keys.length !== registry.size) return false;
  return keys.every((k) => registry.get(k) === strategies[k]);
}

/**
 * Maps `container.strategyId` to strategy implementations for the subtree.
 * A container naming an id no strategy answers to lays nothing out, so every
 * id used below this must appear here.
 *
 * The registry is rebuilt only when the strategies themselves change, so an
 * inline object literal is fine.
 * @group Components
 */
export function StrategyRegistryProvider({ strategies, children }: StrategyRegistryProviderProps) {
  // Compared by entry, not by object identity: every documented call site
  // passes a literal, so identity changes on every render — which rebuilds
  // every ContainerHost below, dropping its layout cache and re-running its
  // subscriptions while rendering correctly the whole time.
  const committed = useRef<StrategyRegistry | null>(null);
  const registry =
    committed.current && sameEntries(committed.current, strategies)
      ? committed.current
      : new Map(Object.entries(strategies));
  useInsertionEffect(() => {
    committed.current = registry;
  }, [registry]);
  return (
    <StrategyRegistryContext.Provider value={registry}>{children}</StrategyRegistryContext.Provider>
  );
}

/**
 * The nearest strategy registry. Throws when there is none — use
 * `useOptionalStrategyRegistry` where its absence is legitimate.
 * @group Hooks
 */
export function useStrategyRegistry(): StrategyRegistry {
  const r = useContext(StrategyRegistryContext);
  if (!r) {
    throw new Error('useStrategyRegistry must be used inside <StrategyRegistryProvider>');
  }
  return r;
}

/** Variant for components that can function without a registry (e.g. drag
 *  scaffolding that only uses it to enrich `canAccept` checks).
 *
 *  @group Hooks
 */
export function useOptionalStrategyRegistry(): StrategyRegistry | null {
  return useContext(StrategyRegistryContext);
}
