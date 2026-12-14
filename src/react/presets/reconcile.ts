import { useEffect, useRef, useState } from 'react';
import type { NodeId, Store } from '../../index.js';
import { reconcileHints, reconcilePinned, reconcilePlacement } from '../../index.js';
import { assertPlacementProp } from '../../reconcile.js';
import type { CommonBindingProps } from './props.js';

/** Forces a re-render when `targetId`'s lock changes. Nothing else re-renders
 *  the caller on a bare lock flip, so a render-time reconcile gated on
 *  `isLocked(targetId, ...)` would otherwise stay stuck after an unlock. */
export function useForceRerenderOnLockChange(store: Store, targetId: NodeId | undefined): void {
  const [, forceRerender] = useState(0);
  useEffect(() => {
    if (targetId === undefined) return;
    return store.events.on('node.lockChanged', (e) => {
      if (e.id === targetId) forceRerender((t) => t + 1);
    });
  }, [store, targetId]);
}

export function reconcileStrategy(store: Store, id: NodeId, next: string, prev: string): string {
  if (prev === next || store.isLocked(id, 'arrange')) return prev;
  store.setStrategy(id, next);
  return next;
}

export function usePresetReconciler(props: CommonBindingProps) {
  const declaredLock = useRef(false);
  const declaredRender = useRef(props.hints?.render);
  const reconcileLock = (store: Store, id: NodeId) => {
    if (props.lock !== undefined) store.setLock(id, props.lock);
    else if (declaredLock.current) store.setLock(id, false);
    declaredLock.current = props.lock !== undefined;
  };
  const reconcile = (store: Store, id: NodeId) => {
    if (props.meta !== undefined) {
      // setMeta is a patch (not a replace), so the JSX_OWNER_META_KEY marker
      // stamped by useNodeBinding survives untouched.
      store.setMeta(id, props.meta);
    }
    if (props.hints !== undefined) reconcileHints(store, id, props.hints);
    if (declaredRender.current !== undefined && props.hints?.render === undefined) {
      store.setHints(id, { render: undefined });
    }
    declaredRender.current = props.hints?.render;
    if (props.placement !== undefined && store.getNodeTruth(id)?.membership) {
      reconcilePlacement(store, id, props.placement);
    } else {
      assertPlacementProp(id, props.placement);
    }
    reconcileLock(store, id);
    if (props.pinned !== undefined) reconcilePinned(store, id, props.pinned);
  };
  return { reconcile, reconcileLock };
}

/** The `hidden` prop, applied to the store. Passed to `useNodeBinding` as its
 *  `lifecycle`, so it runs after commit rather than during render. */
export function lifecycleFor(hidden: boolean | undefined) {
  return (store: Store, id: NodeId) => {
    // Truth, not the published record: a throttled store can still be
    // publishing the last transition, and resending it is illegal.
    const state = store.getNodeTruth(id)?.lifecycle.state;
    if (state === undefined) return;
    if (hidden) {
      // The lifecycle reaches `hidden` only through `visible`.
      if (state === 'mounted') store.showNode(id);
      if (state !== 'hidden') store.hideNode(id, { force: true });
    } else if (hidden === false || state === 'mounted') {
      // Unset, it shows the node once and leaves later hides to whoever made them.
      if (state !== 'visible') store.showNode(id);
    }
  };
}
