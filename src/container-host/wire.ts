import { registerFocusStrategies } from '../focus/strategy-visibility.js';
import { stripResizeDependency } from '../layout-node-adapter.js';
import type { NodeId } from '../node.js';
import { onMovesSettled, previousOrderOfReorder, reorderWasRaise } from '../store/events.js';
import { registerFloatHost } from '../tear.js';
import { forgetNatural, recollapse } from './inputs.js';
import { type HostState, invalidate, previewDepartureAncestors } from './state.js';
import { depart, holdRaisedPlacement, land } from './strategy-calls.js';

/** Subscribe the host to every store change that can move its layout. Each
 *  unsubscribe goes on `s.unsubs` for `destroy` to run. */
export function wire(s: HostState): void {
  const store = s.store;
  s.containerRef = store.getNode(s.parentId)?.container;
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
  s.unsubs.push(() => {
    wired = false;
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
      if (
        next?.container !== s.containerRef ||
        next?.hints?.render !== renderMode ||
        publishedChild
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
  // A child empties or fills through its own children, which no listener
  // below hears about: they watch this container and its children only.
  for (const name of [
    'node.registered',
    'node.unregistered',
    'node.moved',
    'node.transitioned',
    'node.cascadeDestroyed',
  ] as const) {
    s.unsubs.push(
      store.events.on(name, () => {
        invalidateDeparture();
        recollapse(s);
      }),
    );
  }
  // `store.subscribe` above notifies on a later tick, so on its own it
  // leaves a window where a read taken right after a mutation sees the old
  // snapshot. These events fire synchronously and close it. The catch-all
  // stays as the backstop: anything not enumerated here is still caught,
  // just a tick late.
  const self = (e: { id: NodeId }) => e.id === s.parentId;
  const resizeDependency = (id: NodeId | null) =>
    id !== null && stripResizeDependency(store, s.parentId, id);
  const child = (e: { id: NodeId }) =>
    s.store.getChildrenTruth(s.parentId).some((c) => c.id === e.id);
  // An unregistered child has already left `childOrder` when its event fires.
  const previewSource = (e: { id: NodeId }) => e.id === s.preview?.insertId;
  const formerChild = (e: { id: NodeId }) => s.cachedChildren.has(e.id);
  // A truth event may have invalidated a layout that was read again while
  // publication was still held. Invalidate when that child actually lands.
  s.unsubs.push(
    store.events.on('throttle.published', (e) => {
      if (child(e) || formerChild(e) || (s.includeChild && previewSource(e))) publishedChild = true;
    }),
  );

  for (const name of [
    'container.added',
    'container.removed',
    'container.stateChanged',
    'container.configChanged',
    'container.strategyChanged',
  ] as const) {
    s.unsubs.push(
      store.events.on(name, (e) => {
        if (self(e) || resizeDependency(e.id) || (s.includeChild && (child(e) || previewSource(e))))
          invalidate(s);
      }),
    );
  }
  s.unsubs.push(
    store.events.on('node.unregistered', (e) => {
      forgetNatural(s, e.id);
      s.placementControls.delete(e.id);
      if (self(e) || formerChild(e) || previewSource(e)) invalidate(s);
    }),
  );
  for (const name of [
    'node.registered',
    'node.placementChanged',
    'node.pinnedChanged',
    'node.metaChanged',
    'node.kindChanged',
    'turn.frame',
  ] as const) {
    s.unsubs.push(
      store.events.on(name, (e) => (self(e) || child(e) || previewSource(e)) && invalidate(s)),
    );
  }
  s.unsubs.push(
    store.events.on('node.hintsChanged', (e) => {
      if (
        self(e) ||
        child(e) ||
        previewSource(e) ||
        ('render' in e.changes && resizeDependency(e.id))
      )
        invalidate(s);
    }),
  );
  if (s.includeChild) {
    s.unsubs.push(
      store.events.on(
        'node.activityChanged',
        (e) => (child(e) || previewSource(e)) && invalidate(s),
      ),
      store.events.on('node.transitioned', (e) => {
        if (e.machine === 'focus' && (child(e) || previewSource(e))) invalidate(s);
      }),
    );
  }
  // Lifecycle decides which children are visible, so it changes the item set.
  s.unsubs.push(
    store.events.on('node.transitioned', (e) => {
      if (e.machine !== 'lifecycle') return;
      if (e.to === 'destroyed' && store.getNodeTruth(e.id)?.membership?.parentId === s.parentId)
        depart(s, e.id);
      if (self(e) || child(e) || previewSource(e) || resizeDependency(e.id)) invalidate(s);
    }),
  );
  s.unsubs.push(
    store.events.on('node.reordered', (e) => {
      if (!wired || e.parentId !== s.parentId) return;
      const previous = reorderWasRaise(e) ? previousOrderOfReorder(e) : undefined;
      if (previous) holdRaisedPlacement(s, previous);
      invalidate(s);
    }),
  );
  s.unsubs.push(
    store.events.on('node.moved', (e) => {
      if (e.fromParentId === s.parentId && e.toParentId !== s.parentId) {
        // A synchronous round trip can keep both child bindings mounted.
        const control = s.placementControls.get(e.id);
        queueMicrotask(() => {
          if (wired && store.getNodeTruth(e.id)?.membership?.parentId !== s.parentId) {
            forgetNatural(s, e.id);
            if (s.placementControls.get(e.id) === control) s.placementControls.delete(e.id);
          }
        });
        depart(s, e.id);
      }
      if (
        e.fromParentId === s.parentId ||
        e.toParentId === s.parentId ||
        resizeDependency(e.fromParentId) ||
        resizeDependency(e.toParentId)
      ) {
        invalidate(s);
      }
    }),
  );
  s.unsubs.push(
    store.events.on('node.cascadeDestroyed', (e) => {
      if (e.parentId === s.parentId || resizeDependency(e.parentId)) invalidate(s);
    }),
  );
  s.unsubs.push(
    onMovesSettled(store.events, (parentId, ids) => {
      if (wired && parentId === s.parentId) land(s, ids);
    }),
  );
  // A resize lock lands on a *child*, leaving the parent's reference
  // untouched — without the child clause the layout goes stale holding
  // affordances the lock forbids.
  s.unsubs.push(
    store.events.on('node.lockChanged', (e) => {
      invalidateDeparture();
      const previewAncestorChanged =
        s.preview &&
        e.from.arrange !== e.to.arrange &&
        store.getAncestorsTruth(s.parentId).some(({ id }) => id === e.id);
      if (
        self(e) ||
        child(e) ||
        previewSource(e) ||
        previewAncestorChanged ||
        (e.from.resize !== e.to.resize && resizeDependency(e.id))
      )
        invalidate(s);
    }),
  );
}
