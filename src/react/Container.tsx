import {
  type CSSProperties,
  Fragment,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChildSort } from '../child-sort.js';
import { readDropConfig } from '../container-config.js';
import type { AcceptPolicy } from '../dnd/DragEngine/index.js';
import type { DropIntent } from '../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../dnd/edgeScroll.js';
import { childElementsForContainer } from '../dnd/insertionIndex.js';
import { elementFrame } from '../element-frame.js';
import { raiseModeFor } from '../focus/arrangement.js';
import {
  accessibleName,
  type ChildOrderCommit,
  drawnSize,
  type FitMode,
  type NodeId,
  type PlacedRect,
  type Rect,
  stuckRect,
  type View,
  type VisibleRect,
} from '../index.js';
import { useOptionalStrategyRegistry } from './strategies.js';

export type { DropIntentContext } from './dnd/useDropIntentTarget.js';

import { paintDepthsFor, paintRankOf, placedPaint } from '../paint-rank.js';
import { declaresNoStrategy } from '../store/options.js';
import type { ElementInput } from '../view-dom.js';
import { buryArmed, clickRaiseHandler } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderer } from './affordances.js';
import { DragContext } from './dnd/DragProvider.js';
import { type DropIntentContext, useDropIntentTarget } from './dnd/useDropIntentTarget.js';
import {
  type DropPreviewState,
  splitPreviewPane,
  splitPreviewStyle,
  useDropPreview,
} from './dnd/useDropPreview.js';
import { useReorderSources } from './dnd/useReorderSources.js';
import { paneTabIndex, useFocusBinding, usePaneFocusScope } from './focus/FocusProvider.js';
import { useFlowGeometry } from './focus/useFlowGeometry.js';
import { GeometryOwnership } from './focus/useGeometrySource.js';
import { usePublishGeometry } from './focus/usePublishGeometry.js';
import { useChildren, useFocusedNode, useNode } from './hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from './LayoutContext.js';
import {
  MeasuredContent,
  type PlacedMeasureWidth,
  unplacedMeasureStyle,
  unplacedMeasureWidth,
} from './measure.js';
import { type Chrome, NodeRenderer, resolveChrome } from './NodeRenderer.js';
import { registrationKey } from './node-registration-key.js';
import {
  ChildRegistryContext,
  ParentScope,
  useChildRegistryFromContext,
  useParentId,
  usePresetChildRegistry,
} from './ParentContext.js';
import { Context, useStore } from './Provider.js';
import { usePresetFlowLayout } from './presets/layout-hooks.js';
import { presetAffordances, presetPlacedPaint } from './presets/shell/SplitPreview.js';
import { useSiblingOrder } from './presets/sibling-order.js';
import { ResizeGestureContext } from './resize-gesture.js';
import {
  type ContainerLayout,
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  placedPaneStyle,
  settleTransition,
  splitFrameStyles,
  useDropContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewStyle,
} from './useContainerLayout.js';
import { useSettle } from './useSettle.js';
import { useZoomedFootprint } from './zoomed-footprint.js';

/** Live layout snapshot passed to function-form `overlay` callbacks. */
export interface OverlayContext extends ContainerLayout {
  /** ID of the affordance currently being dragged, or null. */
  draggingAffordanceId: string | null;
}
/** Draws custom chrome over the container using its current layout.
 * The callback runs in a stable render slot. Return a component for
 * overlay state or hooks. */
export type OverlayRenderer = (ctx: OverlayContext) => ReactNode;

/** Keep the overlay subtree mounted when its caller supplies an inline renderer. */
function OverlaySlot({ render, context }: { render: OverlayRenderer; context: OverlayContext }) {
  return render(context);
}

interface ContainerBoxProps {
  /** The container node whose children to render. */
  parentId: NodeId;
  /** Fixed viewport; omit to auto-measure via ResizeObserver. */
  viewport?: { w: number; h: number };
  className?: string;
  style?: CSSProperties;
}

interface StoreContainerProps extends ContainerBoxProps {
  /** A `(args) => ReactNode` handler, or a role-keyed map (see `Chrome`). */
  chrome?: Chrome;
  children?: never;
  /**
   * Pan and zoom: the laid-out box is drawn translated by `x` / `y` and scaled
   * by `scale` about its top-left. Layout is unchanged — placements stay in
   * layout pixels — and every gesture inside divides its pointer deltas by the
   * scale, so a drag follows the pointer. Clipping the transformed box is the
   * consumer's, as with `scrollRef`.
   */
  view?: View;
  /**
   * Scale the designed `viewport` to fit the space the container is shown in:
   * `'contain'` shows all of it, centered; `'width'` fills the width and sizes
   * the frame's height to match. Renders a clipping frame that fills its parent
   * around the box, measures it, and derives the `view` — which it overrides.
   * Needs a `viewport`; without one there is no designed size to fit.
   */
  fit?: FitMode;
  /**
   * Let the `fit` frame show what the fitted box puts outside it, instead of
   * cropping to the designed `viewport`. The counterpart to
   * `.windease-zone--unclipped`, which the frame's own inline `overflow` would
   * otherwise override.
   *
   * A layout that deliberately leaves the box wants this: `swell` magnifies a
   * child and parts the run around it, so the ends of a full strip travel past
   * the edge, and a lifted child rises above the top. Sizing the viewport for
   * the deformation instead would shrink every child to buy room only one of
   * them ever uses.
   *
   * Ignored without `fit` — an unfitted container renders no frame.
   */
  unclipped?: boolean;
  /**
   * Let a drop onto the middle of a child stack the two into one tabbed
   * container rather than inserting beside it. Off by default: the gesture
   * restructures the tree, and a consumer with no tab strip drawn would end up
   * with children it cannot reach.
   *
   * Unset, it falls back to the container's `config.drop.stack`; set, `false`
   * included, it wins. `splitOnDrop` and `config.drop.split` pair the same way.
   */
  stackOnDrop?: boolean;
  /**
   * Let a drop in a cross-axis band of a child split that child: the child's
   * slot becomes a two-pane strip holding it and the dropped node. Off by
   * default, like `stackOnDrop`, because it restructures the tree.
   *
   * With `stackOnDrop` off the centre of a child still resolves to an insert —
   * the centre band is only carved for stacking — which is the "edges split,
   * everything else inserts" model a consumer without tabs wants.
   */
  splitOnDrop?: boolean;
  /**
   * What a prospective split draws.
   *
   * `'layout'` (default) lays the destination out as if the drop had happened:
   * the onto-pane shrinks to the half it will actually get and the dragged
   * node's rect fills the other, both placed by the strategy the group will be
   * created with. `'element'` leaves the onto-pane full-size and only draws
   * over it. Both position a `div.windease-split-preview` on the half the
   * dragged node would take; restyle it through that class. In CSS flow,
   * `'layout'` uses the same element overlay as `'element'`.
   *
   * `'none'` suppresses both the shade and relayout. Consumers can draw their own
   * through `<DragProvider dragOverlay>`, whose context carries the intent.
   *
   * The mode applies to every split this container resolves, including one onto
   * a pane of a nested container, whose own `splitPreview` is not read.
   */
  splitPreview?: 'none' | 'element' | 'layout';
  /**
   * Replace the built-in drop hit-test. Receives the measured child rects with
   * the dragged node already removed, the cursor, this container's own axis,
   * and the dragged node's id; returns what the drop means.
   *
   * Call `ctx.resolve(options)` to run the built-in resolver with different
   * bands while preserving wrapping, direction, and visible insertion indices.
   */
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
  /**
   * The element that scrolls this container's content — the wrapper carrying
   * `overflow: auto`, not the box itself. Reports its offset so a pane's
   * visible position is what keyboard navigation compares. Without it a
   * scrolled container navigates against unscrolled positions.
   */
  scrollRef?: ElementInput;
  /**
   * Decide whether this container accepts a drop, overriding the strategy's
   * own `canAccept`. `true` accepts where the strategy would refuse, `false`
   * refuses, `undefined` defers to it.
   *
   * Order: `lock.accept`, then the container's `config.accepts`, then this, then
   * `strategy.canAccept`. The first two only refuse, and `true` here cannot
   * override either — for a declarative `false | { kinds, max }` rule, set
   * `accepts` in config instead of writing a callback.
   *
   * Runs on every drag `pointermove` — keep it O(items.length) or smaller.
   */
  acceptPolicy?: AcceptPolicy;
  /** Ramp shape for edge scrolling during a drag. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions;
  /**
   * Rendered after children + affordances. Pass a function to read the live
   * layout (placements, affordances, viewport, draggingAffordanceId) — useful
   * for drop indicators, debug overlays, or readouts during resize.
   * This render callback runs in a stable slot. Put hooks in a component
   * returned by the callback.
   */
  overlay?: ReactNode | OverlayRenderer;
  /**
   * Settle animation duration in ms for children moving between placements.
   * Set to 0 to disable. Default 150. The library only animates position
   * (left/top/width/height); chrome handlers can layer their own. A render
   * whose viewport changed does not animate, so tiles follow a resize at once.
   */
  settleMs?: number;
  /**
   * Render the strategy's affordances (e.g. strip's resize gutter) as
   * interactive elements. `true` ships the default rect renderer with a
   * widened hit area and auto-suppresses the settle animation during drag.
   *
   * Pass a function to fully replace it per affordance — see
   * `AffordanceRenderArgs`. Custom renderers handle their own pointer
   * events; if you also want settle suppressed during your gestures, set
   * `settleMs={0}` (or condition it via `overlay`'s `draggingAffordanceId`
   * by managing a parallel state).
   *
   * Default false.
   */
  affordances?: boolean | AffordanceRenderer;
  /**
   * Feed the strategy where the pointer is, so a layout can deform around it —
   * a dock that magnifies, a hand of cards that parts. Off by default, because
   * it re-runs the layout on every pointermove; turn it on only for a
   * container whose strategy reads the `pointer` input.
   *
   * `true` feeds it while the pointer is inside the container's box. `'panes'`
   * also feeds it while the pointer is on a pane drawn past that box, so a card
   * magnified out of its dock stays magnified under the pointer.
   */
  pointer?: boolean | 'panes';
  /**
   * When `affordances={true}`, pad the hit area by this many pixels in the
   * perpendicular direction so a 4px gutter becomes a wider grab target.
   * Visual placement (via `data-affordance` styling) is not affected.
   * Default 4.
   */
  affordanceHitPad?: number;
  /**
   * Pixels an arrow key moves a focused resize affordance. `Home` / `End` jump
   * to the affordance's reported minimum / maximum instead. Default 8.
   */
  affordanceKeyStep?: number;
  /**
   * Whether resize affordances are tab stops. Correct per the WAI-ARIA window
   * splitter pattern and tiring in a dock of many panes, where every seam
   * lands between two panels in the tab order. Set false to keep the ARIA and
   * drop the stops. Default true.
   */
  affordanceTabStops?: boolean;
  /**
   * Take ownership of this container's child order. When set, a drop that
   * would change the order calls this with the order it *would* have produced
   * instead of writing it — commit it to your own store and re-render. A
   * proposal with `clearsCell` also releases the moved pane’s fixed grid cell.
   *
   * The controlled counterpart to `preserveStoreOrder`, which keeps a drop
   * without telling the host about it. Only library-mediated gestures are
   * intercepted: `store.reorderInParent` called directly still commits, since
   * that is the host acting on itself.
   */
  onChildOrderChange?: ChildOrderCommit;
  /** JSX children declare an order; a store-driven container has none to sort. */
  sort?: never;
}

type DeclarativeContainerProps = ContainerBoxProps & {
  /** Renders a declarative tree of Panel and Zone presets under parentId. */
  children: Exclude<ReactNode, undefined>;
  /**
   * How declared children order the container, as `<Zone sort>`. By default the store
   * follows JSX order and each child's `order`, except under `config.reorder` or
   * `config.raise`, where the user's arrangement stays. `preserveStoreOrder` always keeps
   * the store's. Inside a preset for the same node, that preset orders the children.
   */
  sort?: ChildSort;
} & {
  [K in Exclude<keyof StoreContainerProps, keyof ContainerBoxProps | 'children' | 'sort'>]?: never;
};

/** Props for {@link Container}. */
export type ContainerProps = StoreContainerProps | DeclarativeContainerProps;

const CONTAINER_BASE: CSSProperties = { position: 'relative' };

/**
 * Renders a container node's visible children at the placements produced by
 * its registered strategy. Each child is absolute-positioned inside the
 * container at the strategy's rect; the chrome handler for the child's
 * kind decides the actual contents.
 *
 * Pair with `<Root>` for top-level layout, or use directly for
 * a container nested inside another component.
 *
 * @group Components
 */
export function Container(props: ContainerProps) {
  // Declarative-children path: render children directly, skip any strategy
  // hooks (so the consumer doesn't need a StrategyRegistryProvider).
  if (props.children !== undefined) {
    return <DeclarativeContainer {...props} />;
  }
  return <StoreContainer {...props} />;
}

const DECLARATIVE_LAYOUT: LayoutInfo = {
  placements: new Map(),
  unplaced: [],
  settleMs: 0,
  mode: 'flow',
};

function DeclarativeContainer(props: DeclarativeContainerProps) {
  const { parentId } = props;
  if (useContext(Context)) return <DeclarativeStoreContainer {...props} />;
  return (
    <div {...declarativeBox(props)}>
      <LayoutScope value={{ ...DECLARATIVE_LAYOUT, containerId: parentId }}>
        <ParentScope parentId={parentId}>{props.children}</ParentScope>
      </LayoutScope>
    </div>
  );
}

function declarativeBox({ parentId, viewport, className, style }: DeclarativeContainerProps) {
  const size = viewport
    ? { width: viewport.w, height: viewport.h }
    : { width: '100%', height: '100%' };
  return {
    className,
    style: { ...CONTAINER_BASE, ...size, ...style } as CSSProperties,
    'data-node-container': parentId,
    'data-node-container-root': '',
  };
}

const NO_VISIBLE_RECT: VisibleRect = { x: 0, y: 0, w: 0, h: 0 };

/** Hosts declared children for a container node: CSS arranges them, and the store follows. */
function DeclarativeStoreContainer(props: DeclarativeContainerProps) {
  const { parentId, sort } = props;
  const ref = useRef<HTMLDivElement | null>(null);
  const store = useStore();
  const parent = useNode(parentId);
  const children = useChildren(parentId);
  const strategies = useOptionalStrategyRegistry();
  const state = parent?.lifecycle.state;
  const hidden = state === 'hidden' || state === 'destroyed';

  // Inside a preset for the same node, that preset already collects the children.
  const ownRegistry = usePresetChildRegistry();
  const enclosingRegistry = useChildRegistryFromContext();
  const nested = useParentId() === parentId;
  const registry = nested ? enclosingRegistry : ownRegistry;
  useLayoutEffect(() => (ref.current ? ownRegistry.bind(ref.current) : undefined), [ownRegistry]);
  useSiblingOrder(parentId, ref, nested ? null : ownRegistry, sort);

  const parentLayout = useLayoutContext();
  const undrawn = children.filter(({ id }) => !registry.entry(id)).map(({ id }) => id);
  const geometryOwner = usePublishGeometry(parentId, ref, {
    placements: DECLARATIVE_LAYOUT.placements,
    unplaced: undrawn,
    visible: NO_VISIBLE_RECT,
    mode: 'flow',
  });
  useFlowGeometry(
    parentId,
    ref,
    // A preset that places this same node publishes its children's rects itself.
    parent?.container !== undefined && !hidden && !(nested && parentLayout.mode === 'placed'),
    undefined,
    parentLayout.mode === 'placed',
    geometryOwner,
  );

  const flow = usePresetFlowLayout(parentId, true, children, registry, sort !== undefined);
  const flowDepth = flowPaintDepth(
    children,
    raiseModeFor(store.published, parent, strategies ?? undefined) !== undefined,
  );
  const box = declarativeBox(props);
  return (
    <div {...box} ref={ref} style={hidden ? { ...box.style, display: 'none' } : box.style}>
      <LayoutScope
        value={{
          ...DECLARATIVE_LAYOUT,
          containerId: parentId,
          ...flow,
          ...(flowDepth ? { flowDepth } : {}),
        }}
      >
        <ChildRegistryContext.Provider value={registry}>
          <GeometryOwnership.Provider value={geometryOwner}>
            <ParentScope parentId={parentId}>{props.children}</ParentScope>
          </GeometryOwnership.Provider>
        </ChildRegistryContext.Provider>
      </LayoutScope>
    </div>
  );
}

function flowPaintDepth(children: ReturnType<typeof useChildren>, raises: boolean) {
  if (!raises && !children.some((child) => paintRankOf(child) !== 0)) return undefined;
  const ranks = new Map(
    children
      .filter(({ lifecycle }) => lifecycle.state === 'visible')
      .map((child) => [child.id, paintRankOf(child)]),
  );
  return paintDepthsFor([...ranks.keys()], (id) => ranks.get(id) ?? 0);
}

function FlowSplitPreview({
  container,
  split,
}: {
  container: RefObject<HTMLDivElement | null>;
  split: NonNullable<DropPreviewState['drawSplit']>;
}) {
  const [rect, setRect] = useState<Rect | null>(null);
  useLayoutEffect(() => {
    const view = container.current?.ownerDocument.defaultView;
    if (!view) return;
    const measure = () => {
      const box = container.current;
      if (!box) return;
      const child = childElementsForContainer(box).find(({ id }) => id === split.ontoId);
      if (!child) {
        setRect(null);
        return;
      }
      // The pane's own layer, whether a paint rank or the consumer's CSS set it.
      const z = Number.parseInt(view.getComputedStyle(child.element).zIndex, 10) || 0;
      const next = { ...elementFrame(box).rectOf(child.element), z };
      setRect((old) =>
        old &&
        old.x === next.x &&
        old.y === next.y &&
        old.w === next.w &&
        old.h === next.h &&
        old.z === next.z
          ? old
          : next,
      );
    };
    // A CSS transition can move the pane without resizing it or rendering
    // React. Sample while the preview is mounted so the shade tracks it.
    let frame: number;
    const track = () => {
      measure();
      frame = view.requestAnimationFrame(track);
    };
    track();
    return () => view.cancelAnimationFrame(frame);
  }, [container, split.ontoId]);
  if (!rect) return null;
  const style = splitPreviewStyle(new Map([[split.ontoId as NodeId, rect]]), {
    preview: undefined,
    sourceId: undefined,
    drawSplit: split,
    laidOut: false,
  });
  return style ? <div className="windease-split-preview" style={style} aria-hidden="true" /> : null;
}

function StoreContainer({
  parentId,
  chrome,
  viewport,
  view,
  fit,
  unclipped,
  scrollRef,
  className,
  style,
  overlay,
  settleMs = DEFAULT_SETTLE_MS,
  affordances = false,
  affordanceHitPad = 4,
  affordanceKeyStep = 8,
  affordanceTabStops = true,
  onChildOrderChange,
  stackOnDrop,
  splitOnDrop,
  splitPreview = 'layout',
  dropIntent,
  acceptPolicy,
  edgeScroll,
  pointer,
}: StoreContainerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const store = useStore();
  const parent = useNode(parentId);
  const containerCfg = (parent?.container?.config ?? {}) as { axis?: unknown; raise?: string };
  const registry = useOptionalStrategyRegistry();
  const raises = raiseModeFor(store.published, parent, registry ?? undefined) !== undefined;
  const hidden = parent?.lifecycle.state === 'hidden' || parent?.lifecycle.state === 'destroyed';
  const active = parent?.container !== undefined && !hidden;
  const children = useChildren(parentId);
  const chromeChildren = useMemo(
    () => (chrome ? children.filter((child) => resolveChrome(chrome, child)) : []),
    [children, chrome],
  );
  const focusBinding = useFocusBinding();
  usePaneFocusScope(ref, focusBinding);
  const focusedId = useFocusedNode()?.id ?? null;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  const dragController = useContext(DragContext);
  // Only when this container is the hover target AND the hover is accepted;
  // otherwise the container lays out what the store says.
  const dropPreview = useDropPreview(parentId, splitPreview);

  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    parentId,
    scrollRef ?? ref,
    viewport,
    dropPreview.preview,
    pointer,
    !hidden,
    ref,
  );
  const effectiveFit = viewport ? fit : undefined;
  useViewBinding(layout.setView, view, effectiveFit, frameRef, viewport);
  const zoomedScroll =
    scrollRef !== undefined &&
    !effectiveFit &&
    layout.mode === 'placed' &&
    layout.viewport !== null &&
    layout.view.scale < 1;
  // Before anything below measures where the box is drawn.
  useZoomedFootprint(ref, layout.view, zoomedScroll);

  const renderedPlacements = useMemo(() => {
    const placed = new Map<NodeId, PlacedRect>();
    for (const child of chromeChildren) {
      const rect = layout.placements.get(child.id);
      if (rect) placed.set(child.id, rect);
    }
    return placed;
  }, [chromeChildren, layout.placements]);
  // By registration, so a pane that takes over a removed one's id measures itself.
  const contentWidths = useRef<
    { parent: NodeId; widths: ReadonlyMap<number, PlacedMeasureWidth> } | undefined
  >(undefined);
  useLayoutEffect(() => {
    const prior = contentWidths.current;
    const widths = new Map<number, PlacedMeasureWidth>();
    for (const child of chromeChildren) {
      const sizing = child.hints?.sizing;
      if (sizing?.h !== 'content' || sizing.w === 'content') continue;
      const rect = layout.placements.get(child.id);
      const w = rect && drawnSize(rect).w;
      const key = registrationKey(child);
      const previous = prior?.parent === parentId ? prior.widths.get(key) : undefined;
      if (w !== undefined) widths.set(key, { width: w, viewportWidth: layout.viewport?.w });
      else if (previous) widths.set(key, previous);
    }
    contentWidths.current = { parent: parentId, widths };
  }, [chromeChildren, layout.placements, layout.viewport?.w, parentId]);
  // Focus must not land on a child the chrome leaves out. With no chrome the overlay
  // draws the children, and says nothing about which.
  const undrawn = useMemo(() => {
    if (!chrome || chromeChildren.length === children.length) return [];
    const drawn = new Set(chromeChildren);
    return children.filter((child) => !drawn.has(child)).map(({ id }) => id);
  }, [chrome, children, chromeChildren]);
  const geometryOwner = usePublishGeometry(
    parentId,
    ref,
    {
      ...layout,
      placements: renderedPlacements,
      unplaced: undrawn.length > 0 ? [...layout.unplaced, ...undrawn] : layout.unplaced,
    },
    scrollRef,
  );
  const readRenderedBaseLayout = useCallback(() => {
    const base = readBaseLayout();
    if (!base) return undefined;
    const paint =
      (raises ? presetPlacedPaint(base.placements, children, base.affordances) : undefined) ??
      placedPaint(base.placements, base.affordances);
    const placements = new Map<NodeId, PlacedRect>();
    for (const child of chromeChildren) {
      const rect = base.placements.get(child.id);
      if (rect) placements.set(child.id, { ...rect, z: paint?.depths.get(child.id) ?? rect.z });
    }
    return { ...base, placements };
  }, [chromeChildren, children, raises, readBaseLayout]);

  const isFlow = layout.mode === 'flow';
  const parentLayout = useLayoutContext();
  useFlowGeometry(
    parentId,
    ref,
    active && isFlow,
    layout.view,
    parentLayout.mode === 'placed',
    geometryOwner,
  );

  useScrollOffset(scrollRef, layout.observeScroll);

  useEffect(() => {
    if (!active || !dragController || !onChildOrderChange) return;
    return dragController.registerOrderControl(parentId, onChildOrderChange);
  }, [active, dragController, parentId, onChildOrderChange]);

  const firstSeen = useRef(new Map<NodeId, number>());
  const dropCfg = readDropConfig(containerCfg);
  const reorderSource = useReorderSources(parentId);
  useDropIntentTarget(parentId, ref, {
    readBaseLayout: readRenderedBaseLayout,
    readTearLayout: readBaseLayout,
    enabled: active,
    ...((!isFlow || declaresNoStrategy(parent?.container)) &&
    (containerCfg.axis === 'x' || containerCfg.axis === 'y')
      ? { axis: containerCfg.axis }
      : {}),
    ...(parent?.container?.strategyId ? { strategyId: parent.container.strategyId } : {}),
    isFlow,
    stackOnDrop: stackOnDrop ?? dropCfg.stack === true,
    splitOnDrop: splitOnDrop ?? dropCfg.split === true,
    splitPreview,
    ...(dropIntent ? { dropIntent } : {}),
    ...(!isFlow && (dropCfg.cell === true || dropCfg.cell === 'displace')
      ? {
          cellAt: layout.cellAt,
          requireCell: dropCfg.fit === 'refuse' && 'all',
        }
      : {}),
    ...(scrollRef !== undefined ? { scrollRef } : {}),
    sticky: layout.sticky,
    ...(acceptPolicy ? { acceptPolicy } : {}),
    ...(edgeScroll ? { edgeScroll } : {}),
  });

  const overflowExtent = useOverflowExtent(layout, ref, effectiveFit, style);
  const leadingOverflow = !viewport && scrollRef === undefined ? overflowExtent : undefined;
  const {
    settleMs: effectiveSettleMs,
    resizing,
    draggingAffordanceId,
    setDraggingAffordanceId,
  } = useSettle(settleMs, layout.viewport);
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);

  const extent = viewport || scrollRef !== undefined ? overflowExtent : undefined;
  const fitted = effectiveFit ? splitFrameStyles(style) : undefined;
  const containerStyle: CSSProperties = viewport
    ? {
        ...CONTAINER_BASE,
        ...(effectiveFit ? FITTED_BOX : null),
        width: viewport.w,
        height: viewport.h,
        ...extent,
        ...(zoomedScroll ? { overflow: 'visible' } : null),
        ...viewStyle(layout.view),
        ...(fitted?.boxStyle ?? style),
      }
    : {
        marginLeft: leadingOverflow?.marginLeft,
        marginTop: leadingOverflow?.marginTop,
        ...CONTAINER_BASE,
        width: '100%',
        height: '100%',
        ...extent,
        ...(zoomedScroll ? { overflow: 'visible' } : null),
        ...viewStyle(layout.view),
        ...style,
      };
  useOverflowOrigin(scrollRef, extent, style);
  const framed = (box: ReactNode) => (
    <div
      ref={frameRef}
      className={effectiveFit ? 'windease-view-frame' : undefined}
      style={
        hidden
          ? { display: 'none' }
          : effectiveFit
            ? {
                ...fitFrameStyle(effectiveFit, viewport, layout.view, unclipped),
                direction: style?.direction,
                writingMode: style?.writingMode,
                ...fitted?.frameItems,
              }
            : { display: 'contents' }
      }
    >
      {box}
    </div>
  );

  // `useChannelsForSelf` and `useLayoutForSelf` read "the enclosing
  // container's last layout pass", which only the presets used to publish.
  // A child rendered by chrome is inside a container too.
  const layoutInfo: LayoutInfo = {
    containerId: parentId,
    placements: layout.placements,
    unplaced: layout.unplaced,
    viewport: layout.viewport,
    settleMs: effectiveSettleMs,
    registerPlacementControl: layout.registerPlacementControl,
    observeNatural: layout.observeNatural,
    mode: layout.mode,
  };
  const previewSourceId = layout.isPreview ? dropPreview.sourceId : undefined;
  if (previewSourceId !== undefined) layoutInfo.previewSourceId = previewSourceId;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.unplacedMeasureWidths) layoutInfo.unplacedMeasureWidths = layout.unplacedMeasureWidths;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.visible = layout.visible;
  }

  // Every branch below renders through this one tree. A box that changed
  // element type between them would remount, and the measuring effects
  // bound to the old element would keep watching a detached one.
  const box = (content: ReactNode, placed?: boolean) =>
    framed(
      <LayoutScope value={layoutInfo}>
        <ResizeGestureContext.Provider value={resizing}>
          <div
            ref={ref}
            className={className}
            style={containerStyle}
            data-node-container={parentId}
            data-node-container-root=""
            data-preview={placed && layout.isPreview ? 'true' : undefined}
            data-split-preview={
              placed && dropPreview.laidOut && layout.isPreview ? 'true' : undefined
            }
          >
            <GeometryOwnership.Provider value={geometryOwner}>{content}</GeometryOwnership.Provider>
          </div>
        </ResizeGestureContext.Provider>
      </LayoutScope>,
    );

  const visible = chromeChildren.filter((child) => child.lifecycle.state === 'visible');
  const ids = visible.map((child) => child.id);
  const live = new Set(ids);
  if (!isFlow && previewSourceId && !live.has(previewSourceId)) ids.push(previewSourceId);
  // Placed: keep each pane's DOM slot while raising, so the press that
  // raises a window does not move the element being pressed.
  const slots = new Map<NodeId, number>();
  if (raises && !isFlow) {
    const present = new Set(ids);
    for (const id of firstSeen.current.keys()) if (present.has(id)) slots.set(id, slots.size);
    for (const id of ids) if (!slots.has(id)) slots.set(id, slots.size);
    ids.sort((a, b) => (slots.get(a) ?? 0) - (slots.get(b) ?? 0));
  }
  // Committed only: a render React abandons must leave the mounted panes' slots alone.
  useLayoutEffect(() => {
    if (active) firstSeen.current = slots;
  });

  if (!active) return box(null);

  const renderedOverlay = (
    <Fragment key="__container-overlay">
      {typeof overlay === 'function' ? (
        <OverlaySlot render={overlay} context={{ ...layout, draggingAffordanceId }} />
      ) : (
        overlay
      )}
    </Fragment>
  );
  // Under flow, childOrder is the on-screen order and a raise ranks the pane
  // in its placement instead, so depth comes from the ranks alone.
  const depth = isFlow ? flowPaintDepth(chromeChildren, raises) : undefined;
  // Flow: no placements to read, so every visible child renders in order and
  // the consumer's CSS arranges them. No affordances, no settle transition,
  // and no `sizing` measurement — all three need the strategy pass.
  if (isFlow) {
    const shadedId = dropPreview.drawSplit?.ontoId;
    const shade = dropPreview.drawSplit ? (
      <FlowSplitPreview container={ref} split={dropPreview.drawSplit} />
    ) : null;
    return box(
      <>
        {chrome &&
          ids.map((id) => {
            const source = reorderSource(id);
            const pane = (
              // biome-ignore lint/a11y/useSemanticElements: <fieldset> carries form semantics and UA styling; this is a layout pane.
              // biome-ignore lint/a11y/useKeyWithClickEvents: a click-raise is the pointer path; the keyboard path raises on focus.
              <div
                {...source}
                // Keep the containing block stable as the pane acquires a paint rank.
                style={{ ...source.style, position: 'relative', zIndex: depth?.get(id) }}
                onClick={clickRaiseHandler(store, parentId, id)}
                data-node={id}
                tabIndex={paneTabIndex(focusBinding, rovingId, id, ref.current, true)}
                role="group"
                aria-label={accessibleName(store.published, id)}
              >
                <MeasuredContent
                  id={id}
                  observe={undefined}
                  widthByContent={false}
                  markContainer={false}
                >
                  <NodeRenderer id={id} chrome={chrome} />
                </MeasuredContent>
              </div>
            );
            // Match the placed pane's keyed wrapper so changing modes retains its DOM.
            // The shade follows its pane, so later panes on the same layer still cover it.
            return (
              <Fragment key={id}>
                {pane}
                {shadedId === id ? shade : null}
              </Fragment>
            );
          })}
        {chrome && ids.some((id) => id === shadedId) ? null : shade}
        {renderedOverlay}
      </>,
    );
  }

  // A cross-parent preview can have a placement without real child chrome.
  const splitStyle = splitPreviewStyle(
    layout.placements,
    dropPreview,
    layoutInfo,
    layout.isPreview,
  );
  const shadeId = splitPreviewPane(layout.placements, dropPreview, layout.isPreview);
  const paint =
    (raises ? presetPlacedPaint(layout.placements, children, layout.affordances) : undefined) ??
    placedPaint(layout.placements, layout.affordances);
  const ontoId = dropPreview.drawSplit?.ontoId as NodeId | undefined;
  // An incoming pane of another container has no depth of its own here. It shares
  // the split pane's when the strategy put both on one layer.
  const depthOf = (id: NodeId, z: number): number => {
    if (!paint) return Math.round(z);
    const own = paint.depths.get(id);
    if (own !== undefined) return own;
    const beside = ontoId === undefined ? undefined : layout.placements.get(ontoId);
    return (beside?.z === z ? paint.depths.get(ontoId as NodeId) : undefined) ?? paint.paneDepth(z);
  };

  return box(
    <>
      {ids.map((id) => {
        const isReal = live.has(id);
        const placement = layout.placements.get(id);
        const child = isReal && chrome ? store.published.getNode(id) : undefined;
        const sizing = child?.hints?.sizing;
        const chromeContent =
          isReal && chrome ? (
            <MeasuredContent
              id={id}
              lifecycle={store.truth.getNode(id)?.lifecycle}
              widthByContent={sizing?.w === 'content'}
              heightByContent={sizing?.h === 'content'}
              observe={sizing ? layout.observeNatural : undefined}
              markContainer={sizing !== undefined}
            >
              <NodeRenderer id={id} chrome={chrome} />
            </MeasuredContent>
          ) : null;
        if (!placement && !sizing) return null;
        const placed = placement ?? { x: -100000, y: 0, w: 0, h: 0, z: 0 };
        const stick = layout.sticky?.get(id);
        const rect = stuckRect(placed, stick, layout.visible);
        const childStyle = placedPaneStyle(rect);
        // Written at zero too: the pane must hold its own stacking context, or its
        // contents escape into the container's and paint over higher panes.
        const z = depthOf(id, rect.z);
        childStyle.zIndex = z;
        const withShade = (pane: ReactNode) => (
          <Fragment key={id}>
            {pane}
            {shadeId === id && splitStyle ? (
              <div
                className="windease-split-preview"
                style={{ ...splitStyle, zIndex: z }}
                aria-hidden="true"
              />
            ) : null}
          </Fragment>
        );
        if (effectiveSettleMs > 0) {
          childStyle.transition = settleTransition(effectiveSettleMs, stick !== undefined);
        }
        if (id === previewSourceId && isReal && placement) {
          return withShade(
            <div
              {...reorderSource(id)}
              style={{ ...childStyle, ...reorderSource(id).style, opacity: 0 }}
              data-node={id}
              data-preview-source="true"
              aria-hidden="true"
              inert
            >
              {chromeContent}
            </div>,
          );
        }
        if (!placement) {
          const prior = contentWidths.current;
          const priorWidth =
            child && prior?.parent === parentId
              ? prior.widths.get(registrationKey(child))
              : undefined;
          Object.assign(
            childStyle,
            unplacedMeasureStyle(
              sizing?.w === 'content'
                ? 'auto'
                : unplacedMeasureWidth(
                    priorWidth,
                    layout.viewport?.w,
                    layout.unplacedMeasureWidths?.get(id),
                  ),
            ),
            { transition: undefined },
          );
        }
        if (!isReal) {
          return withShade(<div style={childStyle} data-node={id} data-preview-source="true" />);
        }
        const source = placement ? reorderSource(id) : undefined;
        return withShade(
          // biome-ignore lint/a11y/useSemanticElements: <fieldset> carries form semantics and UA styling; this is a layout pane.
          <div
            {...source}
            style={{ ...childStyle, ...source?.style }}
            onClick={placement ? clickRaiseHandler(store, parentId, id) : undefined}
            data-node={placement ? id : undefined}
            {...buryArmed(buryArmedId === id)}
            tabIndex={
              placement ? paneTabIndex(focusBinding, rovingId, id, ref.current, true) : undefined
            }
            role="group"
            aria-label={placement ? accessibleName(store.published, id) : undefined}
            aria-hidden={placement ? undefined : true}
            inert={placement ? undefined : true}
          >
            {chromeContent}
          </div>,
        );
      })}
      <AffordanceLayer
        render={affordances}
        affordances={presetAffordances(
          layout.affordances,
          chrome ? renderedPlacements : layout.placements,
          paint,
          previewSourceId,
          // With no chrome, the overlay draws every pane the strategy placed.
          (id) => !chrome || live.has(id),
        )}
        dispatch={layout.dispatchAffordance}
        store={store}
        parentId={parentId}
        permitsBuryCommit={permitsBuryCommit}
        permitsReveal={permitsReveal}
        hitPad={affordanceHitPad}
        keyStep={affordanceKeyStep}
        tabStop={affordanceTabStops}
        onActiveChange={setDraggingAffordanceId}
        onBuryArmChange={setBuryArmedId}
        visible={layout.visible}
        placements={layout.placements}
        sticky={layout.sticky}
        writePlacement={layout.writePlacement}
      />
      {renderedOverlay}
    </>,
    true,
  );
}
