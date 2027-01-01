import {
  createContext,
  createElement,
  type ReactNode,
  type RefObject,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { GeometrySource, NodeId, Store } from '../../index.js';
import type { PagePane } from '../../space.js';
import type { StoreView } from '../../store/view.js';
import { composedContains, composedParent } from '../../view-dom.js';
import { Context as StoreContext } from '../Provider.js';
import { inFocusScope, isVisibleFocusTarget } from './domFocusAdapter.js';
import { type DrawnFrame, describesChild, sameChildFrame } from './drawn-frame.js';
import { geometryRecords } from './geometry-records.js';

/**
 * The rect table plus a change signal. Layout arrives from a ResizeObserver,
 * which the store knows nothing about — a reader that only watched the store
 * would sample this while it was still empty and never look again.
 */
export interface GeometryRegistry {
  rects: Map<string, PagePane>;
  unplaced: Map<NodeId, readonly NodeId[]>;
  owners: Map<NodeId, GeometryOwner>;
  views: Map<NodeId, Set<GeometryOwner>>;
  /** Record the frame that supplied a rect, even when its dimensions did not change. */
  frameRect(id: NodeId, rect: PagePane, frame: DrawnFrame | undefined): boolean;
  /** Keep the frames of the shares that excluded each pane. */
  frameExclusions(parent: NodeId, frames: ReadonlyMap<NodeId, readonly DrawnFrame[]>): boolean;
  /** Publish accumulated writes. No-op when nothing actually moved. */
  commit(): void;
  subscribe(fn: () => void): () => void;
  registerFlowMeasurement(measure: () => void): () => void;
  refreshFlowGeometry(): void;
  registerSiblingReorder(
    id: NodeId,
    allowed: boolean | (() => boolean),
    element?: Element,
  ): () => void;
  allowsSiblingReorder(id: NodeId, origin?: Element, root?: HTMLElement): boolean;
}

const GeometryContext = createContext<((store: Store | null) => GeometryRegistry) | null>(null);
interface ConcealedRoot {
  readonly ref: { readonly current: Element | null };
  readonly parent: ConcealedRoot | null;
}

export const GeometryConcealed = createContext<ConcealedRoot | null>(null);

export function isGeometryConcealed(root: ConcealedRoot | null, el: Element): boolean {
  for (let at = root; at; at = at.parent) {
    const boundary = at.ref.current;
    if (boundary && composedContains(boundary, el)) return true;
  }
  return false;
}

/** What one renderer reports about its container's children. */
export interface GeometryShare {
  /** Children that participate in ranking or supply geometry. */
  readonly drawn: ReadonlySet<string>;
  /** Children shown by the renderer, including visible boxes awaiting measurement. */
  readonly shown: ReadonlySet<string>;
  readonly unplaced?: readonly NodeId[] | undefined;
  /** CSS arranges the children, so only a DOM measurement knows which show. */
  readonly flow?: 'expected' | 'measured' | undefined;
  readonly frame?: DrawnFrame | undefined;
}

/** 2 shows children, 1 only reports which ones it leaves out, 0 does neither. */
export type GeometryRank = 0 | 1 | 2;

/** Descendants publish only while their rendered container owns its geometry. */
export interface GeometryOwner {
  readonly registry: GeometryRegistry | null;
  readonly nodeId: NodeId;
  owns(): boolean;
  available(): boolean;
  draws(id: string): boolean;
  shows(id: string): boolean;
  rank(): GeometryRank;
  /** Replace or drop one renderer's share. True when the rank changed. */
  share(renderer: object, share: GeometryShare | null): boolean;
  /** Write the owner's combined exclusions, or withdraw them once it stops owning. */
  publishExclusions(): boolean;
}
export const GeometryOwnership = createContext<GeometryOwner | null>(null);
const measurementElements = new WeakMap<() => void, Element>();
const measuredFlowRects = new WeakSet<PagePane>();

/** DOM measurements report bounds without deciding whether the pane is collapsed. */
export function markFlowRect(rect: PagePane): PagePane {
  measuredFlowRects.add(rect);
  return rect;
}

/** Attach DOM order to an existing refresh registration. */
export function registerElementMeasurement(
  registry: GeometryRegistry,
  element: Element,
  measure: () => void,
): () => void {
  const read = () => measure();
  measurementElements.set(read, element);
  return registry.registerFlowMeasurement(read);
}

function measurementDepth(measure: () => void): number {
  let depth = 0;
  const element = measurementElements.get(measure);
  for (let parent = element && composedParent(element); parent; parent = composedParent(parent)) {
    depth += 1;
  }
  return depth;
}

const rectFrames = new WeakMap<PagePane, DrawnFrame>();
const exclusionFrames = new WeakMap<
  GeometryRegistry,
  Map<NodeId, ReadonlyMap<NodeId, readonly DrawnFrame[]>>
>();

function createRegistry(): GeometryRegistry {
  const rects = new Map<string, PagePane>();
  const unplaced = new Map<NodeId, readonly NodeId[]>();
  const subscribers = new Set<() => void>();
  const flowMeasurements = new Set<() => void>();
  const siblingReorders = new Map<
    NodeId,
    { allowed: boolean | (() => boolean); element: Element | undefined }[]
  >();
  let published = '';
  let framesChanged = false;
  const exclusions = new Map<NodeId, ReadonlyMap<NodeId, readonly DrawnFrame[]>>();
  const registry: GeometryRegistry = {
    rects,
    unplaced,
    owners: new Map(),
    views: new Map(),
    frameRect(id, rect, frame) {
      const prior = rects.get(id);
      const changed = !sameChildFrame(prior && rectFrames.get(prior), frame, id);
      if (frame) rectFrames.set(rect, frame);
      else rectFrames.delete(rect);
      framesChanged ||= changed;
      return changed;
    },
    frameExclusions(parent, next) {
      const prior = exclusions.get(parent);
      let changed = (prior?.size ?? 0) !== next.size;
      if (!changed) {
        for (const [id, frames] of next) {
          const was = prior?.get(id);
          if (
            !was ||
            was.length !== frames.length ||
            frames.some((frame, index) => !sameChildFrame(was[index], frame, id, true))
          ) {
            changed = true;
            break;
          }
        }
      }
      if (next.size > 0) exclusions.set(parent, next);
      else exclusions.delete(parent);
      framesChanged ||= changed;
      return changed;
    },
    commit() {
      const scopedChanged = geometryRecords(registry).flush();
      const next = JSON.stringify([
        [...rects]
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([id, rect]) => [id, rect, measuredFlowRects.has(rect)]),
        [...unplaced].sort(([a], [b]) => (a < b ? -1 : 1)),
      ]);
      if (next === published && !framesChanged && !scopedChanged) return;
      framesChanged = false;
      published = next;
      for (const fn of subscribers) fn();
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    registerFlowMeasurement(measure) {
      flowMeasurements.add(measure);
      return () => flowMeasurements.delete(measure);
    },
    registerSiblingReorder(id, allowed, element) {
      const binding = { allowed, element };
      const bindings = siblingReorders.get(id) ?? [];
      bindings.push(binding);
      siblingReorders.set(id, bindings);
      return () => {
        const index = bindings.indexOf(binding);
        if (index < 0) return;
        bindings.splice(index, 1);
        if (bindings.length === 0) siblingReorders.delete(id);
      };
    },
    allowsSiblingReorder(id, origin, root) {
      const bindings = siblingReorders.get(id);
      const allows = (binding: { allowed: boolean | (() => boolean) } | undefined) => {
        const allowed = binding?.allowed;
        return typeof allowed === 'function' ? allowed() : (allowed ?? true);
      };
      if (!origin && !root) return allows(bindings?.at(-1));
      const newest = bindings?.slice().reverse();
      // Layout effects run child-first, so the newest view around the origin can be an outer one.
      let around: Element | undefined;
      let owner: { allowed: boolean | (() => boolean) } | undefined;
      for (const binding of (origin && newest) || []) {
        const { element } = binding;
        if (!element || element === around || !composedContains(element, origin!)) continue;
        if (root && !inFocusScope(root, element)) continue;
        if (around && !composedContains(around, element)) continue;
        around = element;
        owner = binding;
      }
      const visible = () =>
        newest?.find(
          ({ element }) =>
            element?.isConnected &&
            (!root || inFocusScope(root, element)) &&
            isVisibleFocusTarget(element, true),
        );
      return allows(owner || visible() || newest?.find(({ element }) => !element));
    },
    refreshFlowGeometry() {
      // Effects attach deepest-first. A descendant composing against its
      // parent needs the parent's current origin before it can publish.
      const ordered = Array.from(flowMeasurements, (read) => ({
        read,
        depth: measurementDepth(read),
      }));
      ordered.sort((a, b) => a.depth - b.depth);
      for (const { read } of ordered) if (flowMeasurements.has(read)) read();
    },
  };
  exclusionFrames.set(registry, exclusions);
  return registry;
}

/**
 * Collects absolute rects for every placed node so the resolver can compare
 * across containers. `<Container>` reports each child's rect composed with its
 * own origin, which is what makes directional navigation work across nesting
 * and lets the resolver refresh the geometry before handling a key.
 */
export function GeometryProvider({ children }: { children: ReactNode }) {
  const [registryFor] = useState(() => {
    const registries = new WeakMap<Store, GeometryRegistry>();
    const standalone = createRegistry();
    return (store: Store | null) => {
      if (!store) return standalone;
      const existing = registries.get(store);
      if (existing) return existing;
      const registry = createRegistry();
      registries.set(store, registry);
      return registry;
    };
  });
  return createElement(GeometryContext.Provider, { value: registryFor }, children);
}

/** The enclosing geometry registry, or `null` outside a `GeometryProvider`. */
export function useGeometryRegistry(): GeometryRegistry | null {
  const registryFor = useContext(GeometryContext);
  const store = useContext(StoreContext);
  return registryFor?.(store) ?? null;
}

/**
 * Reports where nodes are, for directional navigation and keyboard moves.
 * Rects come from what the presets published rather than from
 * `getBoundingClientRect`, so this stays correct across nesting and costs no
 * layout flush.
 *
 * Renders, scrolls, DOM and stylesheet edits, CSS transition and animation events, and resizes of
 * a container or its ancestors are all picked up. A container moved by anything
 * else, such as two siblings above it trading sizes inside a fixed-height
 * parent, keeps its old rects until `useGeometryRegistry()?.refreshFlowGeometry()`.
 */
export function useGeometrySource(): GeometrySource {
  return useGeometryReader();
}

/** The same registry read from the point of view of a bound focus scope. */
export interface ScopedGeometrySource extends GeometrySource {
  withinModal(modal: Element): GeometrySource;
}

export function useScopedGeometrySource(root: RefObject<HTMLElement | null>): ScopedGeometrySource {
  return useGeometryReader(root);
}

function useGeometryReader(root?: RefObject<HTMLElement | null>): ScopedGeometrySource {
  const registry = useGeometryRegistry();
  const store = useContext(StoreContext);
  return useMemo(() => {
    const framesByParent = registry && exclusionFrames.get(registry);
    function publishedParent(id: NodeId) {
      return store?.published.getNode(id)?.membership?.parentId;
    }
    function record(id: NodeId, parent: NodeId | undefined) {
      const exclusions = parent === undefined ? undefined : framesByParent?.get(parent)?.get(id);
      return exclusions ?? registry?.rects.get(id);
    }

    function source(modal?: Element): GeometrySource {
      function read(id: NodeId) {
        return registry && geometryRecords(registry).lookup(id, root?.current ?? undefined, modal);
      }

      function bounds(id: NodeId) {
        if (!root?.current) return registry?.rects.get(id);
        const current = read(id);
        return current && ('publication' in current ? current.rect : current);
      }

      return {
        // Attached and noted layout viewports are read by the resolver itself.
        layoutViewport: () => undefined,
        rectOf(id: NodeId): PagePane | null {
          return bounds(id) ?? null;
        },
        isPlaced(id: NodeId): boolean | undefined {
          const parent = publishedParent(id);
          const current = read(id);
          if (current) {
            if ('publication' in current) {
              if (current.excluded)
                return current.publication.parent === parent ? false : undefined;
              if (!current.rect || (current.frame && current.frame.parentId !== parent))
                return undefined;
              return true;
            }
            const frame = rectFrames.get(current);
            return !frame || !store || frame.parentId === parent ? true : undefined;
          }
          if (root?.current) return undefined;
          const placed = record(id, parent);
          return placed && 'w' in placed ? true : placed ? false : undefined;
        },
        isCollapsed(id: NodeId): boolean | undefined {
          const rect = bounds(id);
          return rect && !measuredFlowRects.has(rect) ? rect.collapsed === true : undefined;
        },
        isCurrent(id: NodeId, view: StoreView): boolean | undefined {
          const current = read(id);
          if (current && 'publication' in current) {
            return current.frame && describesChild(current.frame, view, id, current.excluded);
          }
          const placed = current ?? (root?.current ? undefined : record(id, publishedParent(id)));
          if (!placed) return undefined;
          if ('w' in placed) {
            const frame = rectFrames.get(placed);
            return frame && describesChild(frame, view, id);
          }
          for (const source of placed) if (describesChild(source, view, id, true)) return true;
          return placed.length ? false : undefined;
        },
      };
    }
    return { ...source(), withinModal: source };
  }, [registry, store, root]);
}
