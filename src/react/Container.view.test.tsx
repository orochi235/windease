import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { type CSSProperties, useLayoutEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  type GeometrySource,
  Store,
  stripStrategy,
  stuckRect,
  type View,
} from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { GeometryProvider, useGeometrySource } from './focus/useGeometrySource.js';
import { type ChromeMap, Container, Zone } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';
import {
  placedPaneStyle,
  useContainerLayout,
  useOverflowExtent,
  useOverflowOrigin,
  useScrollOffset,
  useViewBinding,
  viewedStyle,
} from './useContainerLayout.js';
import { pulledMargin } from './zoomed-footprint.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ZONE = asNodeId('z');
const CHROME: ChromeMap = { window: ({ node }) => <div>{String(node.id)}</div> };
/** Places one child well past the container and says so. */
const overflowingStrategy = {
  name: 'overflowing',
  configSpec: {},
  layout: ({ items }: { items: Array<{ id: string }> }) => ({
    placements: new Map(items.map((i) => [i.id, { x: 0, y: 0, z: 0, w: 900, h: 400 }])),
    affordances: [],
    overflow: { w: 600, h: 300 },
  }),
};

const STRATEGIES = {
  desktop: desktopStrategy() as never,
  strip: stripStrategy as never,
  overflowing: overflowingStrategy as never,
};

/**
 * jsdom lays nothing out, so a CSS transform changes nothing it reports. Give
 * `el` the boxes a browser would: its own size in layout pixels, its
 * on-screen rect at `scale` times that.
 */
function fakeScaled(el: HTMLElement, scale: number, at = { x: 0, y: 0 }) {
  const w = Number.parseFloat(el.style.width) || 0;
  const h = Number.parseFloat(el.style.height) || 0;
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: w });
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: h });
  el.getBoundingClientRect = () =>
    ({
      left: at.x,
      top: at.y,
      x: at.x,
      y: at.y,
      width: w * scale,
      height: h * scale,
      right: at.x + w * scale,
      bottom: at.y + h * scale,
    }) as DOMRect;
}

function renderDesktop(view?: View) {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ZONE,
      container: { strategyId: 'desktop', config: { drag: true } },
    }),
  );
  store.registerNode(
    createNode({
      kind: 'window',
      id: asNodeId('a'),
      parentId: ZONE,
      placement: { x: 20, y: 20 },
      hints: { preferredSize: { w: 100, h: 80 } },
    }),
  );
  store.showNode(asNodeId('a'));
  const out = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE}
          chrome={CHROME}
          viewport={{ w: 400, h: 300 }}
          affordances
          {...(view ? { view } : {})}
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const box = out.container.querySelector('[data-node-container="z"]') as HTMLElement;
  const hit = (id: string) =>
    out.container.querySelector(`[data-affordance-hit="${id}"]`) as HTMLElement;
  return { store, box, hit, out };
}

const placementOf = (store: Store, id: string) =>
  store.getNode(asNodeId(id))?.membership?.placement ?? {};

describe('container element bindings', () => {
  it('retains a hook-owned view after an unrelated strategy is registered', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ZONE, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    let setView!: (view: View) => void;
    function Probe() {
      const layout = useContainerLayout(ZONE, null, { w: 150, h: 100 });
      setView = layout.setView;
      return <output>{`${layout.view.x}:${layout.view.y}:${layout.view.scale}`}</output>;
    }
    const view = (extra: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={extra ? STRATEGIES : { strip: STRATEGIES.strip }}>
          <Probe />
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByRole, rerender } = render(view(false));
    act(() => setView({ x: 18, y: -6, scale: 0.7 }));
    expect(getByRole('status').textContent).toBe('18:-6:0.7');
    rerender(view(true));
    expect(getByRole('status').textContent).toBe('18:-6:0.7');
  });

  it.each([
    {
      style: { direction: 'inherit', marginInlineEnd: 24 } as CSSProperties,
      direction: 'rtl',
      writingMode: 'horizontal-tb',
    },
    {
      style: { writingMode: 'inherit', marginBlockEnd: 24 } as CSSProperties,
      direction: 'ltr',
      writingMode: 'vertical-rl',
    },
  ])(
    'resolves logical margins against the inherited $writingMode $direction axes',
    ({ style, direction, writingMode }) => {
      const getComputedStyle = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
        const css = getComputedStyle(element);
        if (!element.hasAttribute('data-logical')) return css;
        Object.defineProperties(css, {
          direction: { value: direction },
          writingMode: { value: writingMode },
        });
        return css;
      });
      function Probe() {
        const ref = useRef<HTMLDivElement>(null);
        const { css: extent } = useOverflowExtent(
          {
            overflow: { w: 10, h: 10, left: 40 },
            viewport: { w: 100, h: 100 },
            view: { x: 0, y: 0, scale: 1 },
          },
          ref,
          undefined,
          style,
        );
        return <div ref={ref} data-logical data-testid="logical" style={{ ...extent, ...style }} />;
      }
      const { getByTestId } = render(<Probe />);
      expect(getByTestId('logical').style.marginLeft).toBe('');
    },
  );

  it('leaves an authored inline-start margin out of physical scroll compensation', () => {
    function Probe({ left }: { left: number }) {
      const ref = useRef<HTMLDivElement>(null);
      const scroll = useRef<HTMLDivElement>(null);
      const style = { marginInlineStart: 24 };
      const { css: extent, origin } = useOverflowExtent(
        {
          overflow: { w: 10, h: 10, left },
          viewport: { w: 100, h: 100 },
          view: { x: 0, y: 0, scale: 1 },
        },
        ref,
        undefined,
        style,
      );
      useOverflowOrigin(scroll, origin);
      return (
        <div ref={scroll} data-testid="logical-scroll">
          <div ref={ref} data-testid="logical-box" style={{ ...extent, ...style }} />
        </div>
      );
    }
    const { getByTestId, rerender } = render(<Probe left={40} />);
    const scroller = getByTestId('logical-scroll');
    scroller.scrollLeft = 10;
    rerender(<Probe left={80} />);
    expect(scroller.scrollLeft).toBe(10);
    expect(getByTestId('logical-box').style.marginLeft).toBe('');
    expect(getByTestId('logical-box').style.marginInlineStart).toBe('24px');
  });

  it('refreshes logical margins when an ancestor attribute changes their direction', async () => {
    const getComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const css = getComputedStyle(element);
      if (element.hasAttribute('data-logical')) {
        const direction =
          element.closest('[data-locale]')?.getAttribute('data-locale') === 'he' ? 'rtl' : 'ltr';
        Object.defineProperty(css, 'direction', { value: direction });
      }
      return css;
    });
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      const style = { marginInlineStart: 24 };
      const { css: extent } = useOverflowExtent(
        {
          overflow: { w: 40, h: 0, left: 40 },
          viewport: { w: 100, h: 100 },
          view: { x: 0, y: 0, scale: 1 },
        },
        ref,
        undefined,
        style,
      );
      return (
        <div data-locale="en" data-testid="locale">
          <div ref={ref} data-logical data-testid="overflow" style={{ ...extent, ...style }} />
        </div>
      );
    }
    const { getByTestId } = render(<Probe />);
    const box = getByTestId('overflow');
    expect(box.style.marginLeft).toBe('');
    await act(async () => getByTestId('locale').setAttribute('data-locale', 'he'));
    expect(box.style.getPropertyValue('--windease-overflow-left')).toBe('40px');
  });

  it('preserves inline important margins and transition declarations', () => {
    const inline = 'margin-left: 0px !important; transition-property: opacity !important;';
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      useLayoutEffect(() => {
        ref.current!.style.cssText = inline;
      }, []);
      const { origin } = useOverflowExtent(
        {
          overflow: { w: 40, h: 0, left: 40 },
          viewport: { w: 100, h: 100 },
          view: { x: 0, y: 0, scale: 1 },
        },
        ref,
      );
      return (
        <>
          <div ref={ref} data-testid="box" />
          <output>{origin?.marginLeft}</output>
        </>
      );
    }
    const { getByTestId, getByRole } = render(<Probe />);
    expect(getByRole('status').textContent).toBe('');
    const style = getByTestId('box').style;
    expect(style.marginLeft).toBe('0px');
    expect(style.getPropertyPriority('margin-left')).toBe('important');
    expect(style.transitionProperty).toBe('opacity');
    expect(style.getPropertyPriority('transition-property')).toBe('important');
  });

  it('never narrows the margin while asking which declaration wins', () => {
    const written = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      useLayoutEffect(() => {
        ref.current!.style.setProperty('margin-left', '0px', 'important');
      }, []);
      useOverflowExtent(
        {
          overflow: { w: 40, h: 0, left: 40.25 },
          viewport: { w: 100, h: 100 },
          view: { x: 0, y: 0, scale: 1 },
        },
        ref,
      );
      return <div ref={ref} />;
    }
    render(<Probe />);
    const margins = written.mock.calls
      .filter(([property]) => property === '--windease-overflow-left')
      .map(([, value]) => Number.parseFloat(value ?? ''));
    // The probe and its restore, or this proves nothing.
    expect(new Set(margins).size).toBeGreaterThan(1);
    expect(Math.min(...margins)).toBe(40.25);
  });

  it('keeps one viewport observation under a fresh ref wrapper on every render', () => {
    const store = new Store();
    store.registerNode(
      createNode({ id: ZONE, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    const reports = new Set<() => void>();
    const observed = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        #report: () => void;
        constructor(callback: (entries: unknown[]) => void) {
          this.#report = () => callback([{ contentRect: { width: 120, height: 60 } }]);
        }
        observe() {
          observed();
          reports.add(this.#report);
        }
        unobserve() {}
        disconnect() {
          reports.delete(this.#report);
        }
      },
    );
    const element = document.createElement('div');
    function Probe() {
      const layout = useContainerLayout(ZONE, { current: element });
      return <output>{layout.viewport?.w ?? 'none'}</output>;
    }
    const tree = () => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Probe />
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByRole, rerender } = render(tree());
    observed.mockClear();
    act(() => {
      for (const report of [...reports]) report();
    });
    expect(getByRole('status').textContent).toBe('120');
    rerender(tree());
    expect(observed).not.toHaveBeenCalled();
    expect(getByRole('status').textContent).toBe('120');
  });

  it('keeps the applied margin when binding the same scroller again', () => {
    const scroller = document.createElement('div');
    const { rerender } = renderHook(
      (attached: boolean) => useOverflowOrigin(attached ? scroller : null, { marginLeft: 50 }),
      { initialProps: true },
    );
    expect(scroller.scrollLeft).toBe(50);
    rerender(false);
    rerender(true);
    expect(scroller.scrollLeft).toBe(50);
  });

  it.each([
    { direction: 'rtl' },
    { display: 'flex', flexDirection: 'row-reverse' },
  ] as CSSProperties[])(
    'restores scroll on reversed axes without shifting a box that stays anchored (%o)',
    (style) => {
      const scroller = document.createElement('div');
      Object.assign(scroller.style, style);
      let width = 400;
      Object.defineProperty(scroller, 'scrollWidth', { get: () => width });
      scroller.scrollLeft = -100;
      const { rerender, unmount } = renderHook(
        (marginLeft: number) => useOverflowOrigin(scroller, { marginLeft }),
        { initialProps: 0 },
      );
      rerender(30);
      expect(scroller.scrollLeft).toBe(-100);
      width = 410;
      rerender(60);
      expect(scroller.scrollLeft).toBe(-80);
      scroller.scrollLeft = -90;
      fireEvent.scroll(scroller);
      unmount();
      expect(scroller.scrollLeft).toBe(-110);
    },
  );

  it('corrects a changed RTL range while compensating the other axis', () => {
    const scroller = document.createElement('div');
    scroller.style.direction = 'rtl';
    let width = 400;
    Object.defineProperty(scroller, 'scrollWidth', { get: () => width });
    const { rerender } = renderHook(
      (marginTop: number) => useOverflowOrigin(scroller, { marginLeft: 50, marginTop }),
      { initialProps: 0 },
    );
    scroller.scrollLeft = -100;
    fireEvent.scroll(scroller);
    width = 450;
    rerender(20);
    expect(scroller.scrollLeft).toBe(-150);
    expect(scroller.scrollTop).toBe(20);
  });

  it('clips the chrome of a turned placement when it is collapsed', () => {
    expect(
      placedPaneStyle({
        x: 0,
        y: 0,
        w: 40,
        h: 10,
        z: 0,
        collapsed: true,
        turn: { deg: 90, w: 10, h: 40 },
      }),
    ).toMatchObject({ transform: 'rotate(90deg)', overflow: 'hidden' });
  });

  it('corrects both overflow-origin axes in one instant scroll on a smooth scroller', () => {
    const scroll = vi.fn();
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      useOverflowOrigin(ref, { marginLeft: 60, marginTop: 25 });
      return (
        <div
          ref={(el) => {
            ref.current = el;
            if (el) el.scrollTo = scroll;
          }}
          style={{ scrollBehavior: 'smooth' }}
        />
      );
    }
    render(<Probe />);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({ left: 60, top: 25, behavior: 'instant' });
  });

  it.each([
    {
      writingMode: 'vertical-rl',
      direction: 'ltr',
      left: -20,
      top: 30,
      nextLeft: -20,
      nextTop: 50,
    },
    {
      writingMode: 'vertical-rl',
      direction: 'rtl',
      left: -20,
      top: -30,
      nextLeft: -20,
      nextTop: -30,
    },
    {
      writingMode: 'sideways-lr',
      direction: 'ltr',
      left: 20,
      top: -30,
      nextLeft: 40,
      nextTop: -30,
    },
  ] as const)('compensates reversed overflow axes in $writingMode $direction', (caseIn) => {
    const scrollTo = vi.fn();
    function Probe({ margin }: { margin: number }) {
      const ref = useRef<HTMLDivElement>(null);
      useOverflowOrigin(ref, { marginLeft: margin, marginTop: margin });
      return (
        <div
          data-testid="scroll"
          ref={(el) => {
            ref.current = el;
            if (!el) return;
            Object.defineProperties(el, {
              scrollWidth: { configurable: true, value: 300 + margin },
              scrollHeight: { configurable: true, value: 200 + margin },
            });
            el.scrollTo = scrollTo;
          }}
          style={{ writingMode: caseIn.writingMode, direction: caseIn.direction }}
        />
      );
    }
    const { getByTestId, rerender } = render(<Probe margin={0} />);
    const scroll = getByTestId('scroll');
    scroll.scrollLeft = caseIn.left;
    scroll.scrollTop = caseIn.top;
    fireEvent.scroll(scroll);

    rerender(<Probe margin={20} />);

    expect(scrollTo).toHaveBeenCalledWith({
      left: caseIn.nextLeft,
      top: caseIn.nextTop,
      behavior: 'instant',
    });
  });

  it.each([
    { flexDirection: 'column-reverse', left: 20, top: -30, nextLeft: 40, nextTop: -30 },
    { flexDirection: 'row-reverse', left: -20, top: 30, nextLeft: -20, nextTop: 50 },
  ] as const)('holds the origin of a $flexDirection flex scroller', (caseIn) => {
    const scroller = document.createElement('div');
    Object.assign(scroller.style, { display: 'flex', flexDirection: caseIn.flexDirection });
    let grown = 0;
    Object.defineProperties(scroller, {
      scrollWidth: { get: () => 300 + grown },
      scrollHeight: { get: () => 200 + grown },
    });
    const { rerender } = renderHook(
      (margin: number) => useOverflowOrigin(scroller, { marginLeft: margin, marginTop: margin }),
      { initialProps: 0 },
    );
    scroller.scrollLeft = caseIn.left;
    scroller.scrollTop = caseIn.top;
    fireEvent.scroll(scroller);
    grown = 20;
    rerender(20);
    expect([scroller.scrollLeft, scroller.scrollTop]).toEqual([caseIn.nextLeft, caseIn.nextTop]);
  });

  it('uses the last manual page scroll when the range shrinks', () => {
    const page = document.implementation.createHTMLDocument();
    const scroller = page.documentElement;
    const scrollTo = vi.fn();
    let extent = 220;
    Object.defineProperty(page, 'scrollingElement', { value: scroller });
    Object.defineProperties(scroller, {
      clientWidth: { value: 100 },
      scrollWidth: { get: () => extent },
      scrollTo: { value: scrollTo },
    });
    scroller.scrollLeft = 120;
    const { rerender } = renderHook(
      (margin: number) => useOverflowOrigin(scroller, { marginLeft: margin }),
      { initialProps: 50 },
    );
    scrollTo.mockClear();
    scroller.scrollLeft = 70;
    page.dispatchEvent(new Event('scroll'));
    extent = 170;
    rerender(20);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: 40, top: 0, behavior: 'instant' });
  });

  it.each([1, 2])('rebinds scrolling and reports the sticky origin at scale %s', (scale) => {
    const store = new Store();
    store.registerNode(
      createNode({
        id: ZONE,
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        hints: { render: 'flow' },
      }),
    );
    function Probe({ fixed, scroller }: { fixed?: boolean; scroller?: number }) {
      const scrollRef = useRef<HTMLDivElement>(null);
      const layout = useContainerLayout(ZONE, null, fixed ? { w: 120, h: 60 } : undefined);
      useLayoutEffect(() => layout.setView({ x: 0, y: 0, scale }), [layout.setView]);
      const margin = { marginLeft: 60 * scale };
      useOverflowOrigin(scrollRef, margin);
      useScrollOffset(scrollRef, layout.observeScroll, layout.setScrollOrigin, margin);
      const sticky = stuckRect({ x: -60, y: 0, w: 10, h: 10, z: 0 }, { x: 0 }, layout.visible);
      return (
        <>
          {scroller === undefined ? null : (
            <div data-testid="scroller" key={scroller} ref={scrollRef} />
          )}
          <output
            data-testid="layout"
            data-sticky-x={sticky.x}
          >{`${layout.viewport?.w ?? 'none'}:${layout.visible.x}`}</output>
        </>
      );
    }
    const UI = ({ fixed, scroller }: { fixed?: boolean; scroller?: number }) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Probe {...(fixed ? { fixed } : {})} {...(scroller === undefined ? {} : { scroller })} />
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(<UI fixed />);
    expect(getByTestId('layout').textContent).toBe('120:0');
    rerender(<UI scroller={1} />);
    const first = getByTestId('scroller');
    expect(getByTestId('layout').textContent).toBe('none:0');
    first.scrollLeft = 100 * scale;
    fireEvent.scroll(first);
    expect(getByTestId('layout').textContent).toBe('none:40');
    expect(getByTestId('layout').dataset.stickyX).toBe('40');
    first.scrollLeft = 20 * scale;
    fireEvent.scroll(first);
    expect(getByTestId('layout').textContent).toBe('none:-40');
    expect(getByTestId('layout').dataset.stickyX).toBe('-40');
    rerender(<UI scroller={2} />);
    expect(getByTestId('layout').textContent).toBe('none:0');
    first.scrollLeft = 120;
    fireEvent.scroll(first);
    expect(getByTestId('layout').textContent).toBe('none:0');
    rerender(<UI />);
    expect(getByTestId('layout').textContent).toBe('none:0');
  });

  it('reobserves the frame when its ref stays the same across a replacement', () => {
    const setView = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(60);
    const width = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return Number(this.dataset.frameWidth);
      });
    function Probe({ w }: { w: number }) {
      const frameRef = useRef<HTMLDivElement>(null);
      useViewBinding(setView, undefined, 'width', frameRef, { w: 120, h: 60 });
      return <div key={w} data-frame-width={w} ref={frameRef} />;
    }
    const { rerender } = render(<Probe w={60} />);
    expect(setView).toHaveBeenLastCalledWith({ x: 0, y: 0, scale: 0.5 });
    rerender(<Probe w={90} />);
    expect(setView).toHaveBeenLastCalledWith({ x: 0, y: 0, scale: 0.75 });
    width.mockRestore();
  });

  it.each([
    {
      change: 'resizes',
      extent: 600,
      viewport: 300,
      left: -100,
      nextExtent: 650,
      nextViewport: 350,
      nextLeft: -100,
      margin: 50,
      expected: -100,
    },
    {
      change: 'clamps',
      extent: 700,
      viewport: 300,
      left: -400,
      nextExtent: 450,
      nextViewport: 300,
      nextLeft: -150,
      margin: 100,
      expected: -50,
    },
  ])(
    'keeps reversed scroll anchored when the browser $change before a margin update',
    ({ extent, viewport, left, nextExtent, nextViewport, nextLeft, margin, expected }) => {
      const scrollTo = vi.fn();
      let clientWidth = viewport;
      let contentWidth = extent;
      function Probe({ margin }: { margin: number }) {
        const ref = useRef<HTMLDivElement>(null);
        useOverflowOrigin(ref, { marginLeft: margin });
        return (
          <div
            data-testid="rtl"
            style={{ direction: 'rtl' }}
            ref={(el) => {
              ref.current = el;
              if (!el) return;
              el.scrollTo = scrollTo;
              Object.defineProperties(el, {
                scrollWidth: { configurable: true, get: () => contentWidth },
                clientWidth: { configurable: true, get: () => clientWidth },
              });
            }}
          />
        );
      }
      const { getByTestId, rerender } = render(<Probe margin={0} />);
      const scroller = getByTestId('rtl');
      scroller.scrollLeft = left;
      fireEvent.scroll(scroller);
      clientWidth = nextViewport;
      contentWidth = nextExtent;
      scroller.scrollLeft = nextLeft;
      rerender(<Probe margin={margin} />);
      expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
        left: expected,
        top: 0,
        behavior: 'instant',
      });
    },
  );
});

describe('zoomed footprint', () => {
  it('pulls the end margin in by what the zoom takes off', () => {
    expect(pulledMargin(0, 800, 0, 0.5)).toBe(-400);
    expect(pulledMargin(24, 800, 30, 0.5)).toBe(-346);
    // Drawn wholly past the near edge, the box takes up nothing.
    expect(pulledMargin(0, 800, -900, 0.5)).toBe(-800);
  });

  // jsdom lays nothing out, so this covers who owns which declaration.
  // e2e/zoom-frame.spec.ts measures the result.
  it.each([
    ['container', 'placed'],
    ['zone', 'placed'],
    ['container', 'flow'],
    ['zone', 'flow'],
  ] as const)(
    'lays its margins over the authored ones and gives them back in a %s (%s)',
    (mode, arranged) => {
      const hints = { render: arranged };
      const store = new Store();
      if (mode === 'container') {
        store.registerNode(
          createNode({
            id: ZONE,
            kind: 'zone',
            container: { strategyId: 'strip', config: {} },
            hints,
          }),
        );
        store.showNode(ZONE);
      }
      function Probe({ scale, style }: { scale: number; style: CSSProperties }) {
        const scroll = useRef<HTMLDivElement>(null);
        const common = {
          scrollRef: scroll,
          viewport: { w: 800, h: 400 },
          view: { x: 0, y: 0, scale },
          style,
        };
        return (
          <Provider store={store}>
            <StrategyRegistryProvider strategies={STRATEGIES}>
              <div ref={scroll}>
                {mode === 'zone' ? (
                  <Zone id={ZONE} strategyId="strip" hints={hints} {...common} />
                ) : (
                  <Container parentId={ZONE} {...common} />
                )}
              </div>
            </StrategyRegistryProvider>
          </Provider>
        );
      }
      const { container, rerender } = render(<Probe scale={1} style={{ margin: 10 }} />);
      const box = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
      const authored = box.style.cssText;
      const frame = box.parentElement!;
      const margins = () => [box.style.marginTop, box.style.marginRight, box.style.marginBottom];
      rerender(<Probe scale={0.5} style={{ margin: 10 }} />);
      // The frame takes the margins that collapse with what is around it.
      expect(margins()).toEqual(['0px', '-390px', '-200px']);
      expect(frame.style).toMatchObject({ display: 'grid', marginTop: '10px', overflow: '' });
      expect(box.style.width).toBe('800px');
      if (arranged === 'placed') expect(box.style.position).toBe('relative');
      // A second pass starts from the authored margin, not from its own.
      rerender(<Probe scale={0.25} style={{ margin: 10 }} />);
      expect(margins()).toEqual(['0px', '-590px', '-300px']);
      rerender(<Probe scale={1} style={{ margin: 10 }} />);
      expect(frame.style.cssText).toBe('display: contents;');
      expect(box.style.cssText.split('; ').sort()).toEqual(authored.split('; ').sort());
    },
  );
});

describe('changing container presentation', () => {
  const editor: ChromeMap = { panel: () => <input aria-label="draft" defaultValue="initial" /> };

  it('keeps the pane mounted through fit and measurement changes', () => {
    const store = new Store();
    const id = asNodeId('pane');
    store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id, parentId: ZONE, kind: 'panel' }));
    store.showNode(id);
    const tree = (fit: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Container
            parentId={ZONE}
            chrome={editor}
            viewport={{ w: 400, h: 300 }}
            {...(fit ? { fit: 'contain' as const } : {})}
          />
        </StrategyRegistryProvider>
      </Provider>
    );
    const view = render(tree(false));
    const input = view.getByRole('textbox') as HTMLInputElement;
    input.focus();
    fireEvent.change(input, { target: { value: 'edited' } });
    view.rerender(tree(true));
    act(() => {
      store.setHints(id, { sizing: { h: 'content' } });
      store.flushNow();
    });
    expect(view.getByRole('textbox')).toBe(input);
    expect(input.value).toBe('edited');
    expect(document.activeElement).toBe(input);
  });

  it('rebinds content measurement only once a replacement pane publishes', () => {
    const store = new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } });
    const id = asNodeId('pane');
    store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    const register = (title: string) => {
      store.registerNode(
        createNode({
          id,
          parentId: ZONE,
          kind: 'panel',
          meta: { title },
          hints: { sizing: { h: 'content' } },
        }),
      );
      store.showNode(id);
    };
    register('old content');
    store.flushNow();
    const chrome: ChromeMap = { panel: ({ node }) => <span>{String(node.meta?.title)}</span> };
    const tree = () => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Container parentId={ZONE} chrome={chrome} viewport={{ w: 400, h: 300 }} />
        </StrategyRegistryProvider>
      </Provider>
    );
    const measured: Array<string | null> = [];
    vi.spyOn(ContainerHost.prototype, 'observeNatural').mockImplementation((_, el) => {
      measured.push(el.textContent);
      return () => {};
    });
    const { rerender, getByText } = render(tree());
    expect(measured).toContain('old content');
    measured.length = 0;
    act(() => {
      store.unregisterNode(id);
      register('new content');
    });
    rerender(tree());
    expect(getByText('old content')).toBeTruthy();
    expect(measured).toEqual([]);
    act(() => store.flushNow());
    expect(measured).toContain('new content');
  });

  it('keeps the view when fit lacks a designed viewport', () => {
    const store = new Store();
    store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Container
            parentId={ZONE}
            chrome={editor}
            fit="contain"
            view={{ x: 20, y: 6, scale: 2 }}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(container.querySelector('.windease-view-frame')).toBeNull();
    const box = container.querySelector<HTMLElement>('[data-node-container="z"]');
    expect(box?.style.transform).toBe('translate(20px, 6px) scale(2)');
  });
});

describe('<Container view>', () => {
  it.each(['Container', 'Zone'])('composes a stylesheet transform on %s', (host) => {
    const store = new Store();
    if (host === 'Container') {
      store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    }
    const tree = (view: View, style?: CSSProperties) => {
      const props = { view, className: 'authored-transform', ...(style ? { style } : {}) };
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={STRATEGIES}>
            <style>{'.authored-transform { transform: rotate(10deg); }'}</style>
            {host === 'Zone' ? (
              <Zone id={ZONE} strategyId="strip" {...props} />
            ) : (
              <Container parentId={ZONE} {...props} />
            )}
          </StrategyRegistryProvider>
        </Provider>
      );
    };
    const view = { x: 10, y: 4, scale: 0.5 };
    const { container, rerender } = render(tree(view));
    const box = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
    expect(box.style.transform).toContain('rotate(10deg)');
    rerender(tree(view, { transform: 'none' }));
    expect(box.style.transform).toBe('translate(10px, 4px) scale(0.5)');
    rerender(tree({ x: 0, y: 0, scale: 1 }));
    expect(box.style.transform).toBe('');
    expect(getComputedStyle(box).transform).toBe('rotate(10deg)');
  });

  it('carries no transform at the identity', () => {
    const { box } = renderDesktop();
    expect(box.style.transform).toBe('');
  });

  it('draws the laid-out box translated and scaled about its top-left', () => {
    const { box } = renderDesktop({ x: 10, y: 4, scale: 0.5 });
    expect(box.style.transform).toBe('translate(10px, 4px) scale(0.5)');
    expect(box.style.transformOrigin).toBe('0 0');
    expect(box.style.width).toBe('400px');
  });

  it.each([true, false])('preserves a class pivot with an inline transform (%s)', (inline) => {
    const store = new Store();
    store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    store.showNode(ZONE);
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <style>{'.authored-pivot { transform-origin: 15px 25px; rotate: 10deg; }'}</style>
          <Container
            parentId={ZONE}
            className="authored-pivot"
            chrome={() => null}
            viewport={{ w: 400, h: 300 }}
            view={{ x: 5, y: 6, scale: 2 }}
            {...(inline ? { style: { transform: 'rotate(10deg)' } } : {})}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
    expect(box.style.transformOrigin).toBe('');
    expect(box.style.transform).toContain('translate(15px, 25px)');
  });

  it('leaves placements in layout pixels', () => {
    const { out } = renderDesktop({ x: 0, y: 0, scale: 0.5 });
    const win = out.container.querySelector('[data-node="a"]') as HTMLElement;
    expect(win.style.left).toBe('20px');
    expect(win.style.width).toBe('100px');
  });

  it('divides a window drag by the scale, so it follows the pointer', () => {
    const { store, hit } = renderDesktop({ x: 0, y: 0, scale: 0.5 });
    const band = hit('desktop:drag:a');
    fakeScaled(band, 0.5);
    fireEvent.pointerDown(band, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(band, { clientX: 60, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(band, { clientX: 60, clientY: 30, pointerId: 1 });
    expect(placementOf(store, 'a')).toMatchObject({ x: 120, y: 60 });
  });

  it('leaves the same drag undivided when nothing is scaled', () => {
    const { store, hit } = renderDesktop();
    const band = hit('desktop:drag:a');
    fireEvent.pointerDown(band, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(band, { clientX: 60, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(band, { clientX: 60, clientY: 30, pointerId: 1 });
    expect(placementOf(store, 'a')).toMatchObject({ x: 70, y: 40 });
  });
});

function renderStrip(scale: number) {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ZONE,
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
    }),
  );
  for (const id of ['a', 'b']) {
    store.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId(id), parentId: ZONE }),
    );
    store.showNode(asNodeId(id));
  }
  const out = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE}
          chrome={() => null}
          viewport={{ w: 400, h: 100 }}
          view={{ x: 0, y: 0, scale }}
          affordances
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const seam = out.container.querySelector('[role="separator"]') as HTMLElement;
  const widthOf = (id: string) =>
    Number.parseFloat(
      (out.container.querySelector(`[data-node="${id}"]`) as HTMLElement).style.width,
    );
  return { seam, widthOf };
}

describe('seams under a view', () => {
  it('a seam drag moves by the pointer distance over the scale', () => {
    const { seam, widthOf } = renderStrip(0.5);
    const before = widthOf('a');
    fakeScaled(seam, 0.5);
    fireEvent.pointerDown(seam, { clientX: 100, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(seam, { clientX: 120, clientY: 5, pointerId: 1 });
    fireEvent.pointerUp(seam, { clientX: 120, clientY: 5, pointerId: 1 });
    expect(widthOf('a')).toBeCloseTo(before + 40);
  });

  it('nested scales compose: the handle measures every transform above it', () => {
    const { seam, widthOf } = renderStrip(0.5);
    const before = widthOf('a');
    // An outer 0.5 around this container's own 0.5.
    fakeScaled(seam, 0.25);
    fireEvent.pointerDown(seam, { clientX: 100, clientY: 5, pointerId: 1 });
    fireEvent.pointerMove(seam, { clientX: 110, clientY: 5, pointerId: 1 });
    fireEvent.pointerUp(seam, { clientX: 110, clientY: 5, pointerId: 1 });
    expect(widthOf('a')).toBeCloseTo(before + 40);
  });

  it('keyboard steps stay in layout pixels whatever the scale', () => {
    const { seam, widthOf } = renderStrip(0.25);
    const before = widthOf('a');
    fakeScaled(seam, 0.25);
    fireEvent.keyDown(seam, { key: 'ArrowRight' });
    expect(widthOf('a')).toBeCloseTo(before + 8);
  });
});

it('puts authored grid area and flex order on the fitted Container frame', () => {
  const store = new Store();
  store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE}
          fit="contain"
          viewport={{ w: 400, h: 100 }}
          style={{ gridArea: 'editor', order: 3 }}
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const box = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
  expect(box.parentElement?.style).toMatchObject({ gridArea: 'editor', order: '3' });
  expect(box.style.gridArea).toBe('');
  expect(box.style.order).toBe('');
});

it.each(['Zone', 'Container'] as const)(
  'hides the frame of a fitted %s with it, and fits again once shown',
  (kind) => {
    const store = new Store();
    if (kind === 'Container') {
      store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    }
    const tree = (display: 'flex' | 'none') => {
      const shared = { fit: 'contain', viewport: { w: 400, h: 100 }, style: { display } } as const;
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={STRATEGIES}>
            {kind === 'Zone' ? (
              <Zone id={ZONE} strategyId="strip" {...shared} />
            ) : (
              <Container parentId={ZONE} {...shared} />
            )}
          </StrategyRegistryProvider>
        </Provider>
      );
    };
    const { container, rerender } = render(tree('flex'));
    const frame = container.querySelector<HTMLElement>('.windease-view-frame')!;
    const box = frame.querySelector<HTMLElement>('[data-node-container="z"]')!;
    expect(frame.style.display).toBe('');
    expect(box.style.display).toBe('flex');
    rerender(tree('none'));
    expect(frame.style.display).toBe('none');
    rerender(tree('flex'));
    expect(frame.style.display).toBe('');
    expect(box.style.display).toBe('flex');
  },
);

describe('authored style on a fitted container', () => {
  function mountFitted(style: CSSProperties, preset = false, className?: string) {
    const store = new Store();
    if (!preset) {
      store.registerNode(createNode({ id: ZONE, container: { strategyId: 'strip', config: {} } }));
    }
    const props = {
      viewport: { w: 400, h: 100 },
      fit: 'width' as const,
      style,
      ...(className ? { className } : {}),
    };
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          {preset ? (
            <Zone id={ZONE} strategyId="strip" {...props} />
          ) : (
            <Container parentId={ZONE} {...props} />
          )}
        </StrategyRegistryProvider>
      </Provider>,
    );
    width.mockRestore();
    const box = container.querySelector<HTMLElement>('[data-node-container="z"]')!;
    return { box, frame: box.parentElement! };
  }

  it('resolves fitted self-alignment from the box and parent writing directions', async () => {
    const rules = document.createElement('style');
    rules.textContent = '.rtl-fit { direction: rtl; } .vertical-fit { writing-mode: vertical-rl; }';
    document.head.append(rules);
    try {
      const { box, frame } = mountFitted(
        { placeSelf: 'safe self-start unsafe self-end', marginInlineStart: 20 },
        false,
        'rtl-fit',
      );
      expect(frame.style.placeSelf).toBe('safe start unsafe start');
      expect(frame.style.marginRight).toBe('20px');
      await act(async () => box.classList.replace('rtl-fit', 'vertical-fit'));
      expect(frame.style.placeSelf).toBe('safe start unsafe start');
      expect(frame.style.marginTop).toBe('20px');
      await act(async () => box.classList.remove('vertical-fit'));
      expect(frame.style.placeSelf).toBe('safe start unsafe end');
      expect(frame.style.marginLeft).toBe('20px');
    } finally {
      rules.remove();
    }
  });

  it.each([false, true])(
    'keeps moved inline properties ahead of box class rules (Zone %s)',
    (preset) => {
      const rules = document.createElement('style');
      rules.textContent =
        '.moved-properties { transform: rotate(10deg); rotate: 15deg; margin-left: 30px; }';
      document.head.append(rules);
      try {
        const { box, frame } = mountFitted(
          { transform: 'none', rotate: 'none', marginLeft: 12 },
          preset,
          'moved-properties',
        );
        expect(frame.style.marginLeft).toBe('12px');
        expect(getComputedStyle(box).marginLeft).toBe('0px');
        expect(getComputedStyle(box).rotate).toBe('none');
        expect(box.style.transform).toBe('translate(0px, 0px) scale(0.5)');
      } finally {
        rules.remove();
      }
    },
  );

  it.each([false, true])(
    'places the frame in the parent and leaves the box alone (Zone %s)',
    (preset) => {
      const { box, frame } = mountFitted(
        {
          clear: 'both',
          position: 'absolute',
          left: 12,
          transform: 'translateY(4px)',
          transformOrigin: '0 0',
          color: 'red',
          display: 'flex',
        },
        preset,
      );
      expect(frame.style).toMatchObject({
        clear: 'both',
        position: 'absolute',
        left: '12px',
        transform: 'translateY(4px)',
        transformOrigin: '0 0',
        display: '',
      });
      expect(box.style).toMatchObject({
        clear: '',
        position: 'absolute',
        left: '0px',
        transform: 'translate(0px, 0px) scale(0.5)',
        color: 'red',
        display: 'flex',
      });
    },
  );

  it.each([false, true])('takes no space under display: none (Zone %s)', (preset) => {
    const { frame } = mountFitted({ display: 'none' }, preset);
    expect(frame.style.display).toBe('none');
  });

  it.each([false, true])(
    'hides and restores the fitted frame when a class changes display (Zone %s)',
    async (preset) => {
      const { box, frame } = mountFitted({}, preset);
      const rules = document.createElement('style');
      rules.textContent = '.hide-fitted-box { display: none; }';
      document.head.append(rules);
      try {
        await act(async () => box.classList.add('hide-fitted-box'));
        expect(frame.style.display).toBe('none');
        await act(async () => box.classList.remove('hide-fitted-box'));
        expect(frame.style.display).toBe('');
      } finally {
        rules.remove();
      }
    },
  );

  it.each([
    ['ltr', 'horizontal-tb', 'marginLeft', 'left'],
    ['rtl', 'horizontal-tb', 'marginRight', 'right'],
    ['ltr', 'vertical-rl', 'marginTop', 'top'],
  ] as const)('resolves moved edges in %s %s', (direction, writingMode, marginSide, insetSide) => {
    const { frame } = mountFitted({
      direction,
      writingMode,
      position: 'absolute',
      insetInlineStart: '12px',
      margin: '8px /* vertical */ 16px',
      marginInlineStart: 4,
    } as CSSProperties);
    expect(frame.style[insetSide]).toBe('12px');
    expect(frame.style[marginSide]).toBe('4px');
    expect(frame.style.marginBottom).toBe('8px');
  });

  it('keeps a physical margin when the logical declaration is empty', () => {
    const { frame } = mountFitted({ marginLeft: 16, marginInlineStart: '' });
    expect(frame.style.marginLeft).toBe('16px');
  });

  it('keeps the frame positioned where the container is static, without its insets', () => {
    const { frame } = mountFitted({ position: 'static', left: 12 });
    expect([frame.style.position, frame.style.left]).toEqual(['relative', '']);
  });

  it.each([false, true])(
    'opens a logical margin on the side the box’s class reads from (Zone %s)',
    async (preset) => {
      const read = window.getComputedStyle.bind(window);
      const styles = vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        const css = read(el, pseudo);
        if (el.classList.contains('rtl')) Object.defineProperty(css, 'direction', { value: 'rtl' });
        return css;
      });
      try {
        const { box, frame } = mountFitted({ margin: 8, marginInlineStart: 24 }, preset, 'rtl');
        expect([frame.style.marginLeft, frame.style.marginRight]).toEqual(['8px', '24px']);
        await act(async () => box.classList.remove('rtl'));
        expect([frame.style.marginLeft, frame.style.marginRight]).toEqual(['24px', '8px']);
      } finally {
        styles.mockRestore();
      }
    },
  );
});

it.each([
  [{ transform: 'rotate(10deg)' }, 'rotate(10deg) ', '50%', '50%', '50% 50%'],
  [{ rotate: '10deg', transformOrigin: 'top right' }, '', '100%', '0%', 'right top'],
  [
    { transform: 'rotate(10deg)', transformOrigin: 'LEFT TOP' },
    'rotate(10deg) ',
    '0%',
    '0%',
    'LEFT TOP',
  ],
])('applies an authored transform around the view (%o)', (style, own, x, y, origin) => {
  const { transform, transformOrigin } = viewedStyle({ x: 5, y: 6, scale: 2 }, style);
  expect(transform).toBe(
    `${own}translate(calc(-1 * ${x}), calc(-1 * ${y})) translate(5px, 6px) scale(2) translate(${x}, ${y})`,
  );
  expect(transformOrigin?.toString().split(' ').sort()).toEqual(origin.split(' ').sort());
});

describe('<Zone view>', () => {
  it('keeps the view when fit lacks a designed viewport', () => {
    const { container } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone id={ZONE} strategyId="strip" fit="contain" view={{ x: 20, y: 6, scale: 2 }} />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(container.querySelector('.windease-view-frame')).toBeNull();
    const box = container.querySelector<HTMLElement>('[data-node-container="z"]');
    expect(box?.style.transform).toBe('translate(20px, 6px) scale(2)');
  });

  it('applies the same transform to the zone box', () => {
    const store = new Store();
    const out = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('zz')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 300, h: 100 }}
            view={{ x: 5, y: 6, scale: 2 }}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = out.container.querySelector('[data-node-container="zz"]') as HTMLElement;
    expect(box.style.transform).toBe('translate(5px, 6px) scale(2)');
  });

  it('fit wraps the zone in a clipping frame and pulls the box out of its flow', () => {
    const store = new Store();
    const out = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('zz')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 300, h: 100 }}
            fit="contain"
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = out.container.querySelector('[data-node-container="zz"]') as HTMLElement;
    const frame = box.parentElement as HTMLElement;
    expect(frame.className).toBe('windease-view-frame');
    expect(frame.style.overflow).toBe('hidden');
    expect(box.style.position).toBe('absolute');
  });

  it('does not grow a fitted box to its overflow extent', () => {
    // `fit` scales the designed viewport into the frame it measures. Sizing the
    // box to `viewport + overflow` as well moves what the fit is computed
    // against, so the content changes size whenever a child leaves the box —
    // which, with a deforming pass, is every time one is turned.
    const store = new Store();
    const out = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('zz')}
            strategyId="overflowing"
            config={{}}
            viewport={{ w: 300, h: 100 }}
            fit="contain"
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = out.container.querySelector('[data-node-container="zz"]') as HTMLElement;
    expect(box.style.width).toBe('300px');
    expect(box.style.height).toBe('100px');
  });

  it('unclipped lets the frame show what the fitted box puts outside it', () => {
    const store = new Store();
    const out = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('zz')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 300, h: 100 }}
            fit="contain"
            unclipped
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = out.container.querySelector('[data-node-container="zz"]') as HTMLElement;
    const frame = box.parentElement as HTMLElement;
    expect(frame.style.overflow).toBe('visible');
    // The frame still measures the space it was given, so the view it derives
    // is unchanged — this drops the crop, not the fit.
    expect(box.style.position).toBe('absolute');
  });
});

describe('focus geometry under a view', () => {
  it('publishes children where they are on screen, not where layout put them', () => {
    // The root box sits at (100, 50) and is drawn at half size.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return Number.parseFloat(this.style.width) || 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return Number.parseFloat(this.style.height) || 0;
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const root = this.getAttribute('data-node-container') === 'z';
      const w = (Number.parseFloat(this.style.width) || 0) * (root ? 0.5 : 1);
      const h = (Number.parseFloat(this.style.height) || 0) * (root ? 0.5 : 1);
      const x = root ? 100 : 0;
      const y = root ? 50 : 0;
      return { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h } as DOMRect;
    });
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        id: ZONE,
        container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      }),
    );
    for (const id of ['a', 'b']) {
      store.registerNode(
        createNode({ kind: 'panel', focus: true, id: asNodeId(id), parentId: ZONE }),
      );
      store.showNode(asNodeId(id));
    }
    let geometry: GeometrySource | null = null;
    function Probe() {
      geometry = useGeometrySource();
      return null;
    }
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <GeometryProvider>
            <Container
              parentId={ZONE}
              chrome={() => null}
              viewport={{ w: 400, h: 100 }}
              view={{ x: 0, y: 0, scale: 0.5 }}
            />
            <Probe />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const b = (geometry as GeometrySource | null)?.rectOf(asNodeId('b'));
    expect(b).toMatchObject({ x: 200, y: 50, w: 100, h: 50 });
  });
});
