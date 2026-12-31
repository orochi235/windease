import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { Suspense, useContext } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type LayoutStrategy, Store, stripStrategy } from '../index.js';
import { Container } from './Container.js';
import { useLayoutContext } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { ResizeGestureContext } from './resize-gesture.js';
import { StrategyRegistryProvider } from './strategies.js';

function makeStore(): Store {
  const s = new Store();
  const z = asNodeId('z');
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      id: z,
    }),
  );
  s.showNode(z);
  const a = asNodeId('a');
  s.registerNode(createNode({ kind: 'panel', focus: true, id: a, parentId: z }));
  s.showNode(a);
  return s;
}

function renderContainer(resizing: boolean) {
  return render(
    <Provider store={makeStore()}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <ResizeGestureContext.Provider value={resizing}>
          <Container
            parentId={asNodeId('z')}
            chrome={() => null}
            viewport={{ w: 200, h: 100 }}
            settleMs={200}
          />
        </ResizeGestureContext.Provider>
      </StrategyRegistryProvider>
    </Provider>,
  );
}

function renderZone(resizing: boolean) {
  return render(
    <Provider store={new Store()}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <ResizeGestureContext.Provider value={resizing}>
          <Zone
            id={asNodeId('z')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 200, h: 100 }}
            settleMs={200}
          >
            <Panel id={asNodeId('a')} />
            <SettleProbe />
          </Zone>
        </ResizeGestureContext.Provider>
      </StrategyRegistryProvider>
    </Provider>,
  );
}

const child = (root: HTMLElement) => root.querySelector('[data-node="a"]') as HTMLElement;

/** Reports the settle time a Zone hands the children it places. */
function SettleProbe() {
  return <output data-testid="settle">{useLayoutContext().settleMs}</output>;
}

const settleOf = (root: HTMLElement) => root.querySelector('[data-testid="settle"]')?.textContent;

describe('a container inside one being resized by a drag', () => {
  it('keeps settle enabled in an independent store', () => {
    const { container } = render(
      <Provider store={new Store()}>
        <ResizeGestureContext.Provider value={true}>
          <Provider store={makeStore()}>
            <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
              <Container
                parentId={asNodeId('z')}
                chrome={() => null}
                viewport={{ w: 200, h: 100 }}
                settleMs={200}
              />
            </StrategyRegistryProvider>
          </Provider>
        </ResizeGestureContext.Provider>
      </Provider>,
    );
    expect(child(container).style.transition).toContain('200ms');
  });

  it('drops its settle transition, since the pointer is the motion', () => {
    expect(child(renderContainer(true).container).style.transition).toBe('');
  });

  it('keeps it when no ancestor is resizing', () => {
    expect(child(renderContainer(false).container).style.transition).toContain('200ms');
  });

  it('drops it in a declarative Zone too', () => {
    expect(settleOf(renderZone(true).container)).toBe('0');
  });

  it('keeps it in a declarative Zone when no ancestor is resizing', () => {
    expect(settleOf(renderZone(false).container)).toBe('200');
  });
});

describe('a seam drag that ends without a pointerup', () => {
  function renderRow() {
    const store = makeStore();
    const b = asNodeId('b');
    store.registerNode(createNode({ kind: 'panel', focus: true, id: b, parentId: asNodeId('z') }));
    store.showNode(b);
    const view = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Container
            parentId={asNodeId('z')}
            chrome={() => null}
            viewport={{ w: 200, h: 100 }}
            settleMs={200}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const seam = view.container.querySelector('[data-affordance-hit]') as HTMLElement;
    // jsdom has no pointer capture, so there would be none to lose.
    seam.setPointerCapture = () => {};
    fireEvent.pointerDown(seam, {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 1,
      clientX: 100,
      clientY: 0,
    });
    expect(child(view.container).style.transition).toBe('');
    return { ...view, store, seam };
  }

  it('restores the settle transition when the seam unmounts mid-drag', async () => {
    const { container, store } = renderRow();
    await act(async () => store.hideNode(asNodeId('b')));
    expect(container.querySelector('[data-affordance-hit]')).toBeNull();
    expect(child(container).style.transition).toContain('200ms');
  });

  it.each([
    ['the window blurs', () => fireEvent.blur(window)],
    ['the page goes away', () => fireEvent(window, new Event('pagehide'))],
    [
      'a chord lets the primary button go',
      () => fireEvent.mouseUp(window, { button: 0, buttons: 2, clientX: 100 }),
    ],
    [
      'the pointer returns with no button down',
      () =>
        fireEvent.pointerMove(window, {
          pointerId: 1,
          pointerType: 'mouse',
          button: -1,
          buttons: 0,
        }),
    ],
    [
      'the same pointer presses again elsewhere',
      () => fireEvent.pointerDown(document.body, { pointerId: 1, pointerType: 'mouse' }),
    ],
  ])('restores it when %s', (_, end) => {
    const { container } = renderRow();
    end();
    expect(child(container).style.transition).toContain('200ms');
  });

  it('restores it when the seam loses pointer capture', () => {
    const { container, seam } = renderRow();
    fireEvent.lostPointerCapture(seam, { pointerId: 1 });
    expect(child(container).style.transition).toContain('200ms');
  });

  it('keeps settling off when pointer-up applies a last resize sample', () => {
    const { container, seam, store } = renderRow();
    fireEvent.pointerUp(seam, { pointerId: 1, clientX: 130, clientY: 0 });
    expect(store.getPlacement(asNodeId('a')).size).toEqual({ w: 130 });
    expect(child(container).style.transition).toBe('');
  });

  it('keeps settling off when a release or a cancel follows an unpainted move', async () => {
    for (const [end, size] of [
      [fireEvent.pointerUp, { w: 130 }],
      [fireEvent.pointerCancel, undefined],
    ] as const) {
      const { container, seam, store, unmount } = renderRow();
      const at = { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 130, clientY: 0 };
      fireEvent.pointerMove(seam, at);
      expect(store.getPlacement(asNodeId('a')).size).toEqual({ w: 130 });
      end(seam, at);
      expect(store.getPlacement(asNodeId('a')).size).toEqual(size);
      expect(child(container).style.transition).toBe('');
      await waitFor(() => expect(child(container).style.transition).toContain('200ms'));
      unmount();
    }
  });

  it('settles at once when the last move has long been painted', async () => {
    const { container, seam } = renderRow();
    const at = { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: 130, clientY: 0 };
    fireEvent.pointerMove(seam, at);
    await new Promise((done) => setTimeout(done, 100));
    fireEvent.pointerUp(seam, at);
    expect(child(container).style.transition).toContain('200ms');
  });

  it('keeps settling off when the final sample changes only strategy state', () => {
    const stateful: LayoutStrategy<number> = {
      name: 'stateful',
      initialState: () => 0,
      layout: ({ items, state }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: state, y: 0, w: 50, h: 50, z: 0 }])),
        affordances: [{ id: 'seam', kind: 'drag-x', rect: { x: state, y: 0, w: 8, h: 50, z: 0 } }],
      }),
      reduce: (state, event) => (event.kind === 'drag' ? state + (event.payload.dx ?? 0) : state),
    };
    const store = makeStore();
    store.setStrategy(asNodeId('z'), 'stateful');
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ stateful: stateful as never }}>
          <Container
            parentId={asNodeId('z')}
            chrome={() => null}
            viewport={{ w: 200, h: 100 }}
            settleMs={200}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const seam = container.querySelector('[data-affordance-hit]')!;
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(seam, { pointerId: 1, clientX: 30, clientY: 0 });
    expect(child(container).style.left).toBe('30px');
    expect(child(container).style.transition).toBe('');
  });

  it('releases the old seam press when Suspense hides and reveals its DOM', () => {
    const store = makeStore();
    const zone = asNodeId('z');
    const b = asNodeId('b');
    store.registerNode(createNode({ id: b, parentId: zone }));
    store.showNode(b);
    const pending = new Promise<never>(() => {});
    function Block({ pendingUpdate }: { pendingUpdate: boolean }) {
      if (pendingUpdate) throw pending;
      return null;
    }
    const tree = (blocked: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Suspense fallback={<span>Pending</span>}>
            <Container
              parentId={zone}
              chrome={() => null}
              viewport={{ w: 200, h: 100 }}
              settleMs={200}
              affordances
            />
            <Block pendingUpdate={blocked} />
          </Suspense>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { container, rerender } = render(tree(false));
    const seam = container.querySelector('[data-affordance-hit]')!;
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 100, clientY: 0 });
    expect(child(container).style.transition).toBe('');
    rerender(tree(true));
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 145, clientY: 0 });
    rerender(tree(false));
    expect(child(container).style.transition).toContain('200ms');
    expect(store.getPlacement(asNodeId('a')).size).toBeUndefined();
    fireEvent.pointerDown(seam, { pointerId: 2, clientX: 100, clientY: 0 });
    fireEvent.pointerUp(seam, { pointerId: 2, clientX: 125, clientY: 0 });
    expect(store.getPlacement(asNodeId('a')).size).toEqual({ w: 125 });
  });
});

describe('a laid-out Panel', () => {
  // jsdom lays nothing out; the panel measures its own box for its viewport.
  class RO {
    constructor(private cb: ResizeObserverCallback) {}
    observe(el: Element) {
      this.cb(
        [{ target: el, contentRect: { width: 200, height: 100 } } as ResizeObserverEntry],
        this as never,
      );
    }
    unobserve() {}
    disconnect() {}
  }
  beforeEach(() => vi.stubGlobal('ResizeObserver', RO));
  afterEach(() => vi.unstubAllGlobals());

  function renderPanel(resizing: boolean) {
    return render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <ResizeGestureContext.Provider value={resizing}>
            <Zone
              id={asNodeId('z')}
              strategyId="strip"
              config={{ axis: 'x', fill: true }}
              viewport={{ w: 200, h: 100 }}
            >
              <Panel
                id={asNodeId('p')}
                container={{ strategyId: 'strip', config: { axis: 'x', fill: true } }}
                settleMs={250}
                affordances
              >
                <Panel id={asNodeId('a')} />
                <Panel id={asNodeId('b')} />
                <SettleProbe />
                <ResizingProbe />
              </Panel>
            </Zone>
          </ResizeGestureContext.Provider>
        </StrategyRegistryProvider>
      </Provider>,
    );
  }

  function ResizingProbe() {
    return <output data-testid="resizing">{String(useContext(ResizeGestureContext))}</output>;
  }

  it('hands its children its own settleMs', () => {
    expect(settleOf(renderPanel(false).container)).toBe('250');
  });

  it('drops it while an ancestor is resizing', () => {
    expect(settleOf(renderPanel(true).container)).toBe('0');
  });

  it('drops it and tells its descendants while its own seam is dragged', () => {
    const { container, getByTestId } = renderPanel(false);
    const seam = container.querySelector('[data-affordance-hit]') as HTMLElement;
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 100, clientY: 0 });
    expect(settleOf(container)).toBe('0');
    expect(getByTestId('resizing').textContent).toBe('true');
    fireEvent.pointerUp(seam, { pointerId: 1, clientX: 100, clientY: 0 });
    expect(settleOf(container)).toBe('250');
  });
});
