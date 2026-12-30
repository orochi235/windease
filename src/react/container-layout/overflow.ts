import {
  type CSSProperties,
  type RefObject,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type FitMode, trace } from '../../index.js';
import { bindingElement, type ElementInput } from '../../view-dom.js';
import { listItems } from '../css-length.js';
import { watchComputedStyle } from '../stylesheet-watch.js';
import { useElementBinding } from './binding.js';
import type { ContainerLayout } from './layout.js';
import { hasLogicalEdges, physicalEdges, type WritingAxes } from './logical.js';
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
  if (overflow.left && style?.margin === undefined && style?.marginLeft === undefined)
    out.marginLeft = overflow.left * layout.view.scale;
  if (overflow.top && style?.margin === undefined && style?.marginTop === undefined)
    out.marginTop = overflow.top * layout.view.scale;
  return out;
}

interface BoxStyle extends WritingAxes {
  hidden: boolean;
}

/** The CSS values the frame needs from its box. */
function useBoxStyle(ref: RefObject<Element | null>, enabled: boolean): BoxStyle | null {
  const [axes, setAxes] = useState<BoxStyle | null>(null);
  const readAxes = useCallback((el: Element) => {
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const direction = css?.direction || 'ltr';
    const writingMode = css?.writingMode || 'horizontal-tb';
    const hidden = css?.display === 'none';
    setAxes((previous) =>
      previous?.direction === direction &&
      previous.writingMode === writingMode &&
      previous.hidden === hidden
        ? previous
        : { direction, writingMode, hidden },
    );
  }, []);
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
  const box = useBoxStyle(ref, fitted);
  return fitted ? { ...splitFrameStyles(style, box), hidden: box?.hidden ?? false } : undefined;
}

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
): { css: CSSProperties | undefined; origin: CSSProperties | undefined } {
  const hasLogicalMargins = enabled && !fit && hasLogicalEdges(style);
  const axes = useBoxStyle(ref, hasLogicalMargins);
  const extent = enabled
    ? scrollExtentStyle(layout, fit, hasLogicalMargins ? physicalMargins(style, axes) : style)
    : undefined;
  const left = typeof extent?.marginLeft === 'number' ? extent.marginLeft : undefined;
  const top = typeof extent?.marginTop === 'number' ? extent.marginTop : undefined;
  const leading = left !== undefined || top !== undefined;
  const wanted = useRef({ left, top });
  const token = useId();
  const refresh = useRef<((checkFallback: boolean, left?: number, top?: number) => void) | null>(
    null,
  );
  const [margin, setMargin] = useState({ cascade: false, left: false, top: false });
  useLayoutEffect(() => {
    wanted.current = { left, top };
  }, [left, top]);
  const observe = useCallback(
    (element: Element) => {
      const el = element as HTMLElement;
      let cascade = false;
      const read = (
        checkFallback: boolean,
        left = wanted.current.left,
        top = wanted.current.top,
      ) => {
        if (!cascade && !checkFallback) return;
        setLeadingMargin(el, 'left', left);
        setLeadingMargin(el, 'top', top);
        // A shadow descendant can inherit its ancestor's sentinel. Match our own token.
        el.style.setProperty('--windease-overflow-token', token);
        const css = el.ownerDocument.defaultView?.getComputedStyle(el);
        cascade = css?.getPropertyValue('--windease-overflow-rule').trim() === token;
        const next = cascade
          ? {
              cascade,
              left: marginMatches(css?.marginLeft, left),
              top: marginMatches(css?.marginTop, top),
            }
          : { cascade, ...fallbackMargins(el, css) };
        if (!cascade) {
          el.style.removeProperty('--windease-overflow-token');
          setLeadingMargin(el, 'left', undefined);
          setLeadingMargin(el, 'top', undefined);
        }
        setMargin((previous) =>
          previous.cascade === next.cascade &&
          previous.left === next.left &&
          previous.top === next.top
            ? previous
            : next,
        );
      };
      refresh.current = read;
      read(true);
      const watch = watchComputedStyle(el, () => read(true), { ownStyle: false });
      return () => {
        refresh.current = null;
        watch.stop();
        el.style.removeProperty('--windease-overflow-token');
        setLeadingMargin(el, 'left', undefined);
        setLeadingMargin(el, 'top', undefined);
      };
    },
    [token],
  );
  useElementBinding(ref, leading ? observe : null);
  useLayoutEffect(() => {
    if (leading && margin.cascade) refresh.current?.(false, left, top);
  }, [left, top, leading, margin.cascade]);

  if (!extent || !leading) return { css: extent, origin: undefined };
  const { marginLeft, marginTop, ...size } = extent;
  const origin = {
    ...(margin.left && left !== undefined ? { marginLeft } : {}),
    ...(margin.top && top !== undefined ? { marginTop } : {}),
  };
  return { css: margin.cascade ? size : { ...size, ...origin }, origin };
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

function marginMatches(computed: string | undefined, generated: number | undefined): boolean {
  return generated !== undefined && Math.abs(Number.parseFloat(computed ?? '') - generated) < 0.001;
}

/** In a tree with no baseline stylesheet, preserve a nonzero authored margin
 * via the inline fallback. Only margin transitions need to be held for the read. */
function fallbackMargins(
  el: HTMLElement,
  css: CSSStyleDeclaration | undefined,
): { left: boolean; top: boolean } {
  const available = (css: CSSStyleDeclaration | undefined) => ({
    left: !(Number.parseFloat(css?.marginLeft ?? '') || 0),
    top: !(Number.parseFloat(css?.marginTop ?? '') || 0),
  });
  const { style } = el;
  if (!style.marginLeft && !style.marginTop) return available(css);
  const read = () => el.ownerDocument.defaultView?.getComputedStyle(el);
  const inline = style.cssText;
  const transition = css?.transition;
  const held =
    transition && listItems(css.transitionDuration).some((time) => Number.parseFloat(time) > 0)
      ? `${transition}, margin-left 0s, margin-top 0s`
      : undefined;
  if (held) style.setProperty('transition', held, 'important');
  style.marginLeft = '';
  style.marginTop = '';
  const margins = available(read());
  style.cssText = inline;
  if (held) {
    style.setProperty('transition', held, 'important');
    read();
    style.cssText = inline;
  }
  return margins;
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
      }
    >(),
  );
  // Where the browser last left the scroll. A shrinking margin shrinks the
  // extent, and the browser clamps a scroll at the far end before this hook can
  // read it, so the read alone would compensate twice.
  const known = useRef(new WeakMap<Element, { left: number; top: number }>());

  const margins = useRef({ left, top });
  useLayoutEffect(() => {
    margins.current = { left, top };
  }, [left, top]);

  const compensate = useCallback((el: Element) => {
    const { left, top } = margins.current;
    const previous = applied.current.get(el);
    const dx = left - (previous?.left ?? 0);
    const dy = top - (previous?.top ?? 0);
    const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
    const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
    applied.current.set(el, { left, top, rangeX, rangeY });
    if (dx === 0 && dy === 0) return;
    const k = known.current.get(el);
    const reversed = reversedAxes(el);
    const nextLeft = compensatedScroll(
      el.scrollLeft,
      k?.left,
      rangeX,
      previous?.rangeX ?? Math.max(0, rangeX - left),
      dx,
      reversed.x,
    );
    const nextTop = compensatedScroll(
      el.scrollTop,
      k?.top,
      rangeY,
      previous?.rangeY ?? Math.max(0, rangeY - top),
      dy,
      reversed.y,
    );
    scrollAtOnce(el, nextLeft, nextTop);
    const offset = { left: el.scrollLeft, top: el.scrollTop };
    known.current.set(el, offset);
    trace(
      'container',
      `overflow origin: margin Δ(${dx}, ${dy}) → scroll (${offset.left}, ${offset.top})`,
    );
  }, []);

  /** Give back what the margin added to the scroll, for content that outlives the margin's box. */
  const release = useCallback((el: Element) => {
    const previous = applied.current.get(el);
    const k = known.current.get(el);
    applied.current.delete(el);
    known.current.delete(el);
    if (!previous || (previous.left === 0 && previous.top === 0)) return;
    // The far end stays put on a reversed axis, so only a forward one was ever moved.
    const reversed = reversedAxes(el);
    const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
    const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
    const left = reversed.x
      ? el.scrollLeft
      : unclamped(el.scrollLeft, k?.left, rangeX, previous.rangeX) - previous.left;
    const top = reversed.y
      ? el.scrollTop
      : unclamped(el.scrollTop, k?.top, rangeY, previous.rangeY) - previous.top;
    scrollAtOnce(el, left, top);
    trace('container', `overflow origin: released → scroll (${el.scrollLeft}, ${el.scrollTop})`);
  }, []);

  const trackScroll = useCallback(
    (el: Element) => {
      const note = () => {
        known.current.set(el, { left: el.scrollLeft, top: el.scrollTop });
        const previous = applied.current.get(el);
        if (previous) {
          previous.rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
          previous.rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
        }
      };
      known.current.set(el, { left: el.scrollLeft, top: el.scrollTop });
      compensate(el);
      const doc = el.ownerDocument;
      const scrollTarget = doc.scrollingElement === el ? doc : el;
      scrollTarget.addEventListener('scroll', note, { passive: true });
      // A resource can grow overflow without changing the scroller's own size.
      el.addEventListener('load', note, true);
      const view = el.ownerDocument.defaultView;
      const Observer = view?.ResizeObserver;
      const observer = Observer && new Observer(note);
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
          note();
        });
      changes?.observe(el, { childList: true, subtree: true });
      return () => {
        observer?.disconnect();
        changes?.disconnect();
        scrollTarget.removeEventListener('scroll', note);
        el.removeEventListener('load', note, true);
        release(el);
      };
    },
    [compensate, release],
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
  was: number | undefined,
  range: number,
  priorRange: number,
  delta: number,
  reversed: boolean,
): number {
  if (delta === 0 && (!reversed || range === priorRange)) return now;
  if (!reversed) return unclamped(now, was, range, priorRange) + delta;
  // The leading edge is at the far end of a reversed axis. Adjust from the
  // physical left/top edge and then return to the browser's negative range.
  const from = unclamped(-now, was === undefined ? undefined : -was, range, priorRange);
  return priorRange - from + delta - range;
}

/** Recover the prior offset when a smaller range clamped it to the far end. */
function unclamped(now: number, was: number | undefined, max: number, priorMax: number): number {
  if (priorMax <= max || was === undefined || now >= was) return now;
  return now >= max - 1 ? was : now;
}
