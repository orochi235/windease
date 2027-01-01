import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import { bindPlacementControl } from '../../container-host/placement-bindings.js';
import type { Node, NodeHints, NodeId, PlacementCommit } from '../../index.js';
import { paintDepthsFor, paintRankOf } from '../../paint-rank.js';
import { type StoreChange, watchStoreChanges } from '../../store/changes.js';
import { scopeHosts } from '../container-layout/binding.js';
import { useNodeSelector } from '../hooks.js';
import { type LayoutInfo, useLayoutContext } from '../LayoutContext.js';
import { type ChildRegistryAPI, useParentId } from '../ParentContext.js';
import { useStore } from '../Provider.js';
import { hasJSXOwner, JSX_OWNER_META_KEY } from '../useNodeBinding.js';
import type { PresetShellProps } from './shell/types.js';

/** Read the live strategy even when the preset has no layout host yet. */
export function usePresetStrategy(id: NodeId): string | undefined {
  const store = useStore();
  return (
    useNodeSelector(id, (node) => node.container?.strategyId) ??
    store.truth.getNode(id)?.container?.strategyId
  );
}

/** Whether CSS arranges this preset's children: by the live hint, which the store can change
 *  under the JSX, and by the declared one until the node is registered. */
export function useFlowHint(id: NodeId, declared: NodeHints | undefined): boolean {
  const store = useStore();
  const published = useNodeSelector(id, (node) => node.hints?.render === 'flow');
  if (published !== undefined) return published;
  const node = store.truth.getNode(id);
  return (node ? node.hints : declared)?.render === 'flow';
}

/** CSS slots and paint depth for a flow preset's children. `childOrder` is
 *  the on-screen order (a flow raise ranks a pane instead of moving it), so
 *  slots follow the store and depth follows each pane's `placement.rank`. */
export function usePresetFlowLayout(
  id: NodeId,
  isFlow: boolean,
  children: readonly Node[],
  registry: ChildRegistryAPI,
  declaresSort = false,
  imperative?: ReadonlySet<NodeId>,
): Pick<LayoutInfo, 'flowOrder' | 'flowDepth'> {
  const config = useNodeSelector(id, (node) => node.container?.config);
  const arrangeLocked = useNodeSelector(id, (node) => node.lock?.arrange === true);
  const raises = readRaiseConfig(config) !== undefined;
  const ranked = isFlow && (raises || children.some((child) => paintRankOf(child) !== 0));
  const firstImperative = imperative?.size
    ? children.findIndex((child) => imperative.has(child.id) && child.lifecycle.state === 'visible')
    : -1;
  const mixedOrder =
    firstImperative >= 0 &&
    children.some((child, index) => index > firstImperative && registry.entry(child.id));
  let lockedChildren = 0;
  const managesOrder =
    isFlow &&
    (declaresSort ||
      mixedOrder ||
      ranked ||
      readReorderConfig(config) !== undefined ||
      children.some((child) => {
        if (registry.entry(child.id)?.order !== undefined || child.membership?.placement.pinned)
          return true;
        if (
          arrangeLocked &&
          child.lifecycle.state === 'visible' &&
          (imperative?.has(child.id) || registry.drawsHere(child.id))
        ) {
          lockedChildren++;
        }
        return lockedChildren >= 2;
      }));
  return useMemo(() => {
    if (!managesOrder) return {};
    const flowOrder = new Map(children.map((child, index) => [child.id, index]));
    if (!ranked) return { flowOrder };
    const visible = children.filter((child) => child.lifecycle.state === 'visible');
    const byId = new Map(visible.map((child) => [child.id, child]));
    const flowDepth = paintDepthsFor([...byId.keys()], (child) => paintRankOf(byId.get(child)));
    return { flowOrder, flowDepth };
  }, [children, managesOrder, ranked]);
}

/** Registers `commit` on the mounted layout hosts of the child's store parent. */
export function usePlacementControl(
  id: NodeId,
  ownerToken: string,
  commit: PlacementCommit | undefined,
): void {
  const store = useStore();
  const contextParent = useParentId();
  const { containerId, registerPlacementControl } = useLayoutContext();
  const latest = useRef(commit);
  useLayoutEffect(() => {
    latest.current = commit;
  }, [commit]);
  // Registration turns on the presence of a handler, not its identity: an
  // inline arrow is a new function every render, and depending on it would
  // unregister and re-register the control on each one. The ref keeps the
  // call current without that churn.
  const enabled = commit !== undefined;
  const handler = useCallback<PlacementCommit>((next, change) => {
    const { pinned: _pinned, ...placement } = next;
    latest.current?.(placement, change);
  }, []);
  const owns = useCallback(
    (node: Node) => node.meta?.[JSX_OWNER_META_KEY] === ownerToken && hasJSXOwner(store, node),
    [ownerToken, store],
  );
  useLayoutEffect(() => {
    if (enabled) return bindPlacementControl(store, id, owns, handler);
  }, [store, id, owns, handler, enabled]);
  useLayoutEffect(() => {
    if (!enabled || !registerPlacementControl || scopeHosts.has(registerPlacementControl)) return;

    // Custom scopes receive only settled changes. Built-in hosts consult
    // the binding at write time, even while a transaction is open.
    let registration: { lifecycle: Node['lifecycle']; off: () => void } | undefined;
    const sync = () => {
      const node = store.truth.getNode(id);
      const parent = node?.membership?.parentId;
      if (node && parent !== undefined && parent === (containerId ?? contextParent) && owns(node)) {
        if (registration?.lifecycle === node.lifecycle) return;
        registration?.off();
        registration = { lifecycle: node.lifecycle, off: registerPlacementControl(id, handler) };
      } else {
        registration?.off();
        registration = undefined;
      }
    };
    const stop = watchStoreChanges(store, {
      changed() {},
      settled({ name, payload }: StoreChange) {
        if (
          (name === 'node.registered' || name === 'node.unregistered' || name === 'node.moved') &&
          payload.id === id
        )
          sync();
      },
      undone: sync,
    });
    sync();
    return () => {
      stop();
      registration?.off();
    };
  }, [store, id, owns, handler, contextParent, containerId, registerPlacementControl, enabled]);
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
    heightByContent: sizing?.h === 'content',
  };
}
