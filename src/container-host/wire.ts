import { registerFocusStrategies } from '../focus/strategy-visibility.js';
import { stripResizeDependency } from '../layout-node-adapter.js';
import type { NodeId } from '../node.js';
import { type StoreChange, watchStoreChanges } from '../store/changes.js';
import { type Participant, registerParticipant } from '../store/participants.js';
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

/** The host's part in a move or raise of its container's children. */
function participant(s: HostState): Participant {
  return {
    answers: (hook) => {
      const strategyId = s.store.getNodeTruth(s.parentId)?.container?.strategyId;
      const strategy = strategyId === undefined ? undefined : s.registry.get(strategyId);
      return s.destroyed || !strategy?.[hook] ? undefined : strategy;
    },
    depart: (id) => depart(s, id),
    land: (ids, promotedId) => land(s, ids, promotedId),
    raised: (previousOrder) => {
      if (!s.destroyed) holdRaisedPlacement(s, previousOrder);
    },
  };
}

/** Subscribe the host to every store change that can move its layout. Each
 *  unsubscribe goes on `s.unsubs` for `destroy` to run. */
export function wire(s: HostState): void {
  const store = s.store;
  s.containerRef = store.getNode(s.parentId)?.container;
  s.unsubs.push(registerParticipant(store, s.parentId, participant(s)));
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
      includeChild: s.includeChild,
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
  const resizeDependency = (id: NodeId | null) =>
    id !== null && stripResizeDependency(store, s.parentId, id);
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
    // Any write leaves a trial's outcome behind the store, wherever it lands.
    if (s.preview?.outcome && change.name !== 'throttle.published') invalidate(s);
    switch (change.name) {
      case 'throttle.published': {
        // A truth event may have invalidated a layout that was read again while
        // publication was still held. Invalidate when that child actually lands.
        const { id } = change.payload;
        if (child(id) || formerChild(id) || previewParticipant(id) || resizeDependency(id))
          publishedChild = true;
        return;
      }
      case 'container.added':
      case 'container.allowsPinningChanged':
      case 'container.removed':
      case 'container.stateChanged':
      case 'container.configChanged':
      case 'container.strategyChanged': {
        const { id } = change.payload;
        if (
          self(id) ||
          resizeDependency(id) ||
          (s.includeChild && (child(id) || previewParticipant(id)))
        )
          invalidate(s);
        return;
      }
      case 'node.unregistered': {
        const { id } = change.payload;
        occupancyChanged();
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
      case 'turn.frame':
        if (concerns(change.payload.id)) invalidate(s);
        return;
      case 'node.hintsChanged': {
        const { id, changes } = change.payload;
        if (concerns(id) || ('render' in changes && resizeDependency(id))) invalidate(s);
        return;
      }
      case 'node.activityChanged': {
        const { id } = change.payload;
        if (s.includeChild && (child(id) || previewParticipant(id))) invalidate(s);
        return;
      }
      case 'node.transitioned': {
        const { id, machine } = change.payload;
        occupancyChanged();
        // Lifecycle decides which children are visible, so it changes the item set.
        if (machine === 'lifecycle' && (concerns(id) || resizeDependency(id))) invalidate(s);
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
          filterChild(toParentId) ||
          resizeDependency(fromParentId) ||
          resizeDependency(toParentId)
        )
          invalidate(s);
        return;
      }
      case 'node.cascadeDestroyed':
        occupancyChanged();
        if (self(change.payload.parentId) || resizeDependency(change.payload.parentId))
          invalidate(s);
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
        if (
          concerns(id) ||
          previewAncestorChanged ||
          (from.resize !== to.resize && resizeDependency(id))
        )
          invalidate(s);
        return;
      }
    }
  };
  s.unsubs.push(
    watchStoreChanges(store, {
      changed: (change) => holdNotices(s, () => changed(change)),
      settled: (change) => {
        // A removal can be undone until it is delivered, and a measurement cannot be taken again.
        if (change.name === 'node.unregistered') {
          holdNotices(s, () => forgetNatural(s, change.payload.id));
          s.placementControls.delete(change.payload.id);
        }
        payNotice(s);
      },
      undone: () => holdNotices(s, () => invalidate(s)),
    }),
  );
}
