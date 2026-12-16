import { registerFocusStrategies } from '../focus/strategy-visibility.js';
import type { NodeId } from '../node.js';
import { type StoreChange, watchStoreChanges } from '../store/changes.js';
import { onMovesSettled, previousOrderOfReorder, reorderWasRaise } from '../store/events.js';
import type { Store } from '../store/index.js';
import { registerFloatHost } from '../tear.js';
import { forgetNatural, recollapse } from './inputs.js';
import {
  type HostState,
  holdNotices,
  invalidate,
  payNotice,
  previewDepartureAncestors,
} from './state.js';
import { depart, holdRaisedPlacement, land } from './strategy-calls.js';

interface StructuralHosts {
  parents: Map<NodeId, Set<HostState>>;
  dispose: () => void;
}

const structuralHosts = new WeakMap<Store, StructuralHosts>();

/** Arrivals and departures update shared store state once per structural event. */
function registerStructuralHost(s: HostState): () => void {
  const { store } = s;
  let group = structuralHosts.get(store);
  if (!group) {
    const parents = new Map<NodeId, Set<HostState>>();
    const run = (
      parent: NodeId | null | undefined,
      hook: 'depart' | 'land',
      invoke: (host: HostState) => void,
    ) => {
      if (parent == null) return;
      const hosts = parents.get(parent);
      if (!hosts) return;
      const failed = new Set();
      for (const host of [...hosts]) {
        const strategyId = store.getNodeTruth(parent)?.container?.strategyId;
        const strategy = strategyId === undefined ? undefined : host.registry.get(strategyId);
        if (host.destroyed || !strategy?.[hook] || failed.has(strategy)) continue;
        try {
          invoke(host);
          return;
        } catch (error) {
          failed.add(strategy);
          console.error('[windease] event listener threw', error);
        }
      }
    };
    const subscriptions = [
      store.events.on('node.transitioned', (e) => {
        if (e.machine !== 'lifecycle' || e.to !== 'destroyed') return;
        run(store.getNodeTruth(e.id)?.membership?.parentId, 'depart', (host) => depart(host, e.id));
      }),
      store.events.on('node.moved', (e) => {
        if (e.fromParentId === e.toParentId) return;
        run(e.fromParentId, 'depart', (host) => depart(host, e.id));
      }),
      onMovesSettled(store.events, (parent, ids) => {
        run(parent, 'land', (host) => land(host, ids));
      }),
    ];
    group = {
      parents,
      dispose: () => {
        for (const unsubscribe of subscriptions) unsubscribe();
      },
    };
    structuralHosts.set(store, group);
  }
  const { parents, dispose } = group;
  const hosts = parents.get(s.parentId) ?? new Set();
  hosts.add(s);
  parents.set(s.parentId, hosts);
  return () => {
    hosts.delete(s);
    if (hosts.size === 0) parents.delete(s.parentId);
    if (parents.size === 0) {
      dispose();
      structuralHosts.delete(store);
    }
  };
}

/** Subscribe the host to every store change that can move its layout. Each
 *  unsubscribe goes on `s.unsubs` for `destroy` to run. */
export function wire(s: HostState): void {
  const store = s.store;
  s.containerRef = store.getNode(s.parentId)?.container;
  s.unsubs.push(registerStructuralHost(s));
  s.unsubs.push(
    registerFocusStrategies(store, s.parentId, {
      registry: s.registry,
      viewport: () => s.viewport,
      natural: () => s.natural,
      drag: () => s.drag ?? undefined,
      pointer: () => s.pointer ?? undefined,
      includeChild: s.includeChild,
    }),
  );
  s.unsubs.push(
    registerFloatHost(store, s.parentId, {
      registry: s.registry,
      viewport: () => s.viewport,
      natural: () => s.natural,
      naturalChanged: (key) => {
        if (s.preview?.insertId === key || (s.preview && s.promotedPreviewChild === key))
          invalidate(s);
      },
    }),
  );
  let publishedChild = false;
  let wired = true;
  let renderMode = store.getNode(s.parentId)?.hints?.render;
  const filterInputs = () =>
    s.includeChild ? store.getChildren(s.parentId).map(({ container }) => container) : [];
  let filteredChildContainers = filterInputs();
  s.unsubs.push(() => {
    wired = false;
    s.noticeOwed = false;
  });

  const invalidateDeparture = () => {
    if (!s.preview || s.dirty) return;
    const next = previewDepartureAncestors(s);
    if (
      next.length !== s.departureAncestors.length ||
      next.some((ancestor, index) => ancestor !== s.departureAncestors[index])
    ) {
      invalidate(s);
    }
  };

  // A synchronous read may have cached the prior published inputs after a
  // truth event. Invalidate again when the new inputs actually publish.
  s.unsubs.push(
    store.subscribe(() => {
      const next = s.store.getNode(s.parentId);
      const childContainers = filterInputs();
      const filterChanged =
        childContainers.length !== filteredChildContainers.length ||
        childContainers.some((container, i) => container !== filteredChildContainers[i]);
      filteredChildContainers = childContainers;
      if (
        next?.container !== s.containerRef ||
        next?.hints?.render !== renderMode ||
        publishedChild ||
        filterChanged
      ) {
        s.containerRef = next?.container;
        renderMode = next?.hints?.render;
        publishedChild = false;
        invalidate(s);
      }
      invalidateDeparture();
      recollapse(s);
    }),
  );
  // `store.subscribe` above notifies on a later tick, so on its own it
  // leaves a window where a read taken right after a mutation sees the old
  // snapshot. The change channel closes it, ahead of any store listener. The
  // catch-all stays as the backstop: a write that reports no event is still
  // caught, just a tick late.
  const self = (id: NodeId) => id === s.parentId;
  const child = (id: NodeId) => store.getChildrenTruth(s.parentId).some((c) => c.id === id);
  // An unregistered child has already left `childOrder` when its event fires.
  const previewParticipant = (id: NodeId) =>
    id === s.preview?.insertId || (s.preview !== null && id === s.promotedPreviewChild);
  const filterChild = (parentId: NodeId | null) =>
    s.includeChild !== undefined && parentId !== null && child(parentId);
  const formerChild = (id: NodeId) => s.cachedChildren.has(id);
  const concerns = (id: NodeId) => self(id) || child(id) || previewParticipant(id);
  // A child empties or fills through its own children, which the checks on
  // this container and its children miss.
  const occupancyChanged = () => {
    invalidateDeparture();
    recollapse(s);
  };

  const changed = (change: StoreChange) => {
    switch (change.name) {
      case 'throttle.published': {
        // A truth event may have invalidated a layout that was read again while
        // publication was still held. Invalidate when that child actually lands.
        const { id } = change.payload;
        if (child(id) || formerChild(id) || previewParticipant(id)) publishedChild = true;
        return;
      }
      case 'container.added':
      case 'container.allowsPinningChanged':
      case 'container.removed':
      case 'container.stateChanged':
      case 'container.configChanged':
      case 'container.strategyChanged': {
        const { id } = change.payload;
        if (self(id) || (s.includeChild && (child(id) || previewParticipant(id)))) invalidate(s);
        return;
      }
      case 'node.unregistered': {
        const { id } = change.payload;
        occupancyChanged();
        forgetNatural(s, id);
        s.placementControls.delete(id);
        if (self(id) || formerChild(id) || previewParticipant(id)) invalidate(s);
        return;
      }
      case 'node.registered':
        occupancyChanged();
        if (concerns(change.payload.id)) invalidate(s);
        return;
      case 'node.placementChanged':
      case 'node.pinnedChanged':
      case 'node.metaChanged':
      case 'node.kindChanged':
      case 'node.hintsChanged':
      case 'turn.frame':
        if (concerns(change.payload.id)) invalidate(s);
        return;
      case 'node.activityChanged': {
        const { id } = change.payload;
        if (s.includeChild && (child(id) || previewParticipant(id))) invalidate(s);
        return;
      }
      case 'node.transitioned': {
        const { id, machine } = change.payload;
        occupancyChanged();
        // Lifecycle decides which children are visible, so it changes the item set.
        if (machine === 'lifecycle' && concerns(id)) invalidate(s);
        if (machine === 'focus' && s.includeChild && (child(id) || previewParticipant(id)))
          invalidate(s);
        return;
      }
      case 'node.reordered': {
        const { parentId } = change.payload;
        if (self(parentId) || filterChild(parentId)) invalidate(s);
        return;
      }
      case 'node.moved': {
        const { id, fromParentId, toParentId } = change.payload;
        occupancyChanged();
        if (fromParentId === s.parentId && toParentId !== s.parentId) {
          // A synchronous round trip can keep both child bindings mounted.
          const control = s.placementControls.get(id);
          queueMicrotask(() => {
            if (wired && store.getNodeTruth(id)?.membership?.parentId !== s.parentId) {
              forgetNatural(s, id);
              if (s.placementControls.get(id) === control) s.placementControls.delete(id);
            }
          });
        }
        if (
          fromParentId === s.parentId ||
          toParentId === s.parentId ||
          filterChild(fromParentId) ||
          filterChild(toParentId)
        )
          invalidate(s);
        return;
      }
      case 'node.cascadeDestroyed':
        occupancyChanged();
        if (self(change.payload.parentId)) invalidate(s);
        return;
      case 'node.lockChanged': {
        // A resize lock lands on a *child*, leaving the parent's reference
        // untouched — without the child clause the layout goes stale holding
        // affordances the lock forbids.
        const { id, from, to } = change.payload;
        invalidateDeparture();
        const previewAncestorChanged =
          s.preview &&
          from.arrange !== to.arrange &&
          store.getAncestorsTruth(s.parentId).some((ancestor) => ancestor.id === id);
        if (concerns(id) || previewAncestorChanged) invalidate(s);
        return;
      }
    }
  };
  s.unsubs.push(
    watchStoreChanges(store, {
      changed: (change) => holdNotices(s, () => changed(change)),
      settled: () => payNotice(s),
    }),
    store.events.on('node.reordered', (e) => {
      if (!wired || e.parentId !== s.parentId) return;
      const previous = reorderWasRaise(e) ? previousOrderOfReorder(e) : undefined;
      if (previous) holdRaisedPlacement(s, previous);
    }),
  );
}
