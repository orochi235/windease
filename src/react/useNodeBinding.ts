import {
  type RefObject,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useReducer,
  useRef,
} from 'react';
import { type Node, type NodeId, reconcilePinned, type Store, trace } from '../index.js';
import type { LifecycleCap } from '../node.js';
import { followsSnapshotRestore } from '../snapshot/deserialize.js';
import { coreOf } from '../store/core.js';
import {
  type BindingRehomeOptions,
  DEFER_PARENT_COALESCENCE,
  DESTROY_BEFORE_REHOME,
  REHOME_NESTED_BINDINGS,
} from '../store/options.js';
import { rehomeKeepsTarget } from '../store/reads.js';
import { mutate, whenTransactionSettles } from '../store/transaction.js';
import { useNodeSelector } from './hooks.js';
import { useChildRegistryFromContext, useParentId } from './ParentContext.js';
import { useStore } from './Provider.js';
import { releaseHeld, writeDuringRender } from './renderWrites.js';

type Register = () => void;

interface BindingScope {
  parents: Map<NodeId, Set<Register>>;
  owners: Map<NodeId, Set<Register>>;
  pendingContainers: Set<NodeId>;
  pendingParents: Map<NodeId, { parent: NodeId }>;
  mounted: Map<
    NodeId,
    {
      owner: string;
      owns: (node: Node | undefined) => node is Node;
      jsxParent: () => NodeId | null;
      declaredAt: (parent: NodeId) => boolean;
      rehome: () => NodeId | undefined;
      recover: () => void;
    }
  >;
  pendingRecovery: Set<Register>;
  awaitingLayout: Map<NodeId, LifecycleCap>;
  initialHides: Map<NodeId, Register>;
  rehomedParents: Map<NodeId, NodeId>;
  routingRehomes: boolean;
  /** Teardowns waiting out the other deletions of their commit, by the node leaving. */
  pendingTeardown: Map<NodeId, Register>;
}

const bindingsByStore = new WeakMap<Store, BindingScope>();

function scopeFor(store: Store): BindingScope {
  let scope = bindingsByStore.get(store);
  if (!scope) {
    scope = {
      parents: new Map(),
      owners: new Map(),
      pendingContainers: new Set(),
      pendingParents: new Map(),
      mounted: new Map(),
      pendingRecovery: new Set(),
      awaitingLayout: new Map(),
      initialHides: new Map(),
      rehomedParents: new Map(),
      routingRehomes: false,
      pendingTeardown: new Map(),
    };
    bindingsByStore.set(store, scope);
  }
  return scope;
}

/** A first hide sees every sibling shown in this commit under its current store parent. */
function flushInitialHides(store: Store, scope: BindingScope, fallback = false): void {
  if (!scope.initialHides.size) return;
  const blockers = new Set<NodeId>();
  if (!fallback) {
    for (const [id, lifecycle] of scope.awaitingLayout) {
      const live = store.truth.getNode(id);
      if (live?.lifecycle === lifecycle && live.membership) blockers.add(live.membership.parentId);
    }
  }
  for (const [id, hide] of scope.initialHides) {
    const parent = store.truth.getNode(id)?.membership?.parentId;
    if (parent !== undefined && blockers.has(parent)) continue;
    scope.initialHides.delete(id);
    hide();
  }
}

function queueInitialHide(store: Store, scope: BindingScope, id: NodeId, hide: Register): void {
  if (scope.initialHides.size === 0) queueMicrotask(() => flushInitialHides(store, scope, true));
  scope.initialHides.set(id, hide);
}

/**
 * Run a binding's writes so listeners hear of them only once all are made, and
 * none can replace the node between two of them. Unlike `store.transact` it
 * announces nothing of its own, since most renders write nothing.
 */
function asOneWrite(store: Store, write: () => void): void {
  mutate(coreOf(store), write);
}

function waitFor(waiters: BindingScope['parents'], id: NodeId, register: Register): () => void {
  const group = waiters.get(id) ?? new Set();
  waiters.set(id, group);
  group.add(register);
  return () => {
    group.delete(register);
    if (group.size === 0 && waiters.get(id) === group) waiters.delete(id);
  };
}

function ready(waiters: BindingScope['parents'], id: NodeId): void {
  const group = waiters.get(id);
  if (!group) return;
  waiters.delete(id);
  for (const register of group) register();
}

function hasPendingContainer(scope: BindingScope, parent: NodeId): boolean {
  const seen = new Set<NodeId>();
  let next: NodeId | undefined = parent;
  while (next !== undefined && !seen.has(next)) {
    if (scope.pendingContainers.has(next)) return true;
    seen.add(next);
    next = scope.pendingParents.get(next)?.parent;
  }
  return false;
}

function finishRecoveries(scope: BindingScope): void {
  while (scope.pendingRecovery.size > 0) {
    const recovered = [...scope.pendingRecovery];
    scope.pendingRecovery.clear();
    for (const finish of recovered) finish();
  }
}

function deferRecovery(scope: BindingScope, finish: Register): void {
  if (scope.pendingRecovery.size === 0) queueMicrotask(() => finishRecoveries(scope));
  scope.pendingRecovery.add(finish);
}

/** React has run every deletion of a commit by its layout phase. */
function finishTeardowns(scope: BindingScope): void {
  for (const [id, teardown] of scope.pendingTeardown) {
    scope.pendingTeardown.delete(id);
    teardown();
  }
  if (scope.routingRehomes || scope.rehomedParents.size === 0) return;
  scope.routingRehomes = true;
  try {
    for (const id of scope.rehomedParents.keys()) {
      if (!scope.owners.has(id)) ready(scope.parents, id);
    }
  } finally {
    scope.routingRehomes = false;
    scope.rehomedParents.clear();
  }
}

/** Render before a preset's shell so its descendants see completed replacements. */
export function FinishBindingTeardowns({ store }: { store: Store }): null {
  useLayoutEffect(() => finishTeardowns(scopeFor(store)));
  return null;
}

/** The microtask serves a commit that leaves no binding to finish it sooner. */
function deferTeardown(scope: BindingScope, id: NodeId, teardown: Register): void {
  if (scope.pendingTeardown.size === 0) queueMicrotask(() => finishTeardowns(scope));
  scope.pendingTeardown.set(id, teardown);
}

type BindingRecords = Pick<BindingScope['mounted'], 'get'>;

function belongsToJSXParent(bindings: BindingRecords, id: NodeId, parent: NodeId): boolean {
  const seen = new Set<NodeId>();
  let current = bindings.get(id)?.jsxParent();
  while (current != null && !seen.has(current)) {
    if (current === parent) return true;
    seen.add(current);
    current = bindings.get(current)?.jsxParent();
  }
  return false;
}

function bindingRehome(
  store: Store,
  bindings: BindingRecords,
  node: Node,
  departing: NodeId,
  target: Parameters<typeof rehomeTarget>[2],
) {
  const to = rehomeTarget(store, node.id, target);
  if (to === undefined) return undefined;
  const owned = (node.container?.childOrder ?? []).filter((id) => {
    const binding = bindings.get(id);
    return binding?.owns(store.truth.getNode(id)) && belongsToJSXParent(bindings, id, departing);
  });
  return { to, owned };
}

function ownedDescendants(store: Store, bindings: BindingRecords, node: Node): Node[] {
  const owned: Node[] = [];
  const parents = [node];
  for (const parent of parents) {
    for (const id of parent.container?.childOrder ?? []) {
      const child = store.truth.getNode(id);
      if (!child) continue;
      const binding = bindings.get(id);
      if (binding !== undefined && child.meta?.[JSX_OWNER_META_KEY] === binding.owner) {
        owned.push(child);
      }
      if (child.container) parents.push(child);
    }
  }
  return owned;
}

/** `rehome` when it can take `id`'s children: an unmount must not throw, so a
 *  target already torn down, or one inside `id`, falls back to the cascade. */
function rehomeTarget(store: Store, id: NodeId, rehome: NodeId | undefined): NodeId | undefined {
  if (rehome === undefined) return undefined;
  const destination = store.truth.getNode(rehome);
  if (!destination?.container || destination.lifecycle.state === 'destroyed') return undefined;
  if (rehome === id || store.truth.getAncestors(rehome).some((n) => n.id === id)) {
    trace('store', `rehome: ${rehome} sits inside ${id}; cascading instead`);
    return undefined;
  }
  return rehome;
}

/** A separately mounted binding may still be deleted later in React's commit. */
function rehomeWaitsForDeletion(
  store: Store,
  scope: BindingScope,
  node: Node,
  destination: NodeId | undefined,
): boolean {
  if (!node.container) return false;
  const descendants = ownedDescendants(store, scope.mounted, node);
  const rehoming = new Set<NodeId>(destination === undefined ? [] : [node.id]);
  for (const child of descendants) {
    if (
      child.container &&
      belongsToJSXParent(scope.mounted, child.id, node.id) &&
      rehomeTarget(store, child.id, scope.mounted.get(child.id)?.rehome()) !== undefined
    )
      rehoming.add(child.id);
  }
  if (rehoming.size === 0) return false;
  return descendants.some((child) => {
    if (belongsToJSXParent(scope.mounted, child.id, node.id)) return false;
    const chain = store.truth.getAncestors(child.id);
    return chain.some(({ id }, index) => {
      const branch = chain[index + 1];
      return (
        rehoming.has(id) &&
        branch !== undefined &&
        branch.lifecycle.state !== 'destroyed' &&
        !belongsToJSXParent(scope.mounted, branch.id, node.id)
      );
    });
  });
}

export interface NodeBindingOptions {
  /** Explicit id from props. If absent, a stable auto-id is minted. */
  id?: NodeId;
  /** Optional explicit parentId override. If absent, uses ParentContext. */
  parentId?: NodeId;
  /** Sort key reported to the parent's ChildRegistry. */
  order?: number;
  /** Applied after registration so a numeric slot can count all siblings. */
  pinned?: boolean | number;
  /** Build the initial Node to register. Called exactly once per id. */
  factory: (id: NodeId, parentId: NodeId | null) => Node;
  /** Create a newly declared capability before waiting children run layout effects. */
  prepareContainer?: ((store: Store, id: NodeId) => void) | undefined;
  /** Apply declared locks before any binding in the commit pins a child. */
  reconcileLock?: (store: Store, id: NodeId) => void;
  /** Apply prop-derived state to the registered node after each commit. */
  reconcile?: (store: Store, id: NodeId) => void;
  /** Show or hide the node to match props. Runs after `reconcile`. */
  lifecycle?: (store: Store, id: NodeId, deferInitialHide?: (hide: () => void) => void) => void;
  /** Hint used by the auto-id minter ("panel-:r1:", "zone-:r2:"). */
  kindHintForAutoId?: string;
  /** Where the node's children go when it unmounts, instead of with it. */
  rehome?: NodeId;
}

export interface NodeBindingResult {
  id: NodeId;
  ownerToken: string;
  elementRef: RefObject<HTMLDivElement | null>;
}

/** Owner stamped on preset nodes to distinguish duplicate and imperative mounts. */
export const JSX_OWNER_META_KEY = '__windease_jsxOwner';

/** A saved owner marker only identifies a live binding in the store that registered it. */
export function hasJSXOwner(store: Store, node: Node): boolean {
  const binding = bindingsByStore.get(store)?.mounted.get(node.id);
  return binding?.owns(node) ?? false;
}

/**
 * Register during the insertion phase, before layout effects measure or read
 * the store. A render that suspends or throws never reaches this phase.
 */
export function useNodeBinding(opts: NodeBindingOptions): NodeBindingResult {
  const store = useStore();
  const parentIdFromCtx = useParentId();
  const parentId = opts.parentId ?? parentIdFromCtx ?? null;
  const reactId = useId();
  const elementRef = useRef<HTMLDivElement | null>(null);

  // Stable auto-id when none provided. Strip React's id-internal colons since
  // some downstream tooling treats them as CSS selectors.
  const id =
    opts.id ?? (`${opts.kindHintForAutoId ?? 'node'}-${reactId.replace(/:/g, '')}` as NodeId);
  const actualParent = useNodeSelector(id, (node) =>
    opts.pinned === undefined ? undefined : node.membership?.parentId,
  );
  useNodeSelector(opts.pinned === undefined ? id : (actualParent ?? parentId ?? id), (node) =>
    opts.pinned !== undefined ? node.container?.allowsPinning : undefined,
  );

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
  const latest = useRef({ opts, parentId, jsxParent: parentIdFromCtx });
  const retryParent = useRef<Register | null>(null);
  useInsertionEffect(() => {
    const changedParent = latest.current.parentId !== parentId;
    latest.current = { opts, parentId, jsxParent: parentIdFromCtx };
    if (changedParent) retryParent.current?.();
  });
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const mounted = useRef<Store | null>(null);
  const mountedLifecycle = useRef<LifecycleCap | null>(null);
  const ownsAs = (node: Node | undefined, lifecycle: LifecycleCap | null): node is Node =>
    node !== undefined &&
    lifecycle !== null &&
    node.meta?.[JSX_OWNER_META_KEY] === ownerToken &&
    followsSnapshotRestore(lifecycle, node.lifecycle);
  const owns = (node: Node | undefined): node is Node => ownsAs(node, mountedLifecycle.current);
  const attemptedLayout = useRef(false);
  const waiting = useRef<'parent' | 'owner' | null>(null);
  const registrationError = useRef<{ error: unknown } | null>(null);
  const imperativeCollision = () =>
    new Error(
      `windease: node "${id}" is already registered imperatively; remove the imperative ` +
        `registerNode call or change the ${opts.kindHintForAutoId ?? 'preset'}'s id.`,
    );
  // An imperative collision is already knowable now. Reporting it here avoids
  // a second error from each descendant of the conflicting preset.
  const existing = mounted.current === store ? undefined : store.truth.getNode(id);
  if (existing && !hasJSXOwner(store, existing)) throw imperativeCollision();

  const duplicate = () =>
    new Error(
      `windease: node "${id}" is already mounted by another ${opts.kindHintForAutoId ?? 'preset'}; ids must be unique within a Provider.`,
    );

  // Insertion effects are child-first. Wait until the parent is registered,
  // or until a JSX node in a later branch finishes its teardown. During
  // insertion, hold React subscriptions until layout can schedule updates.
  // biome-ignore lint/correctness/useExhaustiveDependencies: live committed options are read through latest.
  useInsertionEffect(() => {
    const scope = scopeFor(store);
    let cancelWait: (() => void) | undefined;
    let live = true;
    // A teardown can wait until this instance has registered in another store,
    // so what this run registered and last declared stays with the run.
    let registered: LifecycleCap | null = null;
    let departed: typeof latest.current | undefined;
    const declared = () => departed ?? latest.current;
    const owns = (node: Node | undefined): node is Node => ownsAs(node, registered);
    const releaseClaim = () => {
      if (mounted.current === store) mounted.current = null;
      if (mountedLifecycle.current === registered) mountedLifecycle.current = null;
      if (scope.mounted.get(id)?.owner === ownerToken) scope.mounted.delete(id);
      if (scope.awaitingLayout.get(id) === registered) scope.awaitingLayout.delete(id);
      registered = null;
    };
    const attempt = (recovery: boolean): void => {
      cancelWait?.();
      cancelWait = undefined;
      retryParent.current = null;
      if (!live) return;
      const { opts: current, parentId: declaredParent } = latest.current;
      const again = () => {
        attempt(recovery || attemptedLayout.current);
      };
      try {
        const existing = store.truth.getNode(id);
        if (existing) {
          if (!hasJSXOwner(store, existing)) throw imperativeCollision();
          waiting.current = 'owner';
          cancelWait = waitFor(scope.owners, id, again);
          return;
        }
        // Follow the departed parent's rehome only after this commit has had
        // the opportunity to register a replacement.
        let parent = declaredParent;
        if (
          parent !== null &&
          scope.routingRehomes &&
          !store.truth.getNode(parent) &&
          !scope.owners.has(parent)
        ) {
          const visited = new Set<NodeId>();
          let target = scope.rehomedParents.get(parent);
          while (target !== undefined && !visited.has(target)) {
            visited.add(target);
            const next = scope.rehomedParents.get(target);
            if (store.truth.isContainer(target) && !scope.pendingTeardown.has(target)) {
              parent = target;
              break;
            }
            target = next;
          }
        }
        // A child declared in this commit belongs to the replacement of its parent.
        const parentLeaving = parent !== null && scope.pendingTeardown.has(parent);
        if (parent !== null && (parentLeaving || !store.truth.getNode(parent)?.container)) {
          waiting.current = 'parent';
          retryParent.current = () => writeDuringRender(again);
          const pending = { parent };
          scope.pendingParents.set(id, pending);
          const unwait = waitFor(scope.parents, parent, again);
          const cancelParentWait = () => {
            unwait();
            if (scope.pendingParents.get(id) === pending) scope.pendingParents.delete(id);
          };
          // An imperative registration or promotion may arrive without a React
          // commit. Reattach once its child list is writable.
          const wake = ({ id }: { id: NodeId }) => {
            if (id !== parent) return;
            queueMicrotask(() => {
              if (!live || waiting.current !== 'parent' || latest.current.parentId !== parent) {
                return;
              }
              if (store.truth.isContainer(parent)) {
                ready(scope.parents, parent);
                finishRecoveries(scope);
              }
            });
          };
          const offRegistered = store.events.on('node.registered', wake);
          const offPromoted = store.events.on('container.added', wake);
          cancelWait = () => {
            cancelParentWait();
            offRegistered();
            offPromoted();
          };
          return;
        }

        waiting.current = null;
        const node = current.factory(id, parent);
        asOneWrite(store, () => {
          store.registerNode({ ...node, meta: { ...node.meta, [JSX_OWNER_META_KEY]: ownerToken } });
          // Claimed before any listener hears of the record, and can replace it.
          mounted.current = store;
          registered = node.lifecycle;
          mountedLifecycle.current = registered;
          scope.mounted.set(id, {
            owner: ownerToken,
            owns,
            jsxParent: () => declared().jsxParent,
            declaredAt: (from) => parent === from || declared().parentId === from,
            rehome: () => declared().opts.rehome,
            recover: () => attempt(true),
          });
          const claimed = registered;
          scope.awaitingLayout.set(id, claimed);
          whenTransactionSettles(store, (stood) => {
            if (stood || !live || registered !== claimed || owns(store.truth.getNode(id))) return;
            releaseClaim();
            writeDuringRender(() => attempt(true));
          });
          // Arrange locks must be in place before any declared child reconciles.
          current.reconcile?.(store, id);
        });
      } catch (error) {
        if (registered && !owns(store.truth.getNode(id))) releaseClaim();
        registrationError.current = { error };
        return;
      }
      if (!owns(store.truth.getNode(id))) return;
      if (store.truth.getNode(id)?.container) ready(scope.parents, id);
      if (recovery) {
        const originallyRecovered = registered;
        const retarget = () => {
          const node = store.truth.getNode(id);
          if (!live || !owns(node) || node.lifecycle !== originallyRecovered) return;
          const destination = latest.current.parentId;
          if ((node.membership?.parentId ?? null) === destination) return;
          if (destination !== null && !store.truth.isContainer(destination)) return;
          if (node.membership && destination !== null) {
            store.moveNode(id, destination, undefined, { force: true });
          } else {
            // Switching between a root and a member needs a different set of capabilities.
            const descendants = ownedDescendants(store, scope.mounted, node);
            store.unregisterNode(id, { force: true });
            attempt(true);
            for (const child of descendants) {
              if (!store.truth.getNode(child.id)) scope.mounted.get(child.id)?.recover();
            }
          }
        };
        retryParent.current = () => writeDuringRender(retarget);
        // A replacement can register through a parent waiter before later
        // siblings run their insertion effects. Pins need the final slot count.
        deferRecovery(scope, () => {
          try {
            retarget();
            const node = store.truth.getNode(id);
            if (!live || !owns(node) || node.lifecycle !== originallyRecovered) return;
            retryParent.current = null;
            const { opts } = latest.current;
            asOneWrite(store, () => {
              if (opts.pinned !== undefined) reconcilePinned(store, id, opts.pinned);
              opts.lifecycle?.(store, id, (hide) => queueInitialHide(store, scope, id, hide));
            });
            if (scope.awaitingLayout.get(id) === originallyRecovered)
              scope.awaitingLayout.delete(id);
            flushInitialHides(store, scope);
          } catch (error) {
            registrationError.current = { error };
          }
        });
      }
    };

    writeDuringRender(() => attempt(false));
    return () => {
      live = false;
      if (scope.awaitingLayout.get(id) === registered) scope.awaitingLayout.delete(id);
      departed = latest.current;
      cancelWait?.();
      if (mounted.current === store) mounted.current = null;
      registrationError.current = null;
      attemptedLayout.current = false;
      waiting.current = null;
      retryParent.current = null;
      // Forced teardown belongs to JSX even when the host locks user removal.
      const teardown = (previous?: BindingRecords) =>
        writeDuringRender(() => {
          const bindings = previous ?? scope.mounted;
          const departingBinding = bindings.get(id);
          const node = store.truth.getNode(id);
          const owned = owns(node);
          if (mountedLifecycle.current === registered) mountedLifecycle.current = null;
          const parent = node?.membership?.parentId;
          const departsJSXParent = parent !== undefined && belongsToJSXParent(bindings, id, parent);
          if (scope.mounted.get(id)?.owner === ownerToken) {
            scope.mounted.delete(id);
            scope.pendingContainers.delete(id);
          }
          if (!owned) {
            if (!node) ready(scope.owners, id);
            return;
          }
          const route = bindingRehome(store, bindings, node, id, declared().opts.rehome);
          const to = route?.to;
          const descendants = ownedDescendants(store, bindings, node);
          const removal: BindingRehomeOptions = { force: true };
          if (route) {
            removal.rehome = route.to;
            removal[DESTROY_BEFORE_REHOME] = route.owned;
          }
          const binding = parent !== undefined ? scope.mounted.get(parent) : undefined;
          if (parent !== undefined && !departsJSXParent && binding?.rehome() !== undefined) {
            removal[DEFER_PARENT_COALESCENCE] = (coalesce) => {
              queueMicrotask(() => {
                if (scope.mounted.get(parent) === binding) coalesce();
              });
            };
          }
          const removed = new Set(removal[DESTROY_BEFORE_REHOME]);
          const nested = new Map<NodeId, { to: NodeId; owned: ReadonlySet<NodeId> }>();
          const recovering: NodeId[] = [];
          for (const child of [...descendants].reverse()) {
            const childBinding = bindings.get(child.id);
            if (!belongsToJSXParent(bindings, child.id, id)) {
              // A retained binding can have changed its parent earlier in this
              // commit. A pane merely dragged here has no declaration to recover.
              const from = child.membership?.parentId;
              if (from !== undefined && childBinding?.declaredAt(from)) recovering.push(child.id);
              continue;
            }
            if (!child.container) continue;
            const childRoute = bindingRehome(store, bindings, child, id, childBinding?.rehome());
            if (childRoute)
              nested.set(child.id, { to: childRoute.to, owned: new Set(childRoute.owned) });
          }
          const rememberRoute = (from: NodeId, destination: NodeId) => {
            if (scope.rehomedParents.size === 0) queueMicrotask(() => finishTeardowns(scope));
            scope.rehomedParents.set(from, destination);
          };
          if (nested.size > 0) {
            const surviving = new Map(
              [...nested].filter(([, { to: destination }]) =>
                rehomeKeepsTarget(store.truth.nodes, id, destination, to, removed, nested),
              ),
            );
            if (surviving.size > 0) removal[REHOME_NESTED_BINDINGS] = surviving;
            for (const [from, { to: destination }] of surviving) rememberRoute(from, destination);
          }
          if (to !== undefined) rememberRoute(id, to);
          store.unregisterNode(id, removal);
          let saved: BindingScope['mounted'] | undefined;
          if (
            whenTransactionSettles(store, (stood) => {
              if (!stood && owns(store.truth.getNode(id))) {
                teardown({ get: (id) => saved?.get(id) ?? scope.mounted.get(id) });
              }
            })
          ) {
            // React may clear these bindings before the store restores their records.
            saved = new Map();
            if (departingBinding) saved.set(id, departingBinding);
            for (const child of descendants) {
              const binding = bindings.get(child.id);
              if (binding) saved.set(child.id, binding);
            }
          }
          for (const child of recovering.reverse()) {
            if (!store.truth.getNode(child)) scope.mounted.get(child)?.recover();
          }
          ready(scope.owners, id);
          for (const child of descendants) {
            if (!store.truth.getNode(child.id)) ready(scope.owners, child.id);
          }
        });
      const node = store.truth.getNode(id);
      const to = rehomeTarget(store, id, declared().opts.rehome);
      if (owns(node) && rehomeWaitsForDeletion(store, scope, node, to)) {
        deferTeardown(scope, id, () => {
          // Without a replacement, explicit children join the outgoing parent's rehome.
          if (!scope.owners.has(id)) ready(scope.parents, id);
          teardown();
        });
      } else teardown();
    };
  }, [id, store]);

  useInsertionEffect(() => {
    const scope = scopeFor(store);
    if (scope.mounted.get(id)?.owner !== ownerToken) return;
    const node = store.truth.getNode(id);
    if (!owns(node)) return;
    writeDuringRender(() => {
      if (opts.prepareContainer && !node.container) {
        scope.pendingContainers.add(id);
        const { prepareContainer } = opts;
        asOneWrite(store, () => {
          prepareContainer(store, id);
          opts.reconcileLock?.(store, id);
        });
      } else opts.reconcileLock?.(store, id);
      const live = store.truth.getNode(id);
      if (!owns(live)) {
        scope.pendingContainers.delete(id);
        return;
      }
      const hasContainer = live.container !== undefined;
      if (hasContainer) ready(scope.parents, id);
      if (!opts.prepareContainer || hasContainer) scope.pendingContainers.delete(id);
    });
  });

  const registry = useChildRegistryFromContext();
  registry.observe(id);
  useInsertionEffect(() => registry.begin());
  useLayoutEffect(() => {
    registry.report({ id, order: opts.order, element: elementRef.current });
  });
  useLayoutEffect(() => () => registry.forget(id), [registry, id]);

  const didLayout = useRef(false);
  useLayoutEffect(() => {
    const scope = scopeFor(store);
    // Its replacement registers here, ahead of its own check for a duplicate.
    attemptedLayout.current = true;
    finishTeardowns(scope);
    releaseHeld();
    finishRecoveries(scope);
    if (registrationError.current) throw registrationError.current.error;
    if (mounted.current !== store) {
      if (waiting.current === 'owner') throw duplicate();
      if (parentId !== null && hasPendingContainer(scope, parentId)) return;
      if (parentId !== null && store.truth.getNode(parentId)) {
        throw new Error(
          `windease: cannot register node "${id}": parent "${parentId}" has no container.`,
        );
      }
      throw new Error(`windease: cannot register node "${id}" with missing parent "${parentId}".`);
    }
    const before = store.truth.getNode(id);
    if (!owns(before)) return;
    asOneWrite(store, () => {
      opts.reconcile?.(store, id);
      if (opts.pinned !== undefined) reconcilePinned(store, id, opts.pinned);
      opts.lifecycle?.(store, id, (hide) => queueInitialHide(store, scope, id, hide));
    });
    if (scope.awaitingLayout.get(id) === before.lifecycle) scope.awaitingLayout.delete(id);
    flushInitialHides(store, scope);
    if (!owns(store.truth.getNode(id))) return;
    // The initial render had no store record for this preset even if its
    // lifecycle and options left the factory record untouched.
    if (!didLayout.current || store.truth.getNode(id) !== before) rerender();
    didLayout.current = true;
  });

  return { id, ownerToken, elementRef };
}
