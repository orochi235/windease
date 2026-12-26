import { type RefObject, useLayoutEffect, useMemo, useRef } from 'react';
import {
  type ContainerHost,
  type FitMode,
  IDENTITY_VIEW,
  type NodeId,
  observeFit,
  trace,
  type View,
} from '../../index.js';
import { bindingElement, type ElementInput } from '../../view-dom.js';

export const noBinding = () => () => {};

export const viewportHosts = new WeakMap<EventTarget, Map<NodeId, ContainerHost>>();

/** The host behind each `registerPlacementControl` a layout hands out, which names the view
 *  that drew a `LayoutScope` carrying it. */
export const scopeHosts = new WeakMap<object, ContainerHost>();

export function layoutHostInPath(path: readonly EventTarget[], parentId: NodeId) {
  for (const element of path) {
    const host = viewportHosts.get(element)?.get(parentId);
    if (host) return host;
  }
}

/**
 * Keep `bind` attached to whatever element `ref` holds after each commit. An
 * effect keyed on the ref object would never see the element behind it
 * replaced, and would leave the binding on a detached node. Re-binds only
 * when the element or `bind` itself changes; `null` binds nothing.
 */
export function useElementBinding(
  ref: ElementInput,
  bind: ((el: Element) => () => void) | null,
): void {
  const bound = useRef<{
    el: Element;
    bind: (el: Element) => () => void;
    ref: ElementInput;
    off: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      const el = bind ? bindingElement(ref) : null;
      const cur = bound.current;
      if (cur && cur.el === el && cur.bind === bind && cur.ref === ref) return;
      cur?.off();
      bound.current = null;
      if (!el || !bind) return;

      const off = bind(el);
      const connection = {
        el,
        bind,
        ref,
        off: () => {
          observer?.disconnect();
          off();
        },
      };
      const observer =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => {
              if (bound.current === connection) update();
            });
      bound.current = connection;
      // A detach also reports a size change, even when the component that
      // supplied the ref did not render the replacement itself.
      observer?.observe(el);
    };
    update();
  });
  useLayoutEffect(
    () => () => {
      bound.current?.off();
      bound.current = null;
    },
    [],
  );
}

/**
 * Feed a container's view from its props: `fit` derives one from `frameRef`'s
 * measured size and the designed `viewport`, otherwise `view` is used as given,
 * and neither leaves the identity. `fit` wins when both are set.
 *
 * A layout effect, so the first paint is already at the fitted scale rather
 * than a frame at full size.
 */
export function useViewBinding(
  setView: (view: View) => void,
  view: View | undefined,
  fit: FitMode | undefined,
  frameRef: RefObject<Element | null>,
  viewport: { w: number; h: number } | undefined,
): void {
  const vx = view?.x;
  const vy = view?.y;
  const vs = view?.scale;
  const vw = viewport?.w;
  const vh = viewport?.h;
  const observeFrame = useMemo(
    () =>
      fit && vw !== undefined && vh !== undefined
        ? (el: Element) => observeFit(el, { w: vw, h: vh }, fit, setView)
        : null,
    [fit, vw, vh, setView],
  );
  useElementBinding(frameRef, observeFrame);
  useLayoutEffect(() => {
    if (fit) {
      if (!observeFrame) {
        trace('layout', `fit="${fit}" ignored: no designed viewport to fit`);
        setView(IDENTITY_VIEW);
      }
      return;
    }
    setView(
      vx === undefined || vy === undefined || vs === undefined
        ? IDENTITY_VIEW
        : { x: vx, y: vy, scale: vs },
    );
  }, [setView, fit, observeFrame, vx, vy, vs]);
}

/**
 * Report `scrollRef`'s offset to the container that laid these children out,
 * so a pane's visible position is what keyboard navigation compares.
 */
export function useScrollOffset(
  scrollRef: ElementInput | undefined,
  observeScroll: (el: Element) => () => void,
): void {
  useElementBinding(scrollRef ?? null, observeScroll);
}
