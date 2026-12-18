import {
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import {
  IDENTITY_VIEW,
  type NodeId,
  type PlacedRect,
  type Size,
  type StickyInset,
  stuckRect,
  trace,
  type View,
  type VisibleRect,
} from '../../index.js';
import {
  bindingElement,
  clientInsets,
  composedContains,
  composedParent,
  type ElementInput,
  elementTransform,
  transformedPlacementBounds,
} from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useLayoutContext } from '../LayoutContext.js';
import { useStore } from '../Provider.js';
import { useElementBinding } from '../useContainerLayout.js';
import { closestInComposedTree } from './domFocusAdapter.js';
import { placementScroll } from './placement-scroll.js';
import {
  GeometryConcealed,
  type GeometryOwner,
  GeometryOwnership,
  type GeometryRegistry,
  registerElementMeasurement,
  useGeometryRegistry,
} from './useGeometrySource.js';

const NO_SUBSCRIPTION = () => () => {};
const NO_PUBLICATION = () => {};

function sameRect(a: PlacedRect, b: PlacedRect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h && a.collapsed === b.collapsed;
}

function isConcealed(element: Element): boolean {
  const win = element.ownerDocument.defaultView;
  const visibility = win?.getComputedStyle(element).visibility;
  if (visibility === 'hidden' || visibility === 'collapse') return true;
  for (let current: Element | null = element; current; current = composedParent(current)) {
    if (win?.getComputedStyle(current).display === 'none') return true;
  }
  return false;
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

/** An intervening scroller can move a slot without changing its strategy rect. */
function scrolledSlots(
  shell: Element,
  childIds: ReadonlySet<string>,
  layoutScroller: Element | null | undefined,
  shadowRoots: Set<Node>,
): ReadonlyMap<string, { x: number; y: number; screenX?: number; screenY?: number }> {
  const offsets = new Map<string, { x: number; y: number; screenX?: number; screenY?: number }>();
  const visit = (parent: Element) => {
    const shadow = parent.shadowRoot;
    if (shadow) shadowRoots.add(shadow);
    const assigned =
      parent.localName === 'slot'
        ? (parent as HTMLSlotElement).assignedElements({ flatten: true })
        : [];
    for (const el of assigned.length > 0 ? assigned : (shadow?.children ?? parent.children)) {
      const id = el.getAttribute('data-placement-box') ?? el.getAttribute('data-node');
      if (id === null || !childIds.has(id)) {
        visit(el);
        continue;
      }
      const { x, y, stickyX, stickyY } = placementScroll(el, shell, layoutScroller);
      const box = stickyX || stickyY ? el.getBoundingClientRect() : undefined;
      const positioned = box && (box.width > 0 || box.height > 0);
      if (x !== 0 || y !== 0 || positioned)
        offsets.set(id, {
          x,
          y,
          ...(positioned && stickyX ? { screenX: box.x } : {}),
          ...(positioned && stickyY ? { screenY: box.y } : {}),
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
  const inheritedOwner = useContext(GeometryOwnership);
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
  // Track the objects written by this view so its teardown only removes
  // entries it still supplies.
  const written = useRef<PlacedRect | null>(null);
  const eligible = useRef(false);
  const publish = useRef(NO_PUBLICATION);

  const owner = useMemo<GeometryOwner>(() => {
    const token: GeometryOwner = {
      owns: () => registry?.owners.get(nodeId) === token && inheritedOwner?.owns() !== false,
    };
    return token;
  }, [nodeId, registry, inheritedOwner]);
  const observeShadowRoots = useRef<(shadows: ReadonlySet<Node>) => void>(NO_PUBLICATION);
  const observeGeometry = useMemo(() => {
    if (!publishes || !registry) return null;
    return (el: Element) => {
      const unregister = registerElementMeasurement(registry, el, () => publish.current());
      const win = el.ownerDocument.defaultView;
      if (!win) return unregister;
      const frame = retainRefreshFrame(registry, win);
      const ancestors = new Set<Node>();
      for (let current: Element | null = el; current; current = composedParent(current)) {
        const boundary = current.getRootNode();
        if (boundary !== el.ownerDocument) ancestors.add(boundary);
      }
      const boundaries = new Set<Node>();
      const onScroll = (event: Event) => {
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
      const mutations = win.MutationObserver ? new win.MutationObserver(frame.schedule) : undefined;
      const visibilityAttributes = {
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden'],
      };
      const update = (shadows: ReadonlySet<Node>) => {
        const active = new Set([...ancestors, ...shadows]);
        for (const boundary of boundaries) {
          if (active.has(boundary)) continue;
          boundary.removeEventListener('scroll', onScroll, true);
          boundaries.delete(boundary);
        }
        for (const boundary of active) {
          if (boundaries.has(boundary)) continue;
          boundaries.add(boundary);
          boundary.addEventListener('scroll', onScroll, { passive: true, capture: true });
        }
        mutations?.disconnect();
        mutations?.observe(el, { ...visibilityAttributes, childList: true, subtree: true });
        for (const shadow of shadows) {
          mutations?.observe(shadow, { ...visibilityAttributes, childList: true, subtree: true });
        }
        for (let parent = composedParent(el); parent; parent = composedParent(parent)) {
          mutations?.observe(parent, visibilityAttributes);
        }
      };
      observeShadowRoots.current = update;
      update(new Set());
      const onResize = frame.schedule;
      win.addEventListener('scroll', onScroll, { passive: true, capture: true });
      if (isRoot) win.addEventListener('resize', onResize, { passive: true });
      const observer = isRoot && win.ResizeObserver ? new win.ResizeObserver(onResize) : undefined;
      observer?.observe(el);
      return () => {
        unregister();
        frame.release();
        mutations?.disconnect();
        observer?.disconnect();
        if (observeShadowRoots.current === update) observeShadowRoots.current = NO_PUBLICATION;
        win.removeEventListener('resize', onResize);
        win.removeEventListener('scroll', onScroll, true);
        for (const boundary of boundaries) boundary.removeEventListener('scroll', onScroll, true);
      };
    };
  }, [publishes, isRoot, registry]);
  useElementBinding(elementRef, observeGeometry);

  const childrenWritten = useRef(new Map<string, PlacedRect>());
  const unplacedWritten = useRef<readonly NodeId[] | undefined>(undefined);
  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    return () => {
      publish.current = NO_PUBLICATION;
      let changed = registry.owners.get(nodeId) === owner;
      if (changed) registry.owners.delete(nodeId);
      eligible.current = false;
      if (isRoot && registry.rects.get(String(nodeId)) === written.current) {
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
      if (unplacedWritten.current && registry.unplaced.get(nodeId) === unplacedWritten.current) {
        registry.unplaced.delete(nodeId);
        changed = true;
      }
      unplacedWritten.current = undefined;
      if (changed) registry.commit();
      // Restore any entries shared with a surviving renderer once this
      // element's measurement registration has been torn down.
      if (changed) queueMicrotask(() => registry.refreshFlowGeometry());
    };
  }, [publishes, isRoot, nodeId, registry, owner]);

  // Keep the same ownership the committed renderer drew, even if a
  // throttled move publishes while a viewport refresh is pending.
  const placedChildren =
    publishes && registry
      ? [...layout.placements].filter(
          ([id]) => store.published.getNode(id)?.membership?.parentId === nodeId,
        )
      : [];
  useLayoutEffect(() => {
    if (!publishes || !registry) return;
    publish.current = () => {
      const el = elementRef.current;
      const win = el?.ownerDocument.defaultView;
      const view = layout.view ?? IDENTITY_VIEW;
      const measured = el?.getBoundingClientRect();
      let changed = false;
      const previousOwner = registry.owners.get(nodeId);
      const rendered = el && !isConcealed(el);
      const mayPublish =
        rendered &&
        inheritedOwner?.owns() !== false &&
        (isRoot ||
          layout.mode === 'flow' ||
          placedChildren.length > 0 ||
          !!layout.unplaced?.length);
      if (mayPublish && (!eligible.current || !previousOwner)) registry.owners.set(nodeId, owner);
      if (!mayPublish && previousOwner === owner) registry.owners.delete(nodeId);
      eligible.current = !!mayPublish;
      const owns = owner.owns();
      if (isRoot && measured && owns) {
        const next = {
          x: measured.x + (win?.scrollX ?? 0),
          y: measured.y + (win?.scrollY ?? 0),
          z: 0,
          w: measured.width,
          h: measured.height,
        };
        const key = String(nodeId);
        const previous = written.current;
        const live = registry.rects.get(key);
        if (live !== previous || !previous || !sameRect(previous, next)) {
          if (live && live !== previous) {
            trace('zone', `root origin: ${key} (overwriting another container's rect)`);
          }
          written.current = next;
          registry.rects.set(key, next);
          trace('zone', `root origin: ${key} at ${next.x},${next.y} ${next.w}x${next.h}`);
          changed = true;
        }
      } else if (isRoot && written.current) {
        if (registry.rects.get(nodeId) === written.current) {
          registry.rects.delete(nodeId);
          changed = true;
        }
        written.current = null;
      }
      const exclusions = owns ? layout.unplaced : undefined;
      const lastUnplaced = unplacedWritten.current;
      const unplaced =
        exclusions &&
        (lastUnplaced?.length === exclusions.length &&
        lastUnplaced.every((id, index) => id === exclusions[index])
          ? lastUnplaced
          : [...exclusions]);
      const priorUnplaced = registry.unplaced.get(nodeId);
      if (unplaced && unplaced !== priorUnplaced) {
        registry.unplaced.set(nodeId, unplaced);
        changed = true;
      } else if (
        !unplaced &&
        priorUnplaced &&
        (owns || priorUnplaced === unplacedWritten.current)
      ) {
        registry.unplaced.delete(nodeId);
        changed = true;
      }
      unplacedWritten.current = unplaced;
      const selfRect = getOrigin();
      const project = el ? elementTransform(el, measured) : { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };
      const scroller = bindingElement(scrollRef);
      const measuredScroll = el && scroller && scroller !== el && composedContains(scroller, el);
      const { x: left, y: top } = el ? clientInsets(el) : { x: 0, y: 0 };
      const slot =
        placedByParent && el
          ? closestInComposedTree(
              composedParent(el),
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
      const { visible } = layout;
      // The scroller sits outside the view, so its offset still has the pan in it.
      const localX = left - (measuredScroll ? 0 : visible.x + view.x / view.scale);
      const localY = top - (measuredScroll ? 0 : visible.y + view.y / view.scale);
      const owned = new Map<string, PlacedRect>();
      const shadowRoots = new Set<Node>();
      if (owns && (!placedByParent || selfRect)) {
        const offsets =
          el &&
          scrolledSlots(
            el,
            new Set(placedChildren.map(([id]) => String(id))),
            scroller,
            shadowRoots,
          );
        for (const [cid, placed] of placedChildren) {
          const r = stuckRect(placed, layout.sticky?.get(cid), visible);
          const p = transformedPlacementBounds(project, { ...r, x: r.x + localX, y: r.y + localY });
          const key = String(cid);
          const offset = offsets?.get(key);
          const next: PlacedRect = {
            ...p,
            x:
              originX +
              (offset?.screenX === undefined ? p.x - (offset?.x ?? 0) : offset.screenX - project.x),
            y:
              originY +
              (offset?.screenY === undefined ? p.y - (offset?.y ?? 0) : offset.screenY - project.y),
            z: 0,
          };
          if (placed.collapsed) next.collapsed = true;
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
      // A second mounted renderer can still supply a rect after this one drops a child.
      if (removed || previousOwner !== registry.owners.get(nodeId)) {
        queueMicrotask(() => registry.refreshFlowGeometry());
      }
    };
    // Recompute the child projection even when the root border box is
    // unchanged. CSS can change its border inset without moving the box.
    publish.current();
  });
  return publishes && registry && node ? owner : inheritedOwner;
}
