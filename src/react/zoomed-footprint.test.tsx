import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useZoomedFootprint } from './zoomed-footprint.js';

function fixture(display = 'block') {
  const row = document.body.appendChild(document.createElement('div'));
  row.style.display = display;
  const marker = row.appendChild(document.createElement('div'));
  const frame = row.appendChild(document.createElement('div'));
  frame.style.display = 'contents';
  frame.className = 'frame';
  const box = frame.appendChild(document.createElement('div'));
  box.className = 'zoomed';
  box.style.cssText = 'width: 100px; height: 100px';
  return { row, marker, box, ref: { current: box } };
}

function zoom(ref: { current: HTMLElement }) {
  return renderHook(
    ({ scale }: { scale: number }) => {
      useZoomedFootprint(ref, { x: 0, y: 0, scale }, true);
    },
    { initialProps: { scale: 0.5 } },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('keeps authored transitions for color while holding footprint properties with zero timing', async () => {
  const { box, ref } = fixture();
  box.style.transitionProperty = 'all, opacity';
  box.style.transitionDuration = '150ms';
  box.style.transitionDelay = '40ms, 5ms';
  box.style.transitionTimingFunction = 'cubic-bezier(0, 0, 0.5, 1)';
  const { rerender } = zoom(ref);
  expect(box.style.transitionProperty).toMatch(/^all, opacity, margin-top/);
  expect(box.style.transitionDuration).toMatch(/^150ms, 150ms, 0s/);
  expect(box.style.transitionDelay).toMatch(/^40ms, 5ms, 0s/);
  expect(box.style.transitionTimingFunction).toMatch(
    /^cubic-bezier\(0, 0, 0.5, 1\), cubic-bezier\(0, 0, 0.5, 1\), ease/,
  );
  for (const property of ['width, opacity', 'margin, color', 'width, background-color']) {
    await act(async () => {
      box.style.transitionProperty = property;
    });
    expect(box.style.transitionProperty).toMatch(new RegExp(`^${property}, margin-top`));
    expect(box.style.transitionProperty.match(/flex-basis/g)).toHaveLength(1);
  }
  rerender({ scale: 1 });
  expect(box.style.transitionProperty).toBe('width, background-color');
  expect(box.style.transitionDuration).toBe('150ms');
});

it('preserves a newly authored longhand when releasing a variable margin shorthand', () => {
  const { box, ref } = fixture();
  box.style.margin = 'var(--gap)';
  const { rerender } = zoom(ref);
  box.style.marginLeft = '24px';
  rerender({ scale: 1 });
  expect(box.style.marginLeft).toBe('24px');
  expect(box.style.getPropertyPriority('margin-left')).toBe('');
});

it('holds the used flex width when the footprint changes main and cross sizes', () => {
  const { box, ref } = fixture('flex');
  box.style.flexBasis = '200px';
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = computed(element, pseudo);
    if (element !== box) return style;
    return new Proxy(style, {
      get(target, key) {
        if (key === 'width' && box.style.flexBasis === '200px')
          return box.style.marginRight && !box.style.getPropertyPriority('width')
            ? '230px'
            : '200px';
        if (key === 'height' && box.style.marginBottom && !box.style.getPropertyPriority('height'))
          return '150px';
        return Reflect.get(target, key);
      },
    });
  });
  const { rerender } = zoom(ref);
  expect(box.style.flexBasis).toBe('auto');
  expect(box.style.width).toBe('200px');
  expect(box.style.height).toBe('100px');
  rerender({ scale: 1 });
  expect(box.style.width).toBe('100px');
  expect(box.style.flexBasis).toBe('200px');
});

it('observes a layout sibling behind a boxless wrapper and refreshes when its class drives a margin', async () => {
  const { box, marker, ref } = fixture('flex');
  marker.style.display = 'contents';
  const sibling = marker.appendChild(document.createElement('div'));
  const observed = new Set<Element>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(element: Element) {
        observed.add(element);
      }
      unobserve(element: Element) {
        observed.delete(element);
      }
      disconnect() {}
    },
  );
  const sheet = document.body.appendChild(document.createElement('style'));
  sheet.textContent = '.loading + .frame > .zoomed { margin-bottom: 20px }';
  const { unmount } = zoom(ref);
  expect(observed.has(sibling)).toBe(true);
  expect(observed.has(marker)).toBe(false);
  expect(box.style.marginBottom).toBe('-50px');
  await act(async () => {
    marker.className = 'loading';
  });
  await waitFor(() => expect(box.style.marginBottom).toBe('-30px'));
  unmount();
});

it('preserves width transitions while the zoomed box is out of flow', async () => {
  const { box, ref } = fixture();
  box.style.position = 'absolute';
  box.style.transitionProperty = 'width';
  box.style.transitionDuration = '150ms';
  zoom(ref);
  expect(getComputedStyle(box).transitionProperty).toBe('width');
  await act(async () => {
    box.style.position = 'static';
  });
  expect(getComputedStyle(box).transitionProperty).toMatch(/^width, margin-top/);
  await act(async () => {
    box.style.position = 'absolute';
  });
  expect(getComputedStyle(box).transitionProperty).toBe('width');
  expect(getComputedStyle(box).transitionDuration).toBe('150ms');
});

it('leaves a boxless container wrapper out of layout', () => {
  const { box, ref } = fixture();
  box.style.display = 'contents';
  zoom(ref);
  expect(box.parentElement?.style.display).toBe('contents');
});

it('keeps the inline box width measured before installing its grid track', () => {
  const { box, ref } = fixture();
  box.style.display = 'inline-block';
  box.style.width = '50%';
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = computed(element, pseudo);
    if (element !== box) return style;
    return new Proxy(style, {
      get(target, key) {
        if (key === 'width' && box.style.width === '50%')
          return box.parentElement?.style.display === 'inline-grid' ? '60px' : '300px';
        return Reflect.get(target, key);
      },
    });
  });
  const { rerender } = zoom(ref);
  expect(box.style.width).toBe('300px');
  rerender({ scale: 1 });
  expect(box.style.width).toBe('50%');
});

it.each(['ltr', 'rtl'])(
  'restores authored margin order after a logical margin is added in %s',
  (direction) => {
    const { row, box, ref } = fixture('flex');
    row.dir = direction;
    const physical = direction === 'ltr' ? 'margin-right' : 'margin-left';
    box.style.setProperty(physical, '20px');
    const { rerender } = zoom(ref);
    box.style.setProperty('margin-inline-end', '40px');
    rerender({ scale: 1 });
    expect(box.style.getPropertyValue(physical)).toBe('20px');
    const declarations = Array.from(box.style);
    expect(declarations.indexOf(physical)).toBeLessThan(declarations.indexOf('margin-inline-end'));
  },
);

it('observes the available area of a scroll parent for scrollbar changes', () => {
  const { row, box, ref } = fixture();
  const observed = new Map<Element, ResizeObserverBoxOptions | undefined>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(element: Element, options?: ResizeObserverOptions) {
        if (options?.box) observed.set(element, options.box);
      }
      disconnect() {}
    },
  );
  zoom(ref);
  expect(observed.get(row)).toBe('content-box');
  expect(observed.get(box)).toBe('border-box');
});

it('updates layout sibling observations when a style edit precedes a view change', () => {
  const { marker, ref } = fixture('flex');
  const sibling = marker.appendChild(document.createElement('div'));
  const observed = new Set<Element>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(element: Element) {
        observed.add(element);
      }
      unobserve(element: Element) {
        observed.delete(element);
      }
      disconnect() {}
    },
  );
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = '.boxless { display: contents }';
  try {
    const { rerender } = zoom(ref);
    expect(observed.has(marker)).toBe(true);
    marker.className = 'boxless';
    rerender({ scale: 0.6 });
    expect(observed.has(marker)).toBe(false);
    expect(observed.has(sibling)).toBe(true);
  } finally {
    style.remove();
  }
});

it.each([
  ['baseline', 'wrap'],
  ['first baseline', 'wrap-reverse'],
  ['last baseline', 'wrap'],
] as const)('keeps %s alignment in a flex baseline group with %s', async (alignment, wrap) => {
  const { row, marker, box, ref } = fixture('flex');
  row.style.alignItems = alignment;
  row.style.flexWrap = wrap;
  marker.style.alignSelf = 'flex-start';
  zoom(ref);
  expect(box.style.alignSelf).toBe('');
  await act(async () => {
    marker.style.alignSelf = alignment;
  });
  expect(box.style.alignSelf).toBe('');
});

it('preserves an authored flex basis when only the cross size changes', () => {
  const { row, box, ref } = fixture('flex');
  row.style.flexDirection = 'column';
  box.style.flex = '1 1 200px';
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = computed(element, pseudo);
    if (element !== box) return style;
    return new Proxy(style, {
      get(target, key) {
        if (key === 'width' && box.style.marginRight && !box.style.getPropertyPriority('width'))
          return '150px';
        return Reflect.get(target, key);
      },
    });
  });
  zoom(ref);
  expect(box.style.width).toBe('100px');
  expect(box.style.flexBasis).toBe('200px');
  expect(box.style.flexGrow).toBe('1');
});

it.each([false, true])('measures zoomed flex siblings together (reverse mount: %s)', (reverse) => {
  const { row, box: first, ref } = fixture('flex');
  const frame = row.appendChild(document.createElement('div'));
  frame.style.display = 'contents';
  const second = frame.appendChild(document.createElement('div'));
  for (const box of [first, second])
    box.style.cssText = 'height: 100px; flex: 1 1 0px; margin: 0px';
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = computed(element, pseudo);
    const item = element === first ? first : element === second ? second : undefined;
    if (!item) return style;
    return new Proxy(style, {
      get(target, key) {
        if (key === 'width') {
          if (item.style.getPropertyPriority('width')) return item.style.width;
          const peer = item === first ? second : first;
          const own = Number.parseFloat(item.style.marginRight) || 0;
          const other = Number.parseFloat(peer.style.marginRight) || 0;
          if (peer.style.getPropertyPriority('width')) return `${200 - own - other}px`;
          return `${(400 - own - other) / 2}px`;
        }
        return Reflect.get(target, key);
      },
    });
  });
  const bind = (target: { current: HTMLElement }, initialScale: number) =>
    renderHook(
      ({ scale }: { scale: number }) => useZoomedFootprint(target, { x: 0, y: 0, scale }, true),
      { initialProps: { scale: initialScale } },
    );
  const otherRef = { current: second };
  if (reverse) bind(otherRef, 0.75);
  const firstZoom = bind(ref, 0.5);
  if (!reverse) bind(otherRef, 0.75);
  expect([first.style.width, second.style.width]).toEqual(['200px', '200px']);
  expect([first.style.marginRight, second.style.marginRight]).toEqual(['-100px', '-50px']);
  firstZoom.rerender({ scale: 1 });
  expect(first.style.width).toBe('');
  expect(second.style.width).toBe('200px');
  expect(second.style.marginRight).toBe('-50px');
});
