import { type CSSProperties, type RefObject, useRef, useState } from 'react';
import type { NodeId } from '../../../index.js';
import { IDENTITY_VIEW, toLayoutScroll } from '../../../index.js';
import { AffordanceLayer } from '../../affordances.js';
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
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  splitFrameStyles,
  useDropContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  useZoomedScrollFrame,
  viewStyle,
} from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { useSettle } from '../../useSettle.js';
import { dropBag } from '../drop-bag.js';
import { usePresetFlowLayout } from '../layout-hooks.js';
import {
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
} from '../shell/SplitPreview.js';
import type { PresetShellProps } from '../shell/types.js';
import type { ZoneProps } from './Zone.js';

export type ZoneShellProps = ZoneProps & {
  id: NodeId;
  elementRef: RefObject<HTMLDivElement | null>;
  measure: PresetShellProps['measure'];
  placesChildren: boolean;
};

/** The same React shell owns descendants as a zone enters and leaves layout. */
export function ZoneShell(props: ZoneShellProps) {
  const store = useStore();
  const kind = useNodeSelector(props.id, (node) => node.kind) ?? props.kind ?? 'zone';
  const childrenRegistry = usePresetChildRegistry();
  const registry = useOptionalStrategyRegistry();
  const initialStrategy = props.hints?.render !== 'flow' ? props.strategyId : undefined;
  const placesChildren =
    props.placesChildren ||
    (!store.truth.getNode(props.id) &&
      initialStrategy !== undefined &&
      registry?.has(initialStrategy) === true);
  const ref = props.elementRef;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const measuresOwnBox = props.scrollRef == null && props.viewport === undefined;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout');
  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    props.id,
    props.scrollRef ?? ref,
    props.viewport,
    dropPreview.preview,
    undefined,
    placesChildren,
    ref,
  );
  const [flowView, setFlowView] = useState(IDENTITY_VIEW);
  useViewBinding(
    placesChildren ? layout.setView : setFlowView,
    props.view,
    props.fit,
    frameRef,
    props.viewport,
  );
  const view = placesChildren ? layout.view : flowView;
  useScrollOffset(props.scrollRef, layout.observeScroll);
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  // Sticky children hold against the scroll in layout pixels, inside the view.
  const layoutScroll = toLayoutScroll(layout.scroll, layout.view);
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
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  // When this Zone is itself absolute-positioned by a parent strategy, our
  // wrapper div is the absolute box and PresetShell's div needs to fill it
  // and serve as the positioned ancestor for descendants. When the Zone is
  // a root, the viewport prop (or style) sets its size.
  const overflowExtent = useOverflowExtent(layout, ref, props.fit, props.style);
  const extent = placesChildren ? overflowExtent : undefined;
  const scrollFrame = useZoomedScrollFrame(
    layout,
    extent,
    ref,
    props.style,
    placesChildren && props.scrollRef != null && !props.fit && layout.mode === 'placed',
  );
  const boxExtent = scrollFrame
    ? {
        width: layout.viewport?.w,
        height: layout.viewport?.h,
        marginLeft: extent?.marginLeft,
        marginTop: extent?.marginTop,
      }
    : extent;
  const fitted = props.fit ? splitFrameStyles(props.style) : undefined;
  const zoneStyle: CSSProperties = {
    ...(placesChildren ? { position: 'relative' } : null),
    ...(props.fit || scrollFrame ? FITTED_BOX : null),
    ...(props.viewport ? { width: props.viewport.w, height: props.viewport.h } : null),
    ...(props.fit && props.unclipped ? { overflow: 'visible' } : null),
    ...(props.scrollRef && (extent?.marginLeft || extent?.marginTop)
      ? { overflow: 'visible' }
      : null),
    ...boxExtent,
    ...(scrollFrame ? { overflow: 'visible' } : null),
    ...(measuresOwnBox && extent
      ? { width: props.style?.width, height: props.style?.height, overflow: 'visible' }
      : null),
    ...viewStyle(view),
    ...(fitted?.boxStyle ?? scrollFrame?.boxStyle ?? props.style),
  };
  useOverflowOrigin(props.scrollRef, extent, props.style);

  const flowLayout = usePresetFlowLayout(
    props.id,
    layout.mode === 'flow',
    allChildren,
    childrenRegistry,
    props.sort !== undefined,
    props.renderImperative !== undefined,
  );
  Object.assign(layoutInfo, flowLayout);
  const renderImperative = props.renderImperative;
  const imperative = new Set(
    renderImperative
      ? allChildren.filter((node) => !hasJSXOwner(store, node)).map(({ id }) => id)
      : [],
  );
  const renderedLayout = renderedPresetLayout(layout, childrenRegistry, imperative);
  const paint = presetPlacedPaint(renderedLayout.placements, allChildren);
  if (paint) layoutInfo.placedDepth = paint.depths;
  const shade = presetSplitShade(
    renderedLayout.placements,
    dropPreview,
    layoutInfo,
    layout.isPreview,
  );
  if (shade) layoutInfo.splitShade = shade;
  const undrawn = allChildren
    .filter((node) => !childrenRegistry.entry(node.id) && !imperative.has(node.id))
    .map(({ id }) => id);
  const geometryOwner = usePublishGeometry(
    props.id,
    ref,
    {
      ...renderedLayout,
      unplaced: [...new Set([...renderedLayout.unplaced, ...layoutInfo.unplaced, ...undrawn])],
    },
    props.scrollRef,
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
    return (
      base && presetBasePaint(renderedPresetLayout(base, childrenRegistry, imperative), allChildren)
    );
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
        flowView={placesChildren && layout.mode === 'placed' ? undefined : view}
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
          style: props.fit
            ? {
                ...fitFrameStyle(props.fit, props.viewport, view, props.unclipped),
                direction: props.style?.direction,
                writingMode: props.style?.writingMode,
                ...fitted?.frameItems,
              }
            : (scrollFrame?.frameStyle ?? { display: 'contents' }),
        }}
      >
        <GeometryOwnership.Provider value={geometryOwner}>
          {props.children}
          {imperativeRenders}
        </GeometryOwnership.Provider>
        <AffordanceLayer
          render={placesChildren ? (props.affordances ?? false) : false}
          affordances={presetAffordances(
            layout.affordances,
            renderedLayout.placements,
            paint,
            layoutInfo.previewSourceId,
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
          scroll={layoutScroll}
          placements={layout.placements}
          sticky={layout.sticky}
          viewport={layout.viewport}
          writePlacement={layout.writePlacement}
        />
        {measuresOwnBox && <ScrollExtent extent={extent} />}
      </PresetShell>
    </ResizeGestureContext.Provider>
  );
}
