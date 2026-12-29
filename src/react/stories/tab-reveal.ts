import { type RefObject, useLayoutEffect } from 'react';

interface RevealOptions {
  axis?: 'x' | 'y';
  zoom?: string;
  tabBox?: string;
  pinned?: string;
}

/** Reveal selection within this scrollport on selection, mount, resize, or zoom changes. */
export function useRevealSelectedTab(
  ref: RefObject<HTMLElement | null>,
  selected: string | undefined,
  { axis = 'x', zoom, tabBox, pinned }: RevealOptions = {},
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: selection and zoom change the rendered tabs.
  useLayoutEffect(() => {
    const strip = ref.current;
    if (!strip || selected === undefined) return;
    const reveal = () => {
      const tab = strip.querySelector('[role="tab"][aria-selected="true"]');
      if (!tab || (pinned && tab.closest(pinned))) return;
      const frame = strip.getBoundingClientRect();
      const box = (tabBox ? (tab.closest(tabBox) ?? tab) : tab).getBoundingClientRect();
      const style = getComputedStyle(strip);
      const horizontal = axis === 'x';
      const size = horizontal ? strip.offsetWidth : strip.offsetHeight;
      if (!size) return;
      const scale = (horizontal ? frame.width : frame.height) / size;
      if (!scale) return;
      const start =
        (horizontal ? frame.left : frame.top) +
        scale * (horizontal ? strip.clientLeft : strip.clientTop);
      const paddingStart =
        Number.parseFloat(horizontal ? style.scrollPaddingLeft : style.scrollPaddingTop) || 0;
      const paddingEnd =
        Number.parseFloat(horizontal ? style.scrollPaddingRight : style.scrollPaddingBottom) || 0;
      const before = (horizontal ? box.left : box.top) - start - paddingStart * scale;
      const after =
        (horizontal ? box.right : box.bottom) -
        start -
        scale * ((horizontal ? strip.clientWidth : strip.clientHeight) - paddingEnd);
      const delta = before < 0 ? before : Math.max(after, 0);
      if (horizontal) strip.scrollLeft += delta / scale;
      else strip.scrollTop += delta / scale;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [ref, selected, axis, zoom, tabBox, pinned]);
}
