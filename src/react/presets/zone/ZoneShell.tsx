import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { NodeId } from '../../../index.js';
import { accessibleName, IDENTITY_VIEW, toLayoutScroll } from '../../../index.js';
import { clickRaiseHandler } from '../../affordance-hit.js';
import { AffordanceLayer } from '../../affordances.js';
import { useDropPreview } from '../../dnd/useDropPreview.js';
import { useFocusBinding } from '../../focus/FocusProvider.js';
import { usePublishGeometry } from '../../focus/usePublishGeometry.js';
import { useChildren, useFocusedNode } from '../../hooks.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import { MeasuredContent, ScrollExtent } from '../../measure.js';
import { useStore } from '../../Provider.js';
import { ResizeGestureContext } from '../../resize-gesture.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import {
  DEFAULT_SETTLE_MS,
  FITTED_BOX,
  fitFrameStyle,
  useDropContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewStyle,
  zoomedScrollFrame,
} from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { useSettle } from '../../useSettle.js';
import { dropBag } from '../drop-bag.js';
import { usePresetFlowLayout } from '../layout-hooks.js';
import { AbsoluteWrapper } from '../shell/AbsoluteWrapper.js';
import { PresetShell } from '../shell/PresetShell.js';
import { SplitPreview } from '../shell/SplitPreview.js';
import type { PresetShellProps } from '../shell/types.js';
import type { ZoneProps } from './Zone.js';

export type ZoneShellProps = ZoneProps & {
  id: NodeId;
  measure: PresetShellProps['measure'];
  placesChildren: boolean;
};

/** The same React shell owns descendants as a zone enters and leaves layout. */
export function ZoneShell(props: ZoneShellProps) {
  const store = useStore();
  const registry = useOptionalStrategyRegistry();
  const initialStrategy = props.hints?.render !== 'flow' ? props.strategyId : undefined;
  const placesChildren =
    props.placesChildren ||
    (!store.getNodeTruth(props.id) &&
      initialStrategy !== undefined &&
      registry?.has(initialStrategy) === true);
  const ref = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const measuresOwnBox = props.scrollRef === undefined && props.viewport === undefined;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout', ref);
  const { layout, readBaseLayout, permitsReveal } = useDropContainerLayout(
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
  const layoutInfo: LayoutInfo = {
    placements: layout.placements,
    unplaced: layout.unplaced,
    settleMs,
    registerPlacementControl: layout.registerPlacementControl,
    mode: layout.mode,
    preserveChildBoxes: true,
  };
  if (layout.mode === 'placed') layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
    layoutInfo.viewport = layout.viewport;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  // When this Zone is itself absolute-positioned by a parent strategy, our
  // wrapper div is the absolute box and PresetShell's div needs to fill it
  // and serve as the positioned ancestor for descendants. When the Zone is
  // a root, the viewport prop (or style) sets its size.
  const overflowExtent = useOverflowExtent(layout, ref, props.fit, props.style);
  const extent = placesChildren ? overflowExtent : undefined;
  const scrollFrame =
    placesChildren && props.scrollRef && !props.fit && layout.mode === 'placed'
      ? zoomedScrollFrame(layout, extent, props.style)
      : undefined;
  const boxExtent = scrollFrame
    ? {
        width: layout.viewport?.w,
        height: layout.viewport?.h,
        marginLeft: extent?.marginLeft,
        marginTop: extent?.marginTop,
      }
    : extent;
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
    ...(scrollFrame?.boxStyle ?? props.style),
  };
  useOverflowOrigin(props.scrollRef, extent, props.style);

  // Render store-only (imperative) children if the consumer provided a
  // renderer. We subscribe to children here AND in PresetShell (the latter
  // is needed for sibling-order reconciliation); the duplicate subscription
  // is cheap and keeps both responsibilities co-located with their use.
  const allChildren = useChildren(props.id);
  const flowLayout = usePresetFlowLayout(
    props.id,
    layout.mode === 'flow',
    allChildren,
    props.sort !== undefined,
  );
  Object.assign(layoutInfo, flowLayout);
  const renderImperative = props.renderImperative;
  // Raising changes paint depth. Keep the DOM order the panes last committed
  // so focus during a pointer press cannot move the pressed pane's element.
  const imperativeOrder = useRef(new Map<NodeId, number>());
  const renderedImperative = useRef(new Set<NodeId>());
  const mayPlaceImperative = placesChildren && layout.mode === 'placed';
  const flow = layout.mode === 'flow';
  const imperativeChildren = useMemo(() => {
    const seen = imperativeOrder.current;
    return allChildren
      .filter((node) => !hasJSXOwner(store, node))
      .sort((a, b) => (seen.get(a.id) ?? seen.size) - (seen.get(b.id) ?? seen.size));
  }, [allChildren, store]);
  useLayoutEffect(() => {
    imperativeOrder.current = new Map(imperativeChildren.map((node, index) => [node.id, index]));
  }, [imperativeChildren]);
  useLayoutEffect(() => {
    renderedImperative.current = new Set(
      (flow || mayPlaceImperative) && renderImperative
        ? imperativeChildren
            .filter(
              (node) =>
                renderedImperative.current.has(node.id) ||
                layout.placements.has(node.id) ||
                (node.lifecycle.state === 'visible' && (flow || node.hints?.sizing !== undefined)),
            )
            .map((node) => node.id)
        : [],
    );
  }, [flow, imperativeChildren, layout.placements, mayPlaceImperative, renderImperative]);
  const placements = useMemo(() => {
    if (renderImperative) return layout.placements;
    const result = new Map(layout.placements);
    for (const child of imperativeChildren) result.delete(child.id);
    return result;
  }, [imperativeChildren, layout.placements, renderImperative]);
  usePublishGeometry(props.id, ref, { ...layout, placements }, props.scrollRef);
  const focusBinding = useFocusBinding();
  const focusedId = useFocusedNode()?.id;
  const rovingId = focusBinding?.entryId === undefined ? focusedId : focusBinding.entryId;
  const imperativeRenders = useMemo(() => {
    if (!renderImperative || (!mayPlaceImperative && !flow)) return null;
    const out: ReactNode[] = [];
    for (const node of imperativeChildren) {
      const rect = layout.placements.get(node.id);
      const sizing = node.hints?.sizing;
      const visible = node.lifecycle.state === 'visible';
      const measureUnplaced = !flow && !rect && sizing !== undefined && visible;
      const hidden = flow ? !visible : !rect && !measureUnplaced;
      if (hidden && !renderedImperative.current.has(node.id)) continue;
      out.push(
        <AbsoluteWrapper
          key={`imp-${node.id}`}
          rect={rect}
          selfId={node.id}
          parentId={props.id}
          nodeId={node.id}
          flowOrder={flowLayout.flowOrder?.get(node.id)}
          flowDepth={flowLayout.flowDepth?.get(node.id)}
          previewSource={layoutInfo.previewSourceId === node.id}
          armed={buryArmedId === node.id}
          hidden={hidden}
          measureUnplaced={measureUnplaced}
          clickRaise={clickRaiseHandler(store, props.id, node.id)}
          name={node.focus ? accessibleName(store, node.id) : undefined}
          tabIndex={node.focus ? (rovingId === node.id ? 0 : -1) : undefined}
        >
          <MeasuredContent
            id={node.id}
            markContainer={sizing !== undefined}
            widthByContent={sizing?.w === 'content'}
            observe={sizing ? layout.observeNatural : undefined}
          >
            {renderImperative(node)}
          </MeasuredContent>
        </AbsoluteWrapper>,
      );
    }
    return out;
  }, [
    renderImperative,
    flow,
    flowLayout,
    mayPlaceImperative,
    imperativeChildren,
    layout.placements,
    layout.observeNatural,
    layoutInfo.previewSourceId,
    props.id,
    rovingId,
    buryArmedId,
    store,
  ]);

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={layoutInfo}
        kind={props.kind ?? 'zone'}
        id={props.id}
        initialParentId={props.parentId}
        className={props.className}
        style={zoneStyle}
        flowView={placesChildren && layout.mode === 'placed' ? undefined : view}
        title={props.title}
        testId={props['data-testid']}
        sort={props.sort}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, placesChildren ? layout : undefined, readBaseLayout)}
        measure={props.measure}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
        frame={{
          ref: frameRef,
          style: props.fit
            ? fitFrameStyle(props.fit, props.viewport, view, props.unclipped)
            : (scrollFrame?.frameStyle ?? { display: 'contents' }),
        }}
      >
        {props.children}
        {imperativeRenders}
        <SplitPreview placements={layout.placements} state={dropPreview} />
        <AffordanceLayer
          render={placesChildren ? (props.affordances ?? false) : false}
          affordances={layout.affordances}
          dispatch={layout.dispatchAffordance}
          store={store}
          parentId={props.id}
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
