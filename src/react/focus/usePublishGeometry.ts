import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import {
  IDENTITY_VIEW,
  type NodeId,
  type Rect,
  type Size,
  type StickyInset,
  stuckRect,
  toLayoutScroll,
  trace,
  type View,
} from '../../index.js';
import { elementTransform, transformedBounds } from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
import { useElementBinding } from '../useContainerLayout.js';
import { useGeometryRegistry } from './useGeometrySource.js';

/** Rounding one of `rect` / `scroll` and not the other — zoom, fractional DPR —
 *  moves a document coordinate by up to half a pixel, which is half of
 *  `MIN_NAVIGABLE_PX` and so cannot change what navigation picks. */
const ORIGIN_EPSILON_PX = 0.5;
const NO_SUBSCRIPTION = () => () => {};

function sameOrigin(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.x - b.x) <= ORIGIN_EPSILON_PX &&
    Math.abs(a.y - b.y) <= ORIGIN_EPSILON_PX &&
    Math.abs(a.w - b.w) <= ORIGIN_EPSILON_PX &&
    Math.abs(a.h - b.h) <= ORIGIN_EPSILON_PX
  );
}

/** The part of a `useContainerLayout` result this hook reads. */
export interface PublishableLayout {
  placements: ReadonlyMap<NodeId, Rect>;
  scroll: { x: number; y: number };
  /** The container's pan and zoom. Absent reads as the identity. */
  view?: View;
  sticky?: ReadonlyMap<NodeId, StickyInset>;
  viewport?: Size | null;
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
  scrollRef?: RefObject<Element | null>,
  enabled = true,
): void {
  const registry = useGeometryRegistry();
  const node = useNode(nodeId);
  const { mode: parentMode } = useLayoutContext();
  const getOrigin = () => (enabled ? registry?.rects.get(String(nodeId)) : undefined);
  const selfRect = useSyncExternalStore(
    enabled ? (registry?.subscribe ?? NO_SUBSCRIPTION) : NO_SUBSCRIPTION,
    getOrigin,
    getOrigin,
  );
  const isRoot =
    enabled && registry !== null && node !== undefined && node.membership === undefined;
  // Guarding against the registry instead would let two containers sharing one
  // id answer each other's writes forever.
  const written = useRef<Rect | null>(null);
  const rootBox = useRef<DOMRect | null>(null);

  const measureRoot = useCallback(() => {
    if (!enabled || !isRoot || !registry) return;
    const el = elementRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    rootBox.current = r;
    const win = el.ownerDocument.defaultView;
    const next = {
      x: r.x + (win?.scrollX ?? 0),
      y: r.y + (win?.scrollY ?? 0),
      z: 0,
      w: r.width,
      h: r.height,
    };
    const key = String(nodeId);
    const prev = written.current;
    const live = registry.rects.get(key);
    if (live !== undefined && prev && sameOrigin(prev, next)) return;
    if (live !== undefined && live !== prev) {
      trace('zone', `root origin: ${key} (overwriting another container's rect)`);
    }
    written.current = next;
    registry.rects.set(key, next);
    trace('zone', `root origin: ${key} at ${next.x},${next.y} ${next.w}x${next.h}`);
    registry.commit();
  }, [enabled, isRoot, registry, nodeId, elementRef]);

  // Every commit: a class toggle can move a root without resizing anything,
  // which no observer reports.
  useEffect(() => {
    measureRoot();
  });

  // Capture phase so a scroll in any ancestor scroller re-measures, not just
  // the page. Coalesced to one measurement per frame: a scroll burst would
  // otherwise pay a full-registry commit per event.
  const observeRoot = useMemo(() => {
    if (!isRoot) return null;
    return (el: Element) => {
      const win = el.ownerDocument.defaultView;
      if (!win) return () => {};
      let frame: number | null = null;
      const onViewportChange = () => {
        if (!win.requestAnimationFrame) {
          measureRoot();
          return;
        }
        if (frame !== null) return;
        frame = win.requestAnimationFrame(() => {
          frame = null;
          measureRoot();
        });
      };
      win.addEventListener('resize', onViewportChange, { passive: true });
      win.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
      const observer = win.ResizeObserver && new win.ResizeObserver(onViewportChange);
      observer?.observe(el);
      return () => {
        observer?.disconnect();
        win.removeEventListener('resize', onViewportChange);
        win.removeEventListener('scroll', onViewportChange, { capture: true });
        if (frame !== null) win.cancelAnimationFrame(frame);
      };
    };
  }, [isRoot, measureRoot]);
  useElementBinding(elementRef, observeRoot);

  useEffect(() => {
    if (!enabled || !isRoot || !registry) return;
    const key = String(nodeId);
    return () => {
      if (registry.rects.get(key) === written.current) {
        registry.rects.delete(key);
        registry.commit();
      }
      written.current = null;
      rootBox.current = null;
    };
  }, [enabled, isRoot, registry, nodeId]);

  const childrenWritten = useRef(new Map<string, Rect>());
  useEffect(() => {
    if (!enabled || !registry) return;
    return () => {
      for (const [key, rect] of childrenWritten.current) {
        if (registry.rects.get(key) === rect) registry.rects.delete(key);
      }
      childrenWritten.current.clear();
      registry.commit();
    };
  }, [enabled, registry]);

  useEffect(() => {
    if (!enabled || !registry) return;
    const el = elementRef.current;
    const win = el?.ownerDocument.defaultView;
    const view = layout.view ?? IDENTITY_VIEW;
    const measured = (isRoot ? rootBox.current : undefined) ?? el?.getBoundingClientRect();
    const project = el ? elementTransform(el, measured) : { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
    const placedByParent = !isRoot && parentMode === 'placed';
    const scroller = scrollRef?.current;
    const measuredScroll = el && scroller && scroller !== el && scroller.contains(el);
    const addScroll = measuredScroll ? 0 : 1 / view.scale;
    const style = el && win?.getComputedStyle(el);
    const left = Number.parseFloat(style?.borderLeftWidth ?? '') || 0;
    const top = Number.parseFloat(style?.borderTopWidth ?? '') || 0;
    const slot =
      placedByParent && el
        ? el.parentElement?.closest(
            `[data-placement-box="${CSS.escape(nodeId)}"], [data-node="${CSS.escape(nodeId)}"]`,
          )
        : undefined;
    const placedBox = slot?.getBoundingClientRect();
    // A measured origin already contains the view and any scroll above the
    // shell. An origin provided by a placing parent can be ahead of a CSS
    // transition; keep its slot position and add the shell's actual inset.
    let originX = (selfRect?.x ?? 0) + (placedByParent ? (view.x * project.a) / view.scale : 0);
    let originY = (selfRect?.y ?? 0) + (placedByParent ? (view.y * project.d) / view.scale : 0);
    if (measured && (measured.width > 0 || measured.height > 0)) {
      const followSlot = selfRect && placedBox && (placedBox.width > 0 || placedBox.height > 0);
      originX = project.x + (followSlot ? selfRect.x - placedBox.x : (win?.scrollX ?? 0));
      originY = project.y + (followSlot ? selfRect.y - placedBox.y : (win?.scrollY ?? 0));
    }
    const localX = left - layout.scroll.x * addScroll;
    const localY = top - layout.scroll.y * addScroll;
    const held = toLayoutScroll(layout.scroll, view);
    const owned = new Map<string, Rect>();
    if (!placedByParent || selfRect) {
      for (const [cid, placed] of layout.placements) {
        const r = stuckRect(placed, layout.sticky?.get(cid), held, layout.viewport);
        const p = transformedBounds(project, { ...r, x: r.x + localX, y: r.y + localY });
        const key = String(cid);
        const next = { ...p, x: originX + p.x, y: originY + p.y, z: 0 };
        const previous = childrenWritten.current.get(key);
        if (previous && registry.rects.has(key) && sameOrigin(previous, next)) {
          owned.set(key, previous);
        } else {
          owned.set(key, next);
          registry.rects.set(key, next);
        }
      }
    }
    for (const [key, old] of childrenWritten.current) {
      if (!owned.has(key) && registry.rects.get(key) === old) registry.rects.delete(key);
    }
    childrenWritten.current = owned;
    registry.commit();
  });
}
