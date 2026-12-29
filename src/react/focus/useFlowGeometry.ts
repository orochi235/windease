import {
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { elementFrame, screenBox } from '../../element-frame.js';
import type { NodeId, Store, View } from '../../index.js';
import { type PageRect, type ScreenRect, toPage, type WindowScroll } from '../../space.js';
import { composedParent } from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useStore } from '../Provider.js';
import { useElementBinding } from '../useContainerLayout.js';
import { watchAncestry } from './ancestry-watch.js';
import { isRenderedFor } from './domFocusAdapter.js';
import { drawnFrame } from './drawn-frame.js';
import { ignoreMoves, listenForMoves } from './geometry-moves.js';
import { paneDrawing, walkPaneTree } from './pane-tree.js';
import { placementSlotBox } from './placement-scroll.js';
import {
  GeometryConcealed,
  type GeometryOwner,
  GeometryOwnership,
  markFlowRect,
  registerElementMeasurement,
  useGeometryRegistry,
} from './useGeometrySource.js';

/** Include flow panes that are rendered through a host's composed children. */
function flowPaneElements(
  store: Store,
  nodeId: NodeId,
  container: Element,
  observation?: { boundaries: Set<Node>; candidates: Set<Element> },
) {
  const panes: { id: NodeId; element: Element }[] = [];
  walkPaneTree(
    container,
    (element) => {
      const id = element.getAttribute('data-node') as NodeId | null;
      if (id === null) return element.hasAttribute('data-node-container-root');
      if (observation) observation.candidates.add(element);
      else if (
        store.published.getNode(id)?.membership?.parentId === nodeId &&
        isRenderedFor(store, element)
      )
        panes.push({ id, element });
      return true;
    },
    observation?.boundaries,
  );
  return panes;
}

/**
 * Report the children of a container the browser arranged, for the focus
 * resolver to score by position. In flow there are no placements to publish,
 * so the rects come from measuring the DOM instead — composed against the
 * container's own published origin, so flow and placed containers report into
 * one coordinate space.
 *
 * `<Container>` and the `Zone` / `Panel` presets both call this; it is the
 * flow counterpart to `usePublishGeometry`. Pass `enabled: false` and it does
 * nothing, so a placed container can call it unconditionally.
 *
 * Mount changes update observation independently of Store child IDs.
 */
export function useFlowGeometry(
  nodeId: NodeId,
  elementRef: RefObject<Element | null>,
  enabled: boolean,
  view?: View,
  parentPlacesShell = false,
  ownGeometry?: GeometryOwner | null,
): void {
  const registry = useGeometryRegistry();
  const store = useStore();
  const concealed = useContext(GeometryConcealed);
  const contextOwner = useContext(GeometryOwnership);
  const inheritedOwner = contextOwner?.registry === registry ? contextOwner : null;
  const owner = ownGeometry === undefined ? inheritedOwner : ownGeometry;
  const shared = owner?.nodeId === nodeId ? owner : undefined;
  const publishes = enabled && !concealed;
  const node = useNode(nodeId);
  const isRoot = node !== undefined && node.membership === undefined;
  const parentId = node?.membership?.parentId;
  const committedFrame = useRef<ReturnType<typeof drawnFrame>>(undefined);
  useLayoutEffect(() => {
    committedFrame.current =
      publishes && registry ? drawnFrame(store.published, nodeId) : undefined;
  });
  const published = useRef(new Map<string, PageRect>());
  const composedAgainst = useRef<PageRect | null>(null);
  const viewX = view?.x ?? 0;
  const viewY = view?.y ?? 0;
  const viewScale = view?.scale ?? 1;

  const clear = useCallback(
    (restoreNow = false, exclusionsChanged = false) => {
      if (!registry) return;
      let removed = false;
      for (const [id, rect] of published.current) {
        if (registry.rects.get(id) !== rect) continue;
        registry.rects.delete(id);
        removed = true;
      }
      published.current.clear();
      if (removed) {
        if (restoreNow) registry.refreshFlowGeometry();
        if (!restoreNow) queueMicrotask(() => registry.refreshFlowGeometry());
      }
      if (removed || exclusionsChanged) registry.commit();
    },
    [registry],
  );

  const measure = useCallback(() => {
    const el = elementRef.current;
    if (!publishes || !el || !registry) return;
    if (!el.isConnected) {
      shared?.share(published, null);
      clear(false, registry.owners.get(nodeId)?.publishExclusions());
      return;
    }
    const panes: { id: string; box: ScreenRect }[] = [];
    const hidden = new Set<NodeId>();
    const visible = new Set<NodeId>();
    const drawn = new Set<string>();
    for (const { id, element } of flowPaneElements(store, nodeId, el)) {
      const drawing = paneDrawing(element, store, id);
      if (drawing === 'hidden') {
        hidden.add(id);
        continue;
      }
      visible.add(id);
      if (drawing === 'boxless') {
        drawn.add(id);
        continue;
      }
      // An empty box is unmeasured, not left out: only CSS hiding excludes a pane.
      const box = screenBox(drawing);
      if (box.w > 0 && box.h > 0) {
        panes.push({ id, box });
        drawn.add(id);
      }
    }
    const unplaced = [...hidden].filter((id) => !visible.has(id));
    // Reported before asking who owns the geometry, since what each view
    // shows is what decides it.
    if (
      shared?.share(published, {
        drawn,
        shown: visible,
        unplaced,
        flow: 'measured',
        frame: committedFrame.current,
      })
    ) {
      queueMicrotask(() => registry.refreshFlowGeometry());
    }
    if (shared ? !shared.available() : owner?.supplies(nodeId) === false) {
      clear();
      return;
    }
    const self = screenBox(el);
    const selfOrigin = parentPlacesShell ? registry.rects.get(String(nodeId)) : undefined;
    composedAgainst.current = selfOrigin ?? null;
    const window = el.ownerDocument.defaultView;
    const outer = selfOrigin ? placementSlotBox(el, nodeId, parentId) : undefined;
    const matrix =
      selfOrigin && !outer && (viewX !== 0 || viewY !== 0) ? elementFrame(el).matrix : undefined;
    const shiftX = matrix ? (matrix.a * viewX + matrix.c * viewY) / viewScale : 0;
    const shiftY = matrix ? (matrix.b * viewX + matrix.d * viewY) / viewScale : 0;
    // The placing parent has already accounted for scrollers around this slot.
    const page: WindowScroll =
      isRoot || !selfOrigin
        ? { scrollX: window?.scrollX ?? 0, scrollY: window?.scrollY ?? 0 }
        : {
            scrollX: selfOrigin.x - (outer?.x ?? self.x - shiftX),
            scrollY: selfOrigin.y - (outer?.y ?? self.y - shiftY),
          };
    const current = new Map<string, PageRect>();
    for (const { id, box } of panes) {
      if (shared && !shared.supplies(id)) continue;
      const rect = markFlowRect(toPage(box, page));
      registry.frameRect(id as NodeId, rect, committedFrame.current);
      current.set(id, rect);
      registry.rects.set(id, rect);
    }
    let removed = false;
    for (const [id, rect] of published.current) {
      if (!current.has(id) && registry.rects.get(id) === rect) {
        registry.rects.delete(id);
        removed = true;
      }
    }
    published.current = current;
    registry.owners.get(nodeId)?.publishExclusions();
    registry.commit();
    if (removed) queueMicrotask(() => registry.refreshFlowGeometry());
  }, [
    elementRef,
    registry,
    store,
    nodeId,
    isRoot,
    parentId,
    parentPlacesShell,
    viewX,
    viewY,
    viewScale,
    publishes,
    owner,
    shared,
    clear,
  ]);

  const observeFlow = useMemo(() => {
    if (!publishes || !registry) return null;
    return (el: Element) => {
      listenForMoves(el, measure);
      const win = el.ownerDocument.defaultView;
      win?.addEventListener('resize', measure);
      win?.addEventListener('scroll', measure);
      const ancestors = new Set<Element>();
      const ro = win?.ResizeObserver ? new win.ResizeObserver(measure) : undefined;
      const observed = new Set<Element>();
      const shadows = new Set<Node>();
      const measureChildren = () => {
        const nextShadows = new Set<Node>();
        const nextAncestors = new Set<Element>();
        for (let parent = composedParent(el); parent; parent = composedParent(parent)) {
          nextAncestors.add(parent);
          if (parent.shadowRoot) nextShadows.add(parent.shadowRoot);
          const tree = parent.getRootNode();
          if ('host' in tree && (tree as ShadowRoot).mode === 'open')
            nextShadows.add(tree as ShadowRoot);
        }
        const ancestryChanged =
          ancestors.size !== nextAncestors.size ||
          [...nextAncestors].some((ancestor) => !ancestors.has(ancestor));
        if (ancestryChanged) {
          ancestry.sync();
          for (const ancestor of ancestors) {
            if (!nextAncestors.has(ancestor)) ancestor.removeEventListener('scroll', measure);
          }
          for (const ancestor of nextAncestors) {
            if (!ancestors.has(ancestor)) ancestor.addEventListener('scroll', measure);
          }
          ancestors.clear();
          for (const ancestor of nextAncestors) ancestors.add(ancestor);
        }
        const children = new Set<Element>();
        flowPaneElements(store, nodeId, el, { boundaries: nextShadows, candidates: children });
        if (ro) {
          for (const child of observed) if (!children.has(child)) ro.unobserve(child);
          for (const child of children) if (!observed.has(child)) ro.observe(child);
          observed.clear();
          for (const child of children) observed.add(child);
        }
        const shadowsChanged =
          shadows.size !== nextShadows.size || [...nextShadows].some((tree) => !shadows.has(tree));
        if (shadowsChanged) {
          for (const tree of shadows) {
            ignoreMoves(tree, measure);
            tree.removeEventListener('slotchange', measureChildren);
          }
          shadows.clear();
          for (const tree of nextShadows) {
            shadows.add(tree);
            listenForMoves(tree, measure);
            tree.addEventListener('slotchange', measureChildren);
          }
        }
        if (shadowsChanged || ancestryChanged) observeMutations();
        measure();
      };
      ro?.observe(el);
      const mutations = win?.MutationObserver
        ? new win.MutationObserver((records) => {
            if (
              records.some(
                (record) =>
                  record.type === 'childList' ||
                  ['data-node', 'slot', 'name'].includes(record.attributeName ?? ''),
              )
            ) {
              measureChildren();
            } else measure();
          })
        : undefined;
      const observeMutations = () => {
        mutations?.disconnect();
        const around = { attributes: true, childList: true };
        const contents = { ...around, subtree: true };
        mutations?.observe(el, contents);
        for (const tree of shadows) mutations?.observe(tree, contents);
        for (const ancestor of ancestors) mutations?.observe(ancestor, around);
      };
      const ancestry = watchAncestry(el, () => measureChildren());
      observeMutations();
      measureChildren();
      const unregister = registerElementMeasurement(registry, el, () => {
        if (ancestry.sync()) measureChildren();
        else measure();
      });
      return () => {
        unregister();
        ancestry.stop();
        ro?.disconnect();
        mutations?.disconnect();
        ignoreMoves(el, measure);
        win?.removeEventListener('resize', measure);
        win?.removeEventListener('scroll', measure);
        for (const ancestor of ancestors) ancestor.removeEventListener('scroll', measure);
        for (const tree of shadows) {
          ignoreMoves(tree, measure);
          tree.removeEventListener('slotchange', measureChildren);
        }
        shared?.share(published, null);
        clear(true, registry.owners.get(nodeId)?.publishExclusions());
      };
    };
  }, [publishes, registry, store, nodeId, measure, shared, clear]);
  useElementBinding(elementRef, observeFlow);

  // Our own rect is written by whoever places us, whose effects run after
  // ours — so the first measurement composes against an origin that is not
  // there yet, and nothing re-renders us when it arrives. Re-measure when it
  // moves. Safe against a loop: our own commit leaves this origin untouched.
  useEffect(() => {
    if (!publishes || !registry || !parentPlacesShell) return;
    return registry.subscribe(() => {
      const now = registry.rects.get(String(nodeId));
      const was = composedAgainst.current;
      if (now?.x === was?.x && now?.y === was?.y) return;
      measure();
    });
  }, [publishes, registry, nodeId, parentPlacesShell, measure]);

  // A class toggle can move a pane without resizing anything, which no
  // observer reports. Re-measuring per commit covers every such change that
  // React drove; the observers cover the ones it did not.
  useEffect(() => {
    measure();
  });
}
