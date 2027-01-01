import { type CSSProperties, type RefObject, useMemo, useRef, useState } from 'react';
import type { NodeId } from '../../../index.js';
import { IDENTITY_VIEW } from '../../../index.js';
import { AffordanceLayer } from '../../affordances.js';
import { useEffectiveFit } from '../../container-layout/binding.js';
import { useScopedStyles } from '../../container-layout/scoped-styles.js';
import { useViewEffect } from '../../container-layout/view-effect.js';
import { useDropPreview } from '../../dnd/useDropPreview.js';
import { GeometryOwnership } from '../../focus/useGeometrySource.js';
import { usePublishGeometry } from '../../focus/usePublishGeometry.js';
import { useChildren, useNodeSelector } from '../../hooks.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import { ScrollExtent } from '../../measure.js';
import { usePresetChildRegistry } from '../../ParentContext.js';
import { useStore } from '../../Provider.js';
import { ResizeGestureContext } from '../../resize-gesture.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import {
  authoredStyle,
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  useAttachedElement,
  useDropContainerLayout,
  useFittedStyle,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewedStyle,
} from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { useSettle } from '../../useSettle.js';
import { useZoomedFootprint } from '../../zoomed-footprint.js';
import { dropBag } from '../drop-bag.js';
import { useFlowHint, usePresetFlowLayout } from '../layout-hooks.js';
import {
  presetGeometryLayout,
  presetRenders,
  presetUnplaced,
  renderedPresetLayout,
  useImperativeChildren,
} from '../shell/imperative-children.js';
import { PresetShell } from '../shell/PresetShell.js';
import {
  presetAffordances,
  presetBasePaint,
  presetPlacedPaint,
  presetSplitShade,
  undrawnPreviewDepth,
} from '../shell/SplitPreview.js';
import type { PresetShellProps } from '../shell/types.js';
import type { ZoneProps } from './Zone.js';

export type ZoneShellProps = ZoneProps & {
  id: NodeId;
  elementRef: RefObject<HTMLDivElement | null>;
  measure: PresetShellProps['measure'];
  hasStrategy: boolean;
};

/** The same React shell owns descendants as a zone enters and leaves layout. */
export function ZoneShell(props: ZoneShellProps) {
  const style = useMemo(() => authoredStyle(props.style), [props.style]);
  const store = useStore();
  const kind = useNodeSelector(props.id, (node) => node.kind) ?? props.kind ?? 'zone';
  const childrenRegistry = usePresetChildRegistry();
  const registry = useOptionalStrategyRegistry();
  const isFlow = useFlowHint(props.id, props.hints);
  const placesChildren =
    !isFlow &&
    (props.hasStrategy ||
      (!store.truth.getNode(props.id) &&
        props.strategyId !== undefined &&
        registry?.has(props.strategyId) === true));
  const ref = props.elementRef;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const scroller = useAttachedElement(props.scrollRef, ref);
  const viewportTarget = scroller ?? ref;
  const measuresOwnBox = viewportTarget === ref && props.viewport === undefined;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout');
  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    props.id,
    viewportTarget,
    props.viewport,
    dropPreview.preview,
    undefined,
    placesChildren,
    ref,
  );
  const [flowView, setFlowView] = useState(IDENTITY_VIEW);
  const effectiveFit = useEffectiveFit(props.fit, props.viewport);
  useViewBinding(
    placesChildren ? layout.setView : setFlowView,
    props.view,
    effectiveFit,
    frameRef,
    props.viewport,
  );
  const view = placesChildren ? layout.view : flowView;
  const placed = placesChildren && layout.mode === 'placed';
  const zoomedScroll =
    scroller !== null && !effectiveFit && (!placed || layout.viewport !== null) && view.scale < 1;
  // Before anything below measures where the box is drawn.
  useViewEffect(ref, view, style);
  useZoomedFootprint(ref, view, zoomedScroll);
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  const allChildren = useChildren(props.id);
  const layoutInfo: LayoutInfo = {
    containerId: props.id,
    placements: layout.placements,
    unplaced: presetUnplaced(layout, allChildren, placesChildren),
    viewport: layout.viewport,
    settleMs,
    registerPlacementControl: layout.registerPlacementControl,
    mode: layout.mode,
    preserveChildBoxes: true,
  };
  if (layout.mode === 'placed') layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.unplacedMeasureWidths) layoutInfo.unplacedMeasureWidths = layout.unplacedMeasureWidths;
  if (layout.pageMembers) layoutInfo.pageMembers = layout.pageMembers;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.visible = layout.visible;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  // When this Zone is itself absolute-positioned by a parent strategy, our
  // wrapper div is the absolute box and PresetShell's div needs to fill it
  // and serve as the positioned ancestor for descendants. When the Zone is
  // a root, the viewport prop (or style) sets its size.
  const { style: scopedStyle, composedStyle } = useScopedStyles(
    ref,
    style,
    effectiveFit !== undefined,
    view,
  );
  const { css: overflowExtent, origin: overflowOrigin } = useOverflowExtent(
    layout,
    ref,
    effectiveFit,
    scopedStyle,
    placesChildren,
    scroller,
  );
  const extent = placesChildren ? overflowExtent : undefined;
  const fitted = useFittedStyle(ref, effectiveFit !== undefined, scopedStyle);
  const zoneStyle: CSSProperties = {
    ...(placesChildren ? { position: 'relative' } : null),
    ...(effectiveFit ? FITTED_BOX : null),
    ...(props.viewport ? { width: props.viewport.w, height: props.viewport.h } : null),
    ...(effectiveFit && props.unclipped ? { overflow: 'visible' } : null),
    ...extent,
    // An authored size can hold the box short of the extent it reports, so the
    // wrapper clips and the box never does. Content CSS flows clips as authored.
    ...(extent || (placed && zoomedScroll) ? { overflow: 'visible' } : null),
    ...(measuresOwnBox && extent ? { width: style?.width, height: style?.height } : null),
    ...viewedStyle(view, fitted?.boxStyle ?? scopedStyle, composedStyle),
  };
  const scrollMargin = placesChildren ? overflowOrigin : undefined;
  useOverflowOrigin(scroller, scrollMargin, style, ref);
  useScrollOffset(scroller, layout.observeScroll, layout.setScrollOrigin, scrollMargin);

  const renderImperative = props.renderImperative;
  const imperative = new Set(
    renderImperative
      ? allChildren.filter((node) => !hasJSXOwner(store, node)).map(({ id }) => id)
      : [],
  );
  const flowLayout = usePresetFlowLayout(
    props.id,
    layout.mode === 'flow',
    allChildren,
    childrenRegistry,
    props.sort !== undefined,
    imperative,
  );
  Object.assign(layoutInfo, flowLayout);
  const renders = presetRenders(childrenRegistry, imperative);
  const renderedLayout = renderedPresetLayout(layout, renders);
  const paint = presetPlacedPaint(
    renderedLayout.placements,
    allChildren,
    layout.affordances,
    undrawnPreviewDepth(layout.placements, renderedLayout.placements, layoutInfo.previewSourceId),
  );
  if (paint) layoutInfo.placedDepth = paint.depths;
  const shade = presetSplitShade(
    renderedLayout.placements,
    dropPreview,
    layoutInfo,
    layout.isPreview,
    paint,
  );
  if (shade) layoutInfo.splitShade = shade;
  const undrawn = allChildren.filter((node) => !renders(node.id)).map(({ id }) => id);
  const geometryOwner = usePublishGeometry(
    props.id,
    ref,
    presetGeometryLayout(renderedLayout, layoutInfo.unplaced, undrawn),
    scroller,
  );
  const imperativeRenders = useImperativeChildren(
    props.id,
    allChildren,
    layout,
    layoutInfo,
    placesChildren,
    renderImperative,
    buryArmedId,
  );
  const readDrawnLayout = () => {
    const base = readBaseLayout();
    return base && presetBasePaint(renderedPresetLayout(base, renders), allChildren);
  };

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={layoutInfo}
        kind={kind}
        id={props.id}
        registry={childrenRegistry}
        initialParentId={props.parentId}
        className={props.className}
        style={zoneStyle}
        flowView={placed ? undefined : view}
        title={props.title}
        testId={props['data-testid']}
        sort={props.sort}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, placesChildren ? layout : undefined, readDrawnLayout)}
        measure={props.measure}
        geometryOwner={geometryOwner}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
        frame={{
          ref: frameRef,
          style: fitted?.hidden
            ? { display: 'none' }
            : effectiveFit
              ? {
                  ...fitFrameStyle(effectiveFit, props.viewport, view, props.unclipped),
                  direction: style?.direction,
                  writingMode: style?.writingMode,
                  ...fitted?.frameItems,
                }
              : { display: 'contents' },
        }}
      >
        <GeometryOwnership.Provider value={geometryOwner}>
          {props.children}
          {imperativeRenders}
        </GeometryOwnership.Provider>
        {shade && shade.id === undefined ? (
          <div className="windease-split-preview" style={shade.style} aria-hidden="true" />
        ) : null}
        <AffordanceLayer
          render={placesChildren ? (props.affordances ?? false) : false}
          affordances={presetAffordances(
            layout.affordances,
            renderedLayout.placements,
            paint,
            layoutInfo.previewSourceId,
            renders,
          )}
          dispatch={layout.dispatchAffordance}
          store={store}
          parentId={props.id}
          permitsBuryCommit={permitsBuryCommit}
          permitsReveal={permitsReveal}
          hitPad={props.affordanceHitPad ?? 4}
          keyStep={props.affordanceKeyStep ?? 8}
          tabStop={props.affordanceTabStops ?? true}
          onActiveChange={setDraggingAffordanceId}
          onBuryArmChange={setBuryArmedId}
          visible={layout.visible}
          placements={renderedLayout.placements}
          sticky={layout.sticky}
          paneDepths={paint?.depths}
          writePlacement={layout.writePlacement}
        />
        {measuresOwnBox && <ScrollExtent extent={extent} />}
      </PresetShell>
    </ResizeGestureContext.Provider>
  );
}
