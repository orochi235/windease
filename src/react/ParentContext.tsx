import { createContext, type ReactNode, useContext, useMemo } from 'react';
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

/**
 * Mechanism by which JSX-mounted child presets report their id (and optional
 * `order`) to their parent during render, so the parent can reconcile sibling
 * order after children have self-registered.
 *
 * Children report during render or when a reused effect mounts again.
 * The parent reads in a layout effect, including registered children whose
 * memoized render was skipped.
 */
export interface ChildEntry {
  id: NodeId;
  order: number | undefined;
}

export interface ChildRegistryAPI {
  /** Called by a child preset during render to report its identity + order. */
  report(entry: ChildEntry): void;
  forget(id: NodeId): void;
  /** Read the current snapshot. Called from the parent's layout effect. */
  snapshot(): readonly ChildEntry[];
  /** Start recording the observed JSX order for this parent render. */
  reset(): void;
}

const NOOP_REGISTRY: ChildRegistryAPI = {
  report() {},
  forget() {},
  snapshot() {
    return [];
  },
  reset() {},
};

export const ChildRegistryContext = createContext<ChildRegistryAPI>(NOOP_REGISTRY);

/** Hook that allocates a stable registry for the parent's lifetime. */
export function useChildRegistry(): ChildRegistryAPI {
  return useMemo<ChildRegistryAPI>(() => {
    let entries = new Map<NodeId, ChildEntry>();
    const observed = new Map<NodeId, ChildEntry>();
    return {
      report(entry) {
        entries.set(entry.id, entry);
        observed.set(entry.id, entry);
      },
      forget(id) {
        entries.delete(id);
        observed.delete(id);
      },
      snapshot() {
        entries = new Map([...observed, ...[...entries].filter(([id]) => !observed.has(id))]);
        return [...entries.values()];
      },
      reset() {
        observed.clear();
      },
    };
  }, []);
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
