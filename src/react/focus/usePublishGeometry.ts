import {
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { elementFrame, screenBox } from '../../element-frame.js';
import {
  IDENTITY_VIEW,
  type NodeId,
  type PlacedRect,
  type Size,
  type StickyInset,
  type Store,
  stuckRect,
  trace,
  type View,
  type VisibleRect,
} from '../../index.js';
import {
  onScreen,
  type PagePane,
  type ScreenRect,
  toPage,
  type WindowScroll,
} from '../../space.js';
import {
  bindingElement,
  composedContains,
  type ElementInput,
  transformedPlacementBounds,
} from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { useElementBinding } from '../useContainerLayout.js';
import { isRenderedFor, isVisibleFocusTarget } from './domFocusAdapter.js';
import { drawnFrame } from './drawn-frame.js';
import {
  createGeometryOwner,
  enclosingGeometryOwner,
  updateGeometryViews,
} from './geometry-owner.js';
import { geometryRecords } from './geometry-records.js';
import { watchGeometryShell } from './geometry-watch.js';
import { drawsPaneDescendant, paneDrawing, walkPaneTree } from './pane-tree.js';
import {
  placementScroll,
  followsPlacement,
  placementSlot,
  type StickyDirection,
  stickyCorrection,
} from './placement-scroll.js';
import { addResizePath } from './resize-path.js';
import {
  GeometryConcealed,
  type GeometryOwner,
  GeometryOwnership,
  type GeometryRank,
  type GeometryRegistry,
  isGeometryConcealed,
  registerElementMeasurement,
  useGeometryRegistry,
} from './useGeometrySource.js';

const NO_SUBSCRIPTION = () => () => {};
const NO_PUBLICATION = () => {};
/** Stands in for a shell with no element, whose layout is taken as the screen's. */
const UNMEASURED = { matrix: { a: 1, b: 0, c: 0, d: 1 }, origin: { x: 0, y: 0 } };

const refreshFrames = new WeakMap<
  GeometryRegistry,
  WeakMap<Window, { listeners: number; request: number | undefined }>
>();

function retainRefreshFrame(registry: GeometryRegistry, win: Window) {
  const windows = refreshFrames.get(registry) ?? new WeakMap();
  refreshFrames.set(registry, windows);
  const frame = windows.get(win) ?? { listeners: 0, request: undefined };
  windows.set(win, frame);
  frame.listeners++;
  return {
    schedule() {
      if (!win.requestAnimationFrame) {
        registry.refreshFlowGeometry();
        return;
      }
      if (frame.request !== undefined) return;
      frame.request = win.requestAnimationFrame(() => {
        frame.request = undefined;
        registry.refreshFlowGeometry();
      });
    },
    release() {
      if (--frame.listeners > 0) return;
      if (frame.request !== undefined) win.cancelAnimationFrame(frame.request);
      windows.delete(win);
    },
  };
}

type VisibleSlot = {
  positioned: Element;
  x: number;
  y: number;
  element: Element;
  basis?: NonNullable<ReturnType<typeof placementScroll>['basis']>;
  outside?: ReturnType<typeof placementScroll>['outside'];
  layoutScrollEscaped?: boolean;
  transform?: NonNullable<ReturnType<typeof placementScroll>['transform']>;
  sticky?: { direction: StickyDirection; box: ScreenRect };
};
type SlotGeometry = { hidden: true } | { boxless: true } | VisibleSlot;

/** An intervening scroller can move a slot without changing its strategy rect. */
function scrolledSlots(
  store: Store,
  shell: Element,
  placements: ReadonlyMap<NodeId, PlacedRect>,
  layoutScroller: Element | null | undefined,
  boundaries: Set<Node>,
  boxes: Set<Element>,
): ReadonlyMap<string, SlotGeometry[]> {
  const offsets = new Map<string, SlotGeometry[]>();
  if (placements.size === 0) return offsets;
  walkPaneTree(
    shell,
    (el) => {
      const id = el.getAttribute('data-placement-box') ?? el.getAttribute('data-node');
      const placement = id !== null ? placements.get(id as NodeId) : undefined;
      if (id === null || !placement) return false;
      if (!isRenderedFor(store, el)) return true;
      addResizePath(boxes, el, shell);
      const copies = offsets.get(id) ?? [];
      const previous = copies[0];
      const drawing = paneDrawing(el, store, id, boundaries);
      if (drawing === 'hidden' || drawing === 'boxless') {
        if (!previous || (drawing === 'boxless' && 'hidden' in previous))
          offsets.set(id, [drawing === 'boxless' ? { boxless: true } : { hidden: true }]);
        return true;
      }
      addResizePath(boxes, drawing, shell);
      const { x, y, basis, outside, layoutScrollEscaped, sticky, transform } = placementScroll(
        el,
        shell,
        layoutScroller,
        placement,
      );
      const box = sticky ? screenBox(el) : undefined;
      if (previous && ('hidden' in previous || 'boxless' in previous)) copies.length = 0;
      if (copies.some((copy) => 'element' in copy && copy.element === drawing)) return true;
      copies.push({
        element: drawing,
        positioned: el,
        x,
        y,
        ...(basis ? { basis } : {}),
        ...(outside ? { outside } : {}),
        ...(layoutScrollEscaped ? { layoutScrollEscaped } : {}),
        ...(transform ? { transform } : {}),
        ...(sticky && box && (box.w > 0 || box.h > 0)
          ? { sticky: { direction: sticky, box } }
          : {}),
      });
      offsets.set(id, copies);
      return true;
    },
    boundaries,
  );
  return offsets;
}

/** The part of a `useContainerLayout` result this hook reads. */
export interface PublishableLayout {
  placements: ReadonlyMap<NodeId, PlacedRect>;
  /** Overlay-only layouts mark the panes they draw after commit. */
  readDrawn?: (() => ReadonlySet<NodeId>) | undefined;
  unplaced?: readonly NodeId[];
  visible: VisibleRect;
  /** The container's pan and zoom. Absent reads as the identity. */
  view?: View;
  sticky?: ReadonlyMap<NodeId, StickyInset>;
  viewport?: Size | null;
  mode?: 'flow' | 'placed';
}

/**
 * Report `nodeId`'s children to the geometry registry so keyboard navigation
 * can score them by position. Anything that owns child placements calls this:
 * `<Container>` and the `Zone` / `Panel` presets both do.
 *
 * Each child's rect is the container's own origin plus its placement, so a
 * whole tree lands in one coordinate space. A root — a node with no
 * `membership` — has no parent to place it, so it measures `elementRef` and
 * answers for itself in document coordinates. No `GeometryProvider` above
 * makes the whole hook a no-op.
 */
export function usePublishGeometry(
  nodeId: NodeId,
  elementRef: RefObject<Element | null>,
  layout: PublishableLayout,
  scrollRef?: ElementInput,
  enabled = true,
): GeometryOwner | null {
  const registry = useGeometryRegistry();
  const strategies = useOptionalStrategyRegistry();
  const node = useNode(nodeId);
  const store = useStore();
  const parentLayout = useLayoutContext();
  const concealed = useContext(GeometryConcealed);
  const contextOwner = useContext(GeometryOwnership);
  const inheritedOwner = contextOwner?.registry === registry ? contextOwner : null;
  const publishes =
    enabled &&
    !parentLayout.unplaced.includes(nodeId) &&
    node?.lifecycle.state !== 'hidden' &&
    node?.lifecycle.state !== 'destroyed';
  const isRoot =
    publishes && registry !== null && node !== undefined && node.membership === undefined;
  const getOrigin = () =>
    publishes && !isRoot && registry
      ? geometryRecords(registry).origin(
          nodeId,
          (inheritedOwner?.nodeId === nodeId
            ? enclosingGeometryOwner(inheritedOwner)
            : inheritedOwner) ?? undefined,
          elementRef.current,
        )
      : undefined;
  useSyncExternalStore(
    publishes && !isRoot ? (registry?.subscribe ?? NO_SUBSCRIPTION) : NO_SUBSCRIPTION,
    getOrigin,
    getOrigin,
  );
  const placedByParent =
    !isRoot && parentLayout.mode === 'placed' && parentLayout.placements.has(nodeId);
  // Nothing above this shell reports its position, so a sibling or ancestor
  // resizing can move it unannounced.
  const measuresOrigin = !placedByParent;
  const eligible = useRef(false);
  const lastRank = useRef<GeometryRank>(0);
  const sharesOwner = inheritedOwner?.nodeId === nodeId;
  const publishesRoot = isRoot && !sharesOwner;
  const publish = useRef(NO_PUBLICATION);

  const owner = useMemo<GeometryOwner>(() => {
    if (sharesOwner && inheritedOwner) return inheritedOwner;
    return createGeometryOwner(nodeId, registry, inheritedOwner);
  }, [nodeId, registry, inheritedOwner, sharesOwner]);
  const observeShadowRoots =
    useRef<(shadows: ReadonlySet<Node>, boxes: ReadonlySet<Element>) => void>(NO_PUBLICATION);
  const observeGeometry = useMemo(() => {
    if (!publishes || !registry) return null;
    return (el: Element) => {
      const watch = watchGeometryShell(el, (win) => retainRefreshFrame(registry, win), {
        resizeAncestors: measuresOrigin,
      });
      const unregister = registerElementMeasurement(registry, el, () => {
        watch.sync();
        publish.current();
      });
      observeShadowRoots.current = watch.update;
      return () => {
        unregister();
        watch.stop();
        if (observeShadowRoots.current === watch.update)
          observeShadowRoots.current = NO_PUBLICATION;
      };
    };
  }, [publishes, measuresOrigin, registry]);
  useElementBinding(elementRef, observeGeometry);

  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    return () => {
      publish.current = NO_PUBLICATION;
      const released = !sharesOwner && registry.views.get(nodeId)?.has(owner) === true;
      if (released) updateGeometryViews(registry, owner, false);
      eligible.current = false;
      lastRank.current = 0;
      const reranked = owner.share(publish, null);
      owner.publishExclusions();
      geometryRecords(registry).write(publish, null);
      registry.commit();
      if (released || (sharesOwner && reranked))
        queueMicrotask(() => registry.refreshFlowGeometry());
    };
  }, [publishes, nodeId, registry, owner, sharesOwner]);

  // Keep the same ownership the committed renderer drew, even if a
  // throttled move publishes while a viewport refresh is pending.
  const placedChildren = new Map<NodeId, PlacedRect>();
  if (publishes && registry) {
    for (const [id, placement] of layout.placements)
      if (store.published.getNode(id)?.membership?.parentId === nodeId)
        placedChildren.set(id, placement);
  }
  const drawn =
    publishes && registry
      ? drawnFrame(store.published, nodeId, layout.unplaced, strategies ?? undefined)
      : undefined;
  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    publish.current = () => {
      const shell = elementRef.current;
      const el = shell && !isGeometryConcealed(concealed, shell) ? shell : null;
      const win = el?.ownerDocument.defaultView;
      const view = layout.view ?? IDENTITY_VIEW;
      const frame = el ? elementFrame(el) : undefined;
      const measured = frame?.box;
      const previousOwner = registry.owners.get(nodeId);
      const ownBox = isVisibleFocusTarget(el);
      const configuredScroller = bindingElement(scrollRef);
      const nativeScroll = el !== null && configuredScroller === el;
      const scroller = nativeScroll ? undefined : configuredScroller;
      const shadowRoots = new Set<Node>();
      const boxes = new Set<Element>();
      const rendered =
        !!el?.isConnected && (ownBox || drawsPaneDescendant(el, store, nodeId, shadowRoots));
      const marked = rendered ? layout.readDrawn?.() : undefined;
      const slots =
        rendered && el
          ? scrolledSlots(store, el, placedChildren, scroller, shadowRoots, boxes)
          : undefined;
      const shown = new Map<
        string,
        { placed: PlacedRect; copies: readonly (VisibleSlot | undefined)[] }
      >();
      let hidden: NodeId[] | undefined;
      const drawnIds = new Set<string>();
      if (rendered) {
        for (const [id, placed] of placedChildren) {
          const key = String(id);
          const copies = slots?.get(key);
          const slot = copies?.[0];
          if ((marked && !marked.has(id)) || (slot && 'hidden' in slot)) {
            hidden ??= [];
            hidden.push(id);
            continue;
          }
          drawnIds.add(key);
          if (slot && 'boxless' in slot) continue;
          shown.set(key, { placed, copies: (copies as VisibleSlot[] | undefined) ?? [undefined] });
        }
      }
      const reranked = owner.share(publish, {
        drawn: drawnIds,
        shown: drawnIds,
        unplaced: hidden
          ? [...(layout.unplaced ?? []), ...hidden]
          : rendered
            ? layout.unplaced
            : undefined,
        flow: rendered && layout.mode === 'flow' ? 'expected' : undefined,
        frame: drawn,
      });
      const rank = owner.rank();
      const mayPublish =
        rendered &&
        (sharesOwner || inheritedOwner?.available() !== false) &&
        (isRoot || rank > 0 || layout.mode === 'flow');
      if (!sharesOwner) {
        updateGeometryViews(
          registry,
          owner,
          mayPublish,
          rank !== lastRank.current || !eligible.current,
        );
      }
      // A fallen rank may hand the container to another view. A nested renderer
      // leaves that to the outermost one, which has to look again.
      const contested = sharesOwner ? reranked : rank < lastRank.current;
      lastRank.current = rank;
      eligible.current = mayPublish;
      const rects = new Map<string, { rect: PagePane; element?: Element | undefined }[]>();
      const rootRect =
        publishesRoot &&
        ownBox &&
        measured &&
        mayPublish &&
        (layout.mode !== 'flow' || (measured.w > 0 && measured.h > 0))
          ? toPage(measured, win)
          : undefined;
      if (rootRect) rects.set(nodeId, [{ rect: rootRect }]);
      (registry.owners.get(nodeId) ?? owner).publishExclusions();
      const selfRect = rootRect ?? getOrigin();
      const measuredScroll = el && scroller && scroller !== el && composedContains(scroller, el);
      const placedBox =
        placedByParent && el ? placementSlot(el, nodeId, node?.membership?.parentId) : undefined;
      // A measured origin already contains the view and any scroll above the
      // shell. An origin provided by a placing parent can be ahead of a CSS
      // transition; keep its slot position and add the shell's actual inset.
      const { matrix, origin } = frame ?? UNMEASURED;
      let page: WindowScroll;
      if (measured && (measured.w > 0 || measured.h > 0 || !ownBox)) {
        page =
          selfRect && placedBox
            ? { scrollX: selfRect.x - placedBox.box.x, scrollY: selfRect.y - placedBox.box.y }
            : { scrollX: win?.scrollX ?? 0, scrollY: win?.scrollY ?? 0 };
      } else {
        const pan = placedByParent
          ? {
              x: (matrix.a * view.x + matrix.c * view.y) / view.scale,
              y: (matrix.b * view.x + matrix.d * view.y) / view.scale,
            }
          : { x: 0, y: 0 };
        page = {
          scrollX: (selfRect?.x ?? 0) + pan.x - origin.x,
          scrollY: (selfRect?.y ?? 0) + pan.y - origin.y,
        };
      }
      const visible =
        nativeScroll && el
          ? { ...layout.visible, x: el.scrollLeft, y: el.scrollTop }
          : layout.visible;
      // The frame takes off the element's own scroll. The layout's can be another
      // element's, or a host's that has none. That scroller sits outside the view,
      // so its offset still has the pan in it.
      const scrolled = frame?.scroll ?? { x: 0, y: 0 };
      const shiftX =
        scrolled.x - (nativeScroll || measuredScroll ? 0 : visible.x + view.x / view.scale);
      const shiftY =
        scrolled.y - (nativeScroll || measuredScroll ? 0 : visible.y + view.y / view.scale);
      if (mayPublish && owner.available() && (!placedByParent || selfRect || !ownBox)) {
        for (const [key, { placed, copies }] of shown) {
          rects.set(
            key,
            copies.map((slot) => {
              const r = stuckRect(placed, layout.sticky?.get(key as NodeId), visible);
              const escaped = slot?.layoutScrollEscaped;
              const at = {
                ...r,
                x: r.x + (escaped ? scrolled.x : shiftX),
                y: r.y + (escaped ? scrolled.y : shiftY),
              };
              const basis = slot?.basis;
              const followsSlot =
                placedBox && slot
                  ? followsPlacement(slot.positioned, placedBox.element)
                  : !slot?.outside;
              const slotPage = followsSlot
                ? page
                : { scrollX: win?.scrollX ?? 0, scrollY: win?.scrollY ?? 0 };
              const projected = basis
                ? basis.frame.toScreen(
                    slot?.outside || basis.layoutScrollMeasured
                      ? r
                      : { ...r, x: at.x - scrolled.x, y: at.y - scrolled.y },
                    slot?.transform,
                  )
                : slot?.outside
                  ? onScreen({
                      ...transformedPlacementBounds(
                        UNMEASURED.matrix,
                        slot.outside === 'page'
                          ? { ...r, x: r.x - slotPage.scrollX, y: r.y - slotPage.scrollY }
                          : r,
                        slot.transform,
                      ),
                      z: r.z,
                    })
                  : frame
                    ? frame.toScreen(at, slot?.transform)
                    : onScreen({
                        ...transformedPlacementBounds(UNMEASURED.matrix, at, slot?.transform),
                        z: at.z,
                      });
              let x = projected.x - (slot?.x ?? 0);
              let y = projected.y - (slot?.y ?? 0);
              if (slot?.sticky) {
                const { direction, box } = slot.sticky;
                // A live sticky position still moves with its parent's composed slot.
                const stickyPageX = slotPage.scrollX;
                const stickyPageY = slotPage.scrollY;
                const dx = box.x + stickyPageX - page.scrollX - x;
                const dy = box.y + stickyPageY - page.scrollY - y;
                const correction = stickyCorrection(direction, dx, dy);
                x += correction.x;
                y += correction.y;
              }
              const next: PagePane = {
                ...toPage(onScreen({ ...projected, x, y }), slotPage),
                ...(placed.collapsed ? { collapsed: true } : {}),
              };
              return { rect: next, element: slot?.element };
            }),
          );
        }
      }
      observeShadowRoots.current(shadowRoots, boxes);
      geometryRecords(registry).write(
        publish,
        el && mayPublish
          ? {
              parent: nodeId,
              owner,
              shell: el,
              drawn: drawnIds,
              shown: drawnIds,
              unplaced: hidden ? [...(layout.unplaced ?? []), ...hidden] : layout.unplaced,
              frame: drawn,
              rects,
            }
          : null,
      );
      registry.commit();
      const claimed = previousOwner !== registry.owners.get(nodeId);
      if (claimed && owner.owns() && publishesRoot && !rootRect) {
        // A boxless root does not give its descendants a rect change to subscribe to.
        trace('container', `root geometry: ${nodeId} claimed unmeasured, refreshing descendants`);
        registry.refreshFlowGeometry();
      } else if (contested || claimed) {
        queueMicrotask(() => registry.refreshFlowGeometry());
      }
    };
    // Recompute the child projection even when the root border box is
    // unchanged. CSS can change its border inset without moving the box.
    publish.current();
  });
  return publishes && registry && node ? owner : inheritedOwner;
}
