import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  deserialize,
  type NodeHints,
  Store,
  serialize,
  shelfStrategy,
  stripStrategy,
} from '../index.js';
import { Container } from './Container.js';
import { MeasuredContent } from './measure.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const Z = asNodeId('dock');
const A = asNodeId('a');
const B = asNodeId('b');

/** jsdom ships no ResizeObserver. This one reports a fixed extent per element
 *  so the measurement path can be driven at all. */
function installRO(heights: Record<string, number>) {
  class RO {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.#cb = cb;
    }
    observe(el: Element) {
      const owner = el.closest('[data-node]')?.getAttribute('data-node') ?? '';
      const height = heights[owner] ?? 0;
      this.#cb(
        [{ target: el, contentRect: { width: 200, height } } as ResizeObserverEntry],
        this as never,
      );
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', RO);
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

function tree(store: Store) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone
          id={Z}
          strategyId="strip"
          config={{ axis: 'y', fill: true }}
          viewport={{ w: 200, h: 400 }}
        >
          <Panel id={A} hints={{ sizing: { h: 'content' } }} data-testid="a" />
          <Panel id={B} data-testid="b" />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
}

describe('content sizing in the declarative path', () => {
  it.each(['panel', 'zone'] as const)('clears a hint a %s stops declaring', async (kind) => {
    const store = new Store();
    const ui = (hints?: NodeHints) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={Z}
            strategyId="strip"
            config={{}}
            viewport={{ w: 200, h: 400 }}
            {...(kind === 'zone' && hints ? { hints } : {})}
          >
            <Panel id={A} {...(kind === 'panel' && hints ? { hints } : {})} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const id = kind === 'panel' ? A : Z;
    const { rerender } = render(ui({ maxSize: { w: 50, h: 50 }, minSize: { w: 10, h: 10 } }));
    await act(async () => store.setHints(id, { preferredSize: { w: 30, h: 30 } }));

    await act(async () => rerender(ui({ minSize: { w: 10, h: 10 } })));
    expect(store.truth.getNode(id)?.hints).toEqual({
      minSize: { w: 10, h: 10 },
      preferredSize: { w: 30, h: 30 },
    });

    await act(async () => rerender(ui()));
    expect(store.truth.getNode(id)?.hints).toEqual({ preferredSize: { w: 30, h: 30 } });
  });

  it('carries a declared hints prop onto the node', () => {
    const store = new Store();
    render(tree(store));
    expect(store.getNode(A)?.hints).toEqual({ sizing: { h: 'content' } });
  });

  it('reconciles a hints change rather than freezing at registration', () => {
    const store = new Store();
    const Tree = ({ min }: { min: number }) => (
      <Provider store={store}>
        <Zone id={Z} strategyId="strip" config={{ axis: 'y' }}>
          <Panel id={A} hints={{ minSize: { w: 0, h: min } }} />
        </Zone>
      </Provider>
    );
    const { rerender } = render(<Tree min={10} />);
    expect(store.getNode(A)?.hints?.minSize?.h).toBe(10);
    rerender(<Tree min={40} />);
    expect(store.getNode(A)?.hints?.minSize?.h).toBe(40);
  });

  it('wraps a content-sized panel in a measurement box', () => {
    const store = new Store();
    const { getByTestId } = render(tree(store));
    expect(getByTestId('a').querySelector('.windease-measure')).not.toBeNull();
  });

  it('reuses the mounted measurement element with the restored pane record', async () => {
    const heights = { a: 60 };
    installRO(heights);
    const store = new Store();
    const { getByTestId } = render(tree(store));
    const pane = getByTestId('a');
    const box = pane.querySelector('.windease-measure');
    await waitFor(() => expect(pane.parentElement?.style.height).toBe('60px'));
    const snapshot = serialize(store);
    heights.a = 90;

    await act(async () => deserialize(store, snapshot));

    expect(getByTestId('a').querySelector('.windease-measure')).toBe(box);
    await waitFor(() => expect(getByTestId('a').parentElement?.style.height).toBe('90px'));
  });

  it('lets CSS inherit flow display and clears it on the same placed measurement box', () => {
    const observe = vi.fn();
    const view = (inheritLayout: boolean) => (
      <div style={{ display: 'block' }}>
        <MeasuredContent
          id={A}
          observe={observe}
          widthByContent={false}
          inheritLayout={inheritLayout}
        >
          Measured
        </MeasuredContent>
      </div>
    );
    const { container, rerender } = render(view(true));
    const measured = container.querySelector<HTMLElement>('.windease-measure');
    expect(measured?.style.display).toBe('inherit');
    rerender(view(false));
    expect(container.querySelector('.windease-measure')).toBe(measured);
    expect(measured?.style.display).toBe('');
  });

  it('measures imperative chrome only while its Zone places it', () => {
    const tree = (flow: boolean) => {
      const store = new Store();
      const child = createNode({ id: A, parentId: Z, hints: { sizing: { h: 'content' } } });
      return {
        store,
        child,
        ui: (
          <Provider store={store}>
            <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
              <Zone
                id={Z}
                strategyId="strip"
                config={{ axis: 'y' }}
                viewport={{ w: 200, h: 400 }}
                {...(flow ? { hints: { render: 'flow' } } : {})}
                renderImperative={() => <span data-testid="chrome">Chrome</span>}
              />
            </StrategyRegistryProvider>
          </Provider>
        ),
      };
    };
    for (const flow of [false, true]) {
      const { store, child, ui } = tree(flow);
      const { getByTestId } = render(ui);
      act(() => {
        store.registerNode(child);
        store.showNode(A);
        store.flushNow();
      });
      expect(getByTestId('chrome').parentElement?.style.display).toBe(flow ? 'contents' : '');
      cleanup();
    }
  });

  it('includes the Panel shell’s border and padding in its natural height', () => {
    installRO({ a: 60 });
    const { getByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={Z}
            strategyId="strip"
            config={{ axis: 'y', fill: true }}
            viewport={{ w: 200, h: 400 }}
          >
            <Panel
              id={A}
              hints={{ sizing: { h: 'content' } }}
              style={{ border: '1px solid', padding: '2px' }}
              data-testid="decorated"
            />
            <Panel id={B} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(getByTestId('decorated').parentElement?.style.height).toBe('66px');
  });

  it('remeasures decoration when inner content does not resize', async () => {
    installRO({ a: 60 });
    const store = new Store();
    const withPadding = (padding: number) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone
            id={Z}
            strategyId="strip"
            config={{ axis: 'y', fill: true }}
            viewport={{ w: 200, h: 400 }}
          >
            <Panel
              id={A}
              hints={{ sizing: { h: 'content' } }}
              style={{ padding }}
              data-testid="a"
            />
            <Panel id={B} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender, getByTestId } = render(withPadding(2));
    expect(getByTestId('a').parentElement?.style.height).toBe('64px');
    rerender(withPadding(12));
    await waitFor(() => expect(getByTestId('a').parentElement?.style.height).toBe('84px'));
  });

  it('leaves a panel that asked for nothing unmeasured', () => {
    const store = new Store();
    const { getByTestId } = render(tree(store));
    expect(getByTestId('b').querySelector('.windease-measure')).toBeNull();
  });

  it('asks the host for the unwrapped width and natural height of a width-measured pane', () => {
    const observe = vi.spyOn(ContainerHost.prototype, 'observeNatural');
    const store = new Store();
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone id={Z} strategyId="strip" config={{ axis: 'x' }} viewport={{ w: 400, h: 200 }}>
            <Panel id={A} hints={{ sizing: { w: 'content' } }} data-testid="a" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const call = observe.mock.calls.find(([id]) => id === A);
    observe.mockRestore();
    expect(call?.[3]).toEqual({ width: 'max-content', height: 'auto' });
  });

  it('reports the measured extent, so the pane lays out at its content', () => {
    installRO({ a: 120 });
    const store = new Store();
    render(tree(store));
    // 400 viewport, `a` measured at 120, `b` takes the rest under fill. The
    // strategy's extent lands on the absolute wrapper, not the shell div.
    const shell = document.querySelector('[data-node="a"]');
    if (!shell?.parentElement) throw new Error('no pane wrapper');
    expect((shell.parentElement as HTMLElement).style.height).toBe('120px');
  });

  it('keeps a measured Container pane’s observer across throttled focus publications', () => {
    installRO({ a: 120 });
    const store = new Store({ throttle: { notifyMs: 100 } });
    store.registerNode(
      createNode({ id: Z, container: { strategyId: 'strip', config: { axis: 'y' } } }),
    );
    store.registerNode(
      createNode({ id: A, parentId: Z, focus: true, hints: { sizing: { h: 'content' } } }),
    );
    store.showNode(Z);
    store.showNode(A);
    store.flushNow();
    const observe = vi.spyOn(ContainerHost.prototype, 'observeNatural');
    try {
      render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Container parentId={Z} viewport={{ w: 200, h: 400 }} chrome={() => <div />} />
          </StrategyRegistryProvider>
        </Provider>,
      );
      expect(observe.mock.calls.filter(([id]) => id === A)).toHaveLength(1);
      act(() => {
        store.focusNode(A);
        store.flushNow();
      });
      expect(observe.mock.calls.filter(([id]) => id === A)).toHaveLength(1);
    } finally {
      observe.mockRestore();
    }
  });

  it.each(['container', 'zone'] as const)(
    'keeps the upright probe width when a custom strategy withholds a turned pane in a %s',
    (mode) => {
      const store = new Store();
      const strategy = {
        ...stripStrategy,
        layout: ({ container }: Parameters<typeof stripStrategy.layout>[0]) =>
          container.h < 100
            ? { placements: new Map(), affordances: [], unplaced: [B] }
            : {
                placements: new Map([[B, { x: 0, y: 0, w: 80, h: 45, z: 0 }]]),
                affordances: [],
                channels: new Map([[B, { rotation: 90 }]]),
              },
      };
      if (mode === 'container') {
        store.registerNode(createNode({ id: Z, container: { strategyId: 'turn', config: {} } }));
        store.showNode(Z);
      }
      const content = () => <p>Content whose height depends on wrapping.</p>;
      const view = (w: number, h: number) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ turn: strategy as never }}>
            {mode === 'container' ? (
              <Container parentId={Z} viewport={{ w, h }} chrome={content} />
            ) : (
              <Zone id={Z} strategyId="turn" viewport={{ w, h }} renderImperative={content} />
            )}
          </StrategyRegistryProvider>
        </Provider>
      );
      const { container, rerender } = render(view(100, 100));
      act(() => {
        store.registerNode(createNode({ id: B, parentId: Z, hints: { sizing: { h: 'content' } } }));
        store.showNode(B);
      });
      expect(container.querySelector('.windease-measure')?.closest('[inert]')).toBeNull();
      rerender(view(120, 80));
      const probe = container.querySelector('.windease-measure')?.closest<HTMLElement>('[inert]');
      expect(probe?.style.width).toBe('45px');
    },
  );

  it.each(['container', 'imperative', 'declarative'] as const)(
    'keeps an offscreen height probe at its wrapping width in a %s',
    (mode) => {
      const store = new Store();
      const config = { axis: 'y', overflowMode: 'unplaced' };
      const hintsA = { preferredSize: { w: 100, h: 70 } };
      const hintsB = { preferredSize: { w: 100, h: 60 }, sizing: { h: 'content' } } as const;
      const paragraph = <p>Use enough words for this line to wrap in a narrow pane.</p>;
      if (mode === 'container') {
        store.registerNode(
          createNode({ id: Z, kind: 'zone', container: { strategyId: 'strip', config } }),
        );
        store.showNode(Z);
      }
      const view = (w: number, h: number, padding = 0) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            {mode === 'container' ? (
              <Container parentId={Z} viewport={{ w, h }} chrome={() => paragraph} />
            ) : (
              <Zone
                id={Z}
                strategyId="strip"
                config={{ ...config, padding }}
                viewport={{ w, h }}
                {...(mode === 'imperative' ? { renderImperative: () => paragraph } : {})}
              >
                {mode === 'declarative' && <Panel id={A} hints={hintsA} />}
                {mode === 'declarative' && (
                  <Panel id={B} hints={hintsB}>
                    {paragraph}
                  </Panel>
                )}
              </Zone>
            )}
          </StrategyRegistryProvider>
        </Provider>
      );
      const { container, rerender } = render(view(100, 100));
      if (mode !== 'declarative') {
        act(() => {
          store.registerNode(createNode({ id: A, parentId: Z, hints: hintsA }));
          store.registerNode(createNode({ id: B, parentId: Z, hints: hintsB }));
          store.showNode(A);
          store.showNode(B);
        });
      }
      const probe = () =>
        container.querySelector('.windease-measure')?.closest<HTMLElement>('[inert]');
      expect(probe()?.style.width).toBe('100px');
      rerender(view(120, 200));
      expect(probe()).toBeNull();
      rerender(view(120, 100));
      expect(probe()?.style).toMatchObject({
        width: '120px',
        left: '0px',
        height: '0px',
        overflow: 'clip',
      });
      rerender(view(140, 100));
      expect(probe()?.style.width).toBe('140px');
      if (mode === 'container') {
        act(() => {
          store.updateContainerConfig(Z, { padding: 10 });
          store.flushNow();
        });
      } else {
        rerender(view(140, 100, 10));
      }
      expect(probe()?.style.width).toBe('120px');
    },
  );

  it.each(['imperative', 'declarative'])(
    'measures unplaced %s shelf content before placing it',
    async (mode) => {
      const store = new Store();
      const measured = vi.fn();
      class RO {
        constructor(private callback: ResizeObserverCallback) {}
        observe(el: Element) {
          if (!el.classList.contains('windease-measure')) return;
          const box = el.closest('[inert]');
          if (!box) return;
          measured(box.getAttribute('aria-hidden'));
          this.callback(
            [{ target: el, contentRect: { width: 72, height: 36 } } as ResizeObserverEntry],
            this as never,
          );
        }
        unobserve() {}
        disconnect() {}
      }
      vi.stubGlobal('ResizeObserver', RO);
      const data = { sizing: { w: 'content', h: 'content' } } as const;
      const attach = () => {
        store.registerNode(createNode({ id: A, kind: 'panel', parentId: Z, hints: data }));
        store.showNode(A);
      };
      const renderChild = () => <button type="button">Content</button>;
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ shelf: shelfStrategy as never }}>
            <Zone
              id={Z}
              strategyId="shelf"
              viewport={{ w: 200, h: 150 }}
              {...(mode === 'imperative' ? { renderImperative: renderChild } : {})}
            >
              {mode === 'declarative' && (
                <Panel id={A} hints={data}>
                  {renderChild()}
                </Panel>
              )}
            </Zone>
          </StrategyRegistryProvider>
        </Provider>,
      );
      if (mode === 'imperative') await act(async () => attach());
      await waitFor(() => {
        expect(measured).toHaveBeenCalledWith('true');
        const live = container.querySelector<HTMLElement>('[data-node="a"]');
        expect(live?.closest('[inert]')).toBeNull();
        const box = mode === 'imperative' ? live : live?.parentElement;
        expect(box?.style.width).toBe('72px');
        expect(box?.style.height).toBe('36px');
      });
    },
  );

  it('renders without a ResizeObserver instead of throwing', () => {
    expect(globalThis.ResizeObserver).toBeUndefined();
    expect(() => render(tree(new Store()))).not.toThrow();
  });
});
