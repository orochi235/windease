import { type CSSProperties, useRef, useState } from 'react';
import type { NodeId } from '../../../index.js';
import { toLayoutScroll } from '../../../index.js';
import { AffordanceLayer } from '../../affordances.js';
import { DragHandle } from '../../dnd/DragHandle.js';
import { useDropPreview } from '../../dnd/useDropPreview.js';
import { usePublishGeometry } from '../../focus/usePublishGeometry.js';
import { useChildren } from '../../hooks.js';
import type { LayoutInfo } from '../../LayoutContext.js';
import { ScrollExtent } from '../../measure.js';
import { useStore } from '../../Provider.js';
import { ResizeGestureContext } from '../../resize-gesture.js';
import { useOptionalStrategyRegistry } from '../../strategies.js';
import {
  DEFAULT_SETTLE_MS,
  scrollExtentStyle,
  useDropContainerLayout,
  useOverflowOrigin,
  useScrollOffset,
} from '../../useContainerLayout.js';
import { useSettle } from '../../useSettle.js';
import { dropBag } from '../drop-bag.js';
import { usePresetFlowOrder } from '../layout-hooks.js';
import { PresetShell } from '../shell/PresetShell.js';
import { SplitPreview } from '../shell/SplitPreview.js';
import type { PresetShellProps } from '../shell/types.js';
import type { PanelProps } from './Panel.js';

export interface PanelShellProps extends PanelProps {
  id: NodeId;
  measure: PresetShellProps['measure'];
  hostsLayout: boolean;
}

/** Keep pane content mounted as a panel gains a strategy and starts laying out its children. */
export function PanelShell(props: PanelShellProps) {
  const store = useStore();
  const registry = useOptionalStrategyRegistry();
  const initialStrategy = props.container?.strategyId;
  const live = store.getNodeTruth(props.id);
  const ownsChildren = props.container !== undefined || live?.container !== undefined;
  const hostsLayout =
    props.hostsLayout ||
    (!live && initialStrategy !== undefined && registry?.has(initialStrategy) === true);
  const ref = useRef<HTMLDivElement | null>(null);
  const measuresOwnBox = props.scrollRef === undefined;
  const dropPreview = useDropPreview(props.id, props.splitPreview ?? 'layout', ref);
  const { layout, readBaseLayout } = useDropContainerLayout(
    props.id,
    props.scrollRef ?? ref,
    undefined,
    dropPreview.preview,
    undefined,
    hostsLayout,
    ref,
  );
  usePublishGeometry(props.id, ref, layout, props.scrollRef, hostsLayout);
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
  const flowOrder = usePresetFlowOrder(props.id, layout.mode === 'flow', useChildren(props.id));
  if (flowOrder) layoutInfo.flowOrder = flowOrder;
  if (layout.mode === 'placed') layoutInfo.observeNatural = layout.observeNatural;
  if (layout.channels) layoutInfo.channels = layout.channels;
  if (layout.sticky) {
    layoutInfo.sticky = layout.sticky;
    layoutInfo.scroll = layoutScroll;
    layoutInfo.viewport = layout.viewport;
  }
  if (layout.isPreview && dropPreview.sourceId) layoutInfo.previewSourceId = dropPreview.sourceId;

  const extent = hostsLayout ? scrollExtentStyle(layout, undefined, props.style) : undefined;
  const panelStyle: CSSProperties | undefined = hostsLayout
    ? {
        position: 'relative',
        ...extent,
        ...(extent ? { overflow: 'visible' } : null),
        ...props.style,
      }
    : props.style;
  useOverflowOrigin(props.scrollRef, extent, props.style);

  return (
    <ResizeGestureContext.Provider value={resizing}>
      <PresetShell
        provide={ownsChildren ? layoutInfo : undefined}
        kind="panel"
        id={props.id}
        initialParentId={props.parentId}
        className={props.className}
        style={
          measuresOwnBox && extent
            ? { ...panelStyle, width: props.style?.width, height: props.style?.height }
            : panelStyle
        }
        title={props.title}
        testId={props['data-testid']}
        innerRef={ref}
        acceptsDrops={props.acceptsDrops}
        drop={dropBag(props, hostsLayout ? layout : undefined, readBaseLayout)}
        measure={props.measure}
        buryArmedId={buryArmedId}
        preview={{ active: layout.isPreview, split: dropPreview.laidOut && layout.isPreview }}
      >
        <DragHandle
          nodeId={props.id}
          ownsChildren={ownsChildren}
          enabled={props.draggable === true}
        >
          {props.children}
        </DragHandle>
        <SplitPreview placements={layout.placements} state={dropPreview} />
        <AffordanceLayer
          render={hostsLayout ? (props.affordances ?? false) : false}
          affordances={layout.affordances}
          dispatch={layout.dispatchAffordance}
          store={store}
          parentId={props.id}
          permitsReveal={() => !store.isLocked(props.id, 'arrange')}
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
