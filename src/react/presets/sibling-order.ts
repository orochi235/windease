import { type RefObject, useInsertionEffect, useLayoutEffect, useMemo } from 'react';
import { type ChildSort, preserveStoreOrder } from '../../child-sort.js';
import { readRaiseConfig, readReorderConfig } from '../../container-config.js';
import type { NodeId } from '../../index.js';
import { reconcileChildOrder } from '../../index.js';
import { useGeometryRegistry } from '../focus/useGeometrySource.js';
import { useNodeSelector } from '../hooks.js';
import type { ChildRegistryAPI } from '../ParentContext.js';
import { useStore } from '../Provider.js';
import { useElementBinding } from '../useContainerLayout.js';
import { useForceRerenderOnLockChange } from './reconcile.js';

/** Whether the container's config leaves its arrangement to the user. */
function readUserArranged(config: unknown): boolean {
  return readReorderConfig(config) !== undefined || readRaiseConfig(config) !== undefined;
}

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
  const geometryRegistry = useGeometryRegistry();
  const declares = container !== undefined && registry !== null;
  const bindSiblingReorder = useMemo(
    () =>
      declares && geometryRegistry && registry
        ? (element: Element) =>
            geometryRegistry.registerSiblingReorder(
              id,
              () =>
                sort === preserveStoreOrder ||
                (sort === undefined &&
                  (readUserArranged(store.truth.getNode(id)?.container?.config) ||
                    !registry
                      .snapshot()
                      .some(({ id: child }) => store.truth.getParent(child)?.id === id))),
              element,
            )
        : null,
    [id, declares, geometryRegistry, registry, sort, store],
  );
  useElementBinding(elementRef, bindSiblingReorder);
  // Start this render's order observations; memoized children keep their entries.
  registry?.reset();
  useInsertionEffect(() => registry?.begin());

  // A pending sibling-order reconciliation that skipped for lock.arrange
  // needs a re-render on unlock to re-run the effect below.
  useForceRerenderOnLockChange(store, id);

  // After children render and self-report, reconcile sibling order.
  useLayoutEffect(() => {
    if (!registry) return;
    const view = store.truth.getContainerView(id);
    if (!view) return;
    // Drop reported entries that aren't children of THIS parent: a preset can
    // override parentId to point elsewhere and still report to the nearest
    // ChildRegistry by context. Core drops them too; doing it here keeps the
    // observed list honest about what JSX actually nested.
    const currentSet = new Set(view.childOrder);
    const observed = registry
      .snapshot()
      .filter((e) => currentSet.has(e.id))
      .map((e) => ({ id: e.id, order: e.order }));
    // A container whose children the user reorders or raises owns their
    // arrangement, so declared JSX order would revert it on the next render. Read from
    // truth like the order itself: under a throttle the published config can be older.
    const keepsOrder = readUserArranged(store.truth.getNode(id)?.container?.config);
    const effectiveSort = sort ?? (keepsOrder ? preserveStoreOrder : undefined);
    reconcileChildOrder(store, id, observed, effectiveSort ? { sort: effectiveSort } : undefined);
  });
}
