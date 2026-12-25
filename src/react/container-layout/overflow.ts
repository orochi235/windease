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

/** Resolve authored logical margins to the physical sides that the layout owns. */
export function useOverflowExtent(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  ref: RefObject<Element | null>,
  fit?: FitMode,
  style?: CSSProperties,
): CSSProperties | undefined {
  const hasLogicalMargins =
    style?.marginInline !== undefined ||
    style?.marginInlineStart !== undefined ||
    style?.marginInlineEnd !== undefined ||
    style?.marginBlock !== undefined ||
    style?.marginBlockStart !== undefined ||
    style?.marginBlockEnd !== undefined;
  const [axes, setAxes] = useState<{ direction: string; writingMode: string } | null>(null);
  const readAxes = useCallback((el: Element) => {
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const direction = css?.direction || 'ltr';
    const writingMode = css?.writingMode || 'horizontal-tb';
    setAxes((previous) =>
      previous?.direction === direction && previous.writingMode === writingMode
        ? previous
        : { direction, writingMode },
    );
  }, []);
  const observeAxes = useCallback(
    (el: Element) => watchComputedStyle(el, () => readAxes(el)).stop,
    [readAxes],
  );
  useElementBinding(ref, hasLogicalMargins ? observeAxes : null);
  useLayoutEffect(() => {
    if (hasLogicalMargins && ref.current) readAxes(ref.current);
  });
  if (!hasLogicalMargins) return scrollExtentStyle(layout, fit, style);

  // Until CSS has resolved inherited values, leave both possible origin
  // margins alone instead of scrolling against a guessed writing direction.
  if (!axes) return scrollExtentStyle(layout, fit, { margin: 0 });
  const writing = axes.writingMode;
  const rtl = axes.direction === 'rtl';
  const vertical = /^(vertical|sideways)-/.test(writing);
  const inlineStartsNear = rtl === (writing === 'sideways-lr');
  const inlineNear =
    style?.marginInline !== undefined ||
    (inlineStartsNear ? style?.marginInlineStart : style?.marginInlineEnd) !== undefined;
  const blockNear =
    style?.marginBlock !== undefined ||
    (!vertical || writing.endsWith('-lr') ? style?.marginBlockStart : style?.marginBlockEnd) !==
      undefined;
  return scrollExtentStyle(layout, fit, {
    margin: style?.margin,
    marginLeft: (vertical ? blockNear : inlineNear) ? 0 : style?.marginLeft,
    marginTop: (vertical ? inlineNear : blockNear) ? 0 : style?.marginTop,
  });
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
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const writingMode = css?.writingMode ?? '';
    const vertical = /^(vertical|sideways)-/.test(writingMode);
    const rtl = css?.direction === 'rtl';
    const reverseX = vertical ? writingMode.endsWith('-rl') : rtl;
    const reverseY = vertical && rtl !== (writingMode === 'sideways-lr');
    const nextLeft = compensatedScroll(
      el.scrollLeft,
      k?.left,
      rangeX,
      previous?.rangeX ?? Math.max(0, rangeX - left),
      dx,
      reverseX,
    );
    const nextTop = compensatedScroll(
      el.scrollTop,
      k?.top,
      rangeY,
      previous?.rangeY ?? Math.max(0, rangeY - top),
      dy,
      reverseY,
    );
    // The layout margin already changed in this frame, even on a smooth
    // scroller. Keep both axes in sync with a single immediate correction.
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: nextLeft, top: nextTop, behavior: 'instant' });
    } else {
      if (nextLeft !== el.scrollLeft) el.scrollLeft = nextLeft;
      if (nextTop !== el.scrollTop) el.scrollTop = nextTop;
    }
    const offset = { left: el.scrollLeft, top: el.scrollTop };
    known.current.set(el, offset);
    trace(
      'container',
      `overflow origin: margin Δ(${dx}, ${dy}) → scroll (${offset.left}, ${offset.top})`,
    );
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
        known.current.delete(el);
      };
    },
    [compensate],
  );
  useElementBinding(scrollRef ?? null, trackScroll);
  useLayoutEffect(() => {
    const el = bindingElement(scrollRef);
    if (el) compensate(el);
  });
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
