import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useReducer,
} from 'react';
import type { NodeId } from '../index.js';

/** Current parent id for descendant presets. `null` means "root of the store". */
export const ParentContext = createContext<NodeId | null>(null);

type DeferInitialHide = (hide: () => void) => void;
const InitialHideContext = createContext<DeferInitialHide | undefined>(undefined);

export function useDeferInitialHide(): DeferInitialHide | undefined {
  return useContext(InitialHideContext);
}

/**
 * Push `parentId` into context for the subtree. Use inside container presets.
 *
 * @group Components
 */
export function ParentScope({ parentId, children }: { parentId: NodeId; children: ReactNode }) {
  const visibility = useMemo(() => {
    const pending = new Set<() => void>();
    const flush = () => {
      const batch = [...pending];
      pending.clear();
      for (const hide of batch) hide();
    };
    return {
      flush,
      defer(hide: () => void) {
        if (pending.size === 0) queueMicrotask(flush);
        pending.add(hide);
      },
    };
  }, []);
  useLayoutEffect(visibility.flush);
  return (
    <ParentContext.Provider value={parentId}>
      <InitialHideContext.Provider value={visibility.defer}>{children}</InitialHideContext.Provider>
    </ParentContext.Provider>
  );
}

/** A child's committed sort key and its identity in the parent's JSX. */
export interface ChildEntry {
  id: NodeId;
  order: number | undefined;
}

export interface ChildRegistryAPI {
  /** Render-time observation records position only. */
  observe(id: NodeId): void;
  /** Report the order value and relative position of a committed child. */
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
    const entries = new Map<NodeId, ChildEntry>();
    let committed: NodeId[] = [];
    const observed = new Set<NodeId>();
    let pendingReports: Set<NodeId> | undefined;

    // A nested keyed list can commit without rendering its parent shell.
    // Only permute the slots of children that reported from that list.
    const settleReports = (slots: NodeId[]): NodeId[] => {
      const reported = pendingReports;
      pendingReports = undefined;
      if (!reported || reported.size < 2) return slots;
      const inSlots = new Set(slots);
      const latest = [...reported].filter((id) => inSlots.has(id));
      let index = 0;
      const next = slots.map((id) => (reported.has(id) ? latest[index++]! : id));
      return next.some((id, at) => id !== slots[at]) ? next : slots;
    };

    return {
      observe(id) {
        observed.add(id);
      },
      report(entry) {
        if (!pendingReports) {
          const batch = new Set<NodeId>();
          pendingReports = batch;
          queueMicrotask(() => {
            if (pendingReports !== batch) return;
            const next = settleReports(committed);
            if (next === committed) return;
            committed = next;
            observed.clear();
            onChange();
          });
        }
        pendingReports.delete(entry.id);
        pendingReports.add(entry.id);
        const previous = entries.get(entry.id);
        if (previous && Object.is(previous.order, entry.order)) return;
        entries.set(entry.id, entry);
        onChange();
      },
      forget(id) {
        observed.delete(id);
        pendingReports?.delete(id);
        entries.delete(id);
      },
      entry(id) {
        return entries.get(id);
      },
      snapshot() {
        const prior = committed.filter((id) => entries.has(id));
        const alreadyCommitted = new Set(prior);
        const seen = [...observed].filter((id) => entries.has(id));
        const seenExisting = seen.filter((id) => alreadyCommitted.has(id));
        const addedAfter = new Map<NodeId, NodeId[]>();
        const leading: NodeId[] = [];
        let previous: NodeId | undefined;
        for (const id of seen) {
          if (alreadyCommitted.has(id)) {
            previous = id;
          } else if (previous === undefined) {
            leading.push(id);
          } else {
            const added = addedAfter.get(previous) ?? [];
            added.push(id);
            addedAfter.set(previous, added);
          }
        }
        let slot = 0;
        const next: NodeId[] = [];
        for (const id of prior) {
          if (!observed.has(id)) {
            next.push(id);
            continue;
          }
          const placed = seenExisting[slot++] ?? id;
          if (slot === 1) next.push(...leading);
          next.push(placed, ...(addedAfter.get(placed) ?? []));
        }
        if (slot === 0) next.push(...leading);
        const placed = new Set(next);
        for (const id of entries.keys()) if (!placed.has(id)) next.push(id);
        committed = settleReports(next);
        observed.clear();
        return committed.map((id) => entries.get(id)!);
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
