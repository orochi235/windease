import { useEffect, useRef, useState } from 'react';
import type { Node, NodeId, Store } from '../../index.js';
import { reconcileHints, reconcilePlacement } from '../../index.js';
import { type LockSet, resolveLock } from '../../lock.js';
import { assertPlacementProp } from '../../reconcile.js';
import { sameConfig } from '../../same-config.js';
import { notifyOrHold } from '../renderWrites.js';
import { JSX_OWNER_META_KEY } from '../useNodeBinding.js';
import type { CommonBindingProps } from './props.js';

/** Forces a re-render when `targetId`'s lock changes. Nothing else re-renders
 *  the caller on a bare lock flip, so a render-time reconcile gated on
 *  `isLocked(targetId, ...)` would otherwise stay stuck after an unlock. */
export function useForceRerenderOnLockChange(
  store: Store,
  id: NodeId,
  target: 'self' | 'parent' = 'self',
): void {
  const [, forceRerender] = useState(0);
  useEffect(() => {
    return store.events.on('node.lockChanged', (e) => {
      const targetId = target === 'parent' ? store.truth.getNode(id)?.membership?.parentId : id;
      if (e.id === targetId) notifyOrHold(() => forceRerender((t) => t + 1));
    });
  }, [store, id, target]);
}

export function reconcileStrategy(store: Store, id: NodeId, next: string, prev: string): string {
  if (prev === next || store.truth.isLocked(id, 'arrange')) return prev;
  store.setStrategy(id, next);
  return next;
}

interface PlacementProposal {
  store: Store;
  id: NodeId;
  lifecycle: Node['lifecycle'];
  parent: NodeId;
  declared: CommonBindingProps['placement'];
  removed: [string, unknown][];
}

export function usePresetReconciler(props: CommonBindingProps, controlledPlacement = false) {
  const declaredLock = useRef<
    { lifecycle: Node['lifecycle']; lock: LockSet | undefined } | undefined
  >(undefined);
  const declaredRender = useRef(props.hints?.render);
  const declaredPlacement = useRef<
    { store: Store; id: NodeId; lifecycle: Node['lifecycle']; keys: string[] } | undefined
  >(undefined);
  const placementProposals = useRef(new WeakMap<object, PlacementProposal>());
  const latestProposal = useRef<{ next: object; proposal: PlacementProposal } | undefined>(
    undefined,
  );
  const rememberPlacement = (store: Store, id: NodeId, next: Readonly<Record<string, unknown>>) => {
    const node = store.truth.getNode(id);
    const membership = node?.membership;
    if (!membership) return;
    const removed = Object.entries(membership.placement).filter(
      ([key]) => key !== 'pinned' && !Object.hasOwn(next, key),
    );
    const proposal: PlacementProposal = {
      store,
      id,
      lifecycle: node.lifecycle,
      parent: membership.parentId,
      declared: props.placement,
      removed,
    };
    latestProposal.current = { next, proposal };
    if (removed.length !== 0) placementProposals.current.set(next, proposal);
  };
  const reconcileLock = (store: Store, id: NodeId) => {
    const node = store.truth.getNode(id);
    if (!node) return;
    const lock = props.lock === undefined ? undefined : resolveLock(node, props.lock);
    const before = declaredLock.current;
    const sameNode = before?.lifecycle === node.lifecycle;
    // An imperative lock change can cause a preset render and unblock a pin.
    // Reapply the declaration only when it changes or a record is registered again.
    if (sameNode && sameConfig(before.lock, lock)) return;
    declaredLock.current = { lifecycle: node.lifecycle, lock };
    if (lock !== undefined || (sameNode && before.lock !== undefined)) {
      store.setLock(id, lock ?? false);
    }
  };
  const reconcile = (store: Store, id: NodeId) => {
    assertPlacementProp(id, props.placement);
    if (props.meta !== undefined) {
      const { [JSX_OWNER_META_KEY]: _owner, ...meta } = props.meta;
      store.setMeta(id, meta);
    }
    if (props.hints !== undefined) reconcileHints(store, id, props.hints);
    if (declaredRender.current !== undefined && props.hints?.render === undefined) {
      store.setHints(id, { render: undefined });
    }
    declaredRender.current = props.hints?.render;
    const node = store.truth.getNode(id);
    const before = declaredPlacement.current;
    const declared = props.placement;
    const wasControlledHere =
      before?.store === store && before.id === id && before.lifecycle === node?.lifecycle;
    if (
      node?.membership &&
      (declared !== undefined || (controlledPlacement && wasControlledHere))
    ) {
      let patch = declared ?? {};
      let accepted: PlacementProposal | undefined;
      if (controlledPlacement) {
        // Only remove prior declarations and deletions from a proposal the
        // host fed back. Unrelated placement state, including its pin, remains.
        patch = Object.assign(Object.create(null), patch);
        if (wasControlledHere) {
          for (const key of before.keys) {
            if (!Object.hasOwn(patch, key)) patch[key] = undefined;
          }
        }
        const latest = latestProposal.current;
        const proposal =
          declared === undefined
            ? undefined
            : (placementProposals.current.get(declared) ??
              (latest && declared !== latest.proposal.declared && sameConfig(declared, latest.next)
                ? latest.proposal
                : undefined));
        if (
          proposal?.store === store &&
          proposal.id === id &&
          proposal.lifecycle === node.lifecycle &&
          proposal.parent === node.membership.parentId
        ) {
          accepted = proposal;
          for (const [key, value] of proposal.removed) {
            if (!Object.hasOwn(patch, key) && Object.is(node.membership.placement[key], value)) {
              patch[key] = undefined;
            }
          }
        }
      }
      reconcilePlacement(store, id, patch);
      if (accepted && declared) {
        placementProposals.current.delete(declared);
        const latest = latestProposal.current;
        if (latest?.proposal === accepted) {
          placementProposals.current.delete(latest.next);
          latestProposal.current = undefined;
        }
      }
      declaredPlacement.current = controlledPlacement
        ? { store, id, lifecycle: node.lifecycle, keys: Object.keys(declared ?? {}) }
        : undefined;
    } else {
      declaredPlacement.current = undefined;
    }
    if (!controlledPlacement && latestProposal.current) {
      placementProposals.current = new WeakMap();
      latestProposal.current = undefined;
    }
    reconcileLock(store, id);
  };
  return { reconcile, reconcileLock, rememberPlacement };
}

const pendingInitialHides = new WeakMap<Node['lifecycle'], object>();

/** Apply declared visibility after React commits the preset. */
export function lifecycleFor(hidden: boolean | undefined) {
  return (store: Store, id: NodeId, deferInitialHide?: (hide: () => void) => void) => {
    const node = store.truth.getNode(id);
    if (!node || node.lifecycle.state === 'destroyed') return;
    const { lifecycle, membership } = node;
    const state = lifecycle.state;
    if (hidden) {
      if (pendingInitialHides.has(lifecycle)) return;
      if (state === 'mounted' && membership && deferInitialHide) {
        // Show every sibling before any first-mount hide can select a fallback.
        const ticket = {};
        pendingInitialHides.set(lifecycle, ticket);
        store.showNode(id);
        deferInitialHide(() => {
          if (pendingInitialHides.get(lifecycle) !== ticket) return;
          pendingInitialHides.delete(lifecycle);
          const current = store.truth.getNode(id);
          if (
            current?.lifecycle === lifecycle &&
            current.membership?.parentId === membership.parentId &&
            lifecycle.state === 'visible'
          )
            store.hideNode(id, { force: true });
        });
        return;
      }
      if (state === 'mounted') store.showNode(id);
      const current = store.truth.getNode(id);
      if (current?.lifecycle === lifecycle && lifecycle.state === 'visible') {
        store.hideNode(id, { force: true });
      }
    } else {
      pendingInitialHides.delete(lifecycle);
      // Unset, show the node once and leave later hides to whoever made them.
      if ((hidden === false || state === 'mounted') && state !== 'visible') store.showNode(id);
    }
  };
}
