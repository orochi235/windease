import { useCallback, useLayoutEffect, useMemo, useReducer, useRef } from 'react';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { Node, NodeId, PlacementCommit } from '../../index.js';
import {
  explicitOrderOfReorder,
  previousOrderOfReorder,
  reorderWasRaise,
} from '../../store/events.js';
import { useNodeSelector } from '../hooks.js';
import { type LayoutInfo, useLayoutContext } from '../LayoutContext.js';
import { type ChildRegistryAPI, useParentId } from '../ParentContext.js';
import { useStore } from '../Provider.js';
import {
  placementHostsFor,
  type RegisterPlacementControl,
  subscribePlacementHosts,
} from '../placement-hosts.js';
import type { PresetShellProps } from './shell/types.js';

/** Read the live strategy even when the preset has no layout host yet. */
export function usePresetStrategy(id: NodeId): string | undefined {
  const store = useStore();
  return (
    useNodeSelector(id, (node) => node.container?.strategyId) ??
    store.getNodeTruth(id)?.container?.strategyId
  );
}

/** Keep CSS slots independent of the order used to raise a pane. */
export function usePresetFlowLayout(
  id: NodeId,
  isFlow: boolean,
  children: readonly Node[],
  registry: ChildRegistryAPI,
  declaresSort = false,
): {
  flowLayout: Pick<LayoutInfo, 'flowOrder' | 'flowDepth'>;
  updateDeclaredFlowOrder: (order: readonly NodeId[]) => void;
} {
  const store = useStore();
  const config = useNodeSelector(id, (node) => node.container?.config);
  const raises = readRaiseConfig(config) !== undefined;
  const managesOrder =
    isFlow &&
    (declaresSort ||
      children.some(
        (child) =>
          registry.entry(child.id)?.order !== undefined ||
          typeof child.membership?.placement?.pinned === 'number',
      ) ||
      readReorderConfig(config) !== undefined ||
      raises);
  const held = useRef<{ parent: NodeId; order: readonly NodeId[] } | null>(null);
  const [, redraw] = useReducer((revision: number) => revision + 1, 0);
  const updateDeclaredFlowOrder = useCallback(
    (order: readonly NodeId[]) => {
      if (!held.current || held.current.parent !== id) return;
      held.current = { parent: id, order };
      redraw();
    },
    [id],
  );
  useLayoutEffect(() => {
    if (!isFlow || !raises) return;
    const offReorder = store.events.on('node.reordered', (event) => {
      if (event.parentId !== id) return;
      const explicit = explicitOrderOfReorder(event);
      if (explicit) {
        if (store.getNodeTruth(id)?.container?.childOrder === explicit) {
          held.current = { parent: id, order: explicit };
        }
        return;
      }
      if (reorderWasRaise(event)) {
        const previous = previousOrderOfReorder(event);
        if (previous && held.current === null) held.current = { parent: id, order: previous };
        return;
      }
      if (held.current) {
        const current = store.getNodeTruth(id)?.container?.childOrder ?? [];
        const order = held.current.order.filter((child) => child !== event.id);
        const forward = event.toIndex > event.fromIndex;
        const siblings = forward
          ? current.slice(0, event.toIndex).reverse()
          : current.slice(event.toIndex + 1);
        const anchor = siblings.find((child) => order.includes(child));
        const at =
          anchor === undefined
            ? forward
              ? order.length
              : 0
            : order.indexOf(anchor) + Number(forward);
        order.splice(at, 0, event.id);
        held.current = { parent: id, order };
      }
    });
    const offMove = store.events.on('node.moved', (event) => {
      if (!held.current || (id !== event.fromParentId && id !== event.toParentId)) return;
      const visual = held.current.order.filter((child) => child !== event.id);
      if (id === event.toParentId) {
        const current = store.getNodeTruth(id)?.container?.childOrder ?? [];
        const anchor = current.slice(event.toIndex + 1).find((child) => visual.includes(child));
        visual.splice(anchor === undefined ? visual.length : visual.indexOf(anchor), 0, event.id);
      }
      held.current = { parent: id, order: visual };
    });
    const offUnregister = store.events.on('node.unregistered', ({ id: child }) => {
      if (held.current?.order.includes(child)) {
        held.current = { parent: id, order: held.current.order.filter((id) => id !== child) };
      }
    });
    return () => {
      offReorder();
      offMove();
      offUnregister();
      held.current = null;
    };
  }, [store, id, isFlow, raises]);
  const saved = raises && held.current?.parent === id ? held.current.order : undefined;
  const flowLayout = useMemo(() => {
    if (!managesOrder) return {};
    const rank = new Map(children.map((child, index) => [child.id, index]));
    const flowOrder = new Map<NodeId, number>();
    for (const child of saved ?? []) if (rank.has(child)) flowOrder.set(child, flowOrder.size);
    for (const child of rank.keys())
      if (!flowOrder.has(child)) flowOrder.set(child, flowOrder.size);
    const pins = new Map<number, NodeId>();
    for (const child of children) {
      const pin = child.membership?.placement?.pinned;
      if (typeof pin === 'number') pins.set(pin, child.id);
    }
    if (pins.size > 0) {
      const pinned = new Set(pins.values());
      const flexible = [...flowOrder.keys()].filter((child) => !pinned.has(child));
      flowOrder.clear();
      let next = 0;
      for (let slot = 0; slot < children.length; slot++) {
        const child = pins.get(slot) ?? flexible[next++];
        if (child !== undefined) flowOrder.set(child, slot);
      }
    }
    return { flowOrder, ...(raises ? { flowDepth: rank } : {}) };
  }, [children, saved, managesOrder, raises]);
  return { flowLayout, updateDeclaredFlowOrder };
}

/** Registers `commit` on the mounted layout hosts of the child's store parent. */
export function usePlacementControl(id: NodeId, commit: PlacementCommit | undefined): void {
  const store = useStore();
  const contextParent = useParentId();
  const { registerPlacementControl } = useLayoutContext();
  const latest = useRef(commit);
  useLayoutEffect(() => {
    latest.current = commit;
  }, [commit]);
  // Registration turns on the presence of a handler, not its identity: an
  // inline arrow is a new function every render, and depending on it would
  // unregister and re-register the control on each one. The ref keeps the
  // call current without that churn.
  const enabled = commit !== undefined;
  useLayoutEffect(() => {
    if (!enabled) return;
    const handler: PlacementCommit = (next, change) => {
      const { pinned: _pinned, ...placement } = next;
      latest.current?.(placement, change);
    };
    const registrations = new Map<RegisterPlacementControl, () => void>();
    let parentId: NodeId | undefined;
    const sync = () => {
      parentId = store.getNodeTruth(id)?.membership?.parentId;
      const registered = parentId === undefined ? undefined : placementHostsFor(store, parentId);
      // A custom LayoutScope can still provide its own registration API.
      const fallback = parentId === contextParent ? registerPlacementControl : undefined;
      const hosts = registered ?? (fallback ? [fallback] : []);
      const active = new Set(hosts);
      for (const [register, off] of registrations) {
        if (!active.has(register)) {
          off();
          registrations.delete(register);
        }
      }
      for (const register of hosts) {
        if (!registrations.has(register)) registrations.set(register, register(id, handler));
      }
    };
    const changed = (event: { id: NodeId }) => {
      if (event.id === id) sync();
    };
    const stopRegistration = store.events.on('node.registered', (event) => {
      if (event.id !== id) return;
      for (const off of registrations.values()) off();
      registrations.clear();
      sync();
    });
    const stopHosts = subscribePlacementHosts(store, (parent) => {
      if (parent === parentId) sync();
    });
    const events = (['node.unregistered', 'node.moved'] as const).map((event) =>
      store.events.on(event, changed),
    );
    sync();
    return () => {
      stopHosts();
      stopRegistration();
      for (const off of events) off();
      for (const off of registrations.values()) off();
    };
  }, [store, id, contextParent, registerPlacementControl, enabled]);
}

/** The measurement box a node's `hints.sizing` asks for, bound to whichever
 *  container is providing layout above. Read before this preset provides a
 *  scope of its own, so a nested container measures against its parent. */
export function useMeasure(id: NodeId, parent: LayoutInfo): PresetShellProps['measure'] {
  const sizing = useNodeSelector(id, (node) => node.hints?.sizing);
  if (!parent.observeNatural && !parent.preserveChildBoxes) return undefined;
  return {
    observe: sizing ? parent.observeNatural : undefined,
    widthByContent: sizing?.w === 'content',
  };
}
