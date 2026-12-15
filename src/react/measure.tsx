import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import type { NodeId } from '../index.js';
import type { ContainerLayout } from './useContainerLayout.js';

/**
 * Measurement box for `hints.sizing`. The pane wrapper carries the extent the
 * layout just wrote, so measuring it would measure our own output; this div is
 * auto-sized on the axis that asked, and reports what the content needs.
 *
 * The observer is attached in an effect rather than from a callback ref: a
 * ref whose identity changes each render is torn down each render, and the
 * teardown drops the measurement — so the size never sticks and the pane sits
 * at its fallback forever.
 */
export function MeasuredContent({
  id,
  widthByContent,
  observe,
  markContainer = true,
  children,
  includeChrome = false,
}: {
  id: NodeId;
  widthByContent: boolean;
  observe: ContainerLayout['observeNatural'] | undefined;
  markContainer?: boolean;
  children: ReactNode;
  includeChrome?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !observe) return;
    return observe(id, el, includeChrome ? (el.parentElement ?? undefined) : undefined);
  }, [observe, id, includeChrome]);
  return (
    <div
      ref={ref}
      style={observe ? undefined : { display: 'contents' }}
      data-node-container={markContainer ? id : undefined}
      className={
        observe
          ? widthByContent
            ? 'windease-measure windease-measure--w'
            : 'windease-measure'
          : undefined
      }
    >
      {children}
    </div>
  );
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
