import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import type { Node, NodeId } from '../node.js';
import type { ContainerLayout } from './useContainerLayout.js';

const inheritedLayout: CSSProperties = {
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
  const inherits = observe !== undefined && inheritLayout;
  const destroyed = lifecycle?.state === 'destroyed';
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!inherits || !el || !parent) return;
    const display = el.ownerDocument.defaultView?.getComputedStyle(parent).display;
    // Preserve block flow's formatting context around collapsing margins.
    el.style.display = display === 'block' ? 'flow-root' : 'inherit';
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: Rebind when a new node supplies the same id and state.
  useEffect(() => {
    const el = ref.current;
    if (!el || !observe || destroyed) return;
    const chrome = includeChrome ? (el.parentElement ?? undefined) : undefined;
    return observe(id, el, chrome, widthByContent ? { width: 'max-content' } : undefined);
  }, [observe, id, lifecycle, destroyed, includeChrome, widthByContent]);
  const style = !observe
    ? { display: 'contents' }
    : inherits
      ? { ...inheritedLayout, ...(!heightByContent ? { height: '100%', minHeight: 0 } : {}) }
      : undefined;
  return (
    <div
      ref={ref}
      style={style}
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
  strategyWidth?: number,
): number | undefined {
  if (strategyWidth !== undefined && Number.isFinite(strategyWidth) && strategyWidth >= 0)
    return strategyWidth;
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
