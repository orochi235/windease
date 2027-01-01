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
import { useNode } from '../hooks.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { useElementBinding } from '../useContainerLayout.js';
import { isRenderedFor } from './domFocusAdapter.js';
import { drawnFrame } from './drawn-frame.js';
import { enclosingGeometryOwner } from './geometry-owner.js';
import { geometryRecords } from './geometry-records.js';
import { watchGeometryShell } from './geometry-watch.js';
import { paneDrawing, walkPaneTree } from './pane-tree.js';
import { followsPlacement, placementSlot } from './placement-scroll.js';
import { addResizePath } from './resize-path.js';
import {
  GeometryConcealed,
  type GeometryOwner,
  GeometryOwnership,
  isGeometryConcealed,
  markFlowRect,
  registerElementMeasurement,
  useGeometryRegistry,
} from './useGeometrySource.js';

const NO_OBSERVATION = () => {};

/** Include flow panes that are rendered through a host's composed children. */
function flowPaneElements(
  store: Store,
  nodeId: NodeId,
  container: Element,
  boundaries: Set<Node>,
  candidates: Set<Element>,
) {
  const panes: { id: NodeId; element: Element }[] = [];
  walkPaneTree(
    container,
    (element) => {
      const id = element.getAttribute('data-node') as NodeId | null;
      if (id === null) return element.hasAttribute('data-node-container-root');
      addResizePath(candidates, element, container);
      if (
        store.published.getNode(id)?.membership?.parentId === nodeId &&
        isRenderedFor(store, element)
      )
        panes.push({ id, element });
      return true;
    },
    boundaries,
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
  const strategies = useOptionalStrategyRegistry();
  const store = useStore();
  const concealed = useContext(GeometryConcealed);
  const contextOwner = useContext(GeometryOwnership);
  const inheritedOwner = contextOwner?.registry === registry ? contextOwner : null;
  const owner = ownGeometry === undefined ? inheritedOwner : ownGeometry;
  const shared = owner?.nodeId === nodeId ? owner : undefined;
  const publishes = enabled;
  const node = useNode(nodeId);
  const isRoot = node !== undefined && node.membership === undefined;
  const parentId = node?.membership?.parentId;
  const committedFrame = useRef<ReturnType<typeof drawnFrame>>(undefined);
  useLayoutEffect(() => {
    committedFrame.current =
      publishes && registry
        ? drawnFrame(store.published, nodeId, undefined, strategies ?? undefined)
        : undefined;
  });
  const renderer = useRef({});
  const composedAgainst = useRef<PageRect | null>(null);
  const viewX = view?.x ?? 0;
  const viewY = view?.y ?? 0;
  const viewScale = view?.scale ?? 1;

  const clear = useCallback(() => {
    if (!registry) return;
    geometryRecords(registry).write(renderer, null);
    registry.owners.get(nodeId)?.publishExclusions();
    registry.commit();
  }, [registry, nodeId]);

  const observeMeasurement =
    useRef<(boundaries: ReadonlySet<Node>, boxes: ReadonlySet<Element>) => void>(NO_OBSERVATION);
  const measure = useCallback(() => {
    const el = elementRef.current;
    if (!publishes || !el || !registry) return;
    if (!el.isConnected || isGeometryConcealed(concealed, el)) {
      shared?.share(renderer, null);
      clear();
      return;
    }
    const panes: { id: string; box: ScreenRect; element: Element }[] = [];
    const hidden = new Set<NodeId>();
    const visible = new Set<NodeId>();
    const drawn = new Set<string>();
    const boundaries = new Set<Node>();
    const candidates = new Set<Element>();
    for (const { id, element } of flowPaneElements(store, nodeId, el, boundaries, candidates)) {
      const drawing = paneDrawing(element, store, id, boundaries);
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
      addResizePath(candidates, drawing, el);
      const box = screenBox(drawing);
      if (box.w > 0 && box.h > 0) {
        panes.push({ id, box, element: drawing });
        drawn.add(id);
      }
    }
    observeMeasurement.current(boundaries, candidates);
    const unplaced = [...hidden].filter((id) => !visible.has(id));
    // Reported before asking who owns the geometry, since what each view
    // shows is what decides it.
    if (
      shared?.share(renderer, {
        drawn,
        shown: visible,
        unplaced,
        flow: 'measured',
        frame: committedFrame.current,
      })
    ) {
      queueMicrotask(() => registry.refreshFlowGeometry());
    }
    if (shared ? !shared.available() : owner?.available() === false) {
      clear();
      return;
    }
    const self = screenBox(el);
    const records = geometryRecords(registry);
    const parentOwner = shared ? enclosingGeometryOwner(shared) : owner;
    const selfOrigin = parentPlacesShell
      ? records.origin(nodeId, parentOwner ?? undefined, el)
      : undefined;
    composedAgainst.current = selfOrigin ?? null;
    const window = el.ownerDocument.defaultView;
    const outer = selfOrigin ? placementSlot(el, nodeId, parentId) : undefined;
    const matrix =
      selfOrigin && !outer && (viewX !== 0 || viewY !== 0) ? elementFrame(el).matrix : undefined;
    const shiftX = matrix ? (matrix.a * viewX + matrix.c * viewY) / viewScale : 0;
    const shiftY = matrix ? (matrix.b * viewX + matrix.d * viewY) / viewScale : 0;
    // The placing parent has already accounted for scrollers around this slot.
    const windowPage = { scrollX: window?.scrollX ?? 0, scrollY: window?.scrollY ?? 0 };
    const page: WindowScroll =
      isRoot || !selfOrigin
        ? windowPage
        : {
            scrollX: selfOrigin.x - (outer?.box.x ?? self.x - shiftX),
            scrollY: selfOrigin.y - (outer?.box.y ?? self.y - shiftY),
          };
    const current = new Map<string, { rect: PageRect; element: Element }[]>();
    for (const { id, box, element } of panes) {
      const copies = current.get(id);
      const panePage =
        page === windowPage || followsPlacement(element, outer?.element ?? el) ? page : windowPage;
      const measurement = { rect: markFlowRect(toPage(box, panePage)), element };
      if (copies) copies.push(measurement);
      else current.set(id, [measurement]);
    }
    records.write(renderer, {
      parent: nodeId,
      owner: shared,
      shell: el,
      frame: committedFrame.current,
      measuresFlow: true,
      drawn,
      shown: visible,
      unplaced,
      rects: current,
    });
    registry.owners.get(nodeId)?.publishExclusions();
    registry.commit();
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
    concealed,
    owner,
    shared,
    clear,
  ]);

  const observeFlow = useMemo(() => {
    if (!publishes || !registry) return null;
    return (el: Element) => {
      const watch = watchGeometryShell(el, () => ({ schedule: measure, release: NO_OBSERVATION }), {
        scrollAncestors: true,
        resizeAncestors: !parentPlacesShell,
        deferStyles: true,
      });
      observeMeasurement.current = watch.update;
      const unregister = registerElementMeasurement(registry, el, () => {
        watch.sync();
        measure();
      });
      measure();
      return () => {
        unregister();
        watch.stop();
        if (observeMeasurement.current === watch.update)
          observeMeasurement.current = NO_OBSERVATION;
        shared?.share(renderer, null);
        clear();
      };
    };
  }, [publishes, registry, measure, shared, clear, parentPlacesShell]);
  useElementBinding(elementRef, observeFlow);

  // Our own rect is written by whoever places us, whose effects run after
  // ours — so the first measurement composes against an origin that is not
  // there yet, and nothing re-renders us when it arrives. Re-measure when it
  // moves. Safe against a loop: our own commit leaves this origin untouched.
  useEffect(() => {
    if (!publishes || !registry || !parentPlacesShell) return;
    return registry.subscribe(() => {
      const enclosing = shared ? enclosingGeometryOwner(shared) : owner;
      const now = geometryRecords(registry).origin(
        nodeId,
        enclosing ?? undefined,
        elementRef.current,
      );
      const was = composedAgainst.current;
      if (now?.x === was?.x && now?.y === was?.y) return;
      measure();
    });
  }, [publishes, registry, nodeId, parentPlacesShell, measure, shared, owner, elementRef]);

  // A class toggle can move a pane without resizing anything, which no
  // observer reports. Re-measuring per commit covers every such change that
  // React drove; the observers cover the ones it did not.
  useEffect(() => {
    measure();
  });
}
