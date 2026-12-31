import {
  createContext,
  type ReactNode,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
} from 'react';
import type { NodeId } from '../index.js';
import { composedContains, composedParent, flatTreeContains } from '../view-dom.js';
/** Current parent id for descendant presets. `null` means "root of the store". */
import { watchUpgrades } from './custom-element-upgrades.js';
import { DragContext } from './dnd/DragContext.js';
import { FocusBindingContext } from './focus/FocusBindingContext.js';
import { BuryArmContext, EMPTY_LAYOUT, LayoutScope } from './LayoutContext.js';

import { ResizeGestureContext } from './resize-gesture.js';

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
  /** Called from insertion effects, which all run before any child of the commit reports. */
  begin(): void;
  /** Report the sort value and shell of a committed child. */
  report(entry: ChildEntry): void;
  forget(id: NodeId): void;
  bind(parent: Element): () => void;
  entry(id: NodeId): ChildEntry | undefined;
  /** Whether a reported child is drawn in the host's flat tree. One whose shell is not
   *  known yet counts as drawn. */
  drawsHere(id: NodeId): boolean;
  snapshot(): readonly ChildEntry[];
  reset(): void;
  /** Hear when every child has to report again for its place to be known. */
  onAsk(ask: () => void): () => void;
  /** The commit that was asked for has reported. */
  answered(): void;
}

const NOOP_REGISTRY: ChildRegistryAPI = {
  observe() {},
  begin() {},
  report() {},
  forget() {},
  bind: () => () => {},
  entry() {
    return undefined;
  },
  drawsHere: () => false,
  snapshot() {
    return [];
  },
  reset() {},
  onAsk: () => () => {},
  answered() {},
};

const ChildRegistryContext = createContext<ChildRegistryAPI>(NOOP_REGISTRY);
const ChildRegistryOwnerContext = createContext<NodeId | undefined>(undefined);

export function useChildRegistryOwner(): NodeId | undefined {
  return useContext(ChildRegistryOwnerContext);
}
/** Counts the times a registry has asked its children to report again. Context reaches the
 *  children `React.memo` would keep from rendering. */
const ReportPassContext = createContext(0);

/** Collect the children below in `registry`, which may be the one already collecting them. */
export function ChildRegistryScope({
  registry,
  ownerId,
  children,
}: {
  registry: ChildRegistryAPI;
  ownerId?: NodeId;
  children: ReactNode;
}) {
  const inherited = useContext(ChildRegistryContext) === registry;
  const inheritedPass = useContext(ReportPassContext);
  const [pass, ask] = useReducer((count: number) => count + 1, 0);
  useInsertionEffect(() => (inherited ? undefined : registry.onAsk(ask)), [registry, inherited]);
  // Runs after the effects of every child, portaled ones too.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each pass is answered once, by the commit it renders in.
  useLayoutEffect(() => {
    if (!inherited) registry.answered();
  }, [registry, inherited, pass]);
  return (
    <ChildRegistryContext.Provider value={registry}>
      <ReportPassContext.Provider value={inherited ? inheritedPass : pass}>
        <ChildRegistryOwnerContext.Provider value={ownerId}>
          {children}
        </ChildRegistryOwnerContext.Provider>
      </ReportPassContext.Provider>
    </ChildRegistryContext.Provider>
  );
}

/** Withhold everything the enclosing store's tree publishes, its drag controller included, from
 *  a tree in another store. */
export function DetachedScope({ children }: { children: ReactNode }) {
  return (
    <ParentContext.Provider value={null}>
      <InitialHideContext.Provider value={undefined}>
        <ChildRegistryScope registry={NOOP_REGISTRY}>
          <BuryArmContext.Provider value={null}>
            <DragContext.Provider value={null}>
              <FocusBindingContext.Provider value={null}>
                <ResizeGestureContext.Provider value={false}>
                  <LayoutScope value={EMPTY_LAYOUT}>{children}</LayoutScope>
                </ResizeGestureContext.Provider>
              </FocusBindingContext.Provider>
            </DragContext.Provider>
          </BuryArmContext.Provider>
        </ChildRegistryScope>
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
    let watchShell: ResizeObserver | undefined;
    // Shells portaled out of the host have no DOM position in it, nor always one that follows
    // their JSX in the container they share. What does is the order their effects run in, so
    // their place comes from a commit in which every child reports, and one is asked for when
    // that place may have changed. A reorder goes unseen when each pane is memoized in a portal
    // of its own and the component reordering them is below the host: React renders none of our
    // components and moves no DOM. Give such panes an `order` prop.
    const portaled = new Set<NodeId>();
    /** The drawn children as the host last heard of them, across bindings. */
    let drawn = new Set<NodeId>();
    /** The children that have reported in this commit, in order. */
    const pass = new Set<NodeId>();
    /** The order of the last commit to cover every child, until it is applied. */
    let declared: NodeId[] | null = null;
    let reporting = false;
    let flushing = false;
    let ask: (() => void) | undefined;
    let asked = false;
    const askForPass = () => {
      if (portaled.size === 0 || asked || !ask) return;
      asked = true;
      ask();
    };
    /** Close the current pass. True when it told the place of every child. */
    const closePass = (): boolean => {
      const complete = pass.size === entries.size && [...pass].every((id) => entries.has(id));
      if (complete && portaled.size > 0) declared = [...pass];
      pass.clear();
      return complete;
    };
    const recordReport = (id: NodeId) => {
      // Before the first bind nothing says yet which shells are portaled.
      if (parent && portaled.size === 0) return;
      reporting = true;
      // StrictMode runs the effects of one commit twice.
      if (pass.has(id)) closePass();
      pass.add(id);
      if (flushing) return;
      flushing = true;
      // The host may not render with them, so nothing else would read this.
      queueMicrotask(() => {
        flushing = false;
        if (pass.size > 0 && !closePass()) askForPass();
        applyDeclared();
      });
    };
    const applyDeclared = () => {
      if (!parent || !declared) return;
      const next = nextOrder(parent);
      if (next.length === committed.length && next.every((id, i) => id === committed[i])) return;
      committed = next;
      onChange();
    };

    /** Sort the shells inside the host by where it draws them, leaving the others' slots alone. */
    const sortHosted = (slots: NodeId[], host: Element): NodeId[] => {
      const inHost = (id: NodeId) => {
        const shell = entries.get(id)?.element;
        return shell !== undefined && shell !== null && flatTreeContains(host, shell);
      };
      const sorted = slots.filter(inHost).sort((a, b) => {
        const left = entries.get(a)!.element!;
        const right = entries.get(b)!.element!;
        return compareComposedOrder(left, right);
      });
      let index = 0;
      return slots.map((id) => (inHost(id) ? sorted[index++]! : id));
    };
    const nextOrder = (host: Element): NodeId[] => {
      const slots = (declared ?? committed).filter((id) => entries.has(id));
      declared = null;
      const placed = new Set(slots);
      for (const id of entries.keys()) if (!placed.has(id)) slots.push(id);
      return sortHosted(slots, host);
    };
    /** Whether DOM moved a child's shell, which only a declared-order pass can explain. */
    const movedShell = ({ addedNodes, removedNodes }: MutationRecord) =>
      [...addedNodes, ...removedNodes].some(
        (node) =>
          node.nodeType === 1 &&
          [...entries.values()].some(
            ({ element }) => element && composedContains(node as Element, element),
          ),
      );

    return {
      observe(id) {
        if (!parent) observed.add(id);
      },
      begin() {
        if (!reporting) return;
        reporting = false;
        closePass();
      },
      report(entry) {
        const previous = entries.get(entry.id);
        if (
          previous &&
          Object.is(previous.order, entry.order) &&
          previous.element === entry.element
        ) {
          recordReport(entry.id);
          return;
        }
        if (previous?.element !== entry.element) {
          if (previous?.element) watchShell?.unobserve(previous.element);
          if (entry.element) watchShell?.observe(entry.element);
        }
        entries.set(entry.id, entry);
        if (observeRoots) observeRoots();
        else drawn.add(entry.id);
        recordReport(entry.id);
        onChange();
      },
      forget(id) {
        observed.delete(id);
        const element = entries.get(id)?.element;
        if (element) watchShell?.unobserve(element);
        entries.delete(id);
        portaled.delete(id);
        pass.delete(id);
        if (observeRoots) observeRoots();
        else if (drawn.delete(id)) onChange();
      },
      bind(host) {
        parent = host;
        observed.clear();
        const sync = () => {
          const next = sortHosted(committed, host);
          if (next.every((id, index) => id === committed[index])) return;
          committed = next;
          onChange();
        };
        const Observer = host.ownerDocument.defaultView?.MutationObserver;
        const observer =
          Observer &&
          new Observer((records) => {
            observeRoots?.();
            sync();
            if (portaled.size > 0 && records.some(movedShell)) askForPass();
          });
        // Around the portaled shells, whose containers hold much that is none of ours.
        const portals =
          Observer &&
          new Observer((records) => {
            if (!records.some(movedShell)) return;
            observeRoots?.();
            sync();
            askForPass();
          });
        let previousContainers = new Set<Node>();
        let previousRoots = new Set<Node>();
        const slotChanged = () => {
          updateRoots();
          sync();
        };
        const upgrades = watchUpgrades(host.ownerDocument.defaultView, slotChanged);
        const updateRoots = () => {
          upgrades.see(host);
          const roots = new Set<Node>([host]);
          const containers = new Set<Node>();
          const hostRoot = host.getRootNode();
          portaled.clear();
          const nextDrawn = new Set<NodeId>();
          for (const { id, element } of entries.values()) {
            if (!element || flatTreeContains(host, element)) nextDrawn.add(id);
            if (!element) continue;
            if (!composedContains(host, element)) {
              portaled.add(id);
              for (let at: Node | null = element; at; ) {
                if (at.nodeType === 1) upgrades.see(at as Element);
                at =
                  at.parentNode ??
                  (at.nodeType === 11 && 'host' in at ? (at.host as Element) : null);
                if (at) containers.add(at);
              }
              continue;
            }
            for (let el: Element | null = element; el && el !== host; el = composedParent(el)) {
              upgrades.see(el);
              const root = el.getRootNode();
              if (root !== hostRoot && 'host' in root) roots.add(root);
              if (el.parentElement?.shadowRoot) roots.add(el.parentElement.shadowRoot);
            }
          }
          upgrades.settled();
          if (nextDrawn.size !== drawn.size || [...nextDrawn].some((id) => !drawn.has(id))) {
            drawn = nextDrawn;
            onChange();
          }
          if (
            containers.size !== previousContainers.size ||
            [...containers].some((node) => !previousContainers.has(node))
          ) {
            portals?.disconnect();
            for (const node of containers) portals?.observe(node, { childList: true });
            previousContainers = containers;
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
        const Resize = host.ownerDocument.defaultView?.ResizeObserver;
        const shells = Resize && new Resize(slotChanged);
        watchShell = shells;
        if (shells) {
          for (const { element } of entries.values()) if (element) shells.observe(element);
        }
        const interactions = ['pointerdown', 'keydown', 'focusin'] as const;
        for (const event of interactions) host.addEventListener(event, slotChanged, true);
        observeRoots = updateRoots;
        updateRoots();
        return () => {
          upgrades.dispose();
          shells?.disconnect();
          for (const event of interactions) host.removeEventListener(event, slotChanged, true);
          observer?.disconnect();
          portals?.disconnect();
          for (const root of previousRoots) root.removeEventListener('slotchange', slotChanged);
          if (observeRoots === updateRoots) {
            parent = null;
            observeRoots = undefined;
            watchShell = undefined;
            portaled.clear();
          }
        };
      },
      entry(id) {
        return entries.get(id);
      },
      drawsHere(id) {
        return drawn.has(id);
      },
      snapshot() {
        const known = closePass();
        if (parent) {
          observeRoots?.();
          if (!known) askForPass();
          committed = nextOrder(parent);
          observed.clear();
          return committed.map((id) => entries.get(id)!);
        }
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
        committed = next;
        observed.clear();
        return committed.map((id) => entries.get(id)!);
      },
      reset() {
        observed.clear();
      },
      onAsk(next) {
        ask = next;
        return () => {
          if (ask !== next) return;
          ask = undefined;
          asked = false;
        };
      },
      answered() {
        if (!asked) return;
        asked = false;
        closePass();
        applyDeclared();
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

/** The registry collecting this child, which renders it again when it needs its report. */
export function useChildRegistryFromContext(): ChildRegistryAPI {
  useContext(ReportPassContext);
  return useContext(ChildRegistryContext);
}
