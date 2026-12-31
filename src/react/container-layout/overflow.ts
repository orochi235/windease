import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type FitMode, trace } from '../../index.js';
import { bindingElement, type ElementInput } from '../../view-dom.js';
import { canTransition } from '../css-transitions.js';
import { scopedSheet } from '../scoped-sheet.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import type { ContainerLayout } from './layout.js';
import {
  hasLogicalEdges,
  physicalEdges,
  resolvesSelfAlignment,
  type WritingAxes,
} from './logical.js';
import { leadingOverflow, useOverflowProjection } from './overflow-projection.js';
import { splitFrameStyles } from './styles.js';

/**
 * The box size a layout needs to hold content that exceeds its viewport, for
 * `overflowMode: 'scroll'`. Undefined when nothing overflows, so the common
 * case adds no style at all.
 *
 * The consumer puts `overflow: auto` on a wrapper around this box; without the
 * grown extent there is nothing for that wrapper to scroll. Content at negative
 * coordinates (`overflow.left` / `top`) gets a margin before the box, since a
 * scroller cannot reach anything left of or above its own origin.
 */
export function scrollExtentStyle(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  fit?: FitMode,
  style?: Pick<CSSProperties, 'margin' | 'marginLeft' | 'marginTop'>,
  projected?: { left: number; top: number },
): CSSProperties | undefined {
  // A fitted container scales its designed viewport into the frame it
  // measures, so growing the box to the overflow extent moves what the scale
  // is computed against and the content resizes whenever a child leaves the
  // box. Fitting and scrolling are alternatives: `fit` wins where both are on.
  if (fit) return undefined;
  const { overflow, viewport } = layout;
  if (!overflow || !viewport) return undefined;
  const out: CSSProperties = {};
  if (overflow.w > 0) out.width = viewport.w + overflow.w;
  if (overflow.h > 0) out.height = viewport.h + overflow.h;
  const left = projected?.left ?? (overflow.left ?? 0) * layout.view.scale;
  const top = projected?.top ?? (overflow.top ?? 0) * layout.view.scale;
  if (left > 0 && style?.margin === undefined && style?.marginLeft === undefined)
    out.marginLeft = left;
  if (top > 0 && style?.margin === undefined && style?.marginTop === undefined) out.marginTop = top;
  return out;
}

interface BoxStyle extends WritingAxes {
  hidden: boolean;
  parent: WritingAxes | null;
}

/** The CSS values the frame needs from its box. */
function useBoxStyle(
  ref: RefObject<Element | null>,
  enabled: boolean,
  readParent = false,
): BoxStyle | null {
  const [axes, setAxes] = useState<BoxStyle | null>(null);
  const readAxes = useCallback(
    (el: Element) => {
      const win = el.ownerDocument.defaultView;
      const css = win?.getComputedStyle(el);
      const direction = css?.direction || 'ltr';
      const writingMode = css?.writingMode || 'horizontal-tb';
      const hidden = css?.display === 'none';
      const parentElement = readParent && el.parentElement?.parentElement;
      const parentCss = parentElement ? win?.getComputedStyle(parentElement) : undefined;
      const parent = parentElement
        ? {
            direction: parentCss?.direction || 'ltr',
            writingMode: parentCss?.writingMode || 'horizontal-tb',
          }
        : null;
      setAxes((previous) =>
        previous?.direction === direction &&
        previous.writingMode === writingMode &&
        previous.hidden === hidden &&
        previous.parent?.direction === parent?.direction &&
        previous.parent?.writingMode === parent?.writingMode
          ? previous
          : { direction, writingMode, hidden, parent },
      );
    },
    [readParent],
  );
  const observeAxes = useCallback(
    (el: Element) => {
      readAxes(el);
      return watchComputedStyle(el, () => readAxes(el)).stop;
    },
    [readAxes],
  );
  useElementBinding(ref, enabled ? observeAxes : null);
  return axes;
}

/**
 * A fitted container's authored style, divided between its frame and its box. Logical
 * edges go to the frame as physical ones, resolved in the box's own writing direction:
 * a class that sets it is on the box, and the frame above cannot see it.
 */
export function useFittedStyle(
  ref: RefObject<Element | null>,
  fitted: boolean,
  style: CSSProperties | undefined,
): (ReturnType<typeof splitFrameStyles> & { hidden: boolean }) | undefined {
  const box = useBoxStyle(ref, fitted, fitted && resolvesSelfAlignment(style));
  return fitted
    ? { ...splitFrameStyles(style, box, box?.parent), hidden: box?.hidden ?? false }
    : undefined;
}

// Match the baseline CSS specificity so authored classes win in every tree.
const retainOverflowStyles = scopedSheet(`
  div:where([data-windease-overflow-left]) { margin-left: var(--windease-overflow-left); }
  div:where([data-windease-overflow-top]) { margin-top: var(--windease-overflow-top); }
`);

/**
 * {@link scrollExtentStyle}, less a leading margin the consumer declares: as a logical
 * margin in `style`, resolved to its physical side, or in a stylesheet.
 */
export function useOverflowExtent(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  ref: RefObject<Element | null>,
  fit?: FitMode,
  style?: CSSProperties,
  enabled = true,
  scroller: Element | null = null,
): { css: CSSProperties | undefined; origin: CSSProperties | undefined } {
  const hasLogicalMargins = enabled && !fit && hasLogicalEdges(style);
  const axes = useBoxStyle(ref, hasLogicalMargins);
  const { overflow, viewport, view } = layout;
  const projection = useOverflowProjection(
    ref,
    scroller,
    enabled &&
      !fit &&
      !!viewport &&
      !!(overflow?.w || overflow?.h || overflow?.left || overflow?.top),
    style,
    view,
  );
  const projected =
    overflow && viewport && projection
      ? leadingOverflow(overflow, viewport, projection.transform)
      : undefined;
  const extent = enabled
    ? scrollExtentStyle(
        layout,
        fit,
        hasLogicalMargins ? physicalMargins(style, axes) : style,
        projected,
      )
    : undefined;
  const left = typeof extent?.marginLeft === 'number' ? extent.marginLeft : undefined;
  const top = typeof extent?.marginTop === 'number' ? extent.marginTop : undefined;
  const leading = left !== undefined || top !== undefined;
  const wanted = useRef({ left, top });
  const refresh = useRef<((checkStyle: boolean, left?: number, top?: number) => void) | null>(null);
  const [margin, setMargin] = useState({ left: false, top: false });
  useLayoutEffect(() => {
    wanted.current = { left, top };
  }, [left, top]);
  const observe = useCallback((element: Element) => {
    const el = element as HTMLElement;
    const computed = () => el.ownerDocument.defaultView?.getComputedStyle(el);
    let sheet = retainOverflowStyles(el);
    let transitions: string | undefined;
    let hadLeft = false;
    let hadTop = false;
    const read = (checkStyle: boolean, left = wanted.current.left, top = wanted.current.top) => {
      if (checkStyle && sheet.root !== el.getRootNode()) {
        sheet.release();
        sheet = retainOverflowStyles(el);
      }
      const hasLeft = left !== undefined;
      const hasTop = top !== undefined;
      checkStyle ||= hasLeft !== hadLeft || hasTop !== hadTop;
      let hold = transitions;
      if (checkStyle) {
        const css = computed();
        transitions = marginTransitions(css, hasLeft, hasTop);
        // A generated side also moves when it goes away.
        hold =
          (hadLeft && !hasLeft) || (hadTop && !hasTop)
            ? marginTransitions(css, hadLeft || hasLeft, hadTop || hasTop)
            : transitions;
      }
      hadLeft = hasLeft;
      hadTop = hasTop;
      const write = () => {
        setLeadingMargin(el, 'left', left);
        setLeadingMargin(el, 'top', top);
      };
      if (!checkStyle && !hold) {
        write();
        return;
      }
      const update = () => {
        write();
        if (!checkStyle) return;
        const css = computed();
        const next = {
          left: generatedMarginWins(el, computed, css?.marginLeft, 'left', left),
          top: generatedMarginWins(el, computed, css?.marginTop, 'top', top),
        };
        setMargin((previous) =>
          previous.left === next.left && previous.top === next.top ? previous : next,
        );
      };
      if (hold) holdTransitions(el, hold, computed, update);
      else update();
    };
    refresh.current = read;
    read(true);
    const watch = watchComputedStyle(el, () => read(true), { ownStyle: false });
    return () => {
      refresh.current = null;
      watch.stop();
      const clear = () => {
        setLeadingMargin(el, 'left', undefined);
        setLeadingMargin(el, 'top', undefined);
      };
      if (transitions) holdTransitions(el, transitions, computed, clear);
      else clear();
      sheet.release();
    };
  }, []);
  useElementBinding(ref, leading ? observe : null);
  useLayoutEffect(() => {
    if (leading) refresh.current?.(false, left, top);
  }, [left, top, leading]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: React owns these inline transition declarations.
  useLayoutEffect(() => {
    refresh.current?.(true);
  }, [
    style?.transition,
    style?.transitionProperty,
    style?.transitionDuration,
    style?.transitionDelay,
  ]);

  if (!extent || !leading) return { css: extent, origin: undefined };
  const { marginLeft, marginTop, ...size } = extent;
  const zoom = projection?.zoom ?? 1;
  const origin = {
    ...(margin.left && marginLeft !== undefined ? { marginLeft: left! * zoom } : {}),
    ...(margin.top && marginTop !== undefined ? { marginTop: top! * zoom } : {}),
  };
  return { css: size, origin };
}

function setLeadingMargin(el: HTMLElement, side: 'left' | 'top', value: number | undefined): void {
  const attr = `data-windease-overflow-${side}`;
  const property = `--windease-overflow-${side}`;
  if (value === undefined) {
    el.removeAttribute(attr);
    el.style.removeProperty(property);
  } else {
    if (!el.hasAttribute(attr)) el.setAttribute(attr, '');
    const length = `${value}px`;
    if (el.style.getPropertyValue(property) !== length) el.style.setProperty(property, length);
  }
}

/**
 * Ask which declaration wins by changing just the generated value. The probe only
 * widens the margin: WebKit lays out to answer, and a narrower one would shrink the
 * scroll range and clamp the scroll that holds the origin still.
 */
function generatedMarginWins(
  el: HTMLElement,
  computed: () => CSSStyleDeclaration | undefined,
  current: string | undefined,
  side: 'left' | 'top',
  generated: number | undefined,
): boolean {
  if (generated === undefined) return false;
  const margin = side === 'left' ? 'marginLeft' : 'marginTop';
  // DOM adapters without CSS substitution expose the winning declaration itself.
  if (current === `var(--windease-overflow-${side})`) return true;
  const wider = Math.ceil(generated) + 1;
  const probe = current === `${wider}px` ? wider + 1 : wider;
  setLeadingMargin(el, side, probe);
  const follows = Number.parseFloat(computed()?.[margin] ?? '') === probe;
  setLeadingMargin(el, side, generated);
  return follows;
}

function marginTransitions(
  css: CSSStyleDeclaration | undefined,
  left: boolean,
  top: boolean,
): string | undefined {
  if (!css?.transition) return undefined;
  if (
    !canTransition(
      css,
      (property) =>
        property === 'all' ||
        property === 'margin' ||
        (left && property === 'margin-left') ||
        (top && property === 'margin-top') ||
        property.startsWith('margin-inline') ||
        property.startsWith('margin-block'),
    )
  )
    return undefined;
  return `${css.transition}${left ? ', margin-left 0s' : ''}${top ? ', margin-top 0s' : ''}`;
}

function holdTransitions(
  el: HTMLElement,
  transition: string,
  computed: () => CSSStyleDeclaration | undefined,
  update: () => void,
): void {
  const { style } = el;
  const inline = style.cssText;
  style.setProperty('transition', transition, 'important');
  // Commit the margin while its transition is held, before restoring the
  // author's transition list. Keep any margin variables written by update.
  update();
  void computed()?.marginLeft;
  const left = style.getPropertyValue('--windease-overflow-left');
  const top = style.getPropertyValue('--windease-overflow-top');
  style.cssText = inline;
  for (const [property, value] of [
    ['--windease-overflow-left', left],
    ['--windease-overflow-top', top],
  ] as const) {
    if (value) style.setProperty(property, value);
    else style.removeProperty(property);
  }
}

/** The physical margins `style`'s logical ones land on. */
function physicalMargins(
  style: CSSProperties | undefined,
  axes: WritingAxes | null,
): Pick<CSSProperties, 'margin' | 'marginLeft' | 'marginTop'> {
  // Until CSS has resolved inherited values, leave both possible origin
  // margins alone instead of scrolling against a guessed writing direction.
  return axes && style ? physicalEdges(style, axes) : { margin: 0 };
}

const originScrolls = new WeakMap<Element, { surface: WeakRef<Element>; x: number; y: number }>();

/** A preview must ignore the scroll correction generated by the surface it lays out. */
export function wasOriginScroll(surface: Element, scroller: Node): boolean {
  const el =
    scroller.nodeType === 9 ? (scroller as Document).scrollingElement : (scroller as Element);
  if (!el) return false;
  const origin = originScrolls.get(el);
  if (!origin) return false;
  if (origin.x !== el.scrollLeft || origin.y !== el.scrollTop) {
    originScrolls.delete(el);
    return false;
  }
  return origin.surface.deref() === surface;
}

/**
 * Hold the container's origin still on screen while its box's left / top margin
 * changes, by scrolling `scrollRef` by the same amount. Without it, dragging a
 * window past the left edge would push every other window right. Starts from no
 * margin, so a layout that opens with one scrolls to its origin.
 *
 * Only the layout-generated margin is compensated. An explicit consumer
 * margin supersedes it and stays visible.
 */
export function useOverflowOrigin(
  scrollRef: ElementInput | undefined,
  extent: Pick<CSSProperties, 'marginLeft' | 'marginTop'> | undefined,
  style?: Pick<CSSProperties, 'margin' | 'marginLeft' | 'marginTop'>,
  surface?: RefObject<Element | null>,
): void {
  const left =
    style?.margin === undefined &&
    style?.marginLeft === undefined &&
    typeof extent?.marginLeft === 'number'
      ? extent.marginLeft
      : 0;
  const top =
    style?.margin === undefined &&
    style?.marginTop === undefined &&
    typeof extent?.marginTop === 'number'
      ? extent.marginTop
      : 0;
  const applied = useRef(
    new WeakMap<
      Element,
      {
        left: number;
        top: number;
        rangeX: number;
        rangeY: number;
        movedX: number;
        movedY: number;
        reversedX: boolean;
        reversedY: boolean;
      }
    >(),
  );
  // Where the browser last left the scroll. A shrinking margin shrinks the
  // extent, and the browser clamps a scroll at the far end before this hook can
  // read it, so the read alone would compensate twice.
  const known = useRef(new WeakMap<Element, { left: number; top: number }>());

  /**
   * Record where the scroll and its range stand. The range can shrink a frame before
   * the margin does, as when a zoom comes off, and the browser cuts the scroll short to
   * fit. The offset and range from before the cut stay until the margin follows, the
   * scroll leaves the far end, or the range grows back.
   */
  const note = useCallback((el: Element) => {
    const offset = { left: el.scrollLeft, top: el.scrollTop };
    const previous = applied.current.get(el);
    const k = known.current.get(el);
    if (previous) {
      const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
      const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
      const fromX = unclamped(offset.left, k?.left, rangeX, previous.rangeX, previous.reversedX);
      const fromY = unclamped(offset.top, k?.top, rangeY, previous.rangeY, previous.reversedY);
      if (previous.left === 0 || fromX === offset.left) previous.rangeX = rangeX;
      else offset.left = fromX;
      if (previous.top === 0 || fromY === offset.top) previous.rangeY = rangeY;
      else offset.top = fromY;
    }
    known.current.set(el, offset);
  }, []);

  const margins = useRef({ left, top });
  useLayoutEffect(() => {
    margins.current = { left, top };
  }, [left, top]);

  const compensate = useCallback(
    (el: Element) => {
      const { left, top } = margins.current;
      const previous = applied.current.get(el);
      const dx = left - (previous?.left ?? 0);
      const dy = top - (previous?.top ?? 0);
      const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
      const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
      if (previous && dx === 0 && dy === 0) {
        note(el);
        return;
      }
      const k = known.current.get(el);
      const reversed = reversedAxes(el);
      const priorX = previous?.rangeX ?? Math.max(0, rangeX - left);
      const priorY = previous?.rangeY ?? Math.max(0, rangeY - top);
      const fromX = unclamped(el.scrollLeft, k?.left, rangeX, priorX, reversed.x);
      const fromY = unclamped(el.scrollTop, k?.top, rangeY, priorY, reversed.y);
      if (dx !== 0 || dy !== 0) {
        const beforeX = el.scrollLeft;
        const beforeY = el.scrollTop;
        scrollAtOnce(
          el,
          compensatedScroll(el.scrollLeft, fromX, rangeX, priorX, dx, reversed.x),
          compensatedScroll(el.scrollTop, fromY, rangeY, priorY, dy, reversed.y),
        );
        const owner = surface?.current;
        if (owner && (el.scrollLeft !== beforeX || el.scrollTop !== beforeY)) {
          originScrolls.set(el, { surface: new WeakRef(owner), x: el.scrollLeft, y: el.scrollTop });
        }
      }
      const offset = { left: el.scrollLeft, top: el.scrollTop };
      applied.current.set(el, {
        left,
        top,
        rangeX,
        rangeY,
        movedX: (previous?.movedX ?? 0) + offset.left - fromX,
        movedY: (previous?.movedY ?? 0) + offset.top - fromY,
        reversedX: reversed.x,
        reversedY: reversed.y,
      });
      known.current.set(el, offset);
      trace(
        'container',
        `overflow origin: margin Δ(${dx}, ${dy}) → scroll (${offset.left}, ${offset.top})`,
      );
    },
    [note, surface],
  );

  /** Give back what the margin added to the scroll, for content that outlives the margin's box. */
  const release = useCallback((el: Element) => {
    const previous = applied.current.get(el);
    const k = known.current.get(el);
    applied.current.delete(el);
    known.current.delete(el);
    if (!previous || (previous.movedX === 0 && previous.movedY === 0)) return;
    const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
    const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
    const left = previous.movedX
      ? unclamped(el.scrollLeft, k?.left, rangeX, previous.rangeX, previous.reversedX) -
        previous.movedX
      : el.scrollLeft;
    const top = previous.movedY
      ? unclamped(el.scrollTop, k?.top, rangeY, previous.rangeY, previous.reversedY) -
        previous.movedY
      : el.scrollTop;
    scrollAtOnce(el, left, top);
    trace('container', `overflow origin: released → scroll (${el.scrollLeft}, ${el.scrollTop})`);
  }, []);

  const trackScroll = useCallback(
    (el: Element) => {
      const onChange = () => note(el);
      known.current.set(el, { left: el.scrollLeft, top: el.scrollTop });
      compensate(el);
      const doc = el.ownerDocument;
      const scrollTarget = doc.scrollingElement === el ? doc : el;
      scrollTarget.addEventListener('scroll', onChange, { passive: true });
      // A resource can grow overflow without changing the scroller's own size.
      el.addEventListener('load', onChange, true);
      const view = el.ownerDocument.defaultView;
      const Observer = view?.ResizeObserver;
      const observer = Observer && new Observer(onChange);
      observer?.observe(el);
      const children = new Set<Element>();
      const observeChildren = () => {
        const current = new Set(el.children);
        for (const child of children) if (!current.has(child)) observer?.unobserve(child);
        for (const child of current) if (!children.has(child)) observer?.observe(child);
        children.clear();
        for (const child of current) children.add(child);
      };
      observeChildren();
      const Mutation = view?.MutationObserver;
      const changes =
        Mutation &&
        new Mutation(() => {
          observeChildren();
          onChange();
        });
      changes?.observe(el, { childList: true, subtree: true });
      return () => {
        observer?.disconnect();
        changes?.disconnect();
        scrollTarget.removeEventListener('scroll', onChange);
        el.removeEventListener('load', onChange, true);
        release(el);
      };
    },
    [compensate, note, release],
  );
  useElementBinding(scrollRef ?? null, trackScroll);
  useLayoutEffect(() => {
    const el = bindingElement(scrollRef);
    if (el) compensate(el);
  });
}

/** The layout margin already changed in this frame, even on a smooth
 *  scroller. Keep both axes in sync with a single immediate correction. */
function scrollAtOnce(el: Element, left: number, top: number): void {
  if (typeof el.scrollTo === 'function') {
    el.scrollTo({ left, top, behavior: 'instant' });
  } else {
    if (left !== el.scrollLeft) el.scrollLeft = left;
    if (top !== el.scrollTop) el.scrollTop = top;
  }
}

/** The physical axes `el` scrolls backwards on, from 0 to a negative offset: where its
 *  content starts at the right or bottom edge. */
function reversedAxes(el: Element): { x: boolean; y: boolean } {
  const css = el.ownerDocument.defaultView?.getComputedStyle(el);
  const writingMode = css?.writingMode ?? '';
  const vertical = /^(vertical|sideways)-/.test(writingMode);
  // A flex container's content starts at its main-start edge.
  const flex = css?.display === 'flex' || css?.display === 'inline-flex' ? css.flexDirection : '';
  const inline =
    ((css?.direction === 'rtl') !== (writingMode === 'sideways-lr')) !== (flex === 'row-reverse');
  const block = writingMode.endsWith('-rl') !== (flex === 'column-reverse');
  return vertical ? { x: block, y: inline } : { x: inline, y: block };
}

function compensatedScroll(
  now: number,
  from: number,
  range: number,
  priorRange: number,
  delta: number,
  reversed: boolean,
): number {
  if (!reversed) return delta === 0 ? now : from + delta;
  // With the same range, a right- or bottom-anchored box stays put.
  return range === priorRange ? now : from + priorRange + delta - range;
}

/** Recover the prior offset when a smaller range clamped it to the far end. */
function unclamped(
  now: number,
  was: number | undefined,
  max: number,
  priorMax: number,
  reversed: boolean,
): number {
  const sign = reversed ? -1 : 1;
  if (priorMax <= max || was === undefined || sign * now >= sign * was) return now;
  return sign * now >= max - 1 ? was : now;
}
