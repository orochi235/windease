import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ReactNode, Suspense, startTransition, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { type Affordance, asNodeId, createNode, desktopStrategy, Store } from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { AffordanceLayer, type AffordanceRenderArgs } from './affordances.js';
import { type ChromeMap, Container, Panel, Zone } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const ZONE = asNodeId('z');
const CHROME: ChromeMap = { window: ({ node }) => <div>{String(node.id)}</div> };
const STRATEGIES = { desktop: desktopStrategy() as never };

function renderDesktop(
  config: Record<string, unknown>,
  props: { affordanceTabStops?: boolean; overlay?: ReactNode } = {},
  width = 50,
  store = new Store(),
) {
  store.registerNode(
    createNode({ kind: 'zone', id: ZONE, container: { strategyId: 'desktop', config } }),
  );
  for (const [id, x] of [
    ['a', 0],
    ['b', 20],
  ] as const) {
    store.registerNode(
      createNode({
        kind: 'window',
        id: asNodeId(id),
        parentId: ZONE,
        placement: { x, y: 0 },
        hints: { preferredSize: { w: width, h: 50 } },
        meta: { title: id },
      }),
    );
    store.showNode(asNodeId(id));
  }
  store.flushNow();
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <Container
          parentId={ZONE}
          {...(props.overlay === undefined ? { chrome: CHROME } : {})}
          viewport={{ w: 200, h: 100 }}
          affordances
          {...props}
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const hit = (id: string) =>
    view.container.querySelector(`[data-affordance-hit="${id}"]`) as HTMLElement;
  return { store, hit };
}

const placementOf = (store: Store, id: string) =>
  store.getNode(asNodeId(id))?.membership?.placement ?? {};

describe('desktop affordances in <Container>', () => {
  it.each([
    ['release', (el: HTMLElement) => fireEvent.pointerUp(el, { pointerId: 1 })],
    ['escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
  ])(
    'keeps the browser from dragging or selecting text under a held title bar, until %s',
    (_end, end) => {
      const { hit } = renderDesktop({ drag: true });
      const text = document.body.appendChild(document.createElement('p'));
      onTestFinished(() => text.remove());
      // A selection's own drag starts on the selected element, never on the handle.
      const starts = (type: string) =>
        text.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
      const bar = hit('desktop:drag:a');
      fireEvent.pointerDown(bar, { pointerId: 1, clientX: 5, clientY: 5 });
      expect(starts('dragstart')).toBe(false);
      expect(starts('selectstart')).toBe(false);
      end(bar);
      expect(starts('dragstart')).toBe(true);
      expect(starts('selectstart')).toBe(true);
    },
  );

  it('controls the windows an overlay draws in place of chrome', () => {
    const { store, hit } = renderDesktop(
      { drag: true, controls: ['close'] },
      { overlay: <i>windows</i> },
    );
    const requests = vi.fn();
    store.events.on('node.closeRequested', requests);
    for (const id of ['a', 'b']) expect(hit(`desktop:drag:${id}`)).not.toBeNull();
    expect(Number(hit('desktop:drag:b').style.zIndex)).toBeGreaterThan(
      Number(hit('desktop:drag:a').style.zIndex),
    );
    fireEvent.click(hit('desktop:close:b'));
    expect(requests).toHaveBeenCalledOnce();
  });

  it('keeps controls for marked panes and minimized panes as overlay markers change', async () => {
    let mark!: (id: string) => void;
    function Overlay() {
      const [id, setId] = useState('a');
      mark = setId;
      return <div data-node={id} />;
    }
    const { store, hit } = renderDesktop(
      { drag: true, controls: ['close', 'minimize'] },
      { overlay: <Overlay /> },
    );
    expect(hit('desktop:close:a')).not.toBeNull();
    expect(hit('desktop:close:b')).toBeNull();
    await act(async () => mark('b'));
    expect(hit('desktop:close:a')).toBeNull();
    expect(hit('desktop:close:b')).not.toBeNull();
    await act(async () => store.patchPlacement(asNodeId('a'), { minimized: true }));
    expect(hit('desktop:minimize:a')).not.toBeNull();
  });

  it.each(['press', 'close listener'] as const)(
    'does not activate or raise a replacement after a %s',
    (phase) => {
      const { store, hit } = renderDesktop({ controls: ['close'], raise: 'click' });
      const a = asNodeId('a');
      const b = asNodeId('b');
      const close = hit('desktop:close:a');
      const replace = () =>
        store.transact(() => {
          store.unregisterNode(a);
          store.registerNode(
            createNode({
              id: a,
              parentId: ZONE,
              kind: 'window',
              hints: { preferredSize: { w: 50, h: 50 } },
            }),
          );
          store.showNode(a);
          store.setChildOrder(ZONE, [a, b]);
        });
      const requests = vi.fn();
      store.events.on('node.closeRequested', (request) => {
        requests(request);
        if (phase === 'close listener') replace();
      });
      fireEvent.pointerDown(close, { pointerId: 1, button: 0 });
      if (phase === 'press') act(replace);
      fireEvent.click(close, { detail: 1 });
      expect(requests).toHaveBeenCalledTimes(phase === 'press' ? 0 : 1);
      expect(store.truth.getNode(ZONE)?.container?.childOrder).toEqual([a, b]);
    },
  );

  it.each(['store', 'parent', 'suspense'] as const)(
    'retires the old custom dispatch and active report across %s',
    (boundary) => {
      const original = new Store();
      const fresh = new Store();
      const forwarded = vi.fn();
      const active = vi.fn();
      const aff: Affordance = {
        id: 'track',
        kind: 'resize-x',
        rect: { x: 0, y: 0, w: 4, h: 60, z: 0 },
      };
      const pending = new Promise<never>(() => {});
      function Block({ waiting }: { waiting: boolean }) {
        if (waiting) throw pending;
        return null;
      }
      let start!: () => void;
      let move!: () => void;
      const scene = (changed: boolean) => (
        <Suspense fallback={<span>Pending</span>}>
          <AffordanceLayer
            store={changed && boundary === 'store' ? fresh : original}
            parentId={changed && boundary === 'parent' ? asNodeId('other') : ZONE}
            render={({ onActive, dispatch }) => {
              start = () => onActive(true);
              move = () => dispatch({ kind: 'drag', affordanceId: aff.id, payload: { dx: 20 } });
              return <span>Handle</span>;
            }}
            affordances={[aff]}
            dispatch={forwarded}
            onActiveChange={active}
            hitPad={4}
            keyStep={8}
            tabStop
          />
          <Block waiting={changed && boundary === 'suspense'} />
        </Suspense>
      );
      const { rerender } = render(scene(false));
      const stale = move;
      act(start);
      expect(active).toHaveBeenLastCalledWith('track', undefined);
      rerender(scene(true));
      act(stale);
      expect(active.mock.lastCall?.[0]).toBeNull();
      expect(forwarded).not.toHaveBeenCalled();
      if (boundary === 'suspense') rerender(scene(false));
      act(stale);
      expect(forwarded).not.toHaveBeenCalled();
      act(move);
      expect(forwarded).toHaveBeenCalledOnce();
    },
  );

  it("draws each window's drag band at that window's depth", () => {
    const { hit } = renderDesktop({ drag: true });
    expect(hit('desktop:drag:a').style.zIndex).toBe('1');
    expect(hit('desktop:drag:b').style.zIndex).toBe('2');
  });

  it('omits child-owned controls for a kind with no chrome', () => {
    const { store, hit } = renderDesktop({ drag: true, closable: true });
    const id = asNodeId('undrawn');
    act(() => {
      store.registerNode(
        createNode({
          id,
          kind: 'undrawn',
          parentId: ZONE,
          hints: { preferredSize: { w: 50, h: 50 } },
        }),
      );
      store.showNode(id);
    });
    expect(hit('desktop:drag:a')).not.toBeNull();
    expect(hit('desktop:drag:undrawn')).toBeNull();
    expect(hit('desktop:close:undrawn')).toBeNull();
  });

  it('keeps a click press when another pointer is canceled', () => {
    const { store, hit } = renderDesktop({ controls: ['close'] });
    const close = hit('desktop:close:a');
    const request = vi.fn();
    store.events.on('node.closeRequested', request);
    fireEvent.pointerDown(close, { pointerId: 1, button: 0 });
    fireEvent.pointerDown(close, { pointerId: 2, button: 0 });
    fireEvent.pointerCancel(close, { pointerId: 2 });
    const click = new PointerEvent('click', { bubbles: true, detail: 1, pointerId: 1 });
    fireEvent(close, click);
    expect(request).toHaveBeenCalledOnce();
  });

  it('raises from custom clicks only while the pane still belongs to that desktop', () => {
    const store = new Store();
    const destination = asNodeId('destination');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const c = asNodeId('c');
    for (const id of [ZONE, destination]) {
      store.registerNode(
        createNode({ id, container: { strategyId: 'desktop', config: { raise: 'click' } } }),
      );
    }
    for (const [id, parentId] of [
      [a, ZONE],
      [b, ZONE],
      [c, destination],
    ] as const) {
      store.registerNode(createNode({ id, parentId, placement: { size: { w: 80, h: 60 } } }));
      store.showNode(id);
    }
    const control: Affordance = {
      id: 'desktop:minimize:a',
      kind: 'click',
      childId: a,
      rect: { x: 0, y: 0, w: 16, h: 16, z: 0 },
    };
    const { getByRole } = render(
      <AffordanceLayer
        render={({ affordance, dispatch }) => (
          <button
            type="button"
            onClick={() => dispatch({ kind: 'click', affordanceId: affordance.id, payload: {} })}
          >
            Minimize
          </button>
        )}
        affordances={[control]}
        dispatch={(_event, _written, _held, _permits, onDispatched) => onDispatched?.(control)}
        store={store}
        parentId={ZONE}
        tabStop
        hitPad={4}
        keyStep={8}
        onActiveChange={() => {}}
      />,
    );
    const minimize = getByRole('button', { name: 'Minimize' });
    fireEvent.click(minimize);
    expect(store.truth.getNode(ZONE)?.container?.childOrder).toEqual([a, b]);
    expect(store.truth.getNode(a)?.membership?.placement.rank).toBe(1);
    act(() => {
      store.moveNode(a, destination, 0);
      store.flushNow();
    });
    const before = store.truth.getNode(a)?.membership?.placement.rank;
    fireEvent.click(minimize);
    expect(store.truth.getNode(a)?.membership?.placement.rank).toBe(before);
    expect(store.truth.getNode(destination)?.container?.childOrder).toEqual([a, c]);
  });

  it('keeps the paint order when a rendered control is no longer admitted', () => {
    const { store, hit } = renderDesktop({ raise: 'click', minimizable: true });
    const minimize = hit('desktop:minimize:a');
    expect(minimize).not.toBeNull();
    act(() => {
      store.updateContainerConfig(ZONE, { raise: 'click', minimizable: false });
      fireEvent.click(minimize);
    });
    expect(store.truth.getNode(ZONE)?.container?.childOrder).toEqual(['a', 'b']);
  });

  it('keeps existing resize edges above a newly enabled drag band', async () => {
    const { store, hit } = renderDesktop({ drag: false, resizable: true });
    const top = hit('desktop:resize:n:a');
    expect(top).not.toBeNull();
    expect(hit('desktop:drag:a')).toBeNull();
    await act(async () => store.updateContainerConfig(ZONE, { drag: true }));
    const band = hit('desktop:drag:a');
    expect(hit('desktop:resize:n:a')).toBe(top);
    expect(band.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('pads desktop edges away from a narrow title drag slot', () => {
    const { hit } = renderDesktop(
      {
        drag: true,
        resizable: ['w', 'e'],
        edgeSize: 12,
        controls: ['close', 'minimize', 'zoom', 'depth'],
      },
      {},
      40,
    );
    const west = hit('desktop:resize:w:a');
    const east = hit('desktop:resize:e:a');
    const drag = hit('desktop:drag:a');
    const controlsStart = Number.parseFloat(hit('desktop:close:a').style.left);
    const westEnd = Number.parseFloat(west.style.left) + Number.parseFloat(west.style.width);
    expect(Number.parseFloat(west.style.left)).toBeLessThan(0);
    const drawnWest = west.firstElementChild as HTMLElement;
    expect(westEnd).toBe(
      Number.parseFloat(west.style.left) +
        Number.parseFloat(drawnWest.style.left) +
        Number.parseFloat(drawnWest.style.width),
    );
    expect(westEnd).toBeLessThan(controlsStart);
    expect(
      Number.parseFloat(drag.style.left) + Number.parseFloat(drag.style.width),
    ).toBeGreaterThan(westEnd);
    expect(
      Number.parseFloat(east.style.left) + Number.parseFloat(east.style.width),
    ).toBeGreaterThan(40);
  });

  it('pads a northwest corner only outward on both axes', () => {
    const { hit } = renderDesktop({ drag: true, resizable: true });
    const corner = hit('desktop:resize:nw:a');
    const drawn = corner.firstElementChild as HTMLElement;
    expect(Number.parseFloat(corner.style.left)).toBe(-4);
    expect(Number.parseFloat(corner.style.top)).toBe(-4);
    expect(Number.parseFloat(corner.style.width) - 4).toBe(Number.parseFloat(drawn.style.width));
    expect(Number.parseFloat(corner.style.height) - 4).toBe(Number.parseFloat(drawn.style.height));
  });

  it.each([
    [74, 40, 80],
    [76, 40, 80],
    [76, 0, 86],
  ])(
    'clips the south edge at %i only for an occluding pager at depth %i',
    (y, barDepth, edgeEnd) => {
      const dispatch = vi.fn();
      const { container, getByRole } = render(
        <AffordanceLayer
          render
          affordances={[
            { id: 'desktop:resize:s:a', kind: 'resize-y', rect: { x: 0, y, w: 90, h: 6, z: 30 } },
            {
              id: 'page:0',
              kind: 'click',
              rect: { x: 0, y: 80, w: 100, h: 20, z: barDepth },
              label: 'First page',
            },
          ]}
          dispatch={dispatch}
          store={new Store()}
          hitPad={4}
          keyStep={8}
          tabStop
          onActiveChange={() => {}}
        />,
      );
      const edge = container.querySelector<HTMLElement>(
        '[data-affordance-hit="desktop:resize:s:a"]',
      )!;
      expect(edge.style.width).toBe('90px');
      expect(Number.parseFloat(edge.style.top) + Number.parseFloat(edge.style.height)).toBe(
        edgeEnd,
      );
      fireEvent.click(getByRole('button', { name: 'First page' }));
      expect(dispatch.mock.lastCall?.[0]).toEqual({
        affordanceId: 'page:0',
        kind: 'click',
        payload: {},
      });
    },
  );

  it('keeps the resize area beside a page button that covers one end of the edge', () => {
    const { container, getByRole } = render(
      <AffordanceLayer
        render
        affordances={[
          { id: 'resize-y-a', kind: 'resize-y', rect: { x: 0, y: 76, w: 200, h: 6, z: 0 } },
          {
            id: 'page:0',
            kind: 'click',
            rect: { x: 150, y: 78, w: 100, h: 20, z: 0 },
            label: 'First page',
          },
        ]}
        dispatch={vi.fn()}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    const edge = container.querySelector<HTMLElement>('[data-affordance-hit="resize-y-a"]')!;
    const button = getByRole('button', { name: 'First page' });
    expect([edge.style.top, edge.style.width, edge.style.height]).toEqual([
      '72px',
      '200px',
      '14px',
    ]);
    expect(Number(button.style.zIndex)).toBeGreaterThanOrEqual(Number(edge.style.zIndex));
    expect(edge.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('paints a click control at its explicit depth', () => {
    const { getByRole } = render(
      <AffordanceLayer
        render
        affordances={[
          {
            id: 'close',
            kind: 'click',
            rect: { x: 0, y: 0, w: 10, h: 10, z: 1 },
            paintDepth: 5,
            label: 'Close',
          },
        ]}
        dispatch={vi.fn()}
        store={new Store()}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    expect(getByRole('button', { name: 'Close' }).style.zIndex).toBe('5');
  });

  it.each(['Enter', ' '])(
    'refuses a %j press held across its window’s replacement',
    async (key) => {
      const store = new Store();
      const id = asNodeId('a');
      store.registerNode(
        createNode({ kind: 'zone', id: ZONE, container: { strategyId: 'desktop', config: {} } }),
      );
      const open = () => {
        store.registerNode(createNode({ kind: 'window', id, parentId: ZONE }));
        store.showNode(id);
      };
      open();
      const dispatch = vi.fn();
      const { getByRole } = render(
        <AffordanceLayer
          render
          affordances={[
            {
              id: 'minimize',
              kind: 'click',
              childId: id,
              rect: { x: 0, y: 0, w: 10, h: 10, z: 1 },
              name: 'Minimize',
            },
          ]}
          dispatch={dispatch}
          store={store}
          parentId={ZONE}
          hitPad={4}
          keyStep={8}
          tabStop
          onActiveChange={() => {}}
        />,
      );
      const button = getByRole('button', { name: 'Minimize' });
      fireEvent.keyDown(button, { key });
      fireEvent.click(button, { detail: 0 });
      expect(dispatch).toHaveBeenCalledTimes(1);
      act(() => {
        store.unregisterNode(id);
        open();
      });
      fireEvent.click(button, { detail: 0 });
      expect(dispatch).toHaveBeenCalledTimes(1);
      fireEvent.blur(button);
      // Drawn for the replacement once the store has published it.
      await act(async () => {});
      fireEvent.click(button, { detail: 0 });
      expect(dispatch).toHaveBeenCalledTimes(2);
    },
  );

  it('clicks once for a held Enter, and again for the next press', () => {
    const { store, hit } = renderDesktop({ controls: ['close'] });
    const requests = vi.fn();
    store.events.on('node.closeRequested', requests);
    const close = hit('desktop:close:a');
    for (const repeat of [false, true, true]) {
      fireEvent.keyDown(close, { key: 'Enter', repeat });
      fireEvent.click(close, { detail: 0 });
    }
    expect(requests).toHaveBeenCalledOnce();
    fireEvent.keyUp(close, { key: 'Enter' });
    fireEvent.keyDown(close, { key: 'Enter' });
    fireEvent.click(close, { detail: 0 });
    expect(requests).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])(
    'keeps overlapping Enter and Space presses independent (Space first: %s)',
    (spaceFirst) => {
      const { store, hit } = renderDesktop({ controls: ['close'] });
      const requests = vi.fn();
      store.events.on('node.closeRequested', requests);
      const close = hit('desktop:close:a');
      if (spaceFirst) fireEvent.keyDown(close, { key: ' ' });
      fireEvent.keyDown(close, { key: 'Enter' });
      fireEvent.click(close, { detail: 0 });
      if (!spaceFirst) fireEvent.keyDown(close, { key: ' ' });
      fireEvent.keyDown(close, { key: 'Enter', repeat: true });
      fireEvent.click(close, { detail: 0 });
      expect(requests).toHaveBeenCalledOnce();
      fireEvent.keyUp(close, { key: ' ' });
      fireEvent.click(close, { detail: 0 });
      expect(requests).toHaveBeenCalledTimes(2);
    },
  );

  it('ignores an Enter repeat begun elsewhere while Space is held', () => {
    const { store, hit } = renderDesktop({ controls: ['close'] });
    const requests = vi.fn();
    store.events.on('node.closeRequested', requests);
    const close = hit('desktop:close:a');
    fireEvent.keyDown(close, { key: ' ' });
    fireEvent.keyDown(close, { key: 'Enter', repeat: true });
    fireEvent.click(close, { detail: 0 });
    expect(requests).not.toHaveBeenCalled();
    fireEvent.keyUp(close, { key: ' ' });
    fireEvent.click(close, { detail: 0 });
    expect(requests).toHaveBeenCalledOnce();
  });

  it('spends a held Space when Enter changes the button action', async () => {
    const { store, hit } = renderDesktop({ controls: ['minimize'] });
    const button = hit('desktop:minimize:a');
    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.click(button, { detail: 0 });
    fireEvent.keyUp(button, { key: 'Enter' });
    await act(async () => store.flushNow());
    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.click(button, { detail: 0 });
    expect(placementOf(store, 'a')).toMatchObject({ minimized: true });
  });

  it('keeps a second Space press bound when the first one’s cleanup runs under it', () => {
    vi.useFakeTimers();
    try {
      const { store, hit } = renderDesktop({ controls: ['close'] });
      const requests = vi.fn();
      store.events.on('node.closeRequested', requests);
      const close = hit('desktop:close:a');
      fireEvent.keyDown(close, { key: ' ' });
      fireEvent.keyUp(close, { key: ' ' });
      fireEvent.click(close, { detail: 0 });
      fireEvent.keyDown(close, { key: ' ' });
      vi.runAllTimers();
      store.setStrategy(ZONE, 'other');
      store.setStrategy(ZONE, 'desktop');
      fireEvent.keyUp(close, { key: ' ' });
      fireEvent.click(close, { detail: 0 });
      expect(requests).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  describe('under a throttle, before a change is published', () => {
    const throttled = () => new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    const a = asNodeId('a');

    it('refuses every press on controls drawn for a replaced window', () => {
      const { store, hit } = renderDesktop(
        { controls: ['close'], drag: true },
        {},
        50,
        throttled(),
      );
      const requests = vi.fn();
      store.events.on('node.closeRequested', requests);
      const press = () => {
        const close = hit('desktop:close:a');
        fireEvent.pointerDown(close, { button: 0 });
        fireEvent.click(close, { detail: 1 });
        fireEvent.click(close, { detail: 0 });
        fireEvent.keyDown(close, { key: 'Enter' });
        fireEvent.click(close, { detail: 0 });
        fireEvent.keyUp(close, { key: 'Enter' });
        fireEvent.keyDown(hit('desktop:drag:a'), { key: 'ArrowRight' });
      };
      act(() => {
        store.unregisterNode(a);
        store.registerNode(
          createNode({
            id: a,
            parentId: ZONE,
            kind: 'window',
            placement: { x: 0, y: 0 },
            hints: { preferredSize: { w: 50, h: 50 } },
          }),
        );
        store.showNode(a);
      });
      act(press);
      expect(requests).not.toHaveBeenCalled();
      expect(store.truth.getNode(a)?.membership?.placement.x).toBe(0);
      act(() => store.flushNow());
      act(press);
      expect(requests).toHaveBeenCalledTimes(3);
      expect(store.truth.getNode(a)?.membership?.placement.x).toBe(8);
    });

    it('does not restore a window the app minimized under a Minimize button', () => {
      const { store, hit } = renderDesktop({ controls: ['minimize'] }, {}, 50, throttled());
      act(() => store.patchPlacement(a, { minimized: true }));
      fireEvent.click(hit('desktop:minimize:a'), { detail: 0 });
      expect(store.truth.getNode(a)?.membership?.placement.minimized).toBe(true);
      act(() => store.flushNow());
      fireEvent.click(hit('desktop:minimize:a'), { detail: 0 });
      expect(store.truth.getNode(a)?.membership?.placement.minimized).not.toBe(true);
    });
  });

  it('ends a held Space when the button under it turns from Minimize to Restore', async () => {
    const { store, hit } = renderDesktop({ controls: ['minimize'] });
    const button = hit('desktop:minimize:a');
    fireEvent.keyDown(button, { key: ' ' });
    await act(async () => store.patchPlacement(asNodeId('a'), { minimized: true }));
    expect(hit('desktop:minimize:a')).toBe(button);
    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.click(button, { detail: 0 });
    expect(placementOf(store, 'a')).toMatchObject({ minimized: true });
  });

  it.each([
    [{ name: 'Refresh 2 results' }, { name: 'Refresh 3 results' }, 1],
    [{ label: 'refresh', action: 'refresh' }, { label: 'reload', action: 'refresh' }, 1],
    [{ label: 'refresh', action: 'refresh' }, { label: 'refresh', action: 'reset' }, 0],
  ] as const)('binds a held click by its action (%o to %o)', (before, after, clicks) => {
    const store = new Store();
    const dispatch = vi.fn();
    const control = (wording: Pick<Affordance, 'name' | 'label' | 'action'>) => (
      <AffordanceLayer
        render
        affordances={[
          { id: 'refresh', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 10, h: 10 }, ...wording },
        ]}
        dispatch={dispatch}
        store={store}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />
    );
    const view = render(control(before));
    const button = view.getByRole('button');
    fireEvent.keyDown(button, { key: ' ' });
    view.rerender(control(after));
    fireEvent.keyUp(button, { key: ' ' });
    fireEvent.click(button, { detail: 0 });
    expect(dispatch).toHaveBeenCalledTimes(clicks);
  });

  it('retires a custom renderer press when a signed strategy changes across an unsigned render', () => {
    const store = new Store();
    store.registerNode(createNode({ id: ZONE, container: { strategyId: 'desktop', config: {} } }));
    const control: Affordance = {
      id: 'seam',
      kind: 'resize-x',
      rect: { x: 0, y: 0, z: 0, w: 10, h: 10 },
    };
    const dispatched = vi.fn();
    function Seam({ dispatch }: AffordanceRenderArgs) {
      const origin = useRef<typeof dispatch | undefined>(undefined);
      return (
        <button
          type="button"
          onPointerDown={() => {
            origin.current = dispatch;
          }}
          onClick={() =>
            origin.current?.({ kind: 'drag', affordanceId: control.id, payload: { dx: 1 } })
          }
        >
          Seam
        </button>
      );
    }
    const ui = (pressSignature?: string) => (
      <StrategyRegistryProvider
        strategies={{
          desktop: {
            ...desktopStrategy(),
            ...(pressSignature === undefined ? {} : { pressSignature }),
          } as never,
        }}
      >
        <AffordanceLayer
          render={(args) => <Seam {...args} />}
          affordances={[control]}
          dispatch={(event, _written, _held, permits) => {
            if (permits?.(control)) dispatched(event);
          }}
          store={store}
          parentId={ZONE}
          hitPad={4}
          keyStep={8}
          tabStop
          onActiveChange={() => {}}
        />
      </StrategyRegistryProvider>
    );
    const view = render(ui('fine'));
    const seam = () => view.getByRole('button');
    const pressed = seam();
    fireEvent.pointerDown(pressed);
    view.rerender(ui('fine'));
    view.rerender(ui());
    expect(seam()).toBe(pressed);
    fireEvent.click(seam());
    expect(dispatched).toHaveBeenCalledTimes(1);
    view.rerender(ui('coarse'));
    expect(seam()).not.toBe(pressed);
    fireEvent.click(seam());
    expect(dispatched).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])(
    'refuses a held custom bury after the action changes (rendered: %s)',
    (rendered) => {
      const store = new Store();
      const seam: Affordance = {
        id: 'seam',
        kind: 'resize-x',
        rect: { x: 0, y: 0, z: 0, w: 10, h: 10 },
        bounds: {
          orientation: 'horizontal',
          valueNow: 10,
          valueMin: 0,
          valueMax: 20,
          atMin: false,
          atMax: false,
        },
        bury: { action: 'hide', threshold: 20 },
      };
      let live = seam;
      let release: (() => void) | undefined;
      const dispatched = vi.fn();
      const ui = (affordance: Affordance) => (
        <AffordanceLayer
          render={({ dispatch }) => (
            <button
              type="button"
              onPointerDown={() => {
                release = () =>
                  dispatch({ kind: 'drag', affordanceId: seam.id, payload: { dx: 30 } });
              }}
            >
              Seam
            </button>
          )}
          affordances={[affordance]}
          dispatch={(_event, _written, _held, permits) => {
            if (permits?.(live)) dispatched();
          }}
          store={store}
          hitPad={4}
          keyStep={8}
          tabStop
          onActiveChange={() => {}}
        />
      );
      const view = render(ui(seam));
      const pressed = view.getByRole('button');
      fireEvent.pointerDown(pressed);
      release?.();
      expect(dispatched).toHaveBeenCalledTimes(1);
      live = { ...seam, bury: { action: 'destroy', threshold: 20 } };
      if (rendered) {
        view.rerender(ui(live));
        expect(view.getByRole('button')).not.toBe(pressed);
      }
      release?.();
      expect(dispatched).toHaveBeenCalledTimes(1);
    },
  );

  it('retains mounted handle order after a suspended removal', async () => {
    const store = new Store();
    const handles: Affordance[] = ['first', 'second'].map((id) => ({
      id,
      kind: 'drag',
      rect: { x: 0, y: 0, z: 0, w: 10, h: 10 },
    }));
    const attempted = vi.fn();
    const pending = new Promise<void>(() => {});
    function Delay({ waiting }: { waiting: boolean }) {
      if (waiting) {
        attempted();
        throw pending;
      }
      return null;
    }
    function Fixture() {
      const [mode, setMode] = useState('initial');
      const affordances =
        mode === 'suspend' ? handles.slice(1) : mode === 'raise' ? [...handles].reverse() : handles;
      return (
        <>
          <button type="button" onClick={() => startTransition(() => setMode('suspend'))}>
            Remove in transition
          </button>
          <button type="button" onClick={() => setMode('raise')}>
            Raise
          </button>
          <Suspense fallback={null}>
            <AffordanceLayer
              render
              affordances={affordances}
              dispatch={() => {}}
              store={store}
              hitPad={4}
              keyStep={8}
              tabStop
              onActiveChange={() => {}}
            />
            <Delay waiting={mode === 'suspend'} />
          </Suspense>
        </>
      );
    }
    const view = render(<Fixture />);
    const order = () =>
      Array.from(view.container.querySelectorAll('[data-affordance-hit]'), (element) =>
        element.getAttribute('data-affordance-hit'),
      );
    expect(order()).toEqual(['first', 'second']);
    await act(async () =>
      fireEvent.click(view.getByRole('button', { name: 'Remove in transition' })),
    );
    expect(attempted).toHaveBeenCalled();
    fireEvent.click(view.getByRole('button', { name: 'Raise' }));
    expect(order()).toEqual(['first', 'second']);
  });

  it('moves a window by a pointer drag on its band', () => {
    const { store, hit } = renderDesktop({ drag: true });
    const band = hit('desktop:drag:b');
    fireEvent.pointerDown(band, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(band, { clientX: 25, clientY: 18, pointerId: 1 });
    fireEvent.pointerUp(band, { clientX: 25, clientY: 18, pointerId: 1 });
    expect(placementOf(store, 'b')).toMatchObject({ x: 35, y: 8 });
  });

  it('renders the minimize toggle as a named button that a click flips', () => {
    const { store, hit } = renderDesktop({ minimizable: true });
    const box = hit('desktop:minimize:a');
    expect(box.tagName).toBe('BUTTON');
    expect(box.getAttribute('aria-label')).toBe('minimize a');
    fireEvent.click(box);
    expect(placementOf(store, 'a').minimized).toBe(true);
    expect(hit('desktop:minimize:a').getAttribute('aria-label')).toBe('restore a');
  });

  it('renders close and zoom as named buttons, and none for a window with controls: []', () => {
    const { store, hit } = renderDesktop({ controls: ['close', 'zoom'], controlsSide: 'start' });
    act(() => store.patchPlacement(asNodeId('b'), { controls: [] }));
    const heard: unknown[] = [];
    store.events.on('node.closeRequested', (e) => heard.push(e));
    expect(hit('desktop:close:a').tagName).toBe('BUTTON');
    expect(hit('desktop:close:a').getAttribute('aria-label')).toBe('close a');
    expect(hit('desktop:close:b')).toBeNull();
    fireEvent.click(hit('desktop:close:a'));
    expect(heard).toEqual([{ id: 'a', parentId: 'z' }]);
    fireEvent.click(hit('desktop:zoom:a'));
    expect(placementOf(store, 'a')).toMatchObject({ x: 0, y: 0, size: { w: 200, h: 100 } });
    expect(hit('desktop:zoom:a').getAttribute('aria-label')).toBe('restore size a');
  });

  it('raises a clicked window by z-index, leaving the DOM order alone', () => {
    const { store } = renderDesktop({ raise: 'click' });
    const nodes = () =>
      [...document.querySelectorAll<HTMLElement>('[data-node]')].map((el) => el.dataset.node);
    const zOf = (id: string) =>
      document.querySelector<HTMLElement>(`[data-node="${id}"]`)?.style.zIndex;
    expect(nodes()).toEqual(['a', 'b']);
    const a = document.querySelector<HTMLElement>('[data-node="a"]') as HTMLElement;
    fireEvent.click(a);
    expect(store.getNode(ZONE)?.container?.childOrder).toEqual(['a', 'b']);
    expect(placementOf(store, 'a').rank).toBe(1);
    // The same element, still in its slot: a press that raises must not move
    // the node it is pressing.
    expect(document.querySelector('[data-node="a"]')).toBe(a);
    expect(nodes()).toEqual(['a', 'b']);
    expect(Number(zOf('a'))).toBeGreaterThan(Number(zOf('b')));
  });

  it('moves a window with the arrow keys on its focused band', () => {
    const { store, hit } = renderDesktop({ drag: true });
    const band = hit('desktop:drag:b');
    expect(band.tabIndex).toBe(0);
    expect(band.getAttribute('aria-label')).toBe('move b');
    // Not a button: it answers to arrows, and activating it does nothing.
    expect(band.getAttribute('role')).toBe('application');
    fireEvent.keyDown(band, { key: 'ArrowRight' });
    fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowDown' });
    expect(placementOf(store, 'b')).toMatchObject({ x: 28, y: 8 });
    fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowLeft' });
    fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowUp' });
    expect(placementOf(store, 'b')).toMatchObject({ x: 20, y: 0 });
  });

  it('leaves the arrows of an axis the window cannot move on to bubble', () => {
    const { store, hit } = renderDesktop({ drag: 'x' });
    const down = fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowDown' });
    expect(down).toBe(true);
    expect(placementOf(store, 'b')).toMatchObject({ x: 20, y: 0 });
    const right = fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowRight' });
    expect(right).toBe(false);
    expect(placementOf(store, 'b')).toMatchObject({ x: 28 });
  });

  it('advertises the screen arrows accepted by a rotated one-axis handle', () => {
    const { store, hit } = renderDesktop({ drag: 'x' });
    const band = hit('desktop:drag:b');
    band.parentElement!.style.rotate = '90deg';
    fireEvent.focus(band);
    expect(band.getAttribute('aria-keyshortcuts')).toBe('ArrowUp ArrowDown');
    expect(fireEvent.keyDown(band, { key: 'ArrowRight' })).toBe(true);
    expect(fireEvent.keyDown(band, { key: 'ArrowDown' })).toBe(false);
    expect(placementOf(store, 'b')).toMatchObject({ x: 28, y: 0 });
  });

  it('says where a window landed after a key moved it', () => {
    const { hit } = renderDesktop({ drag: true });
    fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowRight' });
    expect(hit('desktop:drag:b').nextElementSibling?.textContent).toBe('b at 28, 0');
    expect(hit('desktop:drag:a').nextElementSibling?.textContent).toBe('');
  });

  it.each([false, true])(
    'announces a controlled desktop move when the owner answers after keyup: %s',
    (late) => {
      let answer: (() => void) | undefined;
      const store = new Store();
      function Desktop() {
        const [x, setX] = useState(100);
        return (
          <Zone
            strategyId="desktop"
            config={{ drag: true }}
            viewport={{ w: 200, h: 100 }}
            affordances
          >
            <Panel
              id={asNodeId('a')}
              title="Window"
              placement={{ x, y: 0 }}
              hints={{ preferredSize: { w: 50, h: 50 } }}
              onPlacementChange={(next) => {
                answer = () => setX(Math.round(Number(next.x) / 10) * 10);
                if (!late) answer();
              }}
            />
          </Zone>
        );
      }
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={STRATEGIES}>
            <Desktop />
          </StrategyRegistryProvider>
        </Provider>,
      );
      const handle = container.querySelector('[data-affordance-hit="desktop:drag:a"]')!;
      fireEvent.keyDown(handle, { key: 'ArrowRight' });
      if (late) {
        expect(placementOf(store, 'a').x).toBe(100);
        fireEvent.keyUp(handle, { key: 'ArrowRight' });
        act(() => answer?.());
      }
      expect(placementOf(store, 'a').x).toBe(110);
      expect(handle.nextElementSibling?.textContent).toMatch(/ at 110, 0$/);
    },
  );

  it.each([false, true])(
    'announces a late snapped answer and no later move by the app (acknowledged: %s)',
    async (acknowledged) => {
      const store = new Store();
      let land = () => {};
      let move = (_x: number) => {};
      function Desktop() {
        const [x, setX] = useState(100);
        move = setX;
        return (
          <Zone
            strategyId="desktop"
            config={{ drag: true }}
            viewport={{ w: 200, h: 100 }}
            affordances
          >
            <Panel
              id={asNodeId('a')}
              title="Window"
              placement={{ x, y: 0 }}
              hints={{ preferredSize: { w: 50, h: 50 } }}
              onPlacementChange={(next, change) => {
                land = () => {
                  if (acknowledged) change.acknowledge?.({ ...next, x: 110 });
                  setX(110);
                };
              }}
            />
          </Zone>
        );
      }
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={STRATEGIES}>
            <Desktop />
          </StrategyRegistryProvider>
        </Provider>,
      );
      const handle = container.querySelector('[data-affordance-hit="desktop:drag:a"]')!;
      fireEvent.keyDown(handle, { key: 'ArrowRight' });
      expect(handle.nextElementSibling?.textContent).toBe('');
      await act(async () => land());
      expect(placementOf(store, 'a').x).toBe(110);
      expect(handle.nextElementSibling?.textContent).toMatch(/ at 110, 0$/);
      await act(async () => move(130));
      expect(placementOf(store, 'a').x).toBe(130);
      expect(handle.nextElementSibling?.textContent).toMatch(/ at 110, 0$/);
    },
  );

  it('says nothing when the app moves a window after a key moved it, or a clamped one could not', async () => {
    const { store, hit } = renderDesktop({ drag: true, clamp: true });
    const said = (id: string) => hit(`desktop:drag:${id}`).nextElementSibling?.textContent;
    const place = (id: string, x: number) =>
      act(async () => store.patchPlacement(asNodeId(id), { x }));
    fireEvent.keyDown(hit('desktop:drag:a'), { key: 'ArrowLeft' });
    await place('a', 60);
    expect(hit('desktop:drag:a').style.left).not.toBe('0px');
    expect(said('a')).toBe('');
    fireEvent.keyDown(hit('desktop:drag:b'), { key: 'ArrowRight' });
    expect(said('b')).toBe('b at 28, 0');
    await place('b', 90);
    expect(said('b')).toBe('b at 28, 0');
  });

  it('says nothing for a key that a clamped window could not follow', () => {
    const { store, hit } = renderDesktop({ drag: true, clamp: true });
    const said = () => hit('desktop:drag:a').nextElementSibling?.textContent;
    fireEvent.keyDown(hit('desktop:drag:a'), { key: 'ArrowLeft' });
    expect(placementOf(store, 'a')).toMatchObject({ x: 0, y: 0 });
    expect(said()).toBe('');
    fireEvent.keyDown(hit('desktop:drag:a'), { key: 'ArrowRight' });
    expect(said()).toBe('a at 8, 0');
    fireEvent.keyDown(hit('desktop:drag:a'), { key: 'ArrowLeft' });
    expect(said()).toBe('a at 0, 0');
  });

  it('does not report a drag for a handle its own raise unmounted', () => {
    const store = new Store();
    const affordance: Affordance = {
      id: 'desktop:drag:a',
      kind: 'drag-xy',
      childId: 'a',
      rect: { x: 0, y: 0, w: 50, h: 20, z: 1 },
      travel: { x: true, y: true },
    };
    store.registerNode(
      createNode({ id: ZONE, container: { strategyId: 'desktop', config: { raise: 'click' } } }),
    );
    for (const id of ['a', 'b']) {
      store.registerNode(
        createNode({
          id: asNodeId(id),
          kind: 'window',
          parentId: ZONE,
          placement: { size: { w: 80, h: 60 } },
        }),
      );
      store.showNode(asNodeId(id));
    }
    const active = vi.fn();
    const layer = (on: boolean) => (
      <AffordanceLayer
        render={on}
        affordances={[affordance]}
        dispatch={() => {}}
        store={store}
        parentId={ZONE}
        hitPad={4}
        keyStep={8}
        tabStop
        onActiveChange={active}
      />
    );
    const view = render(layer(true));
    const raised = vi
      .spyOn(store, 'raise')
      .mockImplementation(() => flushSync(() => view.rerender(layer(false))));
    fireEvent.pointerDown(view.container.querySelector('[data-affordance-hit]')!, { pointerId: 1 });
    expect(raised).toHaveBeenCalled();
    expect(view.container.querySelector('[data-affordance-hit]')).toBeNull();
    expect(active.mock.calls.filter(([id]) => id !== null)).toEqual([]);
  });

  it('reports a late corner resize after a clamped perpendicular arrow', async () => {
    const store = new Store();
    let land = () => {};
    function Desktop() {
      const [size, setSize] = useState({ w: 50, h: 50 });
      return (
        <Zone
          strategyId="desktop"
          config={{ resizable: ['se'] }}
          viewport={{ w: 200, h: 100 }}
          affordances
        >
          <Panel
            id={asNodeId('a')}
            title="Window"
            placement={{ x: 0, y: 0, size }}
            hints={{ maxSize: { w: 100, h: 50 } }}
            onPlacementChange={(next) => {
              land = () => setSize(next.size as typeof size);
            }}
          />
        </Zone>
      );
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Desktop />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const report = vi.fn();
    store.events.on('seam.resized', report);
    const corner = container.querySelector('[data-affordance-hit="desktop:resize:se:a"]')!;
    fireEvent.keyDown(corner, { key: 'ArrowRight' });
    fireEvent.keyDown(corner, { key: 'ArrowDown' });
    fireEvent.keyUp(corner, { key: 'ArrowDown' });
    fireEvent.keyUp(corner, { key: 'ArrowRight' });
    expect(report).not.toHaveBeenCalled();
    await act(async () => land());
    expect(placementOf(store, 'a').size).toMatchObject({ w: 58, h: 50 });
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('lets the keyboard resize a corner-only window on both axes', () => {
    const { store, hit } = renderDesktop({ resizable: ['se'] });
    const corner = hit('desktop:resize:se:b');
    expect(corner.tabIndex).toBe(0);
    expect(corner.getAttribute('aria-roledescription')).toBe('resize handle');
    fireEvent.keyDown(corner, { key: 'ArrowRight' });
    fireEvent.keyDown(hit('desktop:resize:se:b'), { key: 'ArrowDown' });
    expect(placementOf(store, 'b').size).toEqual({ w: 58, h: 58 });
  });

  it('dispatches a scoped depth toggle before changing the child order', () => {
    const { store } = renderDesktop({ raise: 'click' });
    const id = 'inner:inner:desktop:depth:a';
    let dispatched = false;
    const dispatch = () => {
      dispatched = true;
      expect(store.getNode(ZONE)?.container?.childOrder).toEqual(['a', 'b']);
    };
    const view = render(
      <AffordanceLayer
        render
        affordances={[
          {
            id,
            childId: 'a',
            kind: 'click',
            rect: { x: 0, y: 0, z: 1, w: 10, h: 10 },
          },
        ]}
        dispatch={dispatch}
        store={store}
        parentId={ZONE}
        hitPad={0}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    const button = view.container.querySelector(`[data-affordance-hit="${id}"]`);
    expect(button).not.toBeNull();
    fireEvent.click(button!);
    expect(dispatched).toBe(true);
    expect(store.getNode(ZONE)?.container?.childOrder).toEqual(['a', 'b']);
  });

  it.each([
    ['desktop:drag:a', 'drag-xy', 0.25],
    ['desktop:resize:s:a', 'resize-y', undefined],
  ] as const)('reports where %s was grabbed only when it moves the pane', (id, kind, ratio) => {
    const dispatch = vi.fn();
    const view = render(
      <AffordanceLayer
        render
        affordances={[{ id, childId: 'a', kind, rect: { x: 0, y: 0, z: 1, w: 100, h: 20 } }]}
        dispatch={dispatch}
        store={new Store()}
        hitPad={0}
        keyStep={8}
        tabStop
        onActiveChange={() => {}}
      />,
    );
    const handle = view.container.querySelector<HTMLElement>(`[data-affordance-hit="${id}"]`)!;
    handle.getBoundingClientRect = () => DOMRect.fromRect({ width: 100, height: 20 });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 50, clientY: 5 });
    fireEvent.pointerMove(handle, { pointerId: 1, clientX: 60, clientY: 9 });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]![0].payload.handleGrabRatioY).toBe(ratio);
  });

  it('keeps a band out of the tab order when affordance tab stops are off', () => {
    const { hit } = renderDesktop({ drag: true }, { affordanceTabStops: false });
    expect(hit('desktop:drag:a').tabIndex).toBe(-1);
  });

  it('keeps the toggle out of the tab order when affordance tab stops are off', () => {
    const { hit } = renderDesktop({ minimizable: true }, { affordanceTabStops: false });
    expect(hit('desktop:minimize:a').tabIndex).toBe(-1);
  });
});
