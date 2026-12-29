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
  type PageRect,
  type ScreenRect,
  toPage,
  type WindowScroll,
} from '../../space.js';
import {
  bindingElement,
  composedContains,
  composedParent,
  type ElementInput,
  transformedPlacementBounds,
} from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
import { useStore } from '../Provider.js';
import { useElementBinding } from '../useContainerLayout.js';
import { type AncestryWatch, watchAncestry } from './ancestry-watch.js';
import { isRenderedFor, isVisibleFocusTarget } from './domFocusAdapter.js';
import { drawnFrame } from './drawn-frame.js';
import { ignoreMoves, listenForMoves } from './geometry-moves.js';
import { createGeometryOwner } from './geometry-owner.js';
import { placementScroll, placementSlotBox, type StickyDirection } from './placement-scroll.js';
import {
  GeometryConcealed,
  type GeometryOwner,
  GeometryOwnership,
  type GeometryRank,
  type GeometryRegistry,
  registerElementMeasurement,
  useGeometryRegistry,
} from './useGeometrySource.js';

const NO_SUBSCRIPTION = () => () => {};
const NO_PUBLICATION = () => {};
/** Stands in for a shell with no element, whose layout is taken as the screen's. */
const UNMEASURED = { matrix: { a: 1, b: 0, c: 0, d: 1 }, origin: { x: 0, y: 0 } };

function sameRect(a: PagePane, b: PagePane): boolean {
  return (
    a.x === b.x &&
    a.y === b.y &&
    a.z === b.z &&
    a.w === b.w &&
    a.h === b.h &&
    a.collapsed === b.collapsed
  );
}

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
  x: number;
  y: number;
  sticky?: { direction: StickyDirection; box: ScreenRect };
};
type SlotGeometry = { hidden: true } | VisibleSlot;

/** An intervening scroller can move a slot without changing its strategy rect. */
function scrolledSlots(
  store: Store,
  shell: Element,
  childIds: ReadonlySet<string>,
  layoutScroller: Element | null | undefined,
  boundaries: Set<Node>,
): ReadonlyMap<string, SlotGeometry> {
  const offsets = new Map<string, SlotGeometry>();
  const visit = (parent: Element) => {
    const shadow = parent.shadowRoot;
    if (shadow) boundaries.add(shadow);
    const assigned =
      parent.localName === 'slot'
        ? (parent as HTMLSlotElement).assignedElements({ flatten: true })
        : [];
    for (const child of assigned) boundaries.add(child);
    read(assigned.length > 0 ? assigned : (shadow?.children ?? parent.children));
    // Light children no slot takes, and a filled slot's fallback, are in the
    // document but not on screen. Reading them last lets a drawn copy win.
    if (shadow || assigned.length > 0) {
      read([...parent.children].filter((child) => !child.assignedSlot));
    }
  };
  const read = (elements: Iterable<Element>) => {
    for (const el of elements) {
      const id = el.getAttribute('data-placement-box') ?? el.getAttribute('data-node');
      if (id === null || !childIds.has(id)) {
        visit(el);
        continue;
      }
      if (!isRenderedFor(store, el)) continue;
      const previous = offsets.get(id);
      if (previous && !('hidden' in previous)) continue;
      const pane = el.hasAttribute('data-placement-box')
        ? el.querySelector(`[data-node-container-root][data-node="${CSS.escape(id)}"]`)
        : null;
      if (!isVisibleFocusTarget(pane ?? el, true)) {
        offsets.set(id, { hidden: true });
        continue;
      }
      const { x, y, sticky } = placementScroll(el, shell, layoutScroller);
      const box = sticky ? screenBox(el) : undefined;
      offsets.set(id, {
        x,
        y,
        ...(sticky && box && (box.w > 0 || box.h > 0)
          ? { sticky: { direction: sticky, box } }
          : {}),
      });
    }
  };
  if (childIds.size > 0) visit(shell);
  return offsets;
}

/** The part of a `useContainerLayout` result this hook reads. */
export interface PublishableLayout {
  placements: ReadonlyMap<NodeId, PlacedRect>;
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
  const node = useNode(nodeId);
  const store = useStore();
  const parentLayout = useLayoutContext();
  const concealed = useContext(GeometryConcealed);
  const contextOwner = useContext(GeometryOwnership);
  const inheritedOwner = contextOwner?.registry === registry ? contextOwner : null;
  const publishes =
    enabled &&
    !concealed &&
    !parentLayout.unplaced.includes(nodeId) &&
    node?.lifecycle.state !== 'hidden' &&
    node?.lifecycle.state !== 'destroyed';
  const getOrigin = () => (publishes ? registry?.rects.get(String(nodeId)) : undefined);
  useSyncExternalStore(
    publishes ? (registry?.subscribe ?? NO_SUBSCRIPTION) : NO_SUBSCRIPTION,
    getOrigin,
    getOrigin,
  );
  const isRoot =
    publishes && registry !== null && node !== undefined && node.membership === undefined;
  const placedByParent =
    !isRoot && parentLayout.mode === 'placed' && parentLayout.placements.has(nodeId);
  // Nothing above this shell reports its position, so a sibling or ancestor
  // resizing can move it unannounced.
  const measuresOrigin = !placedByParent;
  // Track the objects written by this view so its teardown only removes
  // entries it still supplies.
  const written = useRef<PageRect | null>(null);
  const eligible = useRef(false);
  const lastRank = useRef<GeometryRank>(0);
  const sharesOwner = inheritedOwner?.nodeId === nodeId;
  const publishesRoot = isRoot && !sharesOwner;
  const publish = useRef(NO_PUBLICATION);

  const owner = useMemo<GeometryOwner>(() => {
    if (sharesOwner && inheritedOwner) return inheritedOwner;
    return createGeometryOwner(nodeId, registry, inheritedOwner);
  }, [nodeId, registry, inheritedOwner, sharesOwner]);
  const observeShadowRoots = useRef<(shadows: ReadonlySet<Node>) => void>(NO_PUBLICATION);
  const observeGeometry = useMemo(() => {
    if (!publishes || !registry) return null;
    return (el: Element) => {
      let ancestry: AncestryWatch | undefined;
      const unregister = registerElementMeasurement(registry, el, () => {
        ancestry?.sync();
        publish.current();
      });
      const win = el.ownerDocument.defaultView;
      if (!win) return unregister;
      const frame = retainRefreshFrame(registry, win);
      const boundaries = new Set<Node>();
      const onMove = (event: Event) => {
        const target = event.composedPath()[0] ?? event.target;
        if (
          target === win ||
          target === el.ownerDocument ||
          (target instanceof win.Element &&
            (composedContains(el, target) || composedContains(target, el)))
        ) {
          frame.schedule();
        }
      };
      ancestry = watchAncestry(el, frame.schedule);
      const onDomChange = () => {
        ancestry?.sync();
        frame.schedule();
      };
      const resizes = win.ResizeObserver ? new win.ResizeObserver(frame.schedule) : undefined;
      resizes?.observe(el);
      const ancestors = new Set<Element>();
      const mutations = win.MutationObserver ? new win.MutationObserver(onDomChange) : undefined;
      // Unfiltered: a host's CSS can hide or move a pane from any attribute.
      const contents = { attributes: true, childList: true, subtree: true };
      const update = (shadows: ReadonlySet<Node>) => {
        const active = new Set(shadows);
        for (let current: Element | null = el; current; current = composedParent(current)) {
          const boundary = current.getRootNode();
          if (boundary !== el.ownerDocument) active.add(boundary);
        }
        for (const boundary of boundaries) {
          if (active.has(boundary)) continue;
          ignoreMoves(boundary, onMove);
          boundary.removeEventListener('slotchange', onDomChange);
          boundaries.delete(boundary);
        }
        for (const boundary of active) {
          if (boundaries.has(boundary)) continue;
          boundaries.add(boundary);
          listenForMoves(boundary, onMove);
          boundary.addEventListener('slotchange', onDomChange);
        }
        mutations?.disconnect();
        mutations?.observe(el, contents);
        for (const shadow of active) {
          mutations?.observe(shadow, contents);
        }
        const nextAncestors = new Set<Element>();
        for (let parent = composedParent(el); parent; parent = composedParent(parent)) {
          mutations?.observe(parent, { attributes: true, childList: true });
          if (measuresOrigin) nextAncestors.add(parent);
        }
        // Observing an element again reports its size again, which would
        // schedule another pass forever; only a changed ancestor is touched.
        for (const ancestor of ancestors) {
          if (nextAncestors.has(ancestor)) continue;
          resizes?.unobserve(ancestor);
          ancestors.delete(ancestor);
        }
        for (const ancestor of nextAncestors) {
          if (ancestors.has(ancestor)) continue;
          resizes?.observe(ancestor);
          ancestors.add(ancestor);
        }
      };
      observeShadowRoots.current = update;
      update(new Set());
      listenForMoves(win, onMove);
      win.addEventListener('resize', frame.schedule, { passive: true });
      return () => {
        unregister();
        frame.release();
        ancestry?.stop();
        mutations?.disconnect();
        resizes?.disconnect();
        if (observeShadowRoots.current === update) observeShadowRoots.current = NO_PUBLICATION;
        win.removeEventListener('resize', frame.schedule);
        ignoreMoves(win, onMove);
        for (const boundary of boundaries) {
          ignoreMoves(boundary, onMove);
          boundary.removeEventListener('slotchange', onDomChange);
        }
      };
    };
  }, [publishes, measuresOrigin, registry]);
  useElementBinding(elementRef, observeGeometry);

  const childrenWritten = useRef(new Map<string, PagePane>());
  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    return () => {
      publish.current = NO_PUBLICATION;
      const released = !sharesOwner && registry.owners.get(nodeId) === owner;
      if (released) {
        registry.owners.delete(nodeId);
        registry.frames.delete(nodeId);
      }
      eligible.current = false;
      lastRank.current = 0;
      const reranked = owner.share(publish, null);
      let changed = owner.publishExclusions() || released || (sharesOwner && reranked);
      if (publishesRoot && registry.rects.get(String(nodeId)) === written.current) {
        registry.rects.delete(String(nodeId));
        changed = true;
      }
      written.current = null;
      for (const [key, rect] of childrenWritten.current) {
        if (registry.rects.get(key) === rect) {
          registry.rects.delete(key);
          changed = true;
        }
      }
      childrenWritten.current.clear();
      if (changed) registry.commit();
      // Restore any entries shared with a surviving renderer once this
      // element's measurement registration has been torn down.
      if (changed) queueMicrotask(() => registry.refreshFlowGeometry());
    };
  }, [publishes, publishesRoot, nodeId, registry, owner, sharesOwner]);

  // Keep the same ownership the committed renderer drew, even if a
  // throttled move publishes while a viewport refresh is pending.
  const placedChildren =
    publishes && registry
      ? [...layout.placements].filter(
          ([id]) => store.published.getNode(id)?.membership?.parentId === nodeId,
        )
      : [];
  const drawn =
    publishes && registry ? drawnFrame(store.published, nodeId, layout.unplaced) : undefined;
  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    publish.current = () => {
      const el = elementRef.current;
      const win = el?.ownerDocument.defaultView;
      const view = layout.view ?? IDENTITY_VIEW;
      const frame = el ? elementFrame(el) : undefined;
      const measured = frame?.box;
      let changed = false;
      const previousOwner = registry.owners.get(nodeId);
      const rendered = isVisibleFocusTarget(el, true) && el.isConnected;
      const scroller = bindingElement(scrollRef);
      const shadowRoots = new Set<Node>();
      const slots =
        rendered && el
          ? scrolledSlots(
              store,
              el,
              new Set(placedChildren.map(([id]) => String(id))),
              scroller,
              shadowRoots,
            )
          : undefined;
      const shown = new Map<string, { placed: PlacedRect; slot: VisibleSlot | undefined }>();
      let hidden: NodeId[] | undefined;
      if (rendered) {
        for (const [id, placed] of placedChildren) {
          const key = String(id);
          const slot = slots?.get(key);
          if (slot && 'hidden' in slot) {
            hidden ??= [];
            hidden.push(id);
            continue;
          }
          shown.set(key, { placed, slot });
        }
      }
      const reranked = owner.share(publish, {
        drawn: new Set(shown.keys()),
        unplaced: hidden
          ? [...(layout.unplaced ?? []), ...hidden]
          : rendered
            ? layout.unplaced
            : undefined,
        flow: rendered && layout.mode === 'flow' ? 'expected' : undefined,
      });
      const rank = owner.rank();
      const mayPublish =
        rendered &&
        inheritedOwner?.owns() !== false &&
        (isRoot || rank > 0 || layout.mode === 'flow');
      if (!sharesOwner) {
        if (mayPublish && previousOwner !== owner) {
          const rival = previousOwner?.rank() ?? -1;
          const newest = rank > lastRank.current || !eligible.current;
          if (rank > rival || (rank === rival && newest)) registry.owners.set(nodeId, owner);
        } else if (!mayPublish && previousOwner === owner) {
          registry.owners.delete(nodeId);
          registry.frames.delete(nodeId);
        }
      }
      // A fallen rank may hand the container to another view. A nested renderer
      // leaves that to the outermost one, which has to look again.
      const contested = sharesOwner ? reranked : rank < lastRank.current;
      lastRank.current = rank;
      eligible.current = mayPublish;
      const owns = mayPublish && owner.owns();
      if (owns && drawn) registry.frames.set(nodeId, drawn);
      if (
        publishesRoot &&
        measured &&
        owns &&
        (layout.mode !== 'flow' || (measured.w > 0 && measured.h > 0))
      ) {
        const next = toPage(measured, win);
        const key = String(nodeId);
        const previous = written.current;
        const live = registry.rects.get(key);
        if (live !== previous || !previous || !sameRect(previous, next)) {
          if (live && live !== previous) {
            trace('container', `root origin: ${key} (overwriting another container's rect)`);
          }
          written.current = next;
          registry.rects.set(key, next);
          trace('container', `root origin: ${key} at ${next.x},${next.y} ${next.w}x${next.h}`);
          changed = true;
        }
      } else if (publishesRoot && written.current) {
        if (registry.rects.get(nodeId) === written.current) {
          registry.rects.delete(nodeId);
          changed = true;
        }
        written.current = null;
      }
      if (owner.publishExclusions()) changed = true;
      const selfRect = getOrigin();
      const measuredScroll = el && scroller && scroller !== el && composedContains(scroller, el);
      const placedBox =
        placedByParent && el ? placementSlotBox(el, nodeId, node?.membership?.parentId) : undefined;
      // A measured origin already contains the view and any scroll above the
      // shell. An origin provided by a placing parent can be ahead of a CSS
      // transition; keep its slot position and add the shell's actual inset.
      const { matrix, origin } = frame ?? UNMEASURED;
      let page: WindowScroll;
      if (measured && (measured.w > 0 || measured.h > 0)) {
        page =
          selfRect && placedBox
            ? { scrollX: selfRect.x - placedBox.x, scrollY: selfRect.y - placedBox.y }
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
      const { visible } = layout;
      // The frame takes off the element's own scroll. The layout's can be another
      // element's, or a host's that has none. That scroller sits outside the view,
      // so its offset still has the pan in it.
      const scrolled = frame?.scroll ?? { x: 0, y: 0 };
      const shiftX = scrolled.x - (measuredScroll ? 0 : visible.x + view.x / view.scale);
      const shiftY = scrolled.y - (measuredScroll ? 0 : visible.y + view.y / view.scale);
      const owned = new Map<string, PagePane>();
      if (owns && (!placedByParent || selfRect)) {
        for (const [key, { placed, slot }] of shown) {
          const r = stuckRect(placed, layout.sticky?.get(key as NodeId), visible);
          const at = { ...r, x: r.x + shiftX, y: r.y + shiftY };
          const projected = frame
            ? frame.toScreen(at)
            : onScreen({ ...transformedPlacementBounds(UNMEASURED.matrix, at), z: at.z });
          let x = projected.x - (slot?.x ?? 0);
          let y = projected.y - (slot?.y ?? 0);
          if (slot?.sticky) {
            const { direction, box } = slot.sticky;
            // A live sticky position still moves with its parent's composed slot.
            const stickyPageX = placedBox ? page.scrollX : (win?.scrollX ?? 0);
            const stickyPageY = placedBox ? page.scrollY : (win?.scrollY ?? 0);
            const dx = box.x + stickyPageX - page.scrollX - x;
            const dy = box.y + stickyPageY - page.scrollY - y;
            if (direction === 'both') {
              x += dx;
              y += dy;
            } else {
              const distance = dx * direction.x + dy * direction.y;
              x += distance * direction.x;
              y += distance * direction.y;
            }
          }
          const next: PagePane = {
            ...toPage(onScreen({ ...projected, x, y }), page),
            ...(placed.collapsed ? { collapsed: true } : {}),
          };
          const previous = childrenWritten.current.get(key);
          const live = registry.rects.get(key);
          if (previous && live === previous && sameRect(previous, next)) {
            owned.set(key, previous);
          } else {
            owned.set(key, next);
            registry.rects.set(key, next);
            changed = true;
          }
        }
      }
      observeShadowRoots.current(shadowRoots);
      let removed = false;
      for (const [key, old] of childrenWritten.current) {
        if (!owned.has(key) && registry.rects.get(key) === old) {
          registry.rects.delete(key);
          removed = true;
        }
      }
      childrenWritten.current = owned;
      if (changed || removed) registry.commit();
      const claimed = previousOwner !== registry.owners.get(nodeId);
      if (claimed && owns && publishesRoot && !written.current) {
        // Descendants published before this root owned anything. A measured root's
        // new rect renders them again; an unmeasured one has to ask.
        trace('container', `root geometry: ${nodeId} claimed unmeasured, refreshing descendants`);
        registry.refreshFlowGeometry();
      } else if (removed || contested || claimed) {
        // A second mounted renderer can still supply a rect after this one drops a child.
        queueMicrotask(() => registry.refreshFlowGeometry());
      }
    };
    // Recompute the child projection even when the root border box is
    // unchanged. CSS can change its border inset without moving the box.
    publish.current();
  });
  return publishes && registry && node ? owner : inheritedOwner;
}
