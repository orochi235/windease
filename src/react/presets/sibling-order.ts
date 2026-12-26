import { type RefObject, useInsertionEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { type ChildSort, preserveStoreOrder } from '../../child-sort.js';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { NodeId } from '../../index.js';
import { reconcileChildOrder } from '../../index.js';
import { useGeometryRegistry } from '../focus/useGeometrySource.js';
import { useChildren, useNodeSelector } from '../hooks.js';
import type { ChildEntry, ChildRegistryAPI } from '../ParentContext.js';
import { useStore } from '../Provider.js';
import { useElementBinding } from '../useContainerLayout.js';
import { hasJSXOwner } from '../useNodeBinding.js';
import { useForceRerenderOnLockChange } from './reconcile.js';

/**
 * Keep a container's `childOrder` in step with the children its JSX host declares, and
 * tell keyboard moves whether the user may rearrange them. `registry` is `null` when
 * another host of the same container collects the declarations.
 */
export function useSiblingOrder(
  id: NodeId,
  elementRef: RefObject<Element | null>,
  registry: ChildRegistryAPI | null,
  sort: ChildSort | undefined,
): void {
  const store = useStore();
  const container = useNodeSelector(id, (node) => node.container);
  const children = useChildren(id);
  const geometryRegistry = useGeometryRegistry();
  const userArranged =
    readReorderConfig(container?.config) !== undefined ||
    readRaiseConfig(container?.config) !== undefined;
  const allowsSiblingReorder =
    sort === preserveStoreOrder ||
    (sort === undefined && (userArranged || !children.some((child) => hasJSXOwner(store, child))));
  const declares = container !== undefined && registry !== null;
  const bindSiblingReorder = useMemo(
    () =>
      declares && geometryRegistry
        ? (element: Element) =>
            geometryRegistry.registerSiblingReorder(id, allowsSiblingReorder, element)
        : null,
    [id, declares, allowsSiblingReorder, geometryRegistry],
  );
  useElementBinding(elementRef, bindSiblingReorder);
  // Start this render's order observations; memoized children keep their entries.
  registry?.reset();
  useInsertionEffect(() => registry?.begin());

  // A pending sibling-order reconciliation that skipped for lock.arrange
  // needs a re-render on unlock to re-run the effect below.
  useForceRerenderOnLockChange(store, id);

  // After children render and self-report, reconcile sibling order.
  const appliedSort = useRef<{
    store: typeof store;
    parentId: NodeId;
    sort: ChildSort;
    children: ChildEntry[];
    membershipPins: ReadonlyMap<NodeId, number | null>;
  } | null>(null);
  useLayoutEffect(() => {
    if (!registry) return;
    const view = store.truth.getContainerView(id);
    if (!view) {
      appliedSort.current = null;
      return;
    }
    // Drop reported entries that aren't children of THIS parent: a preset can
    // override parentId to point elsewhere and still report to the nearest
    // ChildRegistry by context. Core drops them too; doing it here keeps the
    // observed list honest about what JSX actually nested.
    const currentSet = new Set(view.childOrder);
    const observed = registry
      .snapshot()
      .filter((e) => currentSet.has(e.id))
      .map((e) => ({ id: e.id, order: e.order }));
    // An unchanged sort declaration leaves store-side depth changes intact.
    // A pending declaration is retried after an arrange lock is removed.
    if (sort) {
      const prior = appliedSort.current;
      const membershipPins = new Map(
        view.childOrder.map((child) => [child, store.truth.getPinnedIndex(child)]),
      );
      if (
        prior?.store === store &&
        prior.parentId === id &&
        prior.sort === sort &&
        prior.children.length === observed.length &&
        prior.membershipPins.size === membershipPins.size &&
        [...membershipPins].every(([child, pin]) => prior.membershipPins.get(child) === pin) &&
        prior.children.every(
          (child, i) => child.id === observed[i]?.id && Object.is(child.order, observed[i]?.order),
        )
      )
        return;
      if (!store.truth.isLocked(id, 'arrange')) {
        appliedSort.current = { store, parentId: id, sort, children: observed, membershipPins };
      }
    } else appliedSort.current = null;
    // A container whose children the user reorders or raises owns their
    // arrangement, so declared JSX order would revert it on the next render.
    const effectiveSort = sort ?? (userArranged ? preserveStoreOrder : undefined);
    reconcileChildOrder(store, id, observed, effectiveSort ? { sort: effectiveSort } : undefined);
  });
}
