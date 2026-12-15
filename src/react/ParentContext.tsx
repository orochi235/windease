import { createContext, type ReactNode, useContext, useMemo, useReducer } from 'react';
import type { NodeId } from '../index.js';

/** Current parent id for descendant presets. `null` means "root of the store". */
export const ParentContext = createContext<NodeId | null>(null);

/**
 * Push `parentId` into context for the subtree. Use inside container presets.
 *
 * @group Components
 */
export function ParentScope({ parentId, children }: { parentId: NodeId; children: ReactNode }) {
  return <ParentContext.Provider value={parentId}>{children}</ParentContext.Provider>;
}

/** A child's committed sort key and its identity in the parent's JSX. */
export interface ChildEntry {
  id: NodeId;
  order: number | undefined;
}

export interface ChildRegistryAPI {
  /** Render-time observation records position only. */
  observe(id: NodeId): void;
  /** Only a committed child contributes an order value. */
  report(entry: ChildEntry): void;
  forget(id: NodeId): void;
  entry(id: NodeId): ChildEntry | undefined;
  snapshot(): readonly ChildEntry[];
  reset(): void;
}

const NOOP_REGISTRY: ChildRegistryAPI = {
  observe() {},
  report() {},
  forget() {},
  entry() {
    return undefined;
  },
  snapshot() {
    return [];
  },
  reset() {},
};

export const ChildRegistryContext = createContext<ChildRegistryAPI>(NOOP_REGISTRY);

/** Hook that allocates a stable registry for the parent's lifetime. */
export function useChildRegistry(onChange: () => void): ChildRegistryAPI {
  return useMemo<ChildRegistryAPI>(() => {
    let entries = new Map<NodeId, ChildEntry>();
    const observed = new Set<NodeId>();
    return {
      observe(id) {
        observed.add(id);
      },
      report(entry) {
        const previous = entries.get(entry.id);
        if (previous && Object.is(previous.order, entry.order)) return;
        entries.set(entry.id, entry);
        onChange();
      },
      forget(id) {
        observed.delete(id);
        entries.delete(id);
      },
      entry(id) {
        return entries.get(id);
      },
      snapshot() {
        const ordered = new Map<NodeId, ChildEntry>();
        for (const id of observed) {
          const entry = entries.get(id);
          if (entry) ordered.set(id, entry);
        }
        for (const [id, entry] of entries) if (!ordered.has(id)) ordered.set(id, entry);
        entries = ordered;
        return [...entries.values()];
      },
      reset() {
        observed.clear();
      },
    };
  }, [onChange]);
}

export function usePresetChildRegistry(): ChildRegistryAPI {
  const [, update] = useReducer((revision: number) => revision + 1, 0);
  return useChildRegistry(update);
}

/**
 * The container id a preset would attach to here, or `null` at the root of the
 * store. What `<Panel>` reads when no `parentId` prop is given.
 * @group Hooks
 */
export function useParentId(): NodeId | null {
  return useContext(ParentContext);
}

export function useChildRegistryFromContext(): ChildRegistryAPI {
  return useContext(ChildRegistryContext);
}
