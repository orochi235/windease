import { act, fireEvent, render } from '@testing-library/react';
import { Suspense, startTransition, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  desktopStrategy,
  floatingStrategy,
  gridStrategy,
  pageStrategy,
  Store,
  stripStrategy,
  tilt,
  warp,
} from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { AffordanceLayer } from './affordances.js';
import { Container } from './Container.js';
import { Provider } from './Provider.js';
import { resolvedStrategy, samePressStrategy } from './press-binding.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');
const CONFIG = { resizable: true, gap: 0, padding: 0 };

function makeStore(s = new Store()): Store {
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'grid', config: CONFIG }, id: Z }),
  );
  s.showNode(Z);
  for (let i = 1; i <= 4; i++) {
    const nid = asNodeId(`w${i}`);
    s.registerNode(createNode({ kind: 'panel', id: nid, parentId: Z, meta: { title: `W${i}` } }));
    s.showNode(nid);
  }
  return s;
}

const tree = (store: Store) => (
  <Provider store={store}>
    <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
      <Container parentId={Z} chrome={() => null} viewport={{ w: 400, h: 400 }} affordances />
    </StrategyRegistryProvider>
  </Provider>
);

const spanOf = (s: Store, id: string) =>
  s.getNode(asNodeId(id))?.membership?.placement?.span as
    | { cols?: number; rows?: number }
    | undefined;

const gutterX = (c: HTMLElement) =>
  c.querySelector('[data-affordance-hit="resize-x-w1"]') as HTMLElement;

describe('grid gutters in the React layer', () => {
  it('moves an end-aligned track seam right with Right, and reaches both physical endpoints', () => {
    const store = makeStore();
    store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] }, justify: 'end' });
    const { container } = render(tree(store));
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    const position = () => Number(hit.getAttribute('aria-valuenow'));
    expect(position()).toBe(300);

    fireEvent.keyDown(hit, { key: 'ArrowRight' });

    expect(position()).toBe(308);
    expect(store.getContainerView(Z)?.config).toMatchObject({ tracks: { cols: [100, 92] } });
    fireEvent.keyDown(hit, { key: 'Home' });
    expect(position()).toBe(Number(hit.getAttribute('aria-valuemin')));
    fireEvent.keyDown(hit, { key: 'End' });
    expect(position()).toBe(Number(hit.getAttribute('aria-valuemax')));
  });

  it('reports a completed track resize when End repeats after Escape', () => {
    const store = makeStore();
    store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] }, justify: 'end' });
    const resized = vi.fn();
    store.events.on('seam.resized', resized);
    const { container } = render(tree(store));
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    fireEvent.keyDown(hit, { key: 'End' });
    fireEvent.keyDown(hit, { key: 'Escape' });
    fireEvent.keyDown(hit, { key: 'End', repeat: true });
    fireEvent.keyUp(hit, { key: 'End' });
    expect(resized).toHaveBeenCalledTimes(1);
  });

  it('reaches End from the live track position while bounds publication is throttled', () => {
    const store = makeStore(new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }));
    store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] }, justify: 'end' });
    store.flushNow();
    const { container } = render(tree(store));
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    const maximum = Number(hit.getAttribute('aria-valuemax'));
    expect(Number(hit.getAttribute('aria-valuenow'))).toBe(300);
    fireEvent.keyDown(hit, { key: 'ArrowLeft' });
    expect(Number(hit.getAttribute('aria-valuenow'))).toBe(300);

    fireEvent.keyDown(hit, { key: 'End' });
    act(() => store.flushNow());
    expect(Number(hit.getAttribute('aria-valuenow'))).toBe(maximum);
  });

  it('keeps the pointer press when the end-aligned seam switches tracks', () => {
    const store = makeStore();
    store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] }, justify: 'end' });
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Container parentId={Z} chrome={{}} viewport={{ w: 180, h: 180 }} affordances />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const hit = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    const config = () => store.getContainerView(Z)?.config;
    hit.getBoundingClientRect = () => DOMRect.fromRect({ x: 94, width: 12, height: 180 });
    fireEvent.pointerDown(hit, { pointerId: 1, clientX: 100, clientY: 30 });
    fireEvent.pointerMove(hit, { pointerId: 1, clientX: 80, clientY: 30 });
    expect(config()).toMatchObject({ tracks: { cols: [80, 100] } });

    hit.getBoundingClientRect = () => DOMRect.fromRect({ x: 74, width: 12, height: 180 });
    fireEvent.pointerMove(hit, { pointerId: 1, clientX: 100, clientY: 30 });
    fireEvent.pointerUp(hit, { pointerId: 1, clientX: 100, clientY: 30 });
    expect(config()).toMatchObject({ tracks: { cols: [80, 80] } });
  });

  it('does not continue a held strip seam as a grid span resize', () => {
    const store = makeStore();
    store.setStrategy(Z, 'strip');
    store.updateContainerConfig(Z, { axis: 'x', cols: 2, fill: true });
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider
          strategies={{ grid: gridStrategy, strip: stripStrategy } as never}
        >
          <Container parentId={Z} chrome={() => null} viewport={{ w: 400, h: 400 }} affordances />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const handle = gutterX(container);
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100, clientY: 10 });
    act(() => {
      store.setStrategy(Z, 'grid');
      store.flushNow();
    });
    expect(gutterX(container)).toBe(handle);
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 350, clientY: 10 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 350, clientY: 10 });
    expect(spanOf(store, 'w1')).toBeUndefined();
  });

  describe('when the provider changes the strategy under a held track seam', () => {
    function hold(pressSignature?: string, accessor = false) {
      const store = makeStore();
      store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] } });
      const ui = (grid: typeof gridStrategy) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ grid: grid as never }}>
            <Container parentId={Z} chrome={{}} viewport={{ w: 400, h: 400 }} affordances />
          </StrategyRegistryProvider>
        </Provider>
      );
      const { container, rerender } = render(
        ui(
          accessor
            ? {
                ...gridStrategy,
                get pressSignature() {
                  return pressSignature ?? 'first';
                },
              }
            : { ...gridStrategy, ...(pressSignature === undefined ? {} : { pressSignature }) },
        ),
      );
      const seam = () => container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
      const place = (x: number) => {
        seam().getBoundingClientRect = () => DOMRect.fromRect({ x: x - 6, width: 12, height: 400 });
      };
      const cols = () =>
        (store.truth.getNode(Z)!.container!.config as { tracks: { cols: number[] } }).tracks.cols;
      const move = (x: number) =>
        fireEvent.pointerMove(seam(), { pointerId: 1, clientX: x, clientY: 30 });
      place(100);
      fireEvent.pointerDown(seam(), { pointerId: 1, clientX: 100, clientY: 30 });
      move(120);
      expect(cols()[0]).toBe(120);
      place(120);
      return { store, cols, move, swap: (grid: typeof gridStrategy) => rerender(ui(grid)) };
    }

    it('ends the press for a replacement that keeps the seam and its panes', () => {
      const { cols, move, swap } = hold();
      swap({ ...gridStrategy, layout: (input) => gridStrategy.layout(input) });
      move(150);
      expect(cols()[0]).toBe(120);
    });

    it('ends the press when a prototype reducer changes', () => {
      class First {
        name = gridStrategy.name;
        layout = gridStrategy.layout;
        configSpec = gridStrategy.configSpec;
        reduce(...args: Parameters<NonNullable<typeof gridStrategy.reduce>>) {
          return gridStrategy.reduce?.(...args);
        }
      }
      class Second extends First {
        override reduce(..._args: Parameters<NonNullable<typeof gridStrategy.reduce>>) {
          return undefined;
        }
      }
      const store = makeStore();
      const binding = (strategy: object) =>
        resolvedStrategy(store, Z, new Map([['grid', strategy as typeof gridStrategy]]));
      expect(samePressStrategy(binding(new First()), binding(new Second()))).toBe(false);
      expect(samePressStrategy(binding(new First()), binding(new First()))).toBe(true);
    });

    it.each([
      ['page', (inner: ReturnType<typeof warp>) => pageStrategy(inner)],
      ['desktop', (inner: ReturnType<typeof warp>) => desktopStrategy(inner)],
      ['floating', (inner: ReturnType<typeof warp>) => floatingStrategy(inner)],
      ['warp', (inner: ReturnType<typeof warp>) => inner],
    ] as const)('includes warp pass signatures through %s', (_, wrap) => {
      const store = makeStore();
      const binding = (angle: number, signed = true) => {
        const pass = tilt({ tilt: angle });
        if (!signed) delete pass.pressSignature;
        const inner = { ...warp(gridStrategy, [pass]) };
        return resolvedStrategy(store, Z, new Map([['grid', wrap(inner as never) as never]]));
      };
      expect(samePressStrategy(binding(0.1), binding(0.2))).toBe(false);
      expect(samePressStrategy(binding(0.1), binding(0.1))).toBe(true);
      expect(samePressStrategy(binding(0.1), binding(0.2, false))).toBe(true);
    });

    it('keeps the press for a host that builds its strategy on every render', () => {
      const { cols, move, swap } = hold();
      swap({ ...gridStrategy });
      move(150);
      expect(cols()[0]).toBe(150);
    });

    it('keeps the press for the same strategy with its fields in another order', () => {
      const { cols, move, swap } = hold();
      swap(Object.fromEntries(Object.entries(gridStrategy).reverse()) as typeof gridStrategy);
      move(150);
      expect(cols()[0]).toBe(150);
    });

    it.each([
      ['equal', 'first', 150],
      ['changed', 'second', 120],
      ['missing', undefined, 150],
    ] as const)('handles %s strategy press signatures', (_, signature, expected) => {
      const { cols, move, swap } = hold('first');
      swap({ ...gridStrategy, ...(signature === undefined ? {} : { pressSignature: signature }) });
      move(150);
      expect(cols()[0]).toBe(expected);
    });

    it('compares getter-backed press signatures', () => {
      const { cols, move, swap } = hold('first', true);
      swap({
        ...gridStrategy,
        get pressSignature() {
          return 'second';
        },
      });
      move(150);
      expect(cols()[0]).toBe(120);
    });

    it('ends the press when the store switches the strategy away and back', () => {
      const { store, cols, move } = hold();
      act(() =>
        store.transact(() => {
          store.setStrategy(Z, 'strip');
          store.setStrategy(Z, 'grid');
        }),
      );
      move(150);
      expect(cols()[0]).toBe(120);
    });
  });

  it('gives the press point and the move point in the same unscrolled track', () => {
    const dispatch = vi.fn();
    const { getByRole } = render(
      <AffordanceLayer
        render
        affordances={[
          {
            id: 'resize-y-w1',
            kind: 'resize-y',
            rect: { x: 0, y: 98, w: 30, h: 4, z: 0 },
            sticky: { y: 98 },
            bounds: {
              orientation: 'vertical',
              valueMin: 1,
              valueNow: 1,
              valueMax: 3,
              atMin: true,
              atMax: false,
              pointerStep: 50,
            },
          },
        ]}
        dispatch={dispatch}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
        visible={{ x: 0, y: 120, w: 30, h: 200 }}
      />,
    );
    const handle = getByRole('separator');
    handle.getBoundingClientRect = () => DOMRect.fromRect({ y: 94, width: 30, height: 12 });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 5, clientY: 100 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 5, clientY: 101 });
    const { point, press } = dispatch.mock.calls[0]![0].payload;
    expect(point.y - press.point.y).toBe(1);
  });

  it('measures a held handle by the hit pad it is drawn with while a new one is suspended', async () => {
    const dispatch = vi.fn();
    const never = new Promise<never>(() => {});
    const Overlay = ({ wait }: { wait: boolean }) => {
      if (wait) throw never;
      return null;
    };
    let setPad!: (pad: number) => void;
    function Host() {
      const [pad, set] = useState(4);
      setPad = set;
      return (
        <Suspense>
          <AffordanceLayer
            render
            affordances={[{ id: 's', kind: 'resize-x', rect: { x: 98, y: 0, w: 4, h: 30, z: 0 } }]}
            dispatch={dispatch}
            store={STORE}
            hitPad={pad}
            keyStep={8}
            tabStop
            onActiveChange={() => {}}
          />
          <Overlay wait={pad !== 4} />
        </Suspense>
      );
    }
    const STORE = new Store();
    const { container } = render(<Host />);
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit]')!;
    handle.getBoundingClientRect = () => DOMRect.fromRect({ x: 94, width: 12, height: 30 });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 100, clientY: 5 });
    await act(async () => startTransition(() => setPad(20)));
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 110, clientY: 5 });
    expect(dispatch.mock.calls[0]![0].payload.point.x).toBe(110);
  });

  it.each([
    ['a range under one pixel to a fraction', 100.4, ['100', '100.4', '100.4']],
    ['a wider range in whole pixels', 150.4, ['100', '150', '150']],
  ])('reports %s through ARIA', (_, valueMax, expected) => {
    const { getByRole } = render(
      <AffordanceLayer
        render
        affordances={[
          {
            id: 'track-x-0',
            kind: 'resize-x',
            rect: { x: 98, y: 0, w: 4, h: 30, z: 0 },
            bounds: {
              orientation: 'horizontal',
              valueMin: 100,
              valueNow: valueMax,
              valueMax,
              atMin: false,
              atMax: true,
            },
          },
        ]}
        dispatch={() => {}}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    const seam = getByRole('separator');
    expect(['min', 'now', 'max'].map((name) => seam.getAttribute(`aria-value${name}`))).toEqual(
      expected,
    );
  });

  it('holds the grid track settle transition off through a final release write', () => {
    const store = makeStore();
    store.updateContainerConfig(Z, { cols: 2, tracks: { cols: [100, 100] }, justify: 'end' });
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <Container
            parentId={Z}
            chrome={() => <span>Pane</span>}
            viewport={{ w: 400, h: 400 }}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    const pane = container.querySelector<HTMLElement>('[data-node="w1"]')!;
    handle.getBoundingClientRect = () => DOMRect.fromRect({ x: 294, width: 12, height: 400 });
    expect(pane.style.transition).toContain('left');
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 300, clientY: 30 });
    fireEvent.pointerUp(handle, { pointerId: 1, clientX: 320, clientY: 30 });
    expect(store.getContainerView(Z)?.config).toMatchObject({ tracks: { cols: [100, 80] } });
    expect(pane.style.transition).toBe('');
  });

  it('exposes one keyboard stop for the visual pieces of a tracked divider', () => {
    const bounds = {
      orientation: 'horizontal' as const,
      valueNow: 100,
      valueMin: 10,
      valueMax: 200,
      atMin: false,
      atMax: false,
    };
    const { getAllByRole } = render(
      <AffordanceLayer
        render
        affordances={[0, 1, 2].map((row) => ({
          id: `track-x-0:row-${row}`,
          keyboardGroup: 'track-x-0',
          kind: 'resize-x',
          rect: { x: 98, y: row * 30, w: 4, h: 30, z: 0 },
          bounds,
        }))}
        dispatch={() => {}}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    expect(getAllByRole('separator').map((element) => element.tabIndex)).toEqual([0, -1, -1]);
  });

  it('reports a frozen gutter pointer relative to the unscrolled track', () => {
    const dispatch = vi.fn();
    const { getByRole } = render(
      <AffordanceLayer
        render
        affordances={[
          {
            id: 'track-x-0',
            kind: 'resize-x',
            rect: { x: 98, y: 0, w: 4, h: 30, z: 0 },
            sticky: { x: 98 },
            bounds: {
              orientation: 'horizontal',
              valueMin: 10,
              valueNow: 100,
              valueMax: 200,
              atMin: false,
              atMax: false,
            },
          },
        ]}
        dispatch={dispatch}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
        visible={{ x: 120, y: 0, w: 200, h: 30 }}
      />,
    );
    const gutter = getByRole('separator');
    gutter.getBoundingClientRect = () => DOMRect.fromRect({ x: 94, width: 12, height: 30 });
    fireEvent.pointerDown(gutter, { pointerId: 1, clientX: 100, clientY: 5 });
    fireEvent.pointerMove(gutter, { pointerId: 1, clientX: 101, clientY: 5 });
    expect(dispatch.mock.calls.map(([event]) => event)).toEqual([
      {
        affordanceId: 'track-x-0',
        kind: 'drag',
        payload: {
          dx: 1,
          dy: 0,
          point: { x: 101, y: 5 },
          rawPoint: { x: 221, y: 5 },
          grabOffset: { x: 0, y: -10 },
        },
      },
    ]);
  });
  it('reports the span in cells through ARIA', () => {
    const { container } = render(tree(makeStore()));
    const g = gutterX(container);
    expect(g.getAttribute('role')).toBe('separator');
    expect(g.getAttribute('aria-valuenow')).toBe('1');
    expect(g.getAttribute('aria-valuemax')).toBe('2');
  });

  it('moves one cell per key press, not eight pixels', () => {
    // The reason `bounds.step` exists: the container-level 8px default is
    // meaningless against a value counted in cells.
    const store = makeStore();
    const { container } = render(tree(store));
    fireEvent.keyDown(gutterX(container), { key: 'ArrowRight' });
    expect(spanOf(store, 'w1')?.cols).toBe(2);
  });

  it('comes back on the opposite arrow', () => {
    const store = makeStore();
    const { container } = render(tree(store));
    fireEvent.keyDown(gutterX(container), { key: 'ArrowRight' });
    fireEvent.keyDown(gutterX(container), { key: 'ArrowLeft' });
    expect(spanOf(store, 'w1')?.cols).toBe(1);
  });

  it('renders no gutter for a resize-locked item', () => {
    const store = makeStore();
    store.setLock(asNodeId('w1'), { resize: true });
    const { container } = render(tree(store));
    expect(container.querySelector('[data-affordance-hit="resize-x-w1"]')).toBeNull();
  });
});
