import { act, cleanup, render, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  type DragController,
  desktopStrategy,
  type EdgeScrollOptions,
  type Rect,
  Store,
  stripStrategy,
} from '../index.js';
import { drawnMargin } from '../test-utils/drawn-margin.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import {
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
} from './focus/useGeometrySource.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const Z = asNodeId('z');
const A = asNodeId('a');
const B = asNodeId('b');

let captured: GeometryRegistry | null = null;
function CaptureRegistry() {
  captured = useGeometryRegistry();
  return null;
}

function CaptureController({ into }: { into: (c: DragController) => void }) {
  into(useDragController());
  return null;
}

/** A vertical strip in a wrapper the consumer scrolls — the arrangement
 *  `<Container scrollRef>` documents, built from presets. */
function Scrolling({ edgeScroll }: { edgeScroll?: EdgeScrollOptions }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={scrollRef} data-testid="scroller">
      <Zone
        id={Z}
        strategyId="strip"
        config={{ axis: 'y', fill: true }}
        viewport={{ w: 200, h: 100 }}
        acceptsDrops
        scrollRef={scrollRef}
        {...(edgeScroll ? { edgeScroll } : {})}
      >
        <Panel id={A} />
        <Panel id={B} />
      </Zone>
    </div>
  );
}

function tree(store: Store, opts: { edgeScroll?: EdgeScrollOptions } = {}) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <CaptureRegistry />
          <Scrolling {...opts} />
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

function dragTree(
  store: Store,
  capture: (c: DragController) => void,
  opts: { edgeScroll?: EdgeScrollOptions } = {},
) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <DragProvider>
          <CaptureController into={capture} />
          <Scrolling {...opts} />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

const rectOf = (id: string) => captured?.rects.get(id);

/** jsdom lays nothing out, so the box the ramp measures has to be staged. */
function stub(el: Element, r: Rect): void {
  el.getBoundingClientRect = () =>
    ({
      left: r.x,
      top: r.y,
      right: r.x + r.w,
      bottom: r.y + r.h,
      width: r.w,
      height: r.h,
      x: r.x,
      y: r.y,
      toJSON: () => ({}),
    }) as DOMRect;
}

function stubAll(container: HTMLElement, scroller: HTMLElement): void {
  stub(scroller, { x: 0, y: 0, z: 0, w: 200, h: 100 });
  Object.defineProperties(scroller, {
    clientWidth: { configurable: true, value: 200 },
    clientHeight: { configurable: true, value: 100 },
  });
  const rects: Record<string, Rect> = {
    z: { x: 0, y: 0, z: 0, w: 200, h: 100 },
    a: { x: 0, y: 0, z: 0, w: 200, h: 50 },
    b: { x: 0, y: 50, z: 0, w: 200, h: 50 },
  };
  for (const el of Array.from(container.querySelectorAll('[data-node]'))) {
    const id = el.getAttribute('data-node');
    const r = id ? rects[id] : undefined;
    if (r) stub(el, r);
  }
}

/** Pick `a` up and hold the cursor at a point, re-stubbing across the begin:
 *  the drag re-renders and a fresh element carries jsdom's zero box again. */
async function holdAt(
  c: DragController,
  container: HTMLElement,
  scroller: HTMLElement,
  point: { x: number; y: number },
): Promise<void> {
  stubAll(container, scroller);
  c.tryBegin(A);
  await new Promise((r) => setTimeout(r, 20));
  stubAll(container, scroller);
  c.updateHoverByPoint(point.x, point.y);
  await new Promise((r) => setTimeout(r, 20));
}

describe('<Zone scrollRef> — geometry under scroll', () => {
  it('shifts a pane by the scroll offset, so navigation sees where it is', async () => {
    const { getByTestId } = render(tree(new Store()));
    await waitFor(() => expect(rectOf('a')).toBeDefined());
    expect(rectOf('a')?.y).toBe(0);

    const scroller = getByTestId('scroller');
    const box = scroller.querySelector<HTMLElement>(`[data-node="${Z}"]`);
    if (!box) throw new Error('Zone is missing');
    box.getBoundingClientRect = () => new DOMRect(0, -scroller.scrollTop, 100, 100);
    scroller.scrollTop = 40;
    scroller.dispatchEvent(new Event('scroll'));

    await waitFor(() => expect(rectOf('a')?.y).toBe(-40));
    expect(rectOf('b')?.y).toBe(10);
  });
});

describe('<Zone scrollRef> — edge scroll', () => {
  it('scrolls the wrapper while a drag is held at its edge', async () => {
    let controller!: DragController;
    const { container, getByTestId } = render(
      dragTree(new Store(), (c) => {
        controller = c;
      }),
    );
    const scroller = getByTestId('scroller');

    await holdAt(controller, container, scroller, { x: 100, y: 98 });

    expect(scroller.scrollTop).toBeGreaterThan(0);
  });

  it('leaves it alone for a cursor the ramp does not reach', async () => {
    let controller!: DragController;
    const { container, getByTestId } = render(
      dragTree(new Store(), (c) => {
        controller = c;
      }),
    );
    const scroller = getByTestId('scroller');

    await holdAt(controller, container, scroller, { x: 100, y: 50 });

    expect(scroller.scrollTop).toBe(0);
  });

  it('honors the ramp the zone declared', async () => {
    let controller!: DragController;
    const { container, getByTestId } = render(
      dragTree(
        new Store(),
        (c) => {
          controller = c;
        },
        { edgeScroll: { maxRate: 0 } },
      ),
    );
    const scroller = getByTestId('scroller');

    await holdAt(controller, container, scroller, { x: 100, y: 98 });

    expect(scroller.scrollTop).toBe(0);
  });
});

it.each(['zone', 'panel', 'panel-null'])(
  'reserves overflow inside a measured %s without resizing it',
  (kind) => {
    class RO {
      constructor(private callback: ResizeObserverCallback) {}
      observe(el: Element) {
        this.callback(
          [{ target: el, contentRect: { width: 200, height: 100 } } as ResizeObserverEntry],
          this as never,
        );
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', RO);
    const children = [A, B].map((id) => (
      <Panel key={id} id={id} placement={{ size: { h: 100 } }} />
    ));
    const config = { axis: 'y', overflowMode: 'scroll' };
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          {kind === 'zone' ? (
            <Zone id={Z} data-testid="measured" strategyId="strip" config={config}>
              {children}
            </Zone>
          ) : (
            <Zone hints={{ render: 'flow' }}>
              <Panel
                id={Z}
                data-testid="measured"
                {...(kind === 'panel-null' ? { scrollRef: null } : {})}
                container={{ strategyId: 'strip', config }}
              >
                {children}
              </Panel>
            </Zone>
          )}
        </StrategyRegistryProvider>
      </Provider>,
    );
    const viewport = getByTestId('measured');
    expect(viewport.style.height).toBe('');
    expect(viewport.style.overflow).toBe('visible');
    const spacer = viewport.querySelector<HTMLElement>('[aria-hidden="true"]');
    expect(spacer?.style.position).toBe('absolute');
    expect(spacer?.style.height).toBe('200px');
  },
);

it('places a child after the Store promotes a Panel that has no container prop', async () => {
  class RO {
    constructor(private callback: ResizeObserverCallback) {}
    observe(el: Element) {
      this.callback(
        [{ target: el, contentRect: { width: 200, height: 100 } } as ResizeObserverEntry],
        this as never,
      );
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', RO);
  const store = new Store();
  const tree = (child: boolean) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone hints={{ render: 'flow' }}>
          <Panel id={Z}>{child && <Panel id={A} data-testid="child" />}</Panel>
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
  const { rerender, getByTestId } = render(tree(false));
  await act(async () => store.ensureContainer(Z, 'strip', { axis: 'x', fill: true }));
  rerender(tree(true));

  const placement = getByTestId('child').parentElement;
  expect(placement?.style.position).toBe('absolute');
  expect(placement?.style.width).toBe('200px');
});

it('lets a Panel with a scrollRef show a desktop window left of its origin', () => {
  class RO {
    constructor(private callback: ResizeObserverCallback) {}
    observe(el: Element) {
      this.callback(
        [{ target: el, contentRect: { width: 200, height: 100 } } as ResizeObserverEntry],
        this as never,
      );
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', RO);
  function DesktopPanel() {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={scrollRef} style={{ overflow: 'auto' }}>
        <Panel
          id={Z}
          container={{ strategyId: 'desktop' }}
          scrollRef={scrollRef}
          data-testid="desktop"
        >
          <Panel id={A} placement={{ x: -40, y: 0, size: { w: 80, h: 70 } }} />
        </Panel>
      </div>
    );
  }
  const { getByTestId } = render(
    <Provider store={new Store()}>
      <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
        <Zone hints={{ render: 'flow' }}>
          <DesktopPanel />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>,
  );

  expect(drawnMargin(getByTestId('desktop'), 'left')).toBe('40px');
  expect(getByTestId('desktop').style.overflow).toBe('visible');
});
