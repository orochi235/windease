import { useId, useInsertionEffect, useLayoutEffect, useReducer, useRef } from 'react';
import { type Node, type NodeId, type Store, trace } from '../index.js';
import { useChildRegistryFromContext, useParentId } from './ParentContext.js';
import { useStore } from './Provider.js';
import { releaseHeld, writeDuringRender } from './renderWrites.js';

/** Children waiting to register until their committed JSX parent registers. */
const waitingByStore = new WeakMap<Store, Map<NodeId, Set<() => void>>>();

function waitForParent(store: Store, parentId: NodeId, restore: () => void): () => void {
  let byParent = waitingByStore.get(store);
  if (!byParent) {
    byParent = new Map();
    waitingByStore.set(store, byParent);
  }
  let waiting = byParent.get(parentId);
  if (!waiting) {
    waiting = new Set();
    byParent.set(parentId, waiting);
  }
  waiting.add(restore);
  const set = waiting;
  return () => {
    set.delete(restore);
    if (set.size === 0 && byParent.get(parentId) === set) byParent.delete(parentId);
  };
}

function restoreWaitingChildren(store: Store, parentId: NodeId): void {
  const byParent = waitingByStore.get(store);
  const waiting = byParent?.get(parentId);
  if (!waiting) return;
  byParent?.delete(parentId);
  for (const restore of waiting) restore();
}

/** `rehome` when it can take `id`'s children: an unmount must not throw, so a
 *  target already torn down, or one inside `id`, falls back to the cascade. */
function rehomeTarget(store: Store, id: NodeId, rehome: NodeId | undefined): NodeId | undefined {
  if (rehome === undefined || !store.isContainer(rehome)) return undefined;
  if (store.getAncestors(rehome).some((n) => n.id === id)) {
    trace('store', `rehome: ${rehome} sits inside ${id}; cascading instead`);
    return undefined;
  }
  return rehome;
}

export interface NodeBindingOptions {
  /** Explicit id from props. If absent, a stable auto-id is minted. */
  id?: NodeId;
  /** Optional explicit parentId override. If absent, uses ParentContext. */
  parentId?: NodeId;
  /** Sort key reported to the parent's ChildRegistry. */
  order?: number;
  /** Build the initial Node to register. Called exactly once per id. */
  factory: (id: NodeId, parentId: NodeId | null) => Node;
  /** Apply prop-derived state to the registered node after each commit. */
  reconcile?: (store: Store, id: NodeId) => void;
  /** Show or hide the node to match props. Runs after `reconcile`. */
  lifecycle?: (store: Store, id: NodeId) => void;
  /** Hint used by the auto-id minter ("panel-:r1:", "zone-:r2:"). */
  kindHintForAutoId?: string;
  /** Where the node's children go when it unmounts, instead of with it. */
  rehome?: NodeId;
}

export interface NodeBindingResult {
  id: NodeId;
}

/** Owner stamped on preset nodes to distinguish duplicate and imperative mounts. */
export const JSX_OWNER_META_KEY = '__windease_jsxOwner';

/**
 * Register during the insertion phase, before layout effects measure or read
 * the store. A render that suspends or throws never reaches this phase.
 */
export function useNodeBinding(opts: NodeBindingOptions): NodeBindingResult {
  const store = useStore();
  const parentIdFromCtx = useParentId();
  const parentId = opts.parentId ?? parentIdFromCtx ?? null;
  const reactId = useId();

  // Stable auto-id when none provided. Strip React's id-internal colons since
  // some downstream tooling treats them as CSS selectors.
  const id =
    opts.id ?? (`${opts.kindHintForAutoId ?? 'node'}-${reactId.replace(/:/g, '')}` as NodeId);

  // Detect id changes across renders. React reuses the component instance when
  // only props change. A new id needs a new JSX owner and a fresh factory.
  const lastIdRef = useRef<NodeId | null>(null);
  if (lastIdRef.current !== null && lastIdRef.current !== id) {
    throw new Error(
      `windease: <${opts.kindHintForAutoId ?? 'preset'}> id changed from "${lastIdRef.current}" to "${id}" without a key. Add key={id} to your JSX element so React remounts the component when the id changes.`,
    );
  }
  lastIdRef.current = id;

  const ownerToken = `jsx:${reactId}`;
  const rehome = useRef(opts.rehome);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const mounted = useRef(false);
  const registrationError = useRef<{ error: unknown } | null>(null);
  const imperativeCollision = () =>
    new Error(
      `windease: node "${id}" is already registered imperatively; remove the imperative ` +
        `registerNode call or change the ${opts.kindHintForAutoId ?? 'preset'}'s id.`,
    );
  // An imperative collision is already knowable now. Reporting it here avoids
  // a second error from each descendant of the conflicting preset.
  const existing = mounted.current ? undefined : store.getNodeTruth(id);
  if (existing && existing.meta?.[JSX_OWNER_META_KEY] == null) throw imperativeCollision();

  // Insertion effects are child-first. A child whose parent has not reached
  // its insertion effect waits for that parent's registration. Hold React
  // subscriptions until layout effects can safely schedule updates.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the factory, initial parent and owner belong to this mount.
  useInsertionEffect(() => {
    let cancelWait: (() => void) | undefined;
    const register = () => {
      try {
        const existing = store.getNodeTruth(id);
        if (existing) {
          if (existing.meta?.[JSX_OWNER_META_KEY] == null) throw imperativeCollision();
          throw new Error(
            `windease: node "${id}" is already mounted by another ${opts.kindHintForAutoId ?? 'preset'}; ids must be unique within a Provider.`,
          );
        }

        const node = opts.factory(id, parentId);
        store.registerNode({ ...node, meta: { ...node.meta, [JSX_OWNER_META_KEY]: ownerToken } });
        mounted.current = true;
        // Parent props such as arrange locks need to apply before any child's
        // first reconcile, just as they do on later renders.
        opts.reconcile?.(store, id);
      } catch (error) {
        // Surface the error from this child's layout effect. A parent draining
        // its waiting children must still install its own cleanup.
        registrationError.current = { error };
        return;
      }
      restoreWaitingChildren(store, id);
    };
    if (parentId !== null && !store.getNodeTruth(parentId)) {
      cancelWait = waitForParent(store, parentId, register);
    } else {
      writeDuringRender(register);
    }
    return () => {
      cancelWait?.();
      const node = store.getNodeTruth(id);
      if (!mounted.current || node?.meta?.[JSX_OWNER_META_KEY] !== ownerToken) return;
      const to = rehomeTarget(store, id, rehome.current);
      // Forced teardown belongs to JSX even when the host locks user removal.
      writeDuringRender(() =>
        store.unregisterNode(id, to === undefined ? { force: true } : { force: true, rehome: to }),
      );
    };
  }, [id, store]);

  const registry = useChildRegistryFromContext();
  registry.report({ id, order: opts.order });
  useLayoutEffect(() => {
    registry.report({ id, order: opts.order });
    return () => registry.forget(id);
  }, [registry, id, opts.order]);

  const didLayout = useRef(false);
  useLayoutEffect(() => {
    releaseHeld();
    rehome.current = opts.rehome;
    if (registrationError.current) throw registrationError.current.error;
    if (!mounted.current) {
      throw new Error(`windease: cannot register node "${id}" with missing parent "${parentId}".`);
    }
    const before = store.getNodeTruth(id);
    if (before?.meta?.[JSX_OWNER_META_KEY] !== ownerToken) return;
    opts.reconcile?.(store, id);
    opts.lifecycle?.(store, id);
    // The initial render had no store record for this preset even if its
    // lifecycle and options left the factory record untouched.
    if (!didLayout.current || store.getNode(id) !== before) rerender();
    didLayout.current = true;
  });

  return { id };
}
