import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useReducer,
} from 'react';
import type { NodeId } from '../index.js';
import { composedContains, composedParent, flatTreeContains } from '../view-dom.js';
import { DragContext } from './dnd/DragContext.js';
import { FocusBindingContext } from './focus/FocusBindingContext.js';
import { BuryArmContext, EMPTY_LAYOUT, LayoutScope } from './LayoutContext.js';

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

/** Withhold everything the enclosing store's tree publishes, its drag controller included, from a tree in another store. */
export function DetachedScope({ children }: { children: ReactNode }) {
  return (
    <ParentContext.Provider value={null}>
      <InitialHideContext.Provider value={undefined}>
        <ChildRegistryContext.Provider value={NOOP_REGISTRY}>
          <BuryArmContext.Provider value={null}>
            <DragContext.Provider value={null}>
              <FocusBindingContext.Provider value={null}>
                <LayoutScope value={EMPTY_LAYOUT}>{children}</LayoutScope>
              </FocusBindingContext.Provider>
            </DragContext.Provider>
          </BuryArmContext.Provider>
        </ChildRegistryContext.Provider>
      </InitialHideContext.Provider>
    </ParentContext.Provider>
  );
}

function compareComposedOrder(left: Element, right: Element): number {
  const ancestry = (shell: Element) => {
    const path: Element[] = [];
    for (let el: Element | null = shell; el; el = composedParent(el)) path.push(el);
    return path.reverse();
  };
  if (left === right) return 0;
  const a = ancestry(left);
  const b = ancestry(right);
  let common = 0;
  while (common < a.length && common < b.length && a[common] === b[common]) common++;
  const lhs = a[common];
  const rhs = b[common];
  if (!lhs || !rhs) return a.length - b.length;
  const sharedSlot = lhs.assignedSlot;
  if (sharedSlot && rhs.assignedSlot === sharedSlot) {
    const assigned = sharedSlot.assignedElements();
    return assigned.indexOf(lhs) - assigned.indexOf(rhs);
  }
  const position = lhs.compareDocumentPosition(rhs);
  if (position & Node.DOCUMENT_POSITION_DISCONNECTED) return 0;
  if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

/** Hook that allocates a stable registry for the parent's lifetime. */
export function useChildRegistry(onChange: () => void): ChildRegistryAPI {
  return useMemo<ChildRegistryAPI>(() => {
    const entries = new Map<NodeId, ChildEntry>();
    let committed: NodeId[] = [];
    const observed = new Set<NodeId>();
    let parent: Element | null = null;
    let observeRoots: (() => void) | undefined;
    // Shells portaled out of the host have no DOM position in it. Their effects
    // run in declared order, so the order they report in is their order.
    const portaled = new Set<NodeId>();
    let reported = new Set<NodeId>();
    let flushing = false;
    const reportPortaled = (id: NodeId) => {
      if (!portaled.has(id)) return;
      // Reporting twice means a second commit, which has an order of its own.
      if (reported.has(id)) reported = new Set();
      reported.add(id);
      if (flushing) return;
      flushing = true;
      // The host may not render with them, so nothing else would read this.
      queueMicrotask(() => {
        flushing = false;
        syncOrder?.();
      });
    };
    let syncOrder: (() => void) | undefined;

    const compareOrder = (slots: NodeId[], host: Element): NodeId[] => {
      const inHost = (id: NodeId) => {
        const shell = entries.get(id)?.element;
        return shell !== undefined && shell !== null && flatTreeContains(host, shell);
      };
      const sorted = slots.filter(inHost).sort((a, b) => {
        const left = entries.get(a)!.element!;
        const right = entries.get(b)!.element!;
        return compareComposedOrder(left, right);
      });
      const present = new Set(slots);
      const outside = [...reported].filter((id) => present.has(id) && !inHost(id));
      reported = new Set();
      const moved = new Set(outside);
      let index = 0;
      let next = 0;
      return slots.map((id) =>
        moved.has(id) ? outside[next++]! : inHost(id) ? sorted[index++]! : id,
      );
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
        ) {
          reportPortaled(entry.id);
          return;
        }
        entries.set(entry.id, entry);
        observeRoots?.();
        reportPortaled(entry.id);
        onChange();
      },
      forget(id) {
        observed.delete(id);
        entries.delete(id);
        portaled.delete(id);
        observeRoots?.();
      },
      bind(host) {
        parent = host;
        const sync = () => {
          const next = compareOrder(committed, host);
          if (next.every((id, index) => id === committed[index])) return;
          committed = next;
          onChange();
        };
        syncOrder = sync;
        const Observer = host.ownerDocument.defaultView?.MutationObserver;
        const observer =
          Observer &&
          new Observer(() => {
            observeRoots?.();
            sync();
          });
        let previousRoots = new Set<Node>();
        const slotChanged = () => {
          updateRoots();
          sync();
        };
        const updateRoots = () => {
          const roots = new Set<Node>([host]);
          const hostRoot = host.getRootNode();
          portaled.clear();
          for (const { id, element } of entries.values()) {
            if (!element) continue;
            if (!composedContains(host, element)) {
              portaled.add(id);
              continue;
            }
            for (let el: Element | null = element; el && el !== host; el = composedParent(el)) {
              const root = el.getRootNode();
              if (root !== hostRoot && 'host' in root) roots.add(root);
              if (el.parentElement?.shadowRoot) roots.add(el.parentElement.shadowRoot);
            }
          }
          if (
            roots.size === previousRoots.size &&
            [...roots].every((root) => previousRoots.has(root))
          )
            return;
          const pending = observer?.takeRecords() ?? [];
          observer?.disconnect();
          for (const root of previousRoots) root.removeEventListener('slotchange', slotChanged);
          for (const root of roots) {
            root.addEventListener('slotchange', slotChanged);
            observer?.observe(root, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ['slot', 'name'],
            });
          }
          previousRoots = roots;
          if (pending.length > 0)
            queueMicrotask(() => {
              if (observeRoots === updateRoots) sync();
            });
        };
        observeRoots = updateRoots;
        updateRoots();
        return () => {
          observer?.disconnect();
          for (const root of previousRoots) root.removeEventListener('slotchange', slotChanged);
          if (observeRoots === updateRoots) {
            parent = null;
            observeRoots = undefined;
            syncOrder = undefined;
            portaled.clear();
          }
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
