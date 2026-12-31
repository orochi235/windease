import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import {
  type ContainerHost,
  type FitMode,
  IDENTITY_VIEW,
  type NodeId,
  observeFit,
  trace,
  type View,
} from '../../index.js';
import { bindingElement, composedParent, type ElementInput } from '../../view-dom.js';

export const noBinding = () => () => {};

/** The hosts laying panes out in each box, by the container they lay out. */
export const layoutBoxHosts = new WeakMap<EventTarget, Map<NodeId, ContainerHost>>();

/** The host behind each `registerPlacementControl` a layout hands out, which names the view
 *  that drew a `LayoutScope` carrying it. */
export const scopeHosts = new WeakMap<object, ContainerHost>();

export function layoutHostInPath(path: readonly EventTarget[], parentId: NodeId) {
  for (const element of path) {
    const host = layoutBoxHosts.get(element)?.get(parentId);
    if (host) return host;
  }
}

const attachmentObservers = new WeakMap<
  Node,
  { listeners: Set<() => void>; observer: MutationObserver }
>();

function watchAttachments(anchor: Element | null, update: () => void): () => void {
  const doc = anchor?.ownerDocument ?? document;
  const Observer = doc.defaultView?.MutationObserver;
  if (!Observer) return noBinding();
  const trees = new Set<Node>([doc]);
  for (let el = anchor; el; el = composedParent(el)) {
    const root = el.getRootNode();
    if ('host' in root) trees.add(root);
  }
  for (const tree of trees) {
    let entry = attachmentObservers.get(tree);
    if (!entry) {
      const listeners = new Set<() => void>();
      const observer = new Observer(() => {
        for (const listener of [...listeners]) listener();
      });
      observer.observe(tree, { childList: true, subtree: true });
      entry = { listeners, observer };
      attachmentObservers.set(tree, entry);
    }
    entry.listeners.add(update);
  }
  return () => {
    for (const tree of trees) {
      const entry = attachmentObservers.get(tree);
      if (!entry || !entry.listeners.delete(update) || entry.listeners.size) continue;
      entry.observer.disconnect();
      attachmentObservers.delete(tree);
    }
  };
}

/**
 * Keep `bind` attached to whatever element `ref` holds after each commit. An
 * effect keyed on the ref object would never see the element behind it
 * replaced, and would leave the binding on a detached node. Re-binds only
 * when the element or `bind` itself changes, so a fresh wrapper around the same
 * element keeps its binding; `null` binds nothing.
 *
 * React attaches an enclosing element's ref after its children's layout effects, so
 * the ref is read again once the whole commit is attached.
 */
export function useElementBinding(
  ref: ElementInput,
  bind: ((el: Element) => () => void) | null,
  anchor?: RefObject<Element | null>,
): void {
  const bound = useRef<{
    el: Element;
    bind: (el: Element) => () => void;
    off: () => void;
  } | null>(null);
  const latest = useRef(ref);
  const stopWatching = useRef<(() => void) | undefined>(undefined);
  const rebind = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    latest.current = ref;
    stopWatching.current?.();
    stopWatching.current = undefined;
    const update = () => {
      const el = bind ? bindingElement(latest.current) : null;
      const input = latest.current;
      const watch =
        bind && input && 'current' in input && (!el || typeof ResizeObserver === 'undefined');
      if (watch) {
        stopWatching.current ??= watchAttachments(anchor?.current ?? el, update);
      } else {
        stopWatching.current?.();
        stopWatching.current = undefined;
      }
      const cur = bound.current;
      if (cur && cur.el === el && cur.bind === bind) return;
      cur?.off();
      bound.current = null;
      if (!el || !bind) return;

      const off = bind(el);
      const connection = {
        el,
        bind,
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
    rebind.current = update;
    update();
  });
  useEffect(() => rebind.current?.());
  useLayoutEffect(
    () => () => {
      rebind.current = null;
      stopWatching.current?.();
      stopWatching.current = undefined;
      bound.current?.off();
      bound.current = null;
    },
    [],
  );
}

/**
 * The element `input` holds, or null for a prop left out, null, or a ref with nothing
 * attached. Renders again when what is attached is no longer what the render read, so
 * everything a render derives from the element switches together.
 */
export function useAttachedElement(
  input: ElementInput | undefined,
  anchor: RefObject<Element | null>,
): Element | null {
  const el = bindingElement(input);
  const latest = useRef({ input, el });
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  useLayoutEffect(() => {
    latest.current = { input, el };
  });
  const watch = useCallback(() => {
    const check = () => {
      if (bindingElement(latest.current.input) !== latest.current.el) refresh();
    };
    check();
    return check;
  }, []);
  useElementBinding(input ?? null, watch, anchor);
  return el;
}

/**
 * Feed a container's view from its props: `fit` derives one from `frameRef`'s
 * measured size and the designed `viewport`, otherwise `view` is used as given,
 * and neither leaves the identity. `fit` wins when both are set.
 *
 * A layout effect, so the first paint is already at the fitted scale rather
 * than a frame at full size.
 */
export function useEffectiveFit(
  fit: FitMode | undefined,
  viewport: { w: number; h: number } | undefined,
): FitMode | undefined {
  const hasViewport = viewport !== undefined;
  useLayoutEffect(() => {
    if (fit && !hasViewport) trace('layout', `fit="${fit}" ignored: no designed viewport to fit`);
  }, [fit, hasViewport]);
  return hasViewport ? fit : undefined;
}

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
    if (observeFrame) return;
    setView(
      vx === undefined || vy === undefined || vs === undefined
        ? IDENTITY_VIEW
        : { x: vx, y: vy, scale: vs },
    );
  }, [setView, observeFrame, vx, vy, vs]);
}

/**
 * Report `scrollRef`'s offset to the container that laid these children out,
 * so a pane's visible position is what keyboard navigation compares.
 */
export function useScrollOffset(
  scrollRef: ElementInput | undefined,
  observeScroll: (el: Element) => () => void,
  setOrigin?: (x: number, y: number) => void,
  origin?: Pick<CSSProperties, 'marginLeft' | 'marginTop'>,
): void {
  const x = typeof origin?.marginLeft === 'number' ? origin.marginLeft : 0;
  const y = typeof origin?.marginTop === 'number' ? origin.marginTop : 0;
  useLayoutEffect(() => {
    setOrigin?.(x, y);
  }, [setOrigin, x, y]);
  useElementBinding(scrollRef ?? null, observeScroll);
}
