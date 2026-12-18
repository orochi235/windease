import { useMemo, useSyncExternalStore } from 'react';
import type { Node, NodeId } from '../index.js';
import { useStore } from './Provider.js';

const EMPTY: readonly Node[] = [];
const EMPTY_IDS: readonly NodeId[] = [];

/**
 * Subscribe to the published records `readIds` names, as an array that keeps
 * its identity until one of those records is replaced or the list changes.
 *
 * Keyed on the records themselves rather than the id list: a `setMeta` or a
 * hide replaces a record and leaves every id where it was, and under a
 * throttle policy a child held by dwell or a later stagger wave publishes in a
 * flush that leaves its parent untouched.
 */
function useRecords(parentId?: NodeId): readonly Node[] {
  const store = useStore();
  const read = useMemo(() => {
    // A render for a different parent may suspend before this reader is replaced.
    let cached = EMPTY;
    return () => {
      const ids =
        parentId === undefined
          ? store.published.rootIds
          : store.published.getNode(parentId)?.container?.childOrder;
      const next: Node[] = [];
      let same = true;
      for (const id of ids ?? EMPTY_IDS) {
        const n = store.published.getNode(id);
        if (!n) continue;
        if (cached[next.length] !== n) same = false;
        next.push(n);
      }
      if (same && next.length === cached.length) return cached;
      cached = next.length === 0 ? EMPTY : next;
      return cached;
    };
  }, [store, parentId]);
  return useSyncExternalStore((cb) => store.subscribe(cb), read, read);
}

/**
 * Subscribe to one node, re-rendering whenever its record is replaced.
 * `undefined` while the id is unknown or, under a throttle policy, not yet
 * published. Cheap enough to call per component — the store hands back the
 * same reference until something actually changes.
 * @group Hooks
 */
export function useNode(id: NodeId): Node | undefined {
  const store = useStore();
  const getNode = () => store.published.getNode(id);
  return useSyncExternalStore((cb) => store.subscribe(cb), getNode, getNode);
}

/**
 * Subscribe to a derived slice of one node. `select` runs on every store
 * snapshot read, including reads without a Store mutation. Return a stable
 * value for unchanged input. Allocating an object or array on every read can
 * cause React to render repeatedly and exceed its update depth.
 * @group Hooks
 */
export function useNodeSelector<T>(id: NodeId, select: (n: Node) => T): T | undefined {
  const store = useStore();
  const read = () => {
    const n = store.published.getNode(id);
    return n ? select(n) : undefined;
  };
  return useSyncExternalStore((cb) => store.subscribe(cb), read, read);
}

/**
 * A container's children, in `childOrder`, with unpublished ids omitted. The
 * returned array is referentially stable until the membership, the published
 * set, or one of the child records actually changes, so it is safe as a
 * dependency.
 * @group Hooks
 */
export function useChildren(parentId: NodeId): readonly Node[] {
  return useRecords(parentId);
}

/**
 * The single focused node, or `undefined` when nothing holds focus. Tracks the
 * store's focus invariant, not the DOM's `activeElement`.
 * @group Hooks
 */
export function useFocusedNode(): Node | undefined {
  const store = useStore();
  const read = () => store.published.focusedId;
  const focusedId = useSyncExternalStore((cb) => store.subscribe(cb), read, read);
  return useNode(focusedId ?? (undefined as unknown as NodeId));
}

/**
 * Every parentless node, in registration order. The entry point for rendering
 * a tree whose roots the consumer doesn't name explicitly.
 * @group Hooks
 */
export function useRootNodes(): readonly Node[] {
  return useRecords();
}

/**
 * A node's free-form `activity` bag — the channel for high-frequency signals a
 * strategy reads (recency, unread counts) that shouldn't churn `node.meta`.
 * @group Hooks
 */
export function useActivity(id: NodeId): Record<string, unknown> | undefined {
  return useNodeSelector(id, (node) => node.activity);
}
