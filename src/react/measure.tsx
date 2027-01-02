import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import { CHROME_HEIGHT, CHROME_WIDTH } from '../container-host/dom.js';
import { machineIdentity } from '../fsm.js';
import { drawnSize } from '../layout/sticky.js';
import type { PlacedRect } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { useLayoutContext } from './LayoutContext.js';
import type { ContainerLayout } from './useContainerLayout.js';

const inheritedLayout: CSSProperties = {
  display: 'inherit',
  flexDirection: 'inherit',
  flexWrap: 'inherit',
  gap: 'inherit',
  rowGap: 'inherit',
  columnGap: 'inherit',
  alignItems: 'inherit',
  alignContent: 'inherit',
  justifyContent: 'inherit',
  justifyItems: 'inherit',
  gridTemplateColumns: 'inherit',
  gridTemplateRows: 'inherit',
  gridTemplateAreas: 'inherit',
  gridArea: '1 / 1 / -1 / -1',
  gridAutoFlow: 'inherit',
  gridAutoColumns: 'inherit',
  gridAutoRows: 'inherit',
  flex: '0 1 auto',
  width: '100%',
};

/**
 * Measurement box for `hints.sizing`. The pane wrapper carries the extent the
 * layout just wrote, so measuring it would measure our own output; this div is
 * auto-sized in height and reports what the content needs. It takes the pane's
 * upright width, so text wraps there; a pane sized by its content's width has
 * the adapter read the unwrapped width instead (`width: 'max-content'`).
 *
 * The observer is attached in an effect rather than from a callback ref: a
 * ref whose identity changes each render is torn down each render, and the
 * teardown drops the measurement — so the size never sticks and the pane sits
 * at its fallback forever.
 */
export function MeasuredContent({
  id,
  lifecycle,
  widthByContent,
  heightByContent = true,
  observe,
  markContainer = true,
  children,
  includeChrome = false,
  inheritLayout = false,
}: {
  id: NodeId;
  /** The store instance can be replaced while React retains this keyed pane. */
  lifecycle?: Node['lifecycle'] | undefined;
  widthByContent: boolean;
  heightByContent?: boolean;
  observe: ContainerLayout['observeNatural'] | undefined;
  markContainer?: boolean;
  children: ReactNode;
  includeChrome?: boolean;
  inheritLayout?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const layout = useLayoutContext();
  const placed = observe && layout.placements.get(id);
  const turned = placed && rotationSwapsAxes(layout.channels?.get(id)?.rotation);
  // Wrap at the upright width even when the observer probes max-content width.
  // A withheld pane has no placed extent to take.
  const upright = (across: number, chrome: string) =>
    includeChrome ? `calc(${across}px - var(${chrome}, 0px))` : across;
  const size: CSSProperties = {
    ...(turned ? { width: upright(placedMeasureWidth(placed, true), CHROME_WIDTH) } : {}),
    ...(!heightByContent && (placed || layout.mode !== 'placed')
      ? { height: turned ? upright(placed.w, CHROME_HEIGHT) : '100%', minHeight: 0 }
      : {}),
  };
  const inherits = observe !== undefined && inheritLayout;
  const destroyed = lifecycle?.state === 'destroyed';
  const identity = lifecycle && machineIdentity(lifecycle);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Rebind when a new node supplies the same id and state.
  useEffect(() => {
    const el = ref.current;
    if (!el || !observe || destroyed) return;
    const chrome = includeChrome ? (el.parentElement ?? undefined) : undefined;
    return observe(
      id,
      el,
      chrome,
      widthByContent
        ? { width: 'max-content', ...(heightByContent ? {} : { height: 'auto' }) }
        : undefined,
    );
  }, [observe, id, identity, destroyed, includeChrome, widthByContent, heightByContent]);
  const style: CSSProperties = !observe
    ? { display: 'contents' }
    : inherits
      ? { ...inheritedLayout, ...size }
      : size;
  return (
    <div
      ref={ref}
      style={style}
      data-node-container={markContainer ? id : undefined}
      className={observe ? 'windease-measure' : undefined}
    >
      {children}
    </div>
  );
}

/** A flattened wrapper can compose two or more quarter turns. */
export function rotationSwapsAxes(rotation: number | undefined): boolean {
  return rotation !== undefined && Math.abs(rotation % 180) === 90;
}

/** Wrapping follows the pane's upright inline extent. */
export function placedMeasureWidth(placed: PlacedRect, turned: boolean): number {
  return turned ? placed.h : drawnSize(placed).w;
}

export interface PlacedMeasureWidth {
  turned: boolean;
  width: number;
  viewportWidth: number | undefined;
}

/** Reuse the pane's wrapping width and account for a changed viewport. */
export function unplacedMeasureWidth(
  last: PlacedMeasureWidth | undefined,
  viewportWidth: number | undefined,
  strategyWidth?: number,
): number | undefined {
  if (strategyWidth !== undefined && Number.isFinite(strategyWidth) && strategyWidth >= 0)
    return strategyWidth;
  if (last?.turned) return last.width;
  if (!last || viewportWidth === undefined || last.viewportWidth === undefined) {
    return viewportWidth ?? last?.width;
  }
  return Math.max(0, last.width + viewportWidth - last.viewportWidth);
}

/**
 * Hidden content stays measurable without painting or taking up scrollable space.
 * The transform shrinks the box and everything it holds, fixed descendants
 * included, to a point at its container's origin; layout sizes ignore it.
 */
export function unplacedMeasureStyle(width: number | 'auto' | undefined): CSSProperties {
  return {
    position: 'absolute',
    left: 0,
    top: 0,
    width,
    height: 0,
    overflow: 'clip',
    visibility: 'hidden',
    pointerEvents: 'none',
    transform: 'scale(0)',
    transformOrigin: '0 0',
  };
}

/** Reserve scroll room without contributing to the measured viewport size. */
export function ScrollExtent({ extent }: { extent: CSSProperties | undefined }) {
  if (extent?.width === undefined && extent?.height === undefined) return null;
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        pointerEvents: 'none',
        width: extent.width ?? 1,
        height: extent.height ?? 1,
      }}
    />
  );
}
