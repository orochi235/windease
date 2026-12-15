import { useLayoutEffect, useMemo, useRef } from 'react';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { Node, NodeId, PlacementCommit } from '../../index.js';
import { useNodeSelector } from '../hooks.js';
import { type LayoutInfo, useLayoutContext } from '../LayoutContext.js';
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

/** Let CSS flow follow the Store order when declared sorting or gestures manage it. */
export function usePresetFlowOrder(
  id: NodeId,
  isFlow: boolean,
  children: readonly Node[],
  declaresSort = false,
): ReadonlyMap<NodeId, number> | undefined {
  const config = useNodeSelector(id, (node) => node.container?.config);
  const managesOrder =
    isFlow &&
    (declaresSort ||
      children.some((child) => child.order !== undefined) ||
      readReorderConfig(config) !== undefined ||
      readRaiseConfig(config) !== undefined);
  return useMemo(
    () => (managesOrder ? new Map(children.map(({ id }, index) => [id, index])) : undefined),
    [children, managesOrder],
  );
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
