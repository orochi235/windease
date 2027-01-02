import { releasePlacementHandoff } from '../drag-log.js';
import { desktopArrangement } from '../focus/arrangement.js';
import { type AttachedHost, registerFocusStrategies } from '../focus/strategy-visibility.js';
import { nestedLayoutDependency } from '../layout-node-adapter.js';
import type { NodeId } from '../node.js';
import { type StoreChange, watchStoreChanges } from '../store/changes.js';
import { coreOf } from '../store/core.js';
import { parentBeforeRemoval } from '../store/events.js';
import { STATE_DRAWING_HOST } from '../store/options.js';
import { type Participant, registerParticipant, watchParticipants } from '../store/participants.js';
import { registerFloatHost } from '../tear.js';
import { visibleRect } from '../view.js';
import { undisplacedLayout } from './compute.js';
import { recheck, recollapse, writeNatural } from './inputs.js';
import { watchPlacementBindings } from './placement-bindings.js';
import {
  filterChanged,
  type HostState,
  holdNotices,
  inputsChanged,
  invalidate,
  payNotice,
  refreshAdmission,
  subscribeListener,
} from './state.js';
import { depart, departureLayout, holdRaisedPlacement, land } from './strategy-calls.js';

/** The host's part in a move or raise of its container's children. */
function participant(s: HostState): Participant {
  return {
    answers: (hook, parent = s.store.truth.getNode(s.parentId)) => {
      // The browser arranges a flow container, so it runs no strategy.
      if (parent?.hints?.render === 'flow') return undefined;
      const strategyId = parent?.container?.strategyId;
      const strategy = strategyId === undefined ? undefined : s.registry.get(strategyId);
      return s.destroyed || !strategy?.[hook] ? undefined : strategy;
    },
    captureDeparture: () => departureLayout(s),
    depart: (id, context) => depart(s, id, context),
    land: (ids, promotedId) => land(s, ids, promotedId),
    raised: (previousOrder, force) => {
      if (!s.destroyed) holdRaisedPlacement(s, previousOrder, force);
    },
  };
}

/** Subscribe the host to every store change that can move its layout. Each
 *  unsubscribe goes on `s.unsubs` for `destroy` to run. */
export function wire(s: HostState, identity: object): boolean {
  const { store, unsubs } = s;
  const current = () => !s.destroyed && s.unsubs === unsubs;
  const own = (unsubscribe: () => void) => {
    if (!current()) {
      unsubscribe();
      return false;
    }
    unsubs.push(unsubscribe);
    return true;
  };
  unsubs.push(() => {
    s.noticeOwed = false;
    s.inputNoticeOwed = false;
  });
  s.containerRef = store.published.getNode(s.parentId)?.container;
  s.inputs = {};
  /** Mark the layout stale, telling listeners once no operation is open around the change. */
  const markStale = (mark: () => void) => {
    holdNotices(s, mark);
    if (coreOf(store).transaction) queueMicrotask(() => payNotice(s));
    else payNotice(s);
  };
  unsubs.push(watchPlacementBindings(store, s.parentId, () => inputsChanged(s)));
  const drawingHost: AttachedHost = {
    identity,
    registry: s.registry,
    viewport: () => s.viewport,
    layoutViewport: () => visibleRect(s.scroll, s.view, s.viewport, s.clip),
    natural: () => s.natural,
    drag: () => s.drag ?? undefined,
    pointer: () => s.pointer ?? undefined,
    includeChild: s.includeChild,
    nestedChanged: (id, removedBranch) => {
      const layout = s.cache;
      if (!layout || s.dirty || !nestedLayoutDependency(store.truth, s.parentId, id)) return;
      // A host unmounted by this layout can otherwise reopen its own slot.
      if (
        removedBranch !== undefined &&
        layout.viewport &&
        layout.mode === 'placed' &&
        !layout.isPreview
      ) {
        const placed = layout.placements.get(removedBranch);
        if (!placed || placed.collapsed) return;
      }
      markStale(() => recheck(s));
    },
    undone: () => markStale(() => invalidate(s)),
    inputs: () => s.inputs,
    watchInputs: (listener) => subscribeListener(s.inputListeners, listener),
  };
  s.stateWrites = {
    normal: { [STATE_DRAWING_HOST]: drawingHost },
    forced: { force: true, [STATE_DRAWING_HOST]: drawingHost },
  };
  if (!own(registerFocusStrategies(store, s.parentId, drawingHost))) return false;
  /**
   * Whether this host's preview draws `id`, which may be measured by another
   * host: the dragged pane, a node the drop moves, or a child it lands here.
   */
  const previewParticipant = (id: string) => {
    if (!s.preview) return false;
    const nodeId = id as NodeId;
    if (nodeId === s.preview.insertId) return true;
    const outcome = s.shownOutcome ?? s.preview.outcome;
    return outcome
      ? outcome.touched.has(nodeId) || nestedLayoutDependency(outcome.reader, s.parentId, nodeId)
      : nestedLayoutDependency(store.truth, s.preview.insertId as NodeId, nodeId);
  };
  unsubs.push(
    registerFloatHost(store, s.parentId, {
      registry: s.registry,
      viewport: () => s.viewport,
      natural: () => s.natural,
      drag: () => s.drag ?? undefined,
      pointer: () => s.pointer ?? undefined,
      placements: () => {
        if (!s.viewport) return undefined;
        const { mode, placements } = undisplacedLayout(s);
        return mode === 'flow' || placements.size === 0 ? undefined : placements;
      },
      includeChild: s.includeChild,
      naturalChanged: (key) => {
        if (previewParticipant(key)) invalidate(s);
      },
    }),
  );
  const captureBinding = (id: NodeId) => {
    const size = s.natural.stored(id);
    return {
      control: s.placementControls.get(id),
      release: s.naturalReleases.get(id),
      size,
      revision: size?.revision,
    };
  };
  type Binding = ReturnType<typeof captureBinding>;
  const removals = new WeakMap<
    Extract<StoreChange, { name: 'node.unregistered' }>['payload'],
    Binding
  >();
  const pendingMoves = new Map<NodeId, Binding>();
  const removeBinding = (id: NodeId, binding: Binding, publishedMove = false) => {
    if (binding.release && s.naturalReleases.get(id) === binding.release) {
      s.naturalReleases.delete(id);
      binding.release();
    }
    if (!s.naturalReleases.has(id)) {
      const size = s.natural.stored(id);
      if (publishedMove || (size === binding.size && size?.revision === binding.revision)) {
        writeNatural(s, id, null);
      }
    }
    if (s.placementControls.get(id) === binding.control) {
      s.placementControls.delete(id);
      if (binding.control) releasePlacementHandoff(s.store, id, binding.control);
    }
  };
  const finishPublishedMoves = () => {
    for (const [id, binding] of pendingMoves) {
      if (store.truth.getParent(id)?.id === s.parentId) {
        pendingMoves.delete(id);
      } else if (store.published.getParent(id)?.id !== s.parentId) {
        pendingMoves.delete(id);
        removeBinding(id, binding, true);
      }
    }
  };
  let renderMode = store.published.getNode(s.parentId)?.hints?.render;

  // A synchronous read may have cached the prior published inputs after a
  // truth event. Invalidate again when the new inputs actually publish.
  unsubs.push(
    store.subscribe(() => {
      holdNotices(s, () => refreshAdmission(s));
      const next = s.store.published.getNode(s.parentId);
      if (
        next?.container !== s.containerRef ||
        next?.hints?.render !== renderMode ||
        filterChanged(s)
      ) {
        s.containerRef = next?.container;
        renderMode = next?.hints?.render;
        invalidate(s);
      }
      finishPublishedMoves();
      s.collapseUnchecked = false;
      recollapse(s);
      payNotice(s);
    }),
  );
  // `store.subscribe` above notifies on a later tick, so on its own it
  // leaves a window where a read taken right after a mutation sees the old
  // snapshot. The change channel closes it, ahead of any store listener. The
  // catch-all stays as the backstop: a write that reports no event is still
  // caught, just a tick late.
  const self = (id: NodeId) => id === s.parentId;
  const nestedDependency = (id: NodeId | null) =>
    id !== null && nestedLayoutDependency(store.truth, s.parentId, id);
  const closeDependency = (id: NodeId | null) => {
    if (id === null || !store.truth.getAncestors(id).some(({ id }) => self(id))) return false;
    const parent = store.truth.getNode(s.parentId);
    return (
      parent !== undefined && desktopArrangement(store.truth, parent, s.registry) !== undefined
    );
  };
  const child = (id: NodeId) => store.truth.getChildren(s.parentId).some((c) => c.id === id);
  // An unregistered child has already left `childOrder` when its event fires.
  const formerChild = (id: NodeId) => s.cachedChildren.has(id);
  const concerns = (id: NodeId) => self(id) || child(id);
  // A child empties or fills through its own children and strategy, which the
  // checks on this container and its children miss.
  const occupancyChanged = () => {
    s.collapseUnchecked = false;
    recollapse(s);
  };

  const changed = (change: StoreChange) => {
    if (store.collapsePolicy) s.collapseUnchecked = true;
    // Any write leaves a trial's outcome behind the store, wherever it lands.
    if (s.preview && change.name !== 'throttle.published') invalidate(s);
    refreshAdmission(s);
    if (filterChanged(s)) invalidate(s);
    switch (change.name) {
      case 'throttle.published': {
        // A truth event may have invalidated a layout that was read again while
        // publication was still held. Invalidate when that child actually lands.
        const { id } = change.payload;
        if (self(id)) {
          const published = store.published.getNode(s.parentId);
          s.containerRef = published?.container;
          renderMode = published?.hints?.render;
          invalidate(s);
        } else if (child(id) || formerChild(id) || previewParticipant(id) || nestedDependency(id)) {
          // A previewed pane is drawn as the published tree has it, wherever its host is.
          invalidate(s);
        }
        return;
      }
      case 'container.added':
      case 'container.allowsPinningChanged':
      case 'container.autoPruneChanged':
      case 'container.autoUnsplitChanged':
      case 'container.removed':
      case 'container.stateChanged':
      case 'container.configChanged':
      case 'container.strategyChanged': {
        const { id } = change.payload;
        // The child's own hosts may not have the strategy, which leaves it empty.
        if (change.name === 'container.strategyChanged' && child(id)) occupancyChanged();
        if (self(id) || nestedDependency(id)) invalidate(s);
        return;
      }
      case 'node.unregistered': {
        const { id } = change.payload;
        const binding = captureBinding(id);
        if (binding.size?.owner && binding.size.owner === store.truth.getNode(id)?.lifecycle) {
          binding.size = undefined;
        }
        removals.set(change.payload, binding);
        const parent = parentBeforeRemoval(change.payload) ?? null;
        occupancyChanged();
        if (self(id) || formerChild(id) || nestedDependency(parent) || closeDependency(parent))
          invalidate(s);
        return;
      }
      case 'node.registered': {
        const { id } = change.payload;
        const sample = s.natural.stored(id);
        if (sample && !sample.owner) writeNatural(s, id, sample);
        occupancyChanged();
        if (concerns(id) || nestedDependency(id) || closeDependency(id)) invalidate(s);
        return;
      }
      case 'node.lockChanged':
        if (
          concerns(change.payload.id) ||
          nestedDependency(change.payload.id) ||
          (change.payload.from.destroy !== change.payload.to.destroy &&
            closeDependency(change.payload.id))
        )
          invalidate(s);
        return;
      case 'node.placementChanged':
      case 'node.pinnedChanged':
      case 'node.metaChanged':
      case 'node.kindChanged':
      case 'node.hintsChanged':
      case 'turn.frame':
        if (concerns(change.payload.id) || nestedDependency(change.payload.id)) invalidate(s);
        return;
      case 'node.activityChanged': {
        const { id } = change.payload;
        if (nestedDependency(id)) invalidate(s);
        return;
      }
      case 'node.transitioned': {
        const { id, machine } = change.payload;
        occupancyChanged();
        // Lifecycle decides which children are visible, so it changes the item set.
        if (machine === 'lifecycle' && (concerns(id) || nestedDependency(id))) invalidate(s);
        return;
      }
      case 'node.reordered': {
        const { parentId } = change.payload;
        // A row over its `maxItems` takes its limits from the panes its order admits.
        if (self(parentId) || nestedDependency(parentId)) invalidate(s);
        return;
      }
      case 'node.moved': {
        const { id, fromParentId, toParentId } = change.payload;
        occupancyChanged();
        if (fromParentId === s.parentId && toParentId !== s.parentId) {
          pendingMoves.set(id, captureBinding(id));
          queueMicrotask(() => {
            if (current()) finishPublishedMoves();
          });
        }
        if (
          fromParentId === s.parentId ||
          toParentId === s.parentId ||
          nestedDependency(fromParentId) ||
          nestedDependency(toParentId) ||
          closeDependency(fromParentId) ||
          closeDependency(toParentId)
        )
          invalidate(s);
        return;
      }
      case 'node.cascadeDestroyed':
        occupancyChanged();
        if (self(change.payload.parentId) || nestedDependency(change.payload.parentId))
          invalidate(s);
        return;
    }
  };
  unsubs.push(
    watchStoreChanges(store, {
      changed: (change) => holdNotices(s, () => changed(change)),
      settled: (change) => {
        holdNotices(s, () => {
          refreshAdmission(s);
          if (filterChanged(s)) invalidate(s);
        });
        // A removal can be undone until it is delivered, and a measurement cannot be taken again.
        if (change.name === 'node.unregistered') {
          const binding = removals.get(change.payload);
          if (binding) holdNotices(s, () => removeBinding(change.payload.id, binding));
        }
        if (change.name === 'throttle.published') holdNotices(s, finishPublishedMoves);
        payNotice(s);
      },
      undone: () =>
        markStale(() => {
          refreshAdmission(s);
          if (s.inputNoticeOwed) s.inputs = {};
          invalidate(s);
        }),
    }),
  );
  unsubs.push(
    watchParticipants(store, () => {
      if (current() && s.preview) markStale(() => invalidate(s));
    }),
  );
  return own(registerParticipant(store, s.parentId, participant(s)));
}
