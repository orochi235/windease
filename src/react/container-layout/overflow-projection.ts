import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Overflow, Size } from '../../layout-types.js';
import type { View } from '../../view.js';
import { type ElementTransform, placementTransform, transformedBounds } from '../../view-dom.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';

const identity = { a: 1, b: 0, c: 0, d: 1, x: 0, y: 0 };

export function leadingOverflow(overflow: Overflow, viewport: Size, matrix: ElementTransform) {
  const x = overflow.left ?? 0;
  const y = overflow.top ?? 0;
  const bounds = transformedBounds(matrix, {
    x: -x,
    y: -y,
    w: viewport.w + x + overflow.w,
    h: viewport.h + y + overflow.h,
  });
  return { left: Math.max(0, -bounds.x - matrix.x), top: Math.max(0, -bounds.y - matrix.y) };
}

interface Projection {
  transform: ElementTransform;
  zoom: number;
}

function cumulativeZoom(el: Element | null): number {
  return (el as (Element & { currentCSSZoom?: number }) | null)?.currentCSSZoom || 1;
}

/** Read the drawn box's transform only while its layout reports overflow. */
export function useOverflowProjection(
  ref: RefObject<Element | null>,
  scroller: Element | null,
  enabled: boolean,
  style: CSSProperties | undefined,
  view: View,
): Projection | undefined {
  const [projection, setProjection] = useState<Projection>();
  const refresh = useRef<(() => void) | null>(null);
  const observe = useCallback(
    (element: Element) => {
      const el = element as HTMLElement;
      const win = el.ownerDocument.defaultView;
      if (!win?.DOMMatrixReadOnly) return () => {};
      const read = () => {
        const css = win.getComputedStyle(el);
        const transform =
          placementTransform(el, css, {
            x: 0,
            y: 0,
            z: 0,
            w: el.offsetWidth,
            h: el.offsetHeight,
          }) ?? identity;
        const zoom = cumulativeZoom(el) / cumulativeZoom(scroller);
        setProjection((before) => {
          const old = before?.transform;
          return before?.zoom === zoom &&
            old?.a === transform.a &&
            old.b === transform.b &&
            old.c === transform.c &&
            old.d === transform.d &&
            old.x === transform.x &&
            old.y === transform.y
            ? before
            : { transform, zoom };
        });
      };
      refresh.current = read;
      const watch = watchComputedStyle(el, read, { ownStyle: false });
      const resize = win.ResizeObserver && new win.ResizeObserver(read);
      resize?.observe(el, { box: 'border-box' });
      read();
      return () => {
        refresh.current = null;
        watch.stop();
        resize?.disconnect();
        setProjection(undefined);
      };
    },
    [scroller],
  );
  useElementBinding(ref, enabled ? observe : null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Read after React writes the view or authored CSS.
  useLayoutEffect(() => {
    refresh.current?.();
  }, [style, view]);
  return enabled ? projection : undefined;
}
