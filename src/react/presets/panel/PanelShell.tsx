import { type CSSProperties, type RefObject, useState } from 'react';
import { IDENTITY_VIEW, type NodeId } from '../../../index.js';
import { AffordanceLayer } from '../../affordances.js';
import { useScopedStyles } from '../../container-layout/scoped-styles.js';
import { useDragHandle } from '../../dnd/useDragHandle.js';
import { useDropPreview } from '../../dnd/useDropPreview.js';
import { GeometryOwnership } from '../../focus/useGeometrySource.js';
import { usePublishGeometry } from '../../focus/usePublishGeometry.js';
import { useChildren } from '../../hooks.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import { ScrollExtent } from '../../measure.js';
import { usePresetChildRegistry } from '../../ParentContext.js';
import { useStore } from '../../Provider.js';
import { ResizeGestureContext } from '../../resize-gesture.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import {
  authoredStyle,
  DEFAULT_SETTLE_MS,
  useAttachedElement,
  useDropContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
} from '../../useContainerLayout.js';
import { hasJSXOwner } from '../../useNodeBinding.js';
import { useSettle } from '../../useSettle.js';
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
import type { PanelProps } from './Panel.js';

export interface PanelShellProps extends PanelProps {
  id: NodeId;
  elementRef: RefObject<HTMLDivElement | null>;
  measure: PresetShellProps['measure'];
  hostsLayout: boolean;
}

/** Keep pane content mounted as a panel gains a strategy and starts laying out its children. */
export function PanelShell(props: PanelShellProps) {
  const style = authoredStyle(props.style);
  const store = useStore();
  const childrenRegistry = usePresetChildRegistry();
  const registry = useOptionalStrategyRegistry();
  const initialStrategy = props.container?.strategyId;
  const live = store.truth.getNode(props.id);
  const container = store.published.getNode(props.id)?.container ?? live?.container;
  const ownsChildren = props.container !== undefined || container !== undefined;
  const isFlow = useFlowHint(props.id, props.hints);
  const hostsLayout =
    !isFlow &&
    (props.hostsLayout ||
      (!live && initialStrategy !== undefined && registry?.has(initialStrategy) === true));
  const ref = props.elementRef;
  const grip = useDragHandle(props.id, { enabled: props.draggable === true });
  const scroller = useAttachedElement(props.scrollRef, ref);
  const viewportTarget = scroller ?? ref;
  const measuresOwnBox = viewportTarget === ref;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout');
  const renderImperative = props.renderImperative;
  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    props.id,
    viewportTarget,
    undefined,
    dropPreview.preview,
    undefined,
    hostsLayout,
    ref,
  );
  const children = useChildren(props.id);
  const imperative = new Set(
    renderImperative
      ? children.filter((node) => !hasJSXOwner(store, node)).map(({ id }) => id)
      : [],
  );
  const renders = presetRenders(childrenRegistry, imperative);
  const geometry = renderedPresetLayout(layout, renders);
  const undrawn = children.filter((node) => !renders(node.id)).map(({ id }) => id);
  const readDrawnLayout = () => {
    const base = readBaseLayout();
    return base && presetBasePaint(renderedPresetLayout(base, renders), children);
  };
  const unplaced = presetUnplaced(layout, children, hostsLayout);
  const geometryOwner = usePublishGeometry(
    props.id,
    ref,
    presetGeometryLayout(geometry, unplaced, undrawn),
    scroller,
    ownsChildren,
  );
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  const layoutInfo: LayoutInfo = {
    containerId: props.id,
    placements: layout.placements,
    unplaced,
    viewport: layout.viewport,
    settleMs,
    registerPlacementControl: layout.registerPlacementControl,
    mode: layout.mode,
    preserveChildBoxes: true,
  };
  Object.assign(
    layoutInfo,
    usePresetFlowLayout(
      props.id,
      layout.mode === 'flow',
      children,
      childrenRegistry,
      false,
      imperative,
    ),
  );
  if (layout.mode === 'placed') layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.unplacedMeasureWidths) layoutInfo.unplacedMeasureWidths = layout.unplacedMeasureWidths;
  if (layout.pageMembers) layoutInfo.pageMembers = layout.pageMembers;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.visible = layout.visible;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;
  const paint = presetPlacedPaint(
    geometry.placements,
    children,
    layout.affordances,
    undrawnPreviewDepth(layout.placements, geometry.placements, layoutInfo.previewSourceId),
  );
  if (paint) layoutInfo.placedDepth = paint.depths;
  const shade = presetSplitShade(
    geometry.placements,
    dropPreview,
    layoutInfo,
    layout.isPreview,
    paint,
  );
  if (shade) layoutInfo.splitShade = shade;

  const { style: scopedStyle } = useScopedStyles(
    ref,
    hostsLayout ? style : undefined,
    false,
    IDENTITY_VIEW,
  );
  const { css: overflowExtent, origin: overflowOrigin } = useOverflowExtent(
    layout,
    ref,
    undefined,
    scopedStyle,
    hostsLayout,
    scroller,
  );
  const extent = hostsLayout ? overflowExtent : undefined;
  const panelStyle: CSSProperties | undefined = hostsLayout
    ? {
        position: 'relative',
        ...extent,
        ...(extent ? { overflow: 'visible' } : null),
        ...scopedStyle,
      }
    : style;
  const scrollMargin = hostsLayout ? overflowOrigin : undefined;
  useOverflowOrigin(scroller, scrollMargin, scopedStyle, ref);
  useScrollOffset(scroller, layout.observeScroll, layout.setScrollOrigin, scrollMargin);
  const imperativeRenders = useImperativeChildren(
    props.id,
    children,
    layout,
    layoutInfo,
    hostsLayout,
    renderImperative,
    buryArmedId,
  );

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={ownsChildren ? layoutInfo : undefined}
        kind="panel"
        id={props.id}
        registry={childrenRegistry}
        initialParentId={props.parentId}
        className={props.className}
        style={
          measuresOwnBox && extent
            ? { ...panelStyle, width: style?.width, height: style?.height }
            : panelStyle
        }
        title={props.title}
        grip={props.draggable ? grip : undefined}
        testId={props['data-testid']}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, hostsLayout ? layout : undefined, readDrawnLayout)}
        measure={props.measure}
        geometryOwner={geometryOwner}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
      >
        <GeometryOwnership.Provider value={geometryOwner}>
          {props.children}
          {imperativeRenders}
        </GeometryOwnership.Provider>
        {shade && shade.id === undefined ? (
          <div className="windease-split-preview" style={shade.style} aria-hidden="true" />
        ) : null}
        <AffordanceLayer
          render={hostsLayout ? (props.affordances ?? false) : false}
          affordances={presetAffordances(
            layout.affordances,
            geometry.placements,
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
          placements={geometry.placements}
          sticky={layout.sticky}
          paneDepths={paint?.depths}
          writePlacement={layout.writePlacement}
        />
        {measuresOwnBox && <ScrollExtent extent={extent} />}
      </PresetShell>
    </ResizeGestureContext.Provider>
  );
}
