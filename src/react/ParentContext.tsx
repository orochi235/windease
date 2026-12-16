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
  element?: Element | null;
}

export interface ChildRegistryAPI {
  /** Render-time observation records position only. */
  observe(id: NodeId): void;
  /** Report the sort value and shell of a committed child. */
  report(entry: ChildEntry): void;
  forget(id: NodeId): void;
  bind(parent: Element): () => void;
  entry(id: NodeId): ChildEntry | undefined;
  snapshot(): readonly ChildEntry[];
  reset(): void;
}

const NOOP_REGISTRY: ChildRegistryAPI = {
  observe() {},
  report() {},
  forget() {},
  bind: () => () => {},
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
    let parent: Element | null = null;

    const compareOrder = (slots: NodeId[], host: Element): NodeId[] => {
      const inHost = (id: NodeId) => {
        const shell = entries.get(id)?.element;
        return shell !== undefined && shell !== null && host.contains(shell);
      };
      const sorted = slots.filter(inHost).sort((a, b) => {
        const left = entries.get(a)!.element!;
        const right = entries.get(b)!.element!;
        const position = left.compareDocumentPosition(right);
        if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
        if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
        return 0;
      });
      let index = 0;
      return slots.map((id) => (inHost(id) ? sorted[index++]! : id));
    };

    return {
      observe(id) {
        observed.add(id);
      },
      report(entry) {
        const previous = entries.get(entry.id);
        if (
          previous &&
          Object.is(previous.order, entry.order) &&
          previous.element === entry.element
        )
          return;
        entries.set(entry.id, entry);
        onChange();
      },
      forget(id) {
        observed.delete(id);
        entries.delete(id);
      },
      bind(host) {
        parent = host;
        const Observer = host.ownerDocument.defaultView?.MutationObserver;
        const observer =
          Observer &&
          new Observer((records) => {
            const added = records.flatMap(({ addedNodes }) => Array.from(addedNodes));
            const moved = [...entries.values()].some(
              ({ element }) => element && added.some((node) => node.contains(element)),
            );
            if (!moved) return;
            const next = compareOrder(committed, host);
            if (next.every((id, index) => id === committed[index])) return;
            committed = next;
            onChange();
          });
        observer?.observe(host, { childList: true, subtree: true });
        return () => {
          observer?.disconnect();
          if (parent === host) parent = null;
        };
      },
      entry(id) {
        return entries.get(id);
      },
      snapshot() {
        const prior = committed.filter((id) => entries.has(id));
        const alreadyCommitted = new Set(prior);
        if (parent) {
          const next = [...prior, ...[...entries.keys()].filter((id) => !alreadyCommitted.has(id))];
          committed = compareOrder(next, parent);
          observed.clear();
          return committed.map((id) => entries.get(id)!);
        }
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
        committed = next;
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
