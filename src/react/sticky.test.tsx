import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import {
  type Affordance,
  asNodeId,
  type DragController,
  type NodeId,
  type Rect,
  Store,
  stripStrategy,
  type View,
} from '../index.js';
import { AffordanceLayer, type AffordanceRenderArgs } from './affordances.js';
import { Container } from './Container.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { splitPreviewStyle } from './dnd/useDropPreview.js';
import { GeometryProvider, useGeometryRegistry } from './focus/useGeometrySource.js';
import type { ChromeMap } from './NodeRenderer.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const Z = asNodeId('z');
const CONFIG = { axis: 'x', overflowMode: 'scroll', gap: 4, padding: 6 };
const TABS: Array<[string, number, boolean]> = [
  ['p', 40, true],
  ['a', 200, false],
  ['b', 200, false],
];

function seeded(stickyKind = 'panel'): Store {
  const store = new Store();
  store.registerNode(
    createNode({ id: Z, kind: 'zone', container: { strategyId: 'strip', config: CONFIG } }),
  );
  for (const [id, w, sticky] of TABS) {
    store.registerNode(
      createNode({
        id: asNodeId(id),
        kind: sticky ? stickyKind : 'panel',
        parentId: Z,
        placement: { size: { w }, ...(sticky ? { sticky: true } : {}) },
      }),
    );
    store.showNode(asNodeId(id));
  }
  return store;
}

const chrome: ChromeMap = { panel: ({ node }) => <span>{String(node.id)}</span> };

let registry: ReturnType<typeof useGeometryRegistry> = null;
function Capture() {
  registry = useGeometryRegistry();
  return null;
}

function Scrolled({ store, view }: { store: Store; view?: View }) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <Capture />
          <div ref={scrollRef} data-testid="scroller">
            <Container
              parentId={Z}
              chrome={chrome}
              viewport={{ w: 300, h: 30 }}
              scrollRef={scrollRef}
              affordances
              {...(view ? { view } : {})}
            />
          </div>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

function scrollTo(el: HTMLElement, x: number) {
  act(() => {
    el.scrollLeft = x;
    el.dispatchEvent(new Event('scroll'));
  });
}

const left = (root: HTMLElement, selector: string) =>
  (root.querySelector(selector) as HTMLElement | null)?.style.left;

it('keeps a nearby seam’s padded hit target outside a frozen column', () => {
  const dispatch = vi.fn();
  const frozen = asNodeId('frozen');
  const { container } = render(
    <AffordanceLayer
      render
      store={new Store()}
      dispatch={dispatch}
      hitPad={4}
      keyStep={1}
      tabStop={false}
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'gutter',
          kind: 'resize-x',
          rect: { x: 51, y: 0, w: 4, h: 200, z: 3 },
          bounds: {
            orientation: 'horizontal',
            step: 10,
            valueMin: 10,
            valueMax: 200,
            valueNow: 100,
            atMin: false,
            atMax: false,
          },
        },
      ]}
      placements={new Map([[frozen, { x: 0, y: 0, w: 50, h: 200, z: 2 }]])}
      sticky={new Map([[frozen, { x: 0 }]])}
      visible={{ x: 0, y: 0, w: 300, h: 200 }}
    />,
  );
  const hit = container.querySelector<HTMLElement>('[data-affordance-hit="gutter"]')!;
  expect(hit?.style.left).toBe('50px');
  expect(hit.querySelector<HTMLElement>('[data-affordance]')?.style.left).toBe('1px');
  hit.getBoundingClientRect = () => new DOMRect(50, 0, 9, 200);
  fireEvent.pointerDown(hit, { pointerId: 1, clientX: 51, clientY: 100 });
  fireEvent.pointerMove(hit, { pointerId: 1, clientX: 52, clientY: 100 });
  expect(dispatch.mock.calls[0]?.[0].payload.grabOffset.x).toBe(-2);
});

it('measures the drag grab ratio against the displayed sticky pane', () => {
  const dispatch = vi.fn();
  const pane = asNodeId('pane');
  const rect = { x: 0, y: 0, w: 100, h: 60, z: 2 };
  const inset = { x: 0 };
  const { container } = render(
    <AffordanceLayer
      render
      store={new Store()}
      dispatch={dispatch}
      hitPad={0}
      keyStep={1}
      tabStop={false}
      onActiveChange={() => {}}
      affordances={[{ id: 'move', kind: 'drag-xy', rect, sticky: inset, childId: pane }]}
      placements={new Map([[pane, rect]])}
      sticky={new Map([[pane, inset]])}
      visible={{ x: 80, y: 0, w: 300, h: 30 }}
    />,
  );
  const hit = container.querySelector<HTMLElement>('[data-affordance-hit="move"]')!;
  hit.getBoundingClientRect = () => new DOMRect(0, 0, 100, 60);
  fireEvent.pointerDown(hit, { pointerId: 1, clientX: 50, clientY: 30 });
  fireEvent.pointerMove(hit, { pointerId: 1, clientX: 55, clientY: 30 });
  expect(dispatch.mock.calls[0]?.[0].payload.grabRatio).toEqual({ x: 0.5, y: 0.5 });
  fireEvent.pointerUp(hit, { pointerId: 1, clientX: 55, clientY: 30 });
});

it('leaves the exposed seam between two frozen cells', () => {
  const first = asNodeId('first');
  const last = asNodeId('last');
  const { container } = render(
    <AffordanceLayer
      render={({ affordance }) => <div data-shown={JSON.stringify(affordance.rect)} />}
      store={new Store()}
      dispatch={() => {}}
      hitPad={0}
      keyStep={1}
      tabStop={false}
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'gutter',
          kind: 'drag',
          rect: { x: 100, y: 0, w: 4, h: 200, z: 0 },
          bounds: {
            orientation: 'horizontal',
            valueMin: 10,
            valueMax: 200,
            valueNow: 100,
            atMin: false,
            atMax: false,
          },
        },
      ]}
      visible={{ x: 75, y: 0, w: 300, h: 30 }}
      placements={
        new Map([
          [first, { x: 0, y: 0, w: 50, h: 50, z: 0 }],
          [last, { x: 0, y: 150, w: 50, h: 50, z: 0 }],
        ])
      }
      sticky={
        new Map([
          [first, { x: 0 }],
          [last, { x: 0 }],
        ])
      }
    />,
  );
  expect(container.firstElementChild?.getAttribute('data-shown')).toBe(
    JSON.stringify({ x: 100, y: 50, w: 4, h: 100, z: 0 }),
  );
});

it.each([false, true])(
  'keeps the longest exposed seam across disjoint sticky cells (reversed: %s)',
  (reversed) => {
    const first = asNodeId('first');
    const second = asNodeId('second');
    const cells: Array<[NodeId, Rect]> = [
      [first, { x: 0, y: 100, w: 50, h: 10, z: 0 }],
      [second, { x: 0, y: 190, w: 50, h: 40, z: 0 }],
    ];
    const { container } = render(
      <AffordanceLayer
        render
        store={new Store()}
        dispatch={() => {}}
        hitPad={4}
        keyStep={1}
        tabStop
        onActiveChange={() => {}}
        affordances={[
          {
            id: 'gutter',
            kind: 'resize-x',
            rect: { x: 100, y: 0, w: 4, h: 300, z: 0 },
            bounds: {
              orientation: 'horizontal',
              step: 10,
              valueMin: 10,
              valueMax: 200,
              valueNow: 100,
              atMin: false,
              atMax: false,
            },
          },
        ]}
        visible={{ x: 75, y: 0, w: 300, h: 30 }}
        placements={new Map(reversed ? [...cells].reverse() : cells)}
        sticky={
          new Map([
            [first, { x: 0 }],
            [second, { x: 0 }],
          ])
        }
      />,
    );
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="gutter"]');
    expect(hit?.style.top).toBe('0px');
    expect(hit?.style.height).toBe('100px');
    expect(hit?.querySelector<HTMLElement>('[data-affordance]')?.style.height).toBe('100px');
  },
);

it('keeps a fully covered reveal available to the focused keyboard user', () => {
  const store = seeded();
  const hidden = asNodeId('a');
  const frozen = asNodeId('p');
  store.hideNode(hidden);
  const tree = (scrollX: number) => (
    <AffordanceLayer
      render
      store={store}
      dispatch={() => {}}
      hitPad={4}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'reveal-a',
          kind: 'resize-x',
          rect: { x: 70, y: 0, w: 4, h: 30, z: 0 },
          reveal: { id: hidden, threshold: 15, direction: 1 },
        },
      ]}
      visible={{ x: scrollX, y: 0, w: 300, h: 30 }}
      placements={new Map([[frozen, { x: 0, y: 0, w: 50, h: 30, z: 2 }]])}
      sticky={new Map([[frozen, { x: 0 }]])}
    />
  );
  const { getByRole, rerender } = render(tree(0));
  const button = getByRole('button');
  button.focus();
  rerender(tree(40));
  expect(document.activeElement).toBe(button);
  expect([button.style.width, button.style.height]).toEqual(['0px', '0px']);
  fireEvent.keyDown(button, { key: 'Enter' });
  expect(store.truth.getNode(hidden)?.lifecycle.state).toBe('visible');
});

it('moves a segmented seam tab stop to the first exposed segment and keeps focus', () => {
  const store = seeded();
  const frozen = asNodeId('p');
  const tree = (x: number) => (
    <AffordanceLayer
      render
      store={store}
      dispatch={() => {}}
      hitPad={4}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[0, 1].map((row) => ({
        id: `seam-${row}`,
        kind: 'resize-x',
        keyboardGroup: 'seam',
        rect: { x: 70, y: row * 30, w: 4, h: 30, z: 0 },
        bounds: {
          orientation: 'horizontal',
          valueNow: 70,
          valueMin: 0,
          valueMax: 100,
          atMin: false,
          atMax: false,
        },
      }))}
      visible={{ x, y: 0, w: 300, h: 60 }}
      placements={new Map([[frozen, { x: 0, y: 0, w: 50, h: 30, z: 2 }]])}
      sticky={new Map([[frozen, { x: 0 }]])}
    />
  );
  const { getAllByRole, rerender } = render(tree(0));
  const handles = getAllByRole('separator');
  expect(handles.map((handle) => handle.tabIndex)).toEqual([0, -1]);
  handles[0]!.focus();
  rerender(tree(40));
  expect(handles.map((handle) => handle.tabIndex)).toEqual([-1, 0]);
  expect(document.activeElement).toBe(handles[0]);
});

it('leaves the next reveal its hit area when a frozen pane covers the one before', () => {
  const store = seeded();
  const frozen = asNodeId('p');
  const [first, second] = [asNodeId('a'), asNodeId('b')];
  for (const id of [first, second]) store.hideNode(id);
  const reveal = (id: NodeId, sticky?: { x: number }): Affordance => ({
    id: `reveal-${id}`,
    kind: 'resize-x',
    rect: { x: 60, y: 0, w: 4, h: 30, z: 2 },
    reveal: { id, threshold: 15, direction: 1 },
    ...(sticky ? { sticky } : {}),
  });
  const layer = (scrollX: number) => (
    <AffordanceLayer
      render
      store={store}
      dispatch={() => {}}
      hitPad={4}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[reveal(first), reveal(second, { x: 20 })]}
      visible={{ x: scrollX, y: 0, w: 300, h: 30 }}
      placements={new Map([[frozen, { x: 0, y: 0, w: 50, h: 30, z: 2 }]])}
      sticky={new Map([[frozen, { x: 0 }]])}
    />
  );
  const { container } = render(layer(40));
  const heights = [first, second].map(
    (id) =>
      container.querySelector<HTMLElement>(`[data-affordance-hit="reveal-${id}"]`)!.style.height,
  );
  expect(heights).toEqual(['0px', '30px']);
});

it.each([
  ['over', 1, 5, '20px'],
  ['under', 5, 1, '0px'],
])(
  'clips a window’s edge only where a frozen icon paints above it: window %s',
  (_name, iconZ, windowZ, height) => {
    const icon = asNodeId('icon');
    const window = asNodeId('window');
    const { container } = render(
      <AffordanceLayer
        render
        store={new Store()}
        dispatch={() => {}}
        hitPad={4}
        keyStep={1}
        tabStop
        onActiveChange={() => {}}
        affordances={[
          {
            id: 'desktop:resize:e:window',
            kind: 'resize-x',
            rect: { x: 30, y: 10, w: 4, h: 20, z: windowZ },
            childId: window,
            affects: [window],
            bounds: {
              orientation: 'horizontal',
              valueMin: 10,
              valueMax: 200,
              valueNow: 100,
              atMin: false,
              atMax: false,
            },
          },
        ]}
        visible={{ x: 0, y: 0, w: 300, h: 100 }}
        placements={
          new Map([
            [icon, { x: 0, y: 0, w: 50, h: 50, z: iconZ }],
            [window, { x: 10, y: 10, w: 24, h: 20, z: windowZ }],
          ])
        }
        sticky={new Map([[icon, { x: 0 }]])}
      />,
    );
    expect(
      container.querySelector<HTMLElement>('[data-affordance-hit="desktop:resize:e:window"]')?.style
        .height,
    ).toBe(height);
  },
);

it('forwards a custom sticky seam drag with its write set and unscrolled coordinates', () => {
  const dispatch = vi.fn();
  const written = new Set([asNodeId('pane')]);
  const { getByRole } = render(
    <AffordanceLayer
      render={({ affordance, dispatch }) => (
        <button
          type="button"
          onClick={() => {
            dispatch(
              {
                affordanceId: affordance.id,
                kind: 'drag',
                payload: {
                  dx: 2,
                  point: { x: affordance.rect.x + affordance.rect.w / 2 + 2, y: 20 },
                  grabOffset: { x: 0, y: 0 },
                },
              },
              written,
            );
          }}
        >
          Move seam
        </button>
      )}
      store={new Store()}
      dispatch={dispatch}
      hitPad={0}
      keyStep={10}
      tabStop={false}
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'resize-x-sticky',
          kind: 'resize-x',
          rect: { x: 98, y: 0, w: 4, h: 200, z: 2 },
          sticky: { x: 98 },
        },
      ]}
      visible={{ x: 75, y: 0, w: 300, h: 30 }}
    />,
  );
  fireEvent.click(getByRole('button', { name: 'Move seam' }));
  expect(dispatch).toHaveBeenCalledWith(
    {
      affordanceId: 'resize-x-sticky',
      kind: 'drag',
      payload: {
        dx: 2,
        point: { x: 102, y: 20 },
        rawPoint: { x: 177, y: 20 },
        grabOffset: { x: 0, y: 0 },
      },
    },
    written,
    undefined,
    expect.any(Function),
  );
});

it('uses the current scroll offset through a custom seam dispatch captured before scrolling', () => {
  const store = new Store();
  const dispatch = vi.fn();
  let current!: AffordanceRenderArgs['dispatch'];
  const tree = (x: number) => (
    <AffordanceLayer
      render={({ dispatch }) => {
        current = dispatch;
        return null;
      }}
      store={store}
      dispatch={dispatch}
      hitPad={0}
      keyStep={10}
      tabStop={false}
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'resize-x-sticky',
          kind: 'resize-x',
          rect: { x: 98, y: 0, w: 4, h: 200, z: 2 },
          sticky: { x: 98 },
        },
      ]}
      visible={{ x, y: 0, w: 300, h: 30 }}
    />
  );
  const { rerender } = render(tree(10));
  const held = current;
  rerender(tree(75));
  held({
    affordanceId: 'resize-x-sticky',
    kind: 'drag',
    payload: { dx: 2, point: { x: 177, y: 20 } },
  });
  expect(dispatch.mock.calls[0]?.[0]).toEqual({
    affordanceId: 'resize-x-sticky',
    kind: 'drag',
    payload: { dx: 2, point: { x: 102, y: 20 }, rawPoint: { x: 177, y: 20 } },
  });
});

describe('<Container> sticky placements', () => {
  it('holds a sticky pane at its inset while the rest scroll', () => {
    const { container, getByTestId } = render(<Scrolled store={seeded()} />);
    expect(left(container, '[data-node="p"]')).toBe('6px');
    scrollTo(getByTestId('scroller'), 120);
    expect(left(container, '[data-node="p"]')).toBe('126px');
    expect(left(container, '[data-node="a"]')).toBe('50px');
  });

  it('leaves a seam whole where the frozen pane over it is one the chrome omits', () => {
    const seam = (kind: string) => {
      const { container, getByTestId, unmount } = render(<Scrolled store={seeded(kind)} />);
      scrollTo(getByTestId('scroller'), 220);
      const hit = container.querySelector<HTMLElement>('[data-affordance-hit="resize-x-a"]');
      const style = hit && [hit.style.left, hit.style.height];
      unmount();
      return style;
    };
    const whole = seam('heading');
    expect(whole?.[0]).toBe('244px');
    expect(Number.parseFloat(whole![1]!)).toBeGreaterThan(0);
    expect(seam('panel')).not.toEqual(whole);
  });

  it('holds against the scroll in layout pixels under a scaled view', () => {
    const view = { x: 0, y: 0, scale: 0.5 };
    const { container, getByTestId } = render(<Scrolled store={seeded()} view={view} />);
    // The scroller sits outside the transform: 120 screen pixels is 240 layout.
    scrollTo(getByTestId('scroller'), 120);
    expect(left(container, '[data-node="p"]')).toBe('246px');
    expect(left(container, '[data-affordance-hit="resize-x-p"]')).toBe(`${240 + 6 + 40 - 2 - 4}px`);
  });

  it('shades the half of a sticky split target that is visible after scrolling', async () => {
    let controller!: DragController;
    const store = seeded();
    const ontoId = asNodeId('p');
    function Probe() {
      controller = useDragController();
      return null;
    }
    function Frame() {
      const scrollRef = useRef<HTMLDivElement>(null);
      return (
        <div ref={scrollRef} data-testid="scroller">
          <Container
            parentId={Z}
            chrome={chrome}
            viewport={{ w: 300, h: 30 }}
            scrollRef={scrollRef}
            edgeScroll={{ maxRate: 0 }}
            splitPreview="element"
            dropIntent={() => ({ kind: 'split', ontoId, axis: 'y', edge: 'start' })}
          />
        </div>
      );
    }
    const { container, getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider dragOverlay={null}>
            <Probe />
            <Frame />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const scroller = getByTestId('scroller');
    const box = scroller.querySelector('[data-node-container="z"]');
    if (!box) throw new Error('Expected a strip layout');
    box.getBoundingClientRect = () => new DOMRect(-scroller.scrollLeft, 0, 460, 30);
    scroller.getBoundingClientRect = () => new DOMRect(0, 0, 300, 30);
    Object.defineProperties(scroller, {
      clientWidth: { configurable: true, value: 300 },
      clientHeight: { configurable: true, value: 30 },
    });
    scrollTo(scroller, 120);
    await act(async () => {
      expect(controller.tryBegin(asNodeId('b'))).toBe(true);
      controller.updateHoverByPoint(10, 5);
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(left(container, '.windease-split-preview')).toBe('126px');
    const shade = container.querySelector('.windease-split-preview');
    expect(shade?.previousElementSibling?.getAttribute('data-node')).toBe('p');
    expect(shade?.nextElementSibling?.getAttribute('data-node')).toBe('a');
  });

  it('adjusts the shaded laid-out source by its projected sticky inset', () => {
    const sourceId = asNodeId('source');
    const rect = { x: 6, y: 0, w: 40, h: 18, z: 7 };
    expect(
      splitPreviewStyle(
        new Map([[sourceId, rect]]),
        {
          sourceId,
          laidOut: true,
          preview: undefined,
          drawSplit: { ontoId: 'p', axis: 'y', edge: 'start' },
        },
        { sticky: new Map([[sourceId, { x: 6 }]]), visible: { x: 120, y: 0, w: 300, h: 30 } },
      ),
    ).toMatchObject({ left: 126, top: 0, width: 40, height: 18, zIndex: 7 });
  });

  it('shades the destination when a same-parent split has no layout preview', () => {
    const sourceId = asNodeId('source');
    const ontoId = asNodeId('onto');
    const placements = new Map([
      [sourceId, { x: 0, y: 0, w: 100, h: 80, z: 0 }],
      [ontoId, { x: 100, y: 0, w: 100, h: 80, z: 0 }],
    ]);
    const state = {
      sourceId,
      laidOut: true,
      preview: undefined,
      drawSplit: { ontoId, axis: 'y' as const, edge: 'start' as const },
    };
    expect(splitPreviewStyle(placements, state, undefined, false)).toMatchObject({
      left: 100,
      top: 0,
      width: 100,
      height: 40,
    });
  });

  it('carries the sticky pane’s seam with it', () => {
    const { container, getByTestId } = render(<Scrolled store={seeded()} />);
    scrollTo(getByTestId('scroller'), 120);
    expect(left(container, '[data-affordance-hit="resize-x-p"]')).toBe(`${120 + 6 + 40 - 2 - 4}px`);
    expect(left(container, '[data-affordance-hit="resize-x-a"]')).toBe(`${50 + 200 - 2 - 4}px`);
  });

  it('does not ease the sticky pane’s position, which tracks every scroll frame', () => {
    const { container } = render(<Scrolled store={seeded()} />);
    const p = container.querySelector('[data-node="p"]') as HTMLElement;
    const a = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(p.style.transition).not.toContain('left');
    expect(a.style.transition).toContain('left');
  });

  it('reports the held position to keyboard navigation', async () => {
    const { getByTestId } = render(<Scrolled store={seeded()} />);
    const scroller = getByTestId('scroller');
    const box = scroller.querySelector<HTMLElement>(`[data-node-container="${Z}"]`);
    if (!box) throw new Error('Layout box is missing');
    box.getBoundingClientRect = () => new DOMRect(-scroller.scrollLeft, 0, 460, 30);
    scrollTo(scroller, 120);
    await waitFor(() => expect(registry?.rects.get('a')?.x).toBe(50 - 120));
    expect(registry?.rects.get('p')?.x).toBe(6);
  });
});

describe('<Zone> sticky placements', () => {
  function Preset() {
    const scrollRef = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={scrollRef} data-testid="scroller">
        <Zone
          id={Z}
          strategyId="strip"
          config={CONFIG}
          viewport={{ w: 300, h: 30 }}
          scrollRef={scrollRef}
        >
          {TABS.map(([id, w, sticky]) => (
            <Panel
              key={id}
              id={asNodeId(id)}
              placement={{ size: { w }, ...(sticky ? { sticky: true } : {}) }}
            />
          ))}
        </Zone>
      </div>
    );
  }

  it('holds a sticky panel at its inset while the rest scroll', () => {
    const { container, getByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Preset />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const box = (id: string) =>
      (container.querySelector(`[data-node="${id}"]`) as HTMLElement).parentElement as HTMLElement;
    expect(box('p').style.left).toBe('6px');
    scrollTo(getByTestId('scroller'), 120);
    expect(box('p').style.left).toBe('126px');
    expect(box('a').style.left).toBe('50px');
  });
});
