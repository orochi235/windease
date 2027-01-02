import {
  type CSSProperties,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { readDropConfig } from '../../container-config.js';
import { childElementsForContainer } from '../../dnd/insertionIndex.js';
import { raiseModeFor } from '../../focus/arrangement.js';
import { accessibleName, type NodeId, type PlacedRect, stuckRect } from '../../index.js';
import { DESKTOP_MINIMIZE_PREFIX } from '../../layout/desktop-controls.js';
import { placedPaint } from '../../paint-rank.js';
import { declaresNoStrategy } from '../../store/options.js';
import { buryArmed, clickRaiseHandler } from '../affordance-hit.js';
import { AffordanceLayer } from '../affordances.js';
import { registerContainerControls } from '../container-controls.js';
import { useEffectiveFit } from '../container-layout/binding.js';
import { useScopedStyles } from '../container-layout/scoped-styles.js';
import { useViewEffect } from '../container-layout/view-effect.js';
import { useDropIntentTarget } from '../dnd/useDropIntentTarget.js';
import { splitPreviewPane, splitPreviewStyle, useDropPreview } from '../dnd/useDropPreview.js';
import { useReorderSources } from '../dnd/useReorderSources.js';
import { useStoreDragController } from '../dnd/useStoreDragController.js';
import { paneTabIndex, useFocusBinding, usePaneFocusScope } from '../focus/FocusProvider.js';
import { useFlowGeometry } from '../focus/useFlowGeometry.js';
import { GeometryOwnership } from '../focus/useGeometrySource.js';
import { usePublishGeometry } from '../focus/usePublishGeometry.js';
import { useChildren, useFocusedNode, useNode } from '../hooks.js';
import { type LayoutInfo, LayoutScope, useLayoutContext } from '../LayoutContext.js';
import {
  MeasuredContent,
  type PlacedMeasureWidth,
  placedMeasureWidth,
  rotationSwapsAxes,
  unplacedMeasureStyle,
  unplacedMeasureWidth,
} from '../measure.js';
import { NodeRenderer, resolveChrome } from '../NodeRenderer.js';
import { registrationKey } from '../node-registration-key.js';
import { useStore } from '../Provider.js';
import {
  presetAffordances,
  presetPlacedPaint,
  undrawnPreviewDepth,
} from '../presets/shell/SplitPreview.js';
import { ResizeGestureContext } from '../resize-gesture.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import {
  authoredStyle,
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  placedPaneStyle,
  settleTransition,
  useAttachedElement,
  useDropContainerLayout,
  useElementBinding,
  useFittedStyle,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewedStyle,
} from '../useContainerLayout.js';
import { useSettle } from '../useSettle.js';
import { useZoomedFootprint } from '../zoomed-footprint.js';
import { FlowSplitPreview, flowPaintDepth } from './flow.js';
import {
  CONTAINER_BASE,
  type OverlayContext,
  type OverlayRenderer,
  type StoreContainerProps,
} from './props.js';

const NO_MARKERS: ReadonlySet<NodeId> = new Set();

function overlayMarkers(box: Element): ReadonlySet<NodeId> {
  const ids = new Set<NodeId>();
  for (const { id, element } of childElementsForContainer(box))
    if (!element.hasAttribute('data-preview-source')) ids.add(id as NodeId);
  return ids;
}

function OverlaySplitShade({
  box,
  id,
  ontoId,
  style,
}: {
  box: HTMLDivElement | null;
  id: NodeId;
  ontoId: NodeId | undefined;
  style: CSSProperties;
}) {
  const shade = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = box?.ownerDocument.defaultView;
    if (!box || !view || !shade.current) return;
    const panes = childElementsForContainer(box);
    const marked = (id: NodeId | undefined) =>
      panes.find((pane) => pane.id === id && !pane.element.hasAttribute('data-preview-source'));
    const carrier = marked(id) ?? marked(ontoId);
    const layer = carrier && view.getComputedStyle(carrier.element).zIndex;
    shade.current.style.zIndex = layer && layer !== 'auto' ? layer : String(style.zIndex ?? 0);
  });
  return <div ref={shade} className="windease-split-preview" style={style} aria-hidden="true" />;
}

/** Keep the overlay subtree mounted when its caller supplies an inline renderer. */
function OverlaySlot({ render, context }: { render: OverlayRenderer; context: OverlayContext }) {
  return render(context);
}

export function StoreContainer({
  parentId,
  chrome,
  viewport,
  view,
  fit,
  unclipped,
  scrollRef,
  className,
  style: givenStyle,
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
  const style = useMemo(() => authoredStyle(givenStyle), [givenStyle]);
  const ref = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  // The one answer to whether something else scrolls this box, for what is measured and
  // for how the box is sized: a box measured as the viewport must not grow by its overflow.
  const scroller = useAttachedElement(scrollRef, ref);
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
  // The panes drawn in this box: with no chrome, the overlay draws every pane the strategy placed.
  const drawnChildren = chrome ? chromeChildren : children;
  const focusBinding = useFocusBinding();
  usePaneFocusScope(ref, focusBinding);
  const focusedId = useFocusedNode()?.id ?? null;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  const dragController = useStoreDragController();
  // Only when this container is the hover target AND the hover is accepted;
  // otherwise the container lays out what the store says.
  const dropPreview = useDropPreview(parentId, splitPreview);

  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    parentId,
    scroller ?? ref,
    viewport,
    dropPreview.preview,
    pointer,
    !hidden,
    ref,
  );
  const effectiveFit = useEffectiveFit(fit, viewport);
  useViewBinding(layout.setView, view, effectiveFit, frameRef, viewport);
  const zoomedScroll =
    scroller !== null &&
    !effectiveFit &&
    (layout.mode === 'flow' || layout.viewport !== null) &&
    layout.view.scale < 1;
  // Before anything below measures where the box is drawn.
  useViewEffect(ref, layout.view, style);
  useZoomedFootprint(ref, layout.view, zoomedScroll);

  const renderedPlacements = useMemo(() => {
    const placed = new Map<NodeId, PlacedRect>();
    for (const child of drawnChildren) {
      const rect = layout.placements.get(child.id);
      if (rect) placed.set(child.id, rect);
    }
    return placed;
  }, [drawnChildren, layout.placements]);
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
      const turned = rotationSwapsAxes(layout.channels?.get(child.id)?.rotation);
      const w = rect && placedMeasureWidth(rect, turned);
      const key = registrationKey(child);
      const previous = prior?.parent === parentId ? prior.widths.get(key) : undefined;
      if (w !== undefined) widths.set(key, { width: w, turned, viewportWidth: layout.viewport?.w });
      else if (previous) widths.set(key, previous);
    }
    contentWidths.current = { parent: parentId, widths };
  }, [chromeChildren, layout.placements, layout.channels, layout.viewport?.w, parentId]);
  // Focus must not land on a child the chrome leaves out. With no chrome the overlay
  // draws the children, and says nothing about which.
  const undrawn = useMemo(() => {
    if (!chrome || chromeChildren.length === children.length) return [];
    const drawn = new Set(chromeChildren);
    return children.filter((child) => !drawn.has(child)).map(({ id }) => id);
  }, [chrome, children, chromeChildren]);
  const {
    settleMs: effectiveSettleMs,
    resizing,
    draggingAffordanceId,
    setDraggingAffordanceId,
  } = useSettle(settleMs, layout.viewport);
  const markers = useRef(NO_MARKERS);
  const [controlMarkers, setControlMarkers] = useState(NO_MARKERS);
  const trackControls = useRef(false);
  const syncControlMarkers = useCallback(() => {
    if (!trackControls.current) return;
    const drawn = markers.current;
    setControlMarkers((previous) => {
      if (previous === drawn) return previous;
      if (previous.size === drawn.size) {
        for (const id of drawn) if (!previous.has(id)) return drawn;
        return previous;
      }
      return drawn;
    });
  }, []);
  useLayoutEffect(() => {
    trackControls.current = !!affordances && !chrome && !layout.isPreview && !draggingAffordanceId;
  }, [affordances, chrome, layout.isPreview, draggingAffordanceId]);
  const baseMarkers = useRef(NO_MARKERS);
  const targetMarkers = useRef(NO_MARKERS);
  const markerPreview = useRef(layout.isPreview);
  useLayoutEffect(() => {
    markerPreview.current = layout.isPreview;
  }, [layout.isPreview]);
  const syncMarkers = useRef<(() => void) | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: rebind when marker ownership changes.
  const bindMarkers = useCallback(
    (box: Element) => {
      const read = () => {
        markers.current = overlayMarkers(box);
        if (markerPreview.current && baseMarkers.current.size > 0) {
          const present = new Set(baseMarkers.current);
          for (const id of markers.current) present.add(id);
          targetMarkers.current = present;
        } else {
          if (!markerPreview.current) baseMarkers.current = markers.current;
          targetMarkers.current = markers.current;
        }
        syncControlMarkers();
      };
      const Observer = box.ownerDocument.defaultView?.MutationObserver;
      const observer = Observer && new Observer(read);
      observer?.observe(box, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          'data-node',
          'data-preview-source',
          'data-node-container',
          'data-node-container-root',
        ],
      });
      read();
      syncMarkers.current = () => {
        if (!observer || observer.takeRecords().length) read();
      };
      return () => {
        observer?.disconnect();
        syncMarkers.current = undefined;
        markers.current = NO_MARKERS;
        baseMarkers.current = NO_MARKERS;
        targetMarkers.current = NO_MARKERS;
      };
    },
    [parentId, syncControlMarkers],
  );
  useElementBinding(ref, !chrome && overlay ? bindMarkers : null);
  useLayoutEffect(() => {
    syncMarkers.current?.();
    if (!layout.isPreview) {
      baseMarkers.current = markers.current;
      targetMarkers.current = markers.current;
    }
    syncControlMarkers();
  });
  const readOverlayMarkers = useCallback(() => markers.current, []);
  const geometryOwner = usePublishGeometry(
    parentId,
    ref,
    {
      ...layout,
      placements: renderedPlacements,
      readDrawn: chrome ? undefined : readOverlayMarkers,
      unplaced: undrawn.length > 0 ? [...layout.unplaced, ...undrawn] : layout.unplaced,
    },
    scroller,
  );
  const readRenderedBaseLayout = useCallback(() => {
    const base = readBaseLayout();
    if (!base) return undefined;
    const paint =
      (raises ? presetPlacedPaint(base.placements, children, base.affordances) : undefined) ??
      placedPaint(base.placements, base.affordances);
    const placements = new Map<NodeId, PlacedRect>();
    const marked = chrome ? undefined : targetMarkers.current;
    for (const child of drawnChildren) {
      if (marked && !marked.has(child.id)) continue;
      const rect = base.placements.get(child.id);
      if (rect) placements.set(child.id, { ...rect, z: paint?.depths.get(child.id) ?? rect.z });
    }
    return { ...base, placements };
  }, [chrome, drawnChildren, children, raises, readBaseLayout]);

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

  useEffect(() => {
    if (!active || !onChildOrderChange) return;
    const offStore = registerContainerControls(store, parentId, {
      commitOrder: () => onChildOrderChange,
    });
    const offDrag = dragController?.registerOrderControl(parentId, onChildOrderChange);
    return () => {
      offDrag?.();
      offStore();
    };
  }, [active, store, dragController, parentId, onChildOrderChange]);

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
    ...(scroller ? { scrollRef: scroller } : {}),
    sticky: layout.sticky,
    ...(acceptPolicy ? { acceptPolicy } : {}),
    ...(edgeScroll ? { edgeScroll } : {}),
  });

  const { style: scopedStyle, composedStyle } = useScopedStyles(
    ref,
    style,
    effectiveFit !== undefined,
    layout.view,
  );
  const { css: overflowExtent, origin: overflowOrigin } = useOverflowExtent(
    layout,
    ref,
    effectiveFit,
    scopedStyle,
    true,
    scroller,
  );
  const leadingOverflow = !viewport && !scroller ? overflowExtent : undefined;
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);

  const extent = viewport || scroller ? overflowExtent : undefined;
  const fitted = useFittedStyle(ref, effectiveFit !== undefined, scopedStyle);
  const containerStyle: CSSProperties = viewport
    ? {
        ...CONTAINER_BASE,
        ...(effectiveFit ? FITTED_BOX : null),
        width: viewport.w,
        height: viewport.h,
        ...extent,
        ...(zoomedScroll && !isFlow ? { overflow: 'visible' } : null),
        ...viewedStyle(layout.view, fitted?.boxStyle ?? scopedStyle, composedStyle),
      }
    : {
        marginLeft: leadingOverflow?.marginLeft,
        marginTop: leadingOverflow?.marginTop,
        ...CONTAINER_BASE,
        width: '100%',
        height: '100%',
        ...extent,
        ...(zoomedScroll && !isFlow ? { overflow: 'visible' } : null),
        ...viewedStyle(layout.view, scopedStyle, composedStyle),
      };
  const scrollMargin = viewport || scroller ? overflowOrigin : undefined;
  useOverflowOrigin(scroller, scrollMargin, style, ref);
  useScrollOffset(scroller, layout.observeScroll, layout.setScrollOrigin, scrollMargin);
  const framed = (box: ReactNode) => (
    <div
      ref={frameRef}
      className={effectiveFit ? 'windease-view-frame' : undefined}
      style={
        hidden || fitted?.hidden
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
  if (layout.pageMembers) layoutInfo.pageMembers = layout.pageMembers;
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
              <div
                {...source}
                // Keep the containing block stable as the pane acquires a paint rank.
                style={{ ...source.style, position: 'relative', zIndex: depth?.get(id) }}
                {...clickRaiseHandler(store, parentId, id)}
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
        {renderedOverlay}
        {chrome && ids.some((id) => id === shadedId) ? null : shade}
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
    (raises
      ? presetPlacedPaint(
          layout.placements,
          children,
          layout.affordances,
          undrawnPreviewDepth(layout.placements, live, previewSourceId),
        )
      : undefined) ?? placedPaint(layout.placements, layout.affordances);
  const ontoId = dropPreview.drawSplit?.ontoId as NodeId | undefined;
  const paneCarriesShade = chrome !== undefined && shadeId !== undefined && ids.includes(shadeId);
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
              lifecycle={child?.lifecycle}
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
            {paneCarriesShade && shadeId === id && splitStyle ? (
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
            {...(placement ? clickRaiseHandler(store, parentId, id) : undefined)}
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
          renderedPlacements,
          paint,
          previewSourceId,
          (id, handle) =>
            chrome
              ? live.has(id)
              : controlMarkers.size === 0 ||
                controlMarkers.has(id) ||
                !layout.placements.has(id) ||
                (handle.id.startsWith(DESKTOP_MINIMIZE_PREFIX) &&
                  store.published.getNode(id)?.membership?.placement.minimized === true),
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
        placements={renderedPlacements}
        sticky={layout.sticky}
        paneDepths={paint?.depths}
        writePlacement={layout.writePlacement}
      />
      {renderedOverlay}
      {/* Over the pane it splits, which here is the overlay's to draw. */}
      {splitStyle && shadeId !== undefined && !paneCarriesShade ? (
        <OverlaySplitShade
          box={ref.current}
          id={shadeId}
          ontoId={ontoId}
          style={{
            ...splitStyle,
            zIndex: depthOf(shadeId, layout.placements.get(shadeId)?.z ?? 0),
          }}
        />
      ) : null}
    </>,
    true,
  );
}
