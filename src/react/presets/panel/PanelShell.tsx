import { type CSSProperties, type RefObject, useState } from 'react';
import type { NodeId } from '../../../index.js';
import { toLayoutScroll } from '../../../index.js';
import { AffordanceLayer } from '../../affordances.js';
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
  DEFAULT_SETTLE_MS,
  useDropContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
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
import type { PanelProps } from './Panel.js';

export interface PanelShellProps extends PanelProps {
  id: NodeId;
  elementRef: RefObject<HTMLDivElement | null>;
  measure: PresetShellProps['measure'];
  hostsLayout: boolean;
}

/** Keep pane content mounted as a panel gains a strategy and starts laying out its children. */
export function PanelShell(props: PanelShellProps) {
  const store = useStore();
  const childrenRegistry = usePresetChildRegistry();
  const registry = useOptionalStrategyRegistry();
  const initialStrategy = props.container?.strategyId;
  const live = store.truth.getNode(props.id);
  const ownsChildren = props.container !== undefined || live?.container !== undefined;
  const hostsLayout =
    props.hostsLayout ||
    (!live && initialStrategy !== undefined && registry?.has(initialStrategy) === true);
  const ref = props.elementRef;
  const grip = useDragHandle(props.id, { enabled: props.draggable === true });
  const measuresOwnBox = props.scrollRef === undefined;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout');
  const renderImperative = props.renderImperative;
  const { layout, readBaseLayout, permitsBuryCommit, permitsReveal } = useDropContainerLayout(
    props.id,
    props.scrollRef === undefined ? ref : props.scrollRef,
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
  const geometry = renderedPresetLayout(layout, childrenRegistry, imperative);
  const undrawn = children
    .filter((node) => !childrenRegistry.entry(node.id) && !imperative.has(node.id))
    .map(({ id }) => id);
  const readDrawnLayout = () => {
    const base = readBaseLayout();
    return (
      base && presetBasePaint(renderedPresetLayout(base, childrenRegistry, imperative), children)
    );
  };
  const geometryOwner = usePublishGeometry(
    props.id,
    ref,
    undrawn.length
      ? { ...geometry, unplaced: [...new Set([...geometry.unplaced, ...undrawn])] }
      : geometry,
    props.scrollRef,
    ownsChildren,
  );
  useScrollOffset(props.scrollRef, layout.observeScroll);
  const { settleMs, resizing, setDraggingAffordanceId } = useSettle(
    props.settleMs ?? DEFAULT_SETTLE_MS,
    layout.viewport,
  );
  const [buryArmedId, setBuryArmedId] = useState<NodeId | null>(null);
  // Sticky children hold against the scroll in layout pixels, inside the view.
  const layoutScroll = toLayoutScroll(layout.scroll, layout.view);
  const layoutInfo: LayoutInfo = {
    containerId: props.id,
    placements: layout.placements,
    unplaced: presetUnplaced(layout, children, hostsLayout),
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
      renderImperative !== undefined,
    ),
  );
  if (layout.mode === 'placed') layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.unplacedMeasureWidths) layoutInfo.unplacedMeasureWidths = layout.unplacedMeasureWidths;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;
  const paint = presetPlacedPaint(geometry.placements, children);
  if (paint) layoutInfo.placedDepth = paint.depths;
  const shade = presetSplitShade(geometry.placements, dropPreview, layoutInfo, layout.isPreview);
  if (shade) layoutInfo.splitShade = shade;

  const overflowExtent = useOverflowExtent(layout, ref, undefined, props.style);
  const extent = hostsLayout ? overflowExtent : undefined;
  const panelStyle: CSSProperties | undefined = hostsLayout
    ? {
        position: 'relative',
        ...extent,
        ...(extent ? { overflow: 'visible' } : null),
        ...props.style,
      }
    : props.style;
  useOverflowOrigin(props.scrollRef, extent, props.style);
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
            ? { ...panelStyle, width: props.style?.width, height: props.style?.height }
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
        <AffordanceLayer
          render={hostsLayout ? (props.affordances ?? false) : false}
          affordances={presetAffordances(
            layout.affordances,
            geometry.placements,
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
