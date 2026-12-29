import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ShowAndFallback, TabsAndSide } from './TabStack.stories.js';

/** jsdom has no layout, so every measured container is told one size. */
class FixedResizeObserver {
  constructor(private callback: ResizeObserverCallback) {}
  observe(el: Element) {
    this.callback(
      [{ target: el, contentRect: { width: 600, height: 240 } } as ResizeObserverEntry],
      this as never,
    );
  }
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FixedResizeObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  ['TabsAndSide', <TabsAndSide key="a" tabs="strip" side="top" />],
  ['ShowAndFallback', <ShowAndFallback key="a" fallback="next" />],
])('two %s examples on one page each pair their own tab and panel', (_, example) => {
  const roots = [render(example).container, render(example).container];
  for (const root of roots) {
    const tab = root.querySelector('[role="tab"][aria-selected="true"]');
    const panel = root.querySelector('[role="tabpanel"]');
    expect(tab).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(document.getElementById(tab!.getAttribute('aria-controls')!)).toBe(panel);
    expect(document.getElementById(panel!.getAttribute('aria-labelledby')!)).toBe(tab);
  }
});
