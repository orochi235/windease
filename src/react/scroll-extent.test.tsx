import { act, cleanup, render, renderHook } from '@testing-library/react';
import { type CSSProperties, type RefObject, useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  Store,
  stripStrategy,
  type View,
} from '../index.js';
import { drawnMargin } from '../test-utils/drawn-margin.js';
import { Container } from './Container.js';
import { ScrollExtent } from './measure.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';
import { useOverflowExtent, useOverflowOrigin } from './useContainerLayout.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const Z = asNodeId('z');

function storeWith(mode: string | undefined, h: number): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis: 'y', ...(mode ? { overflowMode: mode } : {}) },
      },
      id: Z,
    }),
  );
  s.showNode(Z);
  for (const c of ['a', 'b', 'c']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', id: nid, parentId: Z }));
    s.showNode(nid);
    s.patchPlacement(nid, { size: { h } });
  }
  return s;
}

function container(store: Store) {
  return render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Container parentId={Z} chrome={{}} viewport={{ w: 200, h: 400 }} data-testid="box" />
      </StrategyRegistryProvider>
    </Provider>,
  );
}

const box = (c: HTMLElement) => c.querySelector<HTMLElement>(`[data-node-container="${Z}"]`)!;

it.each(['a window resize', 'a stylesheet edit'])(
  'updates logical overflow margins when %s changes the writing direction',
  async (change) => {
    const element = document.body.appendChild(document.createElement('div'));
    const sheet = document.head.appendChild(document.createElement('style'));
    let direction = 'ltr';
    const read = window.getComputedStyle.bind(window);
    const mocked = vi.spyOn(window, 'getComputedStyle').mockImplementation((target, pseudo) => {
      const css = read(target, pseudo);
      if (target === element)
        Object.defineProperty(css, 'direction', { value: direction, configurable: true });
      return css;
    });
    const ref = { current: element };
    const layout = {
      overflow: { w: 0, h: 0, left: 60 },
      viewport: { w: 200, h: 100 },
      view: { x: 0, y: 0, scale: 1 },
    };
    try {
      const { result } = renderHook(
        () => useOverflowExtent(layout, ref, undefined, { marginInlineStart: 12 }).origin,
      );
      expect(result.current?.marginLeft).toBeUndefined();
      direction = 'rtl';
      await act(async () => {
        if (change === 'a window resize') window.dispatchEvent(new Event('resize'));
        else sheet.textContent = ':root { direction: rtl }';
      });
      expect(result.current?.marginLeft).toBe(60);
    } finally {
      mocked.mockRestore();
      element.remove();
      sheet.remove();
    }
  },
);

it.each(['with', 'without'])(
  'scrolls by the zoom inside the scroller in a browser %s currentCSSZoom',
  (support) => {
    vi.stubGlobal('DOMMatrixReadOnly', class {});
    const outer = document.body.appendChild(document.createElement('div'));
    outer.style.zoom = '3';
    const scroller = outer.appendChild(document.createElement('div'));
    const shell = scroller.appendChild(document.createElement('div'));
    shell.style.zoom = '200%';
    const element = shell.appendChild(document.createElement('div'));
    if (support === 'with') {
      Object.assign(scroller, { currentCSSZoom: 3 });
      Object.assign(element, { currentCSSZoom: 6 });
    }
    const ref = { current: element };
    const layout = {
      overflow: { w: 0, h: 0, left: 60 },
      viewport: { w: 200, h: 100 },
      view: { x: 0, y: 0, scale: 1 },
    };
    try {
      const { result } = renderHook(
        () => useOverflowExtent(layout, ref, undefined, undefined, true, scroller).origin,
      );
      expect(result.current?.marginLeft).toBe(120);
    } finally {
      outer.remove();
    }
  },
);

it('does not repeat compensation when a new ref object still binds the same scroller', () => {
  const element = document.createElement('div');
  const { rerender } = renderHook(() =>
    useOverflowOrigin({ current: element }, { marginLeft: 60 }),
  );
  expect(element.scrollLeft).toBe(60);
  rerender();
  expect(element.scrollLeft).toBe(60);
});

describe('a range that shrinks before the margin does', () => {
  /** A scroller 200px wide that holds its offset inside `range`, as a browser does. */
  function clampedScroller(initial: number) {
    const element = document.createElement('div');
    let range = initial;
    let offset = 0;
    Object.defineProperty(element, 'clientWidth', { value: 200 });
    Object.defineProperty(element, 'scrollWidth', { get: () => 200 + range });
    Object.defineProperty(element, 'scrollLeft', {
      get: () => {
        offset = Math.min(Math.max(0, offset), range);
        return offset;
      },
      set: (value: number) => {
        offset = value;
      },
    });
    const scrollTo = (value: number) => {
      element.scrollLeft = value;
      element.dispatchEvent(new Event('scroll'));
    };
    const resize = (value: number) => {
      range = value;
      scrollTo(element.scrollLeft);
    };
    return { element, scrollTo, resize };
  }

  function origin(element: HTMLElement, marginLeft: number) {
    const ref = { current: element };
    return renderHook(({ marginLeft }) => useOverflowOrigin(ref, { marginLeft }), {
      initialProps: { marginLeft },
    });
  }

  it('takes the margin off the offset the browser cut short', () => {
    // Zoom 2 comes off: the drawn range halves a frame before the margin follows.
    const { element, resize } = clampedScroller(360);
    const { rerender } = origin(element, 160);
    expect(element.scrollLeft).toBe(160);
    resize(80);
    expect(element.scrollLeft).toBe(80);
    rerender({ marginLeft: 160 });
    rerender({ marginLeft: 80 });
    expect(element.scrollLeft).toBe(80);
  });

  it('goes by where the user scrolled after the cut', () => {
    const { element, scrollTo, resize } = clampedScroller(360);
    const { rerender } = origin(element, 160);
    resize(80);
    scrollTo(70);
    rerender({ marginLeft: 120 });
    expect(element.scrollLeft).toBe(30);
  });

  it('forgets the cut once the range grows back', () => {
    const { element, resize } = clampedScroller(360);
    const { rerender } = origin(element, 160);
    resize(80);
    resize(200);
    rerender({ marginLeft: 120 });
    expect(element.scrollLeft).toBe(40);
  });
});

it('keeps an RTL origin still after content independently extends the scroll range', () => {
  const element = document.createElement('div');
  const image = element.appendChild(document.createElement('img'));
  element.style.direction = 'rtl';
  let range = 200;
  Object.defineProperties(element, {
    clientWidth: { get: () => 100 },
    scrollWidth: { get: () => 100 + range },
  });
  const { rerender } = renderHook(
    (marginLeft: number) => useOverflowOrigin(element, { marginLeft }),
    { initialProps: 0 },
  );
  element.scrollLeft = -50;
  element.dispatchEvent(new Event('scroll'));
  range = 300;
  image.dispatchEvent(new Event('load'));
  range = 320;
  rerender(20);
  expect(element.scrollLeft).toBe(-50);
});

it('compensates a ref-backed scroller replaced by a child-only update', () => {
  const readers = new Map<Element, Set<() => void>>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly read: () => void) {}
      observe(element: Element) {
        const set = readers.get(element) ?? new Set();
        set.add(this.read);
        readers.set(element, set);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  let replace!: () => void;
  function Scroller({ scroller }: { scroller: RefObject<HTMLDivElement | null> }) {
    const [revision, setRevision] = useState(0);
    replace = () => setRevision(1);
    return <div key={revision} ref={scroller} data-testid="scroller" />;
  }
  function Owner() {
    const scroller = useRef<HTMLDivElement>(null);
    useOverflowOrigin(scroller, { marginLeft: 60 });
    return <Scroller scroller={scroller} />;
  }
  const { getByTestId } = render(<Owner />);
  const original = getByTestId('scroller');
  expect(original.scrollLeft).toBe(60);
  act(replace);
  const replacement = getByTestId('scroller');
  expect(replacement).not.toBe(original);
  act(() => {
    for (const read of readers.get(original) ?? []) read();
  });
  expect(replacement.scrollLeft).toBe(60);
});

describe('scroll-mode extent', () => {
  it('grows the box to the intrinsic extent so a wrapper can scroll it', () => {
    const { container: c } = container(storeWith('scroll', 200));
    // 3 panes of 200 in a 400 viewport: the box must be 600 tall.
    expect(box(c).style.height).toBe('600px');
  });

  it('leaves the box at the viewport when nothing overflows', () => {
    const { container: c } = container(storeWith('scroll', 100));
    expect(box(c).style.height).toBe('400px');
  });

  it('does not grow the box under the default squeeze mode', () => {
    const { container: c } = container(storeWith(undefined, 200));
    expect(box(c).style.height).toBe('400px');
  });

  it('grows on the main axis only', () => {
    const { container: c } = container(storeWith('scroll', 200));
    expect(box(c).style.width).toBe('200px');
  });

  it('lets an explicit style prop override the grown extent', () => {
    const store = storeWith('scroll', 200);
    const { container: c } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Container
            parentId={Z}
            chrome={{}}
            viewport={{ w: 200, h: 400 }}
            style={{ height: 500 }}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(box(c).style.height).toBe('500px');
  });

  it('measures the Zone itself while a direct scroll element is null', () => {
    class Observer {
      constructor(private cb: ResizeObserverCallback) {}
      observe(target: Element) {
        this.cb(
          [{ target, contentRect: new DOMRect(0, 0, 200, 150) } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', Observer);
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone strategyId="strip" scrollRef={null}>
            <Panel id={asNodeId('viewport-probe')} data-testid="viewport-probe" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(getByTestId('viewport-probe').parentElement?.style.position).toBe('absolute');
  });

  it('uses the current flow rank on a zoomed box without authored z-index', () => {
    const store = new Store();
    const computedStyle = window.getComputedStyle;
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
      const css = computedStyle(element);
      if (element.getAttribute('data-testid') === 'zoomed') {
        Object.defineProperty(css, 'zIndex', { value: 'auto' });
      }
      return css;
    });
    function Scrolled() {
      const scrollRef = useRef<HTMLDivElement>(null);
      return (
        <div ref={scrollRef} style={{ overflow: 'auto' }}>
          <Zone hints={{ render: 'flow' }} config={{ raise: 'click' }}>
            <Zone
              id={asNodeId('zoomed')}
              strategyId="strip"
              scrollRef={scrollRef}
              viewport={{ w: 200, h: 100 }}
              view={{ x: 0, y: 0, scale: 0.5 }}
              data-testid="zoomed"
            />
            <Panel id={asNodeId('neighbor')} data-testid="neighbor" />
          </Zone>
        </div>
      );
    }
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Scrolled />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const pane = getByTestId('zoomed');
    const neighbor = getByTestId('neighbor');
    expect(pane.style.transform).toContain('scale(0.5)');
    act(() => {
      pane.click();
      store.flushNow();
    });
    expect(Number(pane.style.zIndex)).toBeGreaterThan(Number(neighbor.style.zIndex));
    spy.mockRestore();
  });

  it.each(['container', 'zone'] as const)(
    'keeps authored margins on the zoomed box of a %s',
    (kind) => {
      function Scrolled({ scale }: { scale: number }) {
        const scrollRef = useRef<HTMLDivElement>(null);
        const props = {
          scrollRef,
          viewport: { w: 200, h: 100 },
          view: { x: 0, y: 0, scale },
          style: { marginLeft: 24, marginTop: '12px', marginInlineEnd: '1rem' },
          'data-testid': 'zoomed-box',
        };
        return (
          <div ref={scrollRef} style={{ overflow: 'auto' }}>
            {kind === 'container' ? (
              <Container parentId={Z} chrome={{}} {...props} />
            ) : (
              <Zone id={Z} strategyId="strip" {...props}>
                <Panel id={asNodeId('a')} />
              </Zone>
            )}
          </div>
        );
      }
      const store = kind === 'container' ? storeWith(undefined, 20) : new Store();
      const tree = (scale: number) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Scrolled scale={scale} />
          </StrategyRegistryProvider>
        </Provider>
      );
      const { container: rendered, getByTestId, rerender } = render(tree(0.5));
      const root = kind === 'container' ? box(rendered) : getByTestId('zoomed-box');
      const authored = () => [
        root.style.marginLeft,
        root.style.marginTop,
        root.style.marginInlineEnd,
      ];
      const frame = root.parentElement!;
      expect(frame.style).toMatchObject({ display: 'grid', marginTop: '12px', overflow: '' });
      expect(authored()).toEqual(['24px', '0px', '1rem']);
      expect(root.style.marginBottom).toBe('-50px');

      rerender(tree(1));

      expect(frame.style.cssText).toBe('display: contents;');
      expect(authored()).toEqual(['24px', '12px', '1rem']);
      expect(root.style.marginBottom).toBe('');
      expect(root.style.marginRight).toBe('');
    },
  );

  it.each(['zone', 'panel'])('measures the outer viewport for a scrolling %s preset', (kind) => {
    class RO {
      constructor(private callback: ResizeObserverCallback) {}
      observe(el: Element) {
        const height = el.hasAttribute('data-scroller') ? 400 : 600;
        this.callback(
          [{ target: el, contentRect: { width: 200, height } } as ResizeObserverEntry],
          this as never,
        );
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', RO);

    function ScrollingPreset() {
      const scrollRef = useRef<HTMLDivElement>(null);
      const config = { axis: 'y', overflowMode: 'scroll' };
      const children = ['a', 'b', 'c'].map((id) => (
        <Panel key={id} id={asNodeId(id)} placement={{ size: { h: 200 } }} />
      ));
      return (
        <div ref={scrollRef} data-scroller="" style={{ height: 400, overflow: 'auto' }}>
          {kind === 'zone' ? (
            <Zone id={Z} strategyId="strip" config={config} scrollRef={scrollRef}>
              {children}
            </Zone>
          ) : (
            <Zone id={asNodeId('root')} strategyId="strip" hints={{ render: 'flow' }}>
              <Panel id={Z} container={{ strategyId: 'strip', config }} scrollRef={scrollRef}>
                {children}
              </Panel>
            </Zone>
          )}
        </div>
      );
    }

    const { container } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <ScrollingPreset />
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(container.querySelector<HTMLElement>(`[data-node="${Z}"]`)?.style.height).toBe('600px');
  });

  it('grows a declarative Zone the same way', () => {
    const store = new Store();
    const { container: c } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={Z}
            strategyId="strip"
            config={{ axis: 'y', overflowMode: 'scroll' }}
            viewport={{ w: 200, h: 400 }}
          >
            <Panel id={asNodeId('a')} placement={{ size: { h: 200 } }} />
            <Panel id={asNodeId('b')} placement={{ size: { h: 200 } }} />
            <Panel id={asNodeId('c')} placement={{ size: { h: 200 } }} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(c.querySelector<HTMLElement>(`[data-node="${Z}"]`)?.style.height).toBe('600px');
  });

  it('leaves an overflowing Zone unclipped when its authored height stops short', () => {
    const tree = (h: number) => (
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={Z}
            strategyId="strip"
            config={{ axis: 'y', overflowMode: 'scroll' }}
            viewport={{ w: 200, h: 400 }}
            scrollRef={{ current: null }}
            style={{ height: '100%' }}
          >
            {['a', 'b', 'c'].map((id) => (
              <Panel key={id} id={asNodeId(id)} placement={{ size: { h } }} />
            ))}
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const zone = (c: HTMLElement) => c.querySelector<HTMLElement>(`[data-node="${Z}"]`)!.style;
    expect(zone(render(tree(200)).container)).toMatchObject({
      height: '100%',
      overflow: 'visible',
    });
    cleanup();
    expect(zone(render(tree(100)).container).overflow).toBe('');
  });
});

it('gives single-axis extent spacers a nonzero cross axis', () => {
  const { container, rerender } = render(<ScrollExtent extent={{ height: 600 }} />);
  expect((container.firstElementChild as HTMLElement).style.width).toBe('1px');
  rerender(<ScrollExtent extent={{ width: 500 }} />);
  expect((container.firstElementChild as HTMLElement).style.height).toBe('1px');
});

describe('scroll extent past the left and top edges', () => {
  const W = asNodeId('w');

  function desktopAt(x: number, y: number): Store {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'desktop', config: {} } }),
    );
    s.registerNode(
      createNode({
        kind: 'window',
        id: W,
        parentId: Z,
        placement: { x, y },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    s.showNode(W);
    return s;
  }

  function Scrolled({ view, style }: { view?: View; style?: CSSProperties }) {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={scrollRef} data-testid="scroller">
        <Container
          parentId={Z}
          chrome={{}}
          viewport={{ w: 200, h: 100 }}
          scrollRef={scrollRef}
          {...(view ? { view } : {})}
          {...(style ? { style } : {})}
        />
      </div>
    );
  }

  function mount(store: Store, view?: View, style?: CSSProperties) {
    return render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
          <Scrolled {...(view ? { view } : {})} {...(style ? { style } : {})} />
        </StrategyRegistryProvider>
      </Provider>,
    );
  }

  it('puts a margin before the box for content at negative coordinates', () => {
    const { getByTestId } = mount(desktopAt(-100, -30));
    const el = box(getByTestId('scroller'));
    expect(drawnMargin(el, 'left')).toBe('100px');
    expect(drawnMargin(el, 'top')).toBe('30px');
  });

  describe('with no scroller attached', () => {
    beforeEach(() => {
      class Observer {
        constructor(private cb: ResizeObserverCallback) {}
        observe(target: Element) {
          this.cb(
            [{ target, contentRect: new DOMRect(0, 0, 200, 100) } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        }
        unobserve() {}
        disconnect() {}
      }
      vi.stubGlobal('ResizeObserver', Observer);
    });

    function Measured({ attached }: { attached: boolean | 'null' }) {
      const scrollRef = useRef<HTMLDivElement | null>(null);
      return (
        <Provider store={useState(() => desktopAt(180, 0))[0]}>
          <StrategyRegistryProvider strategies={DESKTOP}>
            <div ref={attached === true ? scrollRef : undefined}>
              <Container
                parentId={Z}
                chrome={PLAIN}
                scrollRef={attached === 'null' ? null : scrollRef}
              />
            </div>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const DESKTOP = { desktop: desktopStrategy() as never };
    const PLAIN = () => null;
    const drawn = (c: HTMLElement) => ({
      width: box(c).style.width,
      pane: c.querySelector<HTMLElement>('[data-node="w"]')?.style.left,
    });

    it.each(['null', false] as const)(
      'sizes the box as if scrollRef were left out (%s)',
      (attached) => {
        const { container: c } = render(<Measured attached={attached} />);
        expect(drawn(c)).toEqual({ width: '100%', pane: '180px' });
      },
    );

    it('measures its own box once the scroller is detached from the ref', () => {
      const { container: c, rerender } = render(<Measured attached />);
      expect(drawn(c)).toEqual({ width: '230px', pane: '180px' });
      rerender(<Measured attached={false} />);
      expect(drawn(c)).toEqual({ width: '100%', pane: '180px' });
      rerender(<Measured attached />);
      expect(drawn(c)).toEqual({ width: '230px', pane: '180px' });
    });
  });

  it('reads an undefined style entry as one left out', () => {
    const { getByTestId } = mount(desktopAt(-100, 0), undefined, { marginLeft: undefined });
    const scroller = getByTestId('scroller');
    expect([drawnMargin(box(scroller), 'left'), scroller.scrollLeft]).toEqual(['100px', 100]);
  });

  it('leaves a margin its class declares in place, and takes the side back when the class goes', async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    sheet.textContent = '.inset { margin-left: 24px }';
    try {
      const store = desktopAt(-100, -30);
      const { getByTestId } = mount(store);
      const scroller = getByTestId('scroller');
      const el = box(scroller);
      expect([drawnMargin(el, 'left'), scroller.scrollLeft]).toEqual(['100px', 100]);
      await act(async () => el.classList.add('inset'));
      expect([drawnMargin(el, 'left'), drawnMargin(el, 'top')]).toEqual(['24px', '30px']);
      expect(scroller.scrollLeft).toBe(0);
      act(() => store.patchPlacement(W, { x: -160 }));
      expect([drawnMargin(el, 'left'), scroller.scrollLeft]).toEqual(['24px', 0]);
      await act(async () => el.classList.remove('inset'));
      expect([drawnMargin(el, 'left'), scroller.scrollLeft]).toEqual(['160px', 160]);
    } finally {
      sheet.remove();
    }
  });

  it('scales leading overflow and its scroll origin with the desktop view', () => {
    const { getByTestId } = mount(desktopAt(-100, -30), { x: 0, y: 0, scale: 2 });
    const scroller = getByTestId('scroller');
    const el = box(scroller);
    expect(drawnMargin(el, 'left')).toBe('200px');
    expect(drawnMargin(el, 'top')).toBe('60px');
    expect(scroller.scrollLeft).toBe(200);
    expect(scroller.scrollTop).toBe(60);
  });

  it('scrolls to the origin on mount, and keeps it still as the margin changes', () => {
    const store = desktopAt(-100, 0);
    const { getByTestId } = mount(store);
    const scroller = getByTestId('scroller');
    expect(scroller.scrollLeft).toBe(100);
    act(() => store.patchPlacement(W, { x: -160 }));
    expect(scroller.scrollLeft).toBe(160);
    act(() => store.patchPlacement(W, { x: 10 }));
    expect(scroller.scrollLeft).toBe(0);
  });
});

it.each([
  ['ltr', 120, 0],
  ['rtl', -30, -30],
])('gives the margin’s scroll back when its %s container unmounts', (direction, held, after) => {
  const scroller = document.createElement('div');
  scroller.style.direction = direction;
  // A wide sibling keeps the range the desktop leaves behind.
  Object.defineProperties(scroller, { clientWidth: { value: 100 }, scrollWidth: { value: 600 } });
  const { unmount } = renderHook(() => useOverflowOrigin(scroller, { marginLeft: 120 }));
  scroller.scrollLeft = held;
  scroller.dispatchEvent(new Event('scroll'));
  unmount();
  expect(scroller.scrollLeft).toBe(after);
});

describe('overflow origin against a scroller that clamps', () => {
  const W = asNodeId('w');
  const CLIENT_W = 150;
  let topWrites: number[] = [];

  function desktopAt(x: number, y: number): Store {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'desktop', config: {} } }),
    );
    s.registerNode(
      createNode({
        kind: 'window',
        id: W,
        parentId: Z,
        placement: { x, y },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    s.showNode(W);
    return s;
  }

  /**
   * jsdom neither lays out nor clamps a scroll offset. A browser holds it inside
   * `[0, scrollWidth - clientWidth]` and re-clamps as soon as the extent shrinks,
   * which this models with the extent as the box's left margin plus its width.
   * Nothing extends below the box, so there is no vertical range at all.
   */
  function clampLikeABrowser(scroller: HTMLElement) {
    let left = 0;
    const box = () => scroller.querySelector<HTMLElement>(`[data-node-container="${Z}"]`);
    const extent = () => {
      const b = box();
      if (!b) return CLIENT_W;
      const w = (Number.parseFloat(drawnMargin(b, 'left')) || 0) + Number.parseFloat(b.style.width);
      return Math.max(CLIENT_W, w);
    };
    const maxLeft = () => extent() - CLIENT_W;
    const clamp = (v: number, max: number) => Math.min(Math.max(0, v), max);
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, get: () => CLIENT_W });
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, get: extent });
    Object.defineProperty(scroller, 'scrollLeft', {
      configurable: true,
      get: () => {
        left = clamp(left, maxLeft());
        return left;
      },
      set: (v: number) => {
        left = clamp(v, maxLeft());
      },
    });
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: (v: number) => {
        topWrites.push(v);
      },
    });
  }

  function Scrolled({ style }: { style?: CSSProperties }) {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    return (
      <div
        ref={(el) => {
          if (el && scrollRef.current !== el) clampLikeABrowser(el);
          scrollRef.current = el;
        }}
        data-testid="scroller"
      >
        <Container
          parentId={Z}
          chrome={{}}
          viewport={{ w: 200, h: 100 }}
          scrollRef={scrollRef}
          {...(style ? { style } : {})}
        />
      </div>
    );
  }

  function mount(store: Store, style?: CSSProperties) {
    topWrites = [];
    return render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
          <Scrolled {...(style ? { style } : {})} />
        </StrategyRegistryProvider>
      </Provider>,
    );
  }

  it('keeps the origin still when the margin shrinks under a scroll at its far end', () => {
    // A 100px margin before a 200px box, in a 150px window: 150px of scroll.
    const store = desktopAt(-100, 0);
    const scroller = mount(store).getByTestId('scroller');
    expect(scroller.scrollLeft).toBe(100);
    scroller.scrollLeft = 150;
    scroller.dispatchEvent(new Event('scroll'));
    const origin = () =>
      (Number.parseFloat(drawnMargin(box(scroller), 'left')) || 0) - scroller.scrollLeft;
    expect(origin()).toBe(-50);

    // The margin goes and the range drops to 50, so the browser has clamped
    // the scroll to 50 before the hook can read it.
    act(() => store.patchPlacement(W, { x: 10 }));
    expect(origin()).toBe(-50);
    expect(scroller.scrollLeft).toBe(50);
  });

  it('does not scroll for a margin the style prop overrides', () => {
    const store = desktopAt(0, -30);
    const scroller = mount(store, { marginTop: 0 }).getByTestId('scroller');
    expect(box(scroller).style.marginTop).toBe('0px');
    act(() => store.patchPlacement(W, { y: -80 }));
    act(() => store.patchPlacement(W, { y: 0 }));
    expect(topWrites).toEqual([]);
  });
  it('does not scroll to hide a consumer margin when overflow also exists', () => {
    const store = desktopAt(-100, -30);
    const scroller = mount(store, { marginLeft: 48, marginTop: 30 }).getByTestId('scroller');
    const el = box(scroller);
    expect(el.style.marginLeft).toBe('48px');
    expect(el.style.marginTop).toBe('30px');
    expect(scroller.scrollLeft).toBe(0);
    expect(topWrites).toEqual([]);
  });
});
