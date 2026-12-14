import { type RefObject, useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import {
  elementScale,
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
import { useNode } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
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

  const measureRoot = useCallback(() => {
    if (!enabled || !isRoot || !registry) return;
    const el = elementRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const next = {
      x: r.x + window.scrollX,
      y: r.y + window.scrollY,
      z: 0,
      w: r.width,
      h: r.height,
    };
    const key = String(nodeId);
    const prev = written.current;
    if (prev && sameOrigin(prev, next)) return;
    const live = registry.rects.get(key);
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
  const pendingFrame = useRef<number | null>(null);
  useEffect(() => {
    if (!isRoot) return;
    const onViewportChange = () => {
      // Same degradation as the viewport observer: measure straight through
      // rather than fail.
      if (typeof requestAnimationFrame === 'undefined') {
        measureRoot();
        return;
      }
      if (pendingFrame.current !== null) return;
      pendingFrame.current = requestAnimationFrame(() => {
        pendingFrame.current = null;
        measureRoot();
      });
    };
    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
    const el = elementRef.current;
    const ro =
      el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onViewportChange) : null;
    if (ro && el) ro.observe(el);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, { capture: true });
      if (pendingFrame.current !== null) {
        cancelAnimationFrame(pendingFrame.current);
        pendingFrame.current = null;
      }
    };
  }, [isRoot, measureRoot, elementRef]);

  useEffect(() => {
    if (!enabled || !isRoot || !registry) return;
    const key = String(nodeId);
    return () => {
      if (registry.rects.get(key) === written.current) {
        registry.rects.delete(key);
        registry.commit();
      }
      written.current = null;
    };
  }, [enabled, isRoot, registry, nodeId]);

  const placements = layout.placements;
  const scroll = layout.scroll;
  const view = layout.view ?? IDENTITY_VIEW;
  const sticky = layout.sticky;
  const viewport = layout.viewport;
  useEffect(() => {
    // A laid-out parent withholds its rectangle for an unplaced child.
    // Until that child has an origin, none of its descendants can be visible.
    if (!enabled || !registry || (parentMode === 'placed' && !isRoot && !selfRect)) return;
    // Placements are unscrolled layout pixels; the resolver compares visible
    // screen positions. Each container answers for its own offset and scale,
    // so the composed chain lands placed and flow children in one space.
    // `own` is every transform down to and including this box's view; `outer`
    // stops above it, which is the space the box's translate and scroll run in.
    const el = elementRef.current;
    const own = el ? elementScale(el) : { x: 1, y: 1 };
    const outer = { x: own.x / view.scale, y: own.y / view.scale };
    // A root's origin is measured, translate included; a nested box sits at
    // the slot its parent published, before its own translate.
    const shiftX = isRoot ? 0 : view.x * outer.x;
    const shiftY = isRoot ? 0 : view.y * outer.y;
    const scroller = scrollRef?.current;
    const measuredScroll = isRoot && scroller && scroller !== el && scroller.contains(el);
    const originX = (selfRect?.x ?? 0) + shiftX - (measuredScroll ? 0 : scroll.x * outer.x);
    const originY = (selfRect?.y ?? 0) + shiftY - (measuredScroll ? 0 : scroll.y * outer.y);
    // A sticky child is held in layout pixels, so it is stuck before scaling.
    const held = toLayoutScroll(scroll, view);
    const owned = new Map<string, Rect>();
    for (const [cid, placed] of placements) {
      const r = stuckRect(placed, sticky?.get(cid), held, viewport);
      const key = String(cid);
      const next = {
        x: originX + r.x * own.x,
        y: originY + r.y * own.y,
        z: 0,
        w: r.w * own.x,
        h: r.h * own.y,
      };
      owned.set(key, next);
      registry.rects.set(key, next);
    }
    registry.commit();
    return () => {
      for (const [key, rect] of owned) {
        if (registry.rects.get(key) === rect) registry.rects.delete(key);
      }
      registry.commit();
    };
  }, [
    enabled,
    registry,
    placements,
    scroll,
    sticky,
    viewport,
    view,
    isRoot,
    elementRef,
    parentMode,
    selfRect,
    scrollRef,
  ]);
}
