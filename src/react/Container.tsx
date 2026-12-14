import {
  type CSSProperties,
  createElement,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { readDropConfig } from '../container-config.js';
import type { AcceptPolicy } from '../dnd/DragEngine/index.js';
import type { DropIntent } from '../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../dnd/edgeScroll.js';
import { childRectsForContainer } from '../dnd/insertionIndex.js';
import {
  accessibleName,
  type ChildOrderCommit,
  type FitMode,
  type NodeId,
  type Rect,
  stuckRect,
  toLayoutScroll,
  type View,
} from '../index.js';

export type { DropIntentContext } from './dnd/useDropIntentTarget.js';

import { contentRectMapper } from '../view-dom.js';
import { buryArmed, clickRaiseHandler } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderer } from './affordances.js';
import { DragContext } from './dnd/DragProvider.js';
import { type DropIntentContext, useDropIntentTarget } from './dnd/useDropIntentTarget.js';
import { type DropPreviewState, splitPreviewStyle, useDropPreview } from './dnd/useDropPreview.js';
import { useReorderSources } from './dnd/useReorderSources.js';
import { useFocusBinding } from './focus/FocusProvider.js';
import { useFlowGeometry } from './focus/useFlowGeometry.js';
import { usePublishGeometry } from './focus/usePublishGeometry.js';
import { useChildren, useFocusedNode, useNode } from './hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from './LayoutContext.js';
import { MeasuredContent } from './measure.js';
import { type Chrome, NodeRenderer } from './NodeRenderer.js';
import { ParentScope } from './ParentContext.js';
import { useStore } from './Provider.js';
import { ResizeGestureContext } from './resize-gesture.js';
import {
  type ContainerLayout,
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  placedPaneStyle,
  scrollExtentStyle,
  settleTransition,
  useContainerLayout,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewStyle,
} from './useContainerLayout.js';
import { useSettle } from './useSettle.js';

/** Live layout snapshot passed to function-form `overlay` callbacks. */
export interface OverlayContext extends ContainerLayout {
  /** ID of the affordance currently being dragged, or null. */
  draggingAffordanceId: string | null;
}
/** Draws custom chrome over a container's children, given the layout that
 *  just ran. Use it for drop indicators and selection rings. */
export type OverlayRenderer = (ctx: OverlayContext) => ReactNode;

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
   * `'none'` draws nothing, for consumers drawing their own through
   * `<DragProvider dragOverlay>`, whose context already carries the intent.
   */
  splitPreview?: 'none' | 'element' | 'layout';
  /**
   * Replace the built-in drop hit-test. Receives the measured child rects with
   * the dragged node already removed, the cursor, this container's own axis,
   * and the dragged node's id; returns what the drop means.
   *
   * The default is
   * `resolveDropIntent(rects, point, axis, { stack: stackOnDrop, split: splitOnDrop })`.
   * Use this to change band thickness, add quadrant zones, or refuse an intent
   * on small panes — `resolveDropIntent` is exported, so a tweak is one call.
   */
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
  /**
   * The element that scrolls this container's content — the wrapper carrying
   * `overflow: auto`, not the box itself. Reports its offset so a pane's
   * visible position is what keyboard navigation compares. Without it a
   * scrolled container navigates against unscrolled positions.
   */
  scrollRef?: RefObject<Element | null>;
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
   */
  pointer?: boolean;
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
}

type DeclarativeContainerProps = ContainerBoxProps & {
  /** Renders a declarative tree of Panel and Zone presets under parentId. */
  children: Exclude<ReactNode, undefined>;
} & {
  [K in Exclude<keyof StoreContainerProps, keyof ContainerBoxProps | 'children'>]?: never;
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

function DeclarativeContainer({
  parentId,
  children: childrenProp,
  viewport,
  className,
  style,
}: DeclarativeContainerProps) {
  const containerStyle: CSSProperties = viewport
    ? { ...CONTAINER_BASE, width: viewport.w, height: viewport.h, ...style }
    : { ...CONTAINER_BASE, width: '100%', height: '100%', ...style };
  return (
    <div className={className} style={containerStyle} data-node-container={parentId}>
      <LayoutScope value={DECLARATIVE_LAYOUT}>
        <ParentScope parentId={parentId}>{childrenProp}</ParentScope>
      </LayoutScope>
    </div>
  );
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
      const child = childRectsForContainer(box).find(({ id }) => id === split.ontoId);
      if (!child) {
        setRect(null);
        return;
      }
      const own = box.getBoundingClientRect();
      const scale = elementScale(box);
      const next = {
        x: (child.rect.x - own.x) / scale.x - box.clientLeft + box.scrollLeft,
        y: (child.rect.y - own.y) / scale.y - box.clientTop + box.scrollTop,
        z: 0,
        w: child.rect.width / scale.x,
        h: child.rect.height / scale.y,
      };
      setRect((old) =>
        old && old.x === next.x && old.y === next.y && old.w === next.w && old.h === next.h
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
  const hidden = parent?.lifecycle.state === 'hidden' || parent?.lifecycle.state === 'destroyed';
  const active = parent?.container !== undefined && !hidden;
  const children = useChildren(parentId);
  const focusBinding = useFocusBinding();
  const focusedId = useFocusedNode()?.id ?? null;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  const dragController = useContext(DragContext);
  // Only when this container is the hover target AND the hover is accepted;
  // otherwise the container lays out what the store says.
  const dropPreview = useDropPreview(parentId, splitPreview, ref);

  const layout = useContainerLayout(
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

  usePublishGeometry(parentId, ref, layout, scrollRef);

  const isFlow = layout.mode === 'flow';
  const parentLayout = useLayoutContext();
  useFlowGeometry(parentId, ref, active && isFlow, layout.view, parentLayout.mode === 'placed');

  useScrollOffset(scrollRef, layout.observeScroll);

  useEffect(() => {
    if (!active || !dragController || !onChildOrderChange) return;
    return dragController.registerOrderControl(parentId, onChildOrderChange);
  }, [active, dragController, parentId, onChildOrderChange]);

  const containerCfg = (parent?.container?.config ?? {}) as { axis?: 'x' | 'y'; raise?: string };
  const firstSeen = useRef(new Map<NodeId, number>());
  const dropCfg = readDropConfig(containerCfg);
  const reorderSource = useReorderSources(parentId);
  useDropIntentTarget(parentId, ref, {
    enabled: active,
    ...(containerCfg.axis ? { axis: containerCfg.axis } : {}),
    ...(parent?.container?.strategyId ? { strategyId: parent.container.strategyId } : {}),
    isFlow,
    stackOnDrop: stackOnDrop ?? dropCfg.stack === true,
    splitOnDrop: splitOnDrop ?? dropCfg.split === true,
    ...(dropIntent ? { dropIntent } : {}),
    ...(dropCfg.cell === true ? { cellAt: layout.cellAt } : {}),
    ...(scrollRef ? { scrollRef } : {}),
    sticky: layout.sticky,
    ...(acceptPolicy ? { acceptPolicy } : {}),
    ...(edgeScroll ? { edgeScroll } : {}),
  });

  const leadingOverflow =
    !viewport && !scrollRef ? scrollExtentStyle(layout, effectiveFit) : undefined;
  const {
    settleMs: effectiveSettleMs,
    resizing,
    draggingAffordanceId,
    setDraggingAffordanceId,
  } = useSettle(settleMs, layout.viewport);
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);

  const extent = viewport || scrollRef ? scrollExtentStyle(layout, effectiveFit) : undefined;
  const containerStyle: CSSProperties = viewport
    ? {
        ...CONTAINER_BASE,
        ...(effectiveFit ? FITTED_BOX : null),
        width: viewport.w,
        height: viewport.h,
        ...extent,
        ...viewStyle(layout.view),
        ...style,
      }
    : {
        marginLeft: leadingOverflow?.marginLeft,
        marginTop: leadingOverflow?.marginTop,
        ...CONTAINER_BASE,
        width: '100%',
        height: '100%',
        ...extent,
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
            ? fitFrameStyle(effectiveFit, viewport, layout.view, unclipped)
            : { display: 'contents' }
      }
    >
      {box}
    </div>
  );

  // Children and affordances draw inside the view's transform, in layout pixels.
  const layoutScroll = toLayoutScroll(layout.scroll, layout.view);
  // `useChannelsForSelf` and `useLayoutForSelf` read "the enclosing
  // container's last layout pass", which only the presets used to publish.
  // A child rendered by chrome is inside a container too.
  const layoutInfo: LayoutInfo = {
    placements: layout.placements,
    unplaced: layout.unplaced,
    settleMs: effectiveSettleMs,
    registerPlacementControl: layout.registerPlacementControl,
    observeNatural: layout.observeNatural,
    mode: layout.mode,
  };
  const previewSourceId = layout.isPreview ? dropPreview.sourceId : undefined;
  if (previewSourceId !== undefined) layoutInfo.previewSourceId = previewSourceId;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
    layoutInfo.viewport = layout.viewport;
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
            data-preview={placed && layout.isPreview ? 'true' : undefined}
            data-split-preview={
              placed && dropPreview.laidOut && layout.isPreview ? 'true' : undefined
            }
          >
            {content}
          </div>
        </ResizeGestureContext.Provider>
      </LayoutScope>,
    );

  if (!active) return box(null);

  const renderedOverlay =
    typeof overlay === 'function'
      ? createElement(overlay, { ...layout, draggingAffordanceId })
      : overlay;

  // Flow: no placements to read, so every visible child renders in order and
  // the consumer's CSS arranges them. No affordances, no settle transition,
  // and no `sizing` measurement — all three need the strategy pass.
  if (isFlow) {
    return box(
      <>
        {chrome &&
          children
            .filter((c) => c.lifecycle.state === 'visible')
            .map((c) => (
              // biome-ignore lint/a11y/useSemanticElements: <fieldset> carries form semantics and UA styling; this is a layout pane.
              // biome-ignore lint/a11y/useKeyWithClickEvents: a click-raise is the pointer path; the keyboard path raises on focus.
              <div
                key={c.id}
                {...reorderSource(c.id)}
                onClick={clickRaiseHandler(store, parentId, c.id)}
                data-node={c.id}
                tabIndex={rovingId === c.id ? 0 : -1}
                role="group"
                aria-label={accessibleName(store, c.id)}
              >
                <MeasuredContent
                  id={c.id}
                  observe={undefined}
                  widthByContent={false}
                  markContainer={false}
                >
                  <NodeRenderer id={c.id} chrome={chrome} />
                </MeasuredContent>
              </div>
            ))}
        {dropPreview.drawSplit ? (
          <FlowSplitPreview container={ref} split={dropPreview.drawSplit} />
        ) : null}
        {renderedOverlay}
      </>,
    );
  }

  // During preview, the source's real chrome is suppressed (it appears as the
  // ghost). For same-parent previews, the source is in `children`; for
  // cross-parent previews, it's not — but its rect is in `layout.placements`
  // (we skip rendering chrome for it either way because the ghost handles it).
  // Build the render list = real children ∪ ghost (if cross-parent). For
  // same-parent the ghost id is already a child; for cross-parent we synthesize
  // a placeholder entry so we render the preview rect (but with no chrome —
  // the DragProvider portal-ghost is what the user sees).
  const renderEntries = new Map<NodeId, { isReal: boolean }>();
  for (const c of children) {
    if (!chrome || c.lifecycle.state !== 'visible') continue;
    renderEntries.set(c.id, { isReal: true });
  }
  if (previewSourceId && !renderEntries.has(previewSourceId)) {
    renderEntries.set(previewSourceId, { isReal: false });
  }

  // Under `raise`, child order is stacking order and `rect.z` already draws it.
  // Following it in the DOM as well would move a pressed child mid-press, which
  // cancels the click and drops a pointer capture. Each child keeps the slot it
  // first rendered in, as each affordance handle does.
  const seen = firstSeen.current;
  const ordered = Array.from(renderEntries.entries());
  if (containerCfg.raise === 'click' || containerCfg.raise === 'focus') {
    const live = [...seen.keys()].filter((id) => renderEntries.has(id));
    seen.clear();
    for (const id of live) seen.set(id, seen.size);
    for (const id of renderEntries.keys()) if (!seen.has(id)) seen.set(id, seen.size);
    ordered.sort(([a], [b]) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0));
  } else {
    seen.clear();
  }

  const splitStyle = splitPreviewStyle(layout.placements, dropPreview, layoutInfo);

  return box(
    <>
      {ordered.map(([id, { isReal }]) => {
        const placement = layout.placements.get(id);
        const sizing = isReal && chrome ? store.getNode(id)?.hints?.sizing : undefined;
        const chromeContent =
          isReal && chrome ? (
            <MeasuredContent
              id={id}
              widthByContent={sizing?.w === 'content'}
              observe={sizing ? layout.observeNatural : undefined}
              markContainer={sizing !== undefined}
            >
              <NodeRenderer id={id} chrome={chrome} />
            </MeasuredContent>
          ) : null;
        if (!placement && !sizing) return null;
        const placed = placement ?? { x: -100000, y: 0, w: 0, h: 0, z: 0 };
        const stick = layout.sticky?.get(id);
        const rect = stuckRect(placed, stick, layoutScroll, layout.viewport);
        const childStyle = placedPaneStyle(rect);
        if (rect.z !== 0) childStyle.zIndex = Math.round(rect.z);
        if (effectiveSettleMs > 0) {
          childStyle.transition = settleTransition(effectiveSettleMs, stick !== undefined);
        }
        if (id === previewSourceId && isReal && placement) {
          return (
            <div
              key={id}
              {...reorderSource(id)}
              style={{ ...childStyle, ...reorderSource(id).style, opacity: 0 }}
              data-node={id}
              data-preview-source="true"
              aria-hidden="true"
              inert
            >
              {chromeContent}
            </div>
          );
        }
        if (!placement) {
          Object.assign(childStyle, {
            left: -100000,
            width: 'auto',
            height: 'auto',
            visibility: 'hidden',
            pointerEvents: 'none',
            transition: undefined,
          });
        }
        if (!isReal) {
          return <div key={id} style={childStyle} data-node={id} data-preview-source="true" />;
        }
        const source = placement ? reorderSource(id) : undefined;
        return (
          // biome-ignore lint/a11y/useSemanticElements: <fieldset> carries form semantics and UA styling; this is a layout pane.
          <div
            key={id}
            {...source}
            style={{ ...childStyle, ...source?.style }}
            onClick={placement ? clickRaiseHandler(store, parentId, id) : undefined}
            data-node={placement ? id : undefined}
            {...buryArmed(buryArmedId === id)}
            tabIndex={placement ? (rovingId === id ? 0 : -1) : undefined}
            role="group"
            aria-label={placement ? accessibleName(store, id) : undefined}
            aria-hidden={placement ? undefined : true}
            inert={placement ? undefined : true}
          >
            {chromeContent}
          </div>
        );
      })}
      <AffordanceLayer
        render={affordances}
        affordances={layout.affordances}
        dispatch={layout.dispatchAffordance}
        store={store}
        parentId={parentId}
        permitsReveal={() => !store.isLocked(parentId, 'arrange')}
        hitPad={affordanceHitPad}
        keyStep={affordanceKeyStep}
        tabStop={affordanceTabStops}
        onActiveChange={setDraggingAffordanceId}
        onBuryArmChange={setBuryArmedId}
        scroll={layoutScroll}
        placements={layout.placements}
        sticky={layout.sticky}
        viewport={layout.viewport}
        writePlacement={layout.writePlacement}
      />
      {splitStyle ? (
        <div className="windease-split-preview" style={splitStyle} aria-hidden="true" />
      ) : null}
      {renderedOverlay}
    </>,
    true,
  );
}
