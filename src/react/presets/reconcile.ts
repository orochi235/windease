import { useEffect, useRef, useState } from 'react';
import { containerStrategy } from '../../focus/strategy-visibility.js';
import type { Node, NodeHints, NodeId, Store, StrategyRegistry } from '../../index.js';
import { reconcileContainerConfig, reconcileHints, reconcilePlacement } from '../../index.js';
import { type LockSet, resolveLock } from '../../lock.js';
import { assertPlacementProp, reconciliationOptionsFor } from '../../reconcile.js';
import { sameConfig } from '../../same-config.js';
import { containerInstallations } from '../../store/installation.js';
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

/** Track which container received the JSX declarations. Strategy and config
 * writes within that installation leave the baseline intact. */
export function useContainerDeclarationTarget() {
  const previous = useRef<
    { lifecycle: Node['lifecycle']; installation: object | undefined } | undefined
  >(undefined);
  return (node: Node): boolean => {
    const { lifecycle } = node;
    const installation = containerInstallations.get(lifecycle);
    const last = previous.current;
    if (last?.lifecycle === lifecycle && last.installation === installation) return false;
    previous.current = { lifecycle, installation };
    return last !== undefined;
  };
}

export function reconcileStrategy(
  store: Store,
  id: NodeId,
  next: string,
  prev: string | undefined,
): string | undefined {
  if (prev === next || store.truth.isLocked(id, 'arrange')) return prev;
  store.setStrategy(id, next);
  return next;
}

/** Interpret declared config in the strategy that owns the live container. */
export function reconcilePresetConfig(
  store: Store,
  id: NodeId,
  next: unknown,
  previous: unknown,
  registry: StrategyRegistry | null,
): unknown {
  const node = store.truth.getNode(id);
  return reconcileContainerConfig(
    store,
    id,
    next,
    previous,
    reconciliationOptionsFor(
      node && registry ? containerStrategy(store, node, { drawnBy: registry }) : undefined,
    ),
  );
}

export function usePresetReconciler(props: CommonBindingProps) {
  const declaredLock = useRef<
    { lifecycle: Node['lifecycle']; lock: LockSet | undefined } | undefined
  >(undefined);
  // Keyed by lifecycle: a record registered again never held the last declaration.
  const declaredHints = useRef<{ lifecycle?: Node['lifecycle']; hints: NodeHints | undefined }>({
    hints: props.hints,
  });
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
    const lifecycle = store.truth.getNode(id)?.lifecycle;
    const { current: before } = declaredHints;
    const sameNode = before.lifecycle === undefined || before.lifecycle === lifecycle;
    const prev = sameNode ? before.hints : undefined;
    if (props.hints !== undefined || prev !== undefined) {
      reconcileHints(store, id, props.hints ?? {}, prev);
    }
    if (lifecycle) declaredHints.current = { lifecycle, hints: props.hints };
    if (props.placement !== undefined && store.truth.getNode(id)?.membership) {
      reconcilePlacement(store, id, props.placement);
    }
    reconcileLock(store, id);
  };
  return { reconcile, reconcileLock };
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
