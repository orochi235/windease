import { type CSSProperties, type ReactNode, useCallback, useLayoutEffect, useRef } from 'react';
import type { NodeId, PlacedRect } from '../../../index.js';
import { stuckRect } from '../../../index.js';
import type { clickRaiseHandler } from '../../affordance-hit.js';
import { buryArmed } from '../../affordance-hit.js';
import { useReorderSources } from '../../dnd/useReorderSources.js';
import { paneTabIndex, useFocusBinding, usePaneFocusScope } from '../../focus/FocusProvider.js';
import { useLayoutContext } from '../../LayoutContext.js';
import {
  type PlacedMeasureWidth,
  placedMeasureWidth,
  rotationSwapsAxes,
  unplacedMeasureStyle,
  unplacedMeasureWidth,
} from '../../measure.js';
import { placedPaneStyle, settleTransition } from '../../useContainerLayout.js';

/** Absolute-positioned box that places its child at the strategy-computed
 *  rect. Reads `settleMs` from `LayoutContext` so all siblings animate
 *  consistently. Without a rect it collapses to `display: contents`, leaving
 *  the child exactly where the JSX put it; `hidden` takes it out of rendering
 *  without unmounting it. */
export function AbsoluteWrapper({
  rect: placed,
  selfId,
  parentId,
  nodeId,
  flowOrder,
  flowDepth,
  previewSource,
  hidden,
  measureUnplaced,
  name,
  tabIndex,
  clickRaise,
  armed,
  children,
}: {
  rect?: PlacedRect | undefined;
  /** The node this box places, for looking up a sticky inset. */
  selfId: NodeId;
  parentId?: NodeId | undefined;
  /** Set when this box is the child's only chrome — an imperative render,
   *  which stamps no `data-node` of its own and would be invisible to every
   *  DOM harvest, the drop hit-test included. */
  nodeId?: NodeId | undefined;
  flowOrder?: number | undefined;
  flowDepth?: number | undefined;
  /** This node is the one in flight, sitting in the rect the drop would give
   *  it. Rendered transparent rather than unmounted: a removed subtree drops
   *  the pointer capture the drag is running on. */
  previewSource?: boolean | undefined;
  /** Hidden or withheld by the strategy: kept mounted, not displayed. */
  hidden?: boolean | undefined;
  /** Which sizing axis determines the offscreen probe box's width. */
  measureUnplaced?: 'width' | 'height' | undefined;
  name?: string | undefined;
  tabIndex?: number | undefined;
  clickRaise?: ReturnType<typeof clickRaiseHandler>;
  armed?: boolean | undefined;
  children: ReactNode;
}) {
  const {
    settleMs,
    sticky,
    visible,
    viewport,
    channels,
    placedDepth,
    splitShade,
    unplacedMeasureWidths,
  } = useLayoutContext();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const focusBinding = useFocusBinding();
  usePaneFocusScope(wrapperRef, focusBinding);
  const lastWidth = useRef<({ parent: NodeId | undefined } & PlacedMeasureWidth) | undefined>(
    undefined,
  );
  const turned = rotationSwapsAxes(channels?.get(selfId)?.rotation);
  const placedWidth = placed && placedMeasureWidth(placed, turned);
  useLayoutEffect(() => {
    if (placedWidth !== undefined) {
      lastWidth.current = {
        parent: parentId,
        width: placedWidth,
        turned,
        viewportWidth: viewport?.w,
      };
    }
  }, [parentId, placedWidth, turned, viewport?.w]);
  // Only an imperative child's box is its chrome; a preset's shell is its own source.
  const reorderSource = useReorderSources(
    nodeId !== undefined ? parentId : undefined,
    selfId,
  )(selfId);
  const reorderRef = reorderSource.ref;
  const bindWrapper = useCallback(
    (element: HTMLDivElement | null) => {
      wrapperRef.current = element;
      const unbind = reorderRef?.(element);
      if (unbind) {
        return () => {
          unbind();
          wrapperRef.current = null;
        };
      }
    },
    [reorderRef],
  );
  const stick = sticky?.get(selfId);
  const rect = placed && stick && visible ? stuckRect(placed, stick, visible) : placed;
  // Inline `display` rather than a class: the box exists only to hold the tree
  // shape stable, and must vanish from layout even for a consumer who never
  // loaded the stylesheet.
  let box: ReactNode;
  let shade: ReactNode;
  if (hidden) {
    box = <div style={{ display: 'none' }}>{children}</div>;
  } else if (!rect && measureUnplaced) {
    const prior = lastWidth.current;
    const width =
      measureUnplaced === 'width'
        ? 'auto'
        : unplacedMeasureWidth(
            prior?.parent === parentId ? prior : undefined,
            viewport?.w,
            unplacedMeasureWidths?.get(selfId),
          );
    box = (
      <div inert aria-hidden="true" style={unplacedMeasureStyle(width)}>
        {children}
      </div>
    );
  } else if (!rect && nodeId === undefined) {
    // The DOM harvest checks a pane's immediate parent.
    box = (
      <div style={{ display: 'contents' }} data-node-container={parentId}>
        {children}
      </div>
    );
  } else {
    const style: CSSProperties = rect ? placedPaneStyle(rect) : { order: flowOrder };
    const depth = placedDepth?.get(selfId);
    if (rect) style.zIndex = depth ?? Math.round(rect.z);
    if (!rect && flowDepth !== undefined) {
      style.position = 'relative';
      style.zIndex = flowDepth;
    }
    if (rect && settleMs > 0) style.transition = settleTransition(settleMs, stick !== undefined);
    if (previewSource) style.opacity = 0;
    box = (
      // biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-label accompanies role="group".
      <div
        {...reorderSource}
        ref={bindWrapper}
        {...clickRaise}
        style={{ ...style, ...reorderSource.style }}
        data-node={nodeId}
        data-placement-box={selfId}
        {...buryArmed(armed === true)}
        tabIndex={
          tabIndex === 0 && nodeId !== undefined
            ? paneTabIndex(focusBinding, nodeId, nodeId, wrapperRef.current)
            : tabIndex
        }
        role={name === undefined ? undefined : 'group'}
        aria-label={name}
        data-node-container={parentId}
        data-preview-source={previewSource ? 'true' : undefined}
        inert={previewSource || undefined}
        aria-hidden={previewSource || undefined}
      >
        {children}
      </div>
    );
    if (splitShade?.id === selfId) {
      shade = (
        <div className="windease-split-preview" style={splitShade.style} aria-hidden="true" />
      );
    }
  }
  return (
    <>
      {box}
      {shade}
    </>
  );
}
