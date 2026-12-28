import { act, fireEvent, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeometrySource } from '../index.js';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { FocusProvider } from './focus/FocusProvider.js';
import { GeometryProvider, useGeometrySource } from './focus/useGeometrySource.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** jsdom reports every element at the page origin, so each preset's box is
 *  stubbed by the `data-node` id its own div carries. */
function stubRects(boxes: Record<string, Box>) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const id = this.getAttribute('data-node') ?? '';
    const b = boxes[id] ?? { x: 0, y: 0, w: 0, h: 0 };
    return {
      x: b.x,
      y: b.y,
      left: b.x,
      top: b.y,
      right: b.x + b.w,
      bottom: b.y + b.h,
      width: b.w,
      height: b.h,
      toJSON: () => ({}),
    } as DOMRect;
  });
}

function Probe({ onSource }: { onSource: (g: GeometrySource) => void }) {
  onSource(useGeometrySource());
  return null;
}

const ZONE = asNodeId('decl-zone');
const A = asNodeId('decl-a');
const B = asNodeId('decl-b');

function mount(opts: { focus?: boolean } = {}): {
  geometry: GeometrySource;
  container: HTMLElement;
} {
  const store = new Store();
  let geometry: GeometrySource | null = null;
  const wrap = (tree: ReactNode) => (opts.focus ? <FocusProvider>{tree}</FocusProvider> : tree);
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          {wrap(
            <>
              <Zone
                id={ZONE}
                strategyId="strip"
                config={{ axis: 'y', fill: true }}
                viewport={{ w: 100, h: 200 }}
              >
                <Panel id={A} />
                <Panel id={B} />
              </Zone>
              <Probe
                onSource={(g) => {
                  geometry = g;
                }}
              />
            </>,
          )}
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  if (!geometry) throw new Error('Probe never rendered');
  return { geometry: geometry as GeometrySource, container: view.container };
}

beforeEach(() => {
  stubRects({ [String(ZONE)]: { x: 40, y: 10, w: 100, h: 200 } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('preset geometry', () => {
  it.each(['Zone', 'Panel'] as const)(
    'reserves the %s strip slot of an undrawn pane and publishes it as unplaced',
    async (kind) => {
      const store = new Store();
      const undrawn = asNodeId('undrawn');
      let geometry!: GeometrySource;
      const child = <Panel id={A} />;
      const config = { axis: 'y' as const, fill: true };
      class TestResizeObserver {
        constructor(private callback: ResizeObserverCallback) {}
        observe(target: Element) {
          this.callback(
            [{ target, contentRect: { width: 100, height: 200 } } as ResizeObserverEntry],
            this,
          );
        }
        unobserve() {}
        disconnect() {}
      }
      vi.stubGlobal('ResizeObserver', TestResizeObserver);
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              {kind === 'Zone' ? (
                <Zone id={ZONE} strategyId="strip" config={config} viewport={{ w: 100, h: 200 }}>
                  {child}
                </Zone>
              ) : (
                <Zone
                  id={asNodeId('outer')}
                  strategyId="strip"
                  config={config}
                  viewport={{ w: 100, h: 200 }}
                >
                  <Panel id={ZONE} container={{ strategyId: 'strip', config }}>
                    {child}
                  </Panel>
                </Zone>
              )}
              <Probe onSource={(source) => (geometry = source)} />
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      await act(async () => {
        store.registerNode(createNode({ id: undrawn, parentId: ZONE, kind: 'panel', focus: true }));
        store.showNode(undrawn);
        store.setPinned(undrawn, 0);
      });
      await waitFor(() => {
        const box = container.querySelector<HTMLElement>(`[data-placement-box="${A}"]`);
        expect(box?.style.top).toBe('100px');
        expect(box?.style.height).toBe('100px');
        expect(geometry.rectOf(undrawn)).toBeNull();
        expect(geometry.isPlaced?.(undrawn)).toBe(false);
      });
    },
  );

  it('publishes no rect for a pane portaled out of the zone, and one once it is drawn inside', async () => {
    const store = new Store();
    const popup = document.createElement('div');
    document.body.append(popup);
    let geometry!: GeometrySource;
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone
              id={ZONE}
              strategyId="strip"
              config={{ axis: 'y', fill: true }}
              viewport={{ w: 100, h: 200 }}
            >
              <Panel id={A} />
              <div data-testid="inside" />
              {createPortal(<Panel id={B} />, popup)}
            </Zone>
            <Probe onSource={(source) => (geometry = source)} />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await waitFor(() => expect(geometry.rectOf(A)).not.toBeNull());
    expect(geometry.rectOf(B)).toBeNull();
    expect(store.getContainerView(ZONE)?.childOrder).toEqual([A, B]);
    await act(async () => getByTestId('inside').append(popup));
    await waitFor(() => expect(geometry.rectOf(B)).toMatchObject({ y: 110, h: 100 }));
  });

  it.each([
    [false, 0],
    [true, 0],
    [false, 50],
    [true, 50],
  ])(
    'reorders a placed JSX pane by keyboard only when the user owns the order (%s, %i ms dwell)',
    async (reorder, lifecycle) => {
      stubRects({ [String(ZONE)]: { x: 0, y: 0, w: 200, h: 100 } });
      const clock = new FakeClock();
      const store = new Store(lifecycle > 0 ? { throttle: { dwell: { lifecycle } }, clock } : {});
      const { getByTestId } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <GeometryProvider>
              <FocusProvider>
                <Zone
                  id={ZONE}
                  strategyId="strip"
                  config={{ axis: 'x', fill: true, ...(reorder ? { reorder: true } : {}) }}
                  viewport={{ w: 200, h: 100 }}
                >
                  <Panel id={A} data-testid="a" />
                  <Panel id={B} />
                </Zone>
              </FocusProvider>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      await act(async () => clock.advance(200));
      await act(async () => store.focusNode(A));
      await act(async () => clock.advance(200));
      await waitFor(() => expect(document.activeElement).toBe(getByTestId('a')));
      const reordered = vi.fn();
      store.events.on('node.reordered', reordered);
      await act(async () => {
        fireEvent.keyDown(getByTestId('a'), { key: 'ArrowRight', shiftKey: true });
      });
      expect(reordered).toHaveBeenCalledTimes(reorder ? 1 : 0);
      expect(store.truth.getContainerView(ZONE)?.childOrder).toEqual(reorder ? [B, A] : [A, B]);
    },
  );

  it('publishes a preset root own rect in document coordinates', () => {
    const { geometry } = mount();
    expect(geometry.rectOf(ZONE)).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 200 });
  });

  it('composes preset panes against that origin', () => {
    const { geometry } = mount();
    expect(geometry.rectOf(A)).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 100 });
    expect(geometry.rectOf(B)).toEqual({ x: 40, y: 110, z: 0, w: 100, h: 100 });
  });

  it('includes a nested Zone’s measured inset and its padding edge', () => {
    const inner = asNodeId('margin-zone');
    stubRects({
      decl: { x: 40, y: 10, w: 200, h: 100 },
      'margin-zone': { x: 80, y: 10, w: 120, h: 100 },
    });
    let geometry!: GeometrySource;
    render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone id={asNodeId('decl')} strategyId="strip" viewport={{ w: 200, h: 100 }}>
              <Zone
                id={inner}
                strategyId="strip"
                viewport={{ w: 120, h: 100 }}
                style={{ marginLeft: 40, borderLeft: '3px solid' }}
              >
                <Panel id={A} />
              </Zone>
            </Zone>
            <Probe
              onSource={(source) => {
                geometry = source;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(geometry.rectOf(A)?.x).toBe(83);
  });

  it('uses an already translated DOM origin under a flow Zone', () => {
    const inner = asNodeId('panned-zone');
    stubRects({ 'panned-zone': { x: 80, y: 10, w: 120, h: 100 } });
    let geometry!: GeometrySource;
    render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone hints={{ render: 'flow' }}>
              <Zone
                id={inner}
                strategyId="strip"
                viewport={{ w: 120, h: 100 }}
                view={{ x: 40, y: 0, scale: 1 }}
              >
                <Panel id={A} />
              </Zone>
            </Zone>
            <Probe
              onSource={(source) => {
                geometry = source;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(geometry.rectOf(A)?.x).toBe(80);
  });

  it('gives the first preset pane the tab stop, so a keyboard user can enter', () => {
    const { container } = mount({ focus: true });
    expect(container.querySelector(`[data-node="${A}"]`)?.getAttribute('tabindex')).toBe('0');
    expect(container.querySelector(`[data-node="${B}"]`)?.getAttribute('tabindex')).toBe('-1');
    // A zone declares no `focus`, so it is not a stop at all.
    expect(container.querySelector(`[data-node="${ZONE}"]`)?.getAttribute('tabindex')).toBeNull();
  });
});

const FLOW = asNodeId('decl-flow');
const F1 = asNodeId('decl-f1');
const F2 = asNodeId('decl-f2');

/** A preset that both hosts a container and renders in flow: the browser
 *  arranges the children, so their rects come from measurement. */
function mountFlow(): GeometrySource {
  const store = new Store();
  let geometry: GeometrySource | null = null;
  render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <Zone
            id={ZONE}
            strategyId="strip"
            config={{ axis: 'y', fill: true }}
            viewport={{ w: 100, h: 200 }}
          >
            <Panel
              id={FLOW}
              container={{ strategyId: 'strip', config: { axis: 'y', fill: true } }}
              hints={{ render: 'flow' }}
            >
              <Panel id={F1} />
              <Panel id={F2} />
            </Panel>
          </Zone>
          <Probe
            onSource={(g) => {
              geometry = g;
            }}
          />
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  if (!geometry) throw new Error('Probe never rendered');
  return geometry as GeometrySource;
}

describe('preset geometry — flow', () => {
  it('keeps a nested Zone pan in published geometry when the Store switches it to flow', async () => {
    const store = new Store();
    let geometry!: GeometrySource;
    const pan = { x: 80, y: 0, scale: 1 };
    stubRects({
      [String(ZONE)]: { x: 40, y: 10, w: 100, h: 200 },
      [String(FLOW)]: { x: 120, y: 10, w: 100, h: 200 },
      [String(F1)]: { x: 120, y: 10, w: 100, h: 80 },
    });
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone
              id={ZONE}
              strategyId="strip"
              config={{ fill: true }}
              viewport={{ w: 100, h: 200 }}
            >
              <Zone
                id={FLOW}
                strategyId="strip"
                viewport={{ w: 100, h: 200 }}
                view={pan}
                data-testid="nested"
              >
                <Panel id={F1} />
              </Zone>
            </Zone>
            <Probe
              onSource={(value) => {
                geometry = value;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );

    await act(async () => store.setHints(FLOW, { render: 'flow' }));

    expect(getByTestId('nested').style.transform).toContain('translate(80px, 0px)');
    await waitFor(() => {
      expect(geometry.rectOf(F1)?.x).toBe(120);
      expect(geometry.rectOf(F1)?.h).toBe(80);
    });
  });

  beforeEach(() => {
    stubRects({
      [String(ZONE)]: { x: 40, y: 10, w: 100, h: 200 },
      // The flow box fills the zone, so its measured origin and the origin
      // composed from its placement agree and the children need no shift.
      [String(FLOW)]: { x: 40, y: 10, w: 100, h: 200 },
      [String(F1)]: { x: 40, y: 10, w: 100, h: 60 },
      [String(F2)]: { x: 40, y: 70, w: 100, h: 90 },
    });
  });

  it('measures the children a flow preset let the browser arrange', async () => {
    const geometry = mountFlow();
    await waitFor(() => {
      expect(geometry.rectOf(F1)).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 60 });
    });
    expect(geometry.rectOf(F2)).toEqual({ x: 40, y: 70, z: 0, w: 100, h: 90 });
  });
});
