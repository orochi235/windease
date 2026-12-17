import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import type { Node, NodeId } from '../node.js';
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
 * auto-sized in height and reports what the content needs. It always takes the
 * pane's width, so text wraps there; a pane sized by its content's width has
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
  observe: ContainerLayout['observeNatural'] | undefined;
  markContainer?: boolean;
  children: ReactNode;
  includeChrome?: boolean;
  inheritLayout?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !observe || lifecycle?.state === 'destroyed') return;
    const chrome = includeChrome ? (el.parentElement ?? undefined) : undefined;
    return observe(id, el, chrome, widthByContent ? { width: 'max-content' } : undefined);
  }, [observe, id, lifecycle, includeChrome, widthByContent]);
  return (
    <div
      ref={ref}
      style={observe ? (inheritLayout ? inheritedLayout : undefined) : { display: 'contents' }}
      data-node-container={markContainer ? id : undefined}
      className={observe ? 'windease-measure' : undefined}
      data-windease-measure-contents={observe ? undefined : ''}
    >
      {children}
    </div>
  );
}

export interface PlacedMeasureWidth {
  width: number;
  viewportWidth: number | undefined;
}

/** Reuse the pane's wrapping width and account for a changed viewport. */
export function unplacedMeasureWidth(
  last: PlacedMeasureWidth | undefined,
  viewportWidth: number | undefined,
): number | undefined {
  if (!last || viewportWidth === undefined || last.viewportWidth === undefined) {
    return viewportWidth ?? last?.width;
  }
  return Math.max(0, last.width + viewportWidth - last.viewportWidth);
}

/** Hidden content stays measurable without taking up scrollable space. */
export function unplacedMeasureStyle(width: number | 'auto' | undefined): CSSProperties {
  return {
    position: 'absolute',
    left: 0,
    top: 0,
    width,
    maxWidth: '100%',
    height: 0,
    overflow: 'clip',
    visibility: 'hidden',
    pointerEvents: 'none',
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
