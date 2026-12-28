import { useLayoutEffect, useMemo, useRef } from 'react';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { Node, NodeHints, NodeId, PlacementCommit } from '../../index.js';
import { paintDepthsFor, paintRankOf } from '../../paint-rank.js';
import type { ElementInput } from '../../view-dom.js';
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

/** A missing scroll element leaves viewport measurement to the shell. */
export function presetViewportTarget(shell: ElementInput, scrollRef?: ElementInput): ElementInput {
  return scrollRef ?? shell;
}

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
  rendersImperative = false,
): Pick<LayoutInfo, 'flowOrder' | 'flowDepth'> {
  const config = useNodeSelector(id, (node) => node.container?.config);
  const raises = readRaiseConfig(config) !== undefined;
  const ranked = isFlow && (raises || children.some((child) => paintRankOf(child) !== 0));
  const firstImperative = rendersImperative
    ? children.findIndex(
        (child) => !registry.entry(child.id) && child.lifecycle.state === 'visible',
      )
    : -1;
  const mixedOrder =
    firstImperative >= 0 &&
    children.some((child, index) => index > firstImperative && registry.entry(child.id));
  const managesOrder =
    isFlow &&
    (declaresSort ||
      mixedOrder ||
      ranked ||
      children.some(
        (child) =>
          registry.entry(child.id)?.order !== undefined ||
          child.membership?.placement.pinned === true,
      ) ||
      readReorderConfig(config) !== undefined);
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
export function usePlacementControl(id: NodeId, commit: PlacementCommit | undefined): void {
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
  useLayoutEffect(() => {
    if (!enabled) return;
    const handler: PlacementCommit = (next, change) => {
      const { pinned: _pinned, ...placement } = next;
      latest.current?.(placement, change);
    };
    const registrations = new Map<RegisterPlacementControl, () => void>();
    let parentId: NodeId | undefined;
    const sync = () => {
      parentId = store.truth.getNode(id)?.membership?.parentId;
      const registered = parentId === undefined ? undefined : placementHostsFor(store, parentId);
      // A custom LayoutScope can still provide its own registration API.
      const scoped =
        parentId !== undefined && parentId === (containerId ?? contextParent)
          ? registerPlacementControl
          : undefined;
      const active = new Set(registered);
      if (scoped) active.add(scoped);
      for (const [register, off] of registrations) {
        if (!active.has(register)) {
          off();
          registrations.delete(register);
        }
      }
      for (const register of active) {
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
  }, [store, id, contextParent, containerId, registerPlacementControl, enabled]);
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
