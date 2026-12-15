import { useLayoutEffect, useMemo, useRef } from 'react';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { Node, NodeId, PlacementCommit } from '../../index.js';
import { previousOrderOfReorder, reorderWasRaise } from '../../store/events.js';
import { useNodeSelector } from '../hooks.js';
import { type LayoutInfo, useLayoutContext } from '../LayoutContext.js';
import type { ChildRegistryAPI } from '../ParentContext.js';
import { useStore } from '../Provider.js';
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
): Pick<LayoutInfo, 'flowOrder' | 'flowDepth'> {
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
  useLayoutEffect(() => {
    if (!isFlow || !raises) return;
    const offReorder = store.events.on('node.reordered', (event) => {
      if (event.parentId !== id) return;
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
    return () => {
      offReorder();
      offMove();
      held.current = null;
    };
  }, [store, id, isFlow, raises]);
  return useMemo(() => {
    if (!managesOrder) return {};
    const rank = new Map(children.map((child, index) => [child.id, index]));
    const saved = raises && held.current?.parent === id ? held.current.order : undefined;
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
  }, [children, id, managesOrder, raises]);
}

/** Registers `commit` as `id`'s placement control on whichever container is
 *  providing layout above. Absent context (a Panel outside a laid-out parent)
 *  is a no-op rather than an error — the same component renders both ways. */
export function usePlacementControl(id: NodeId, commit: PlacementCommit | undefined): void {
  const store = useStore();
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
    if (!enabled || !registerPlacementControl) return;
    const handler: PlacementCommit = (next, change) => {
      const { pinned: _pinned, ...placement } = next;
      latest.current?.(placement, change);
    };
    let ownerParent = store.getNodeTruth(id)?.membership?.parentId;
    let unregister = registerPlacementControl(id, handler);
    const register = () => {
      unregister();
      unregister = registerPlacementControl(id, handler);
    };
    const stopRegistration = store.events.on('node.registered', ({ id: registered }) => {
      if (registered !== id) return;
      ownerParent = store.getNodeTruth(id)?.membership?.parentId;
      register();
    });
    const stopMove = store.events.on('node.moved', (event) => {
      if (
        event.id === id &&
        event.toParentId === ownerParent &&
        event.fromParentId !== ownerParent
      ) {
        register();
      }
    });
    return () => {
      stopRegistration();
      stopMove();
      unregister();
    };
  }, [store, id, registerPlacementControl, enabled]);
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
