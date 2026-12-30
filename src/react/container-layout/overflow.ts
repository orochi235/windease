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
    (el: Element) => watchComputedStyle(el, () => readAxes(el)).stop,
    [readAxes],
  );
  useElementBinding(ref, enabled ? observeAxes : null);
  useLayoutEffect(() => {
    if (enabled && ref.current) readAxes(ref.current);
  });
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
): CSSProperties | undefined {
  const hasLogicalMargins = !fit && hasLogicalEdges(style);
  const axes = useBoxStyle(ref, hasLogicalMargins);
  const extent = scrollExtentStyle(
    layout,
    fit,
    hasLogicalMargins ? physicalMargins(style, axes) : style,
  );
  const [sheet, setSheet] = useState<{ left: boolean; top: boolean } | null>(null);
  const observeSheet = useCallback((el: Element) => {
    const read = () => {
      const next = stylesheetMargins(el as HTMLElement);
      setSheet((previous) =>
        previous?.left === next.left && previous.top === next.top ? previous : next,
      );
    };
    read();
    return watchComputedStyle(el, read, { ownStyle: false }).stop;
  }, []);
  const generates = extent?.marginLeft !== undefined || extent?.marginTop !== undefined;
  useElementBinding(ref, generates ? observeSheet : null);
  if (!extent || !generates) return extent;
  // As with an authored `style` margin, one from a stylesheet stands. Until CSS has
  // been read, before the first paint, neither side is taken.
  const { marginLeft, marginTop, ...size } = extent;
  return {
    ...size,
    ...(marginLeft !== undefined && sheet?.left === false ? { marginLeft } : {}),
    ...(marginTop !== undefined && sheet?.top === false ? { marginTop } : {}),
  };
}

/** Which leading sides of `el` a stylesheet gives a margin of its own. */
function stylesheetMargins(el: HTMLElement): { left: boolean; top: boolean } {
  const read = () => {
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    return {
      left: (Number.parseFloat(css?.marginLeft ?? '') || 0) !== 0,
      top: (Number.parseFloat(css?.marginTop ?? '') || 0) !== 0,
    };
  };
  const { style } = el;
  if (!style.marginLeft && !style.marginTop) return read();
  // An inline margin hides the stylesheet's. A transition would report, then animate, the swap.
  // Put back whole: the zoomed footprint knows its own declarations by their priority.
  const inline = style.cssText;
  style.setProperty('transition', 'none', 'important');
  style.marginLeft = '';
  style.marginTop = '';
  const margins = read();
  style.cssText = inline;
  style.setProperty('transition', 'none', 'important');
  read();
  style.cssText = inline;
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
      el.addEventListener('scroll', note, { passive: true });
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
        el.removeEventListener('scroll', note);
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
