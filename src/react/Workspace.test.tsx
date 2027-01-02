import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { Suspense, startTransition, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  gridStrategy,
  type NodeId,
  Store,
  stripStrategy,
  type WorkspaceSeam,
} from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import type { AffordanceRenderArgs } from './affordances.js';
import { Container } from './Container.js';
import { FocusProvider } from './focus/FocusProvider.js';
import {
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
} from './focus/useGeometrySource.js';
import { Context, Provider } from './Provider.js';
import { Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';
import { Workspace, WorkspaceRoot } from './Workspace.js';
import { measureZoomFrame } from './workspace-measure.js';

it.each(['position: relative', 'transform: translateX(30px)'])(
  'projects fractional zoom frames into a slotted root’s containing block with %s',
  (style) => {
    const wrapper = document.createElement('div');
    wrapper.style.cssText =
      'position: relative; width: 500.5px; height: 300.25px; border: 2px solid';
    Object.defineProperties(wrapper, {
      clientWidth: { value: 501 },
      clientHeight: { value: 300 },
      clientLeft: { value: 2 },
      clientTop: { value: 2 },
    });
    const host = wrapper.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const containing = shadow.appendChild(document.createElement('div'));
    containing.style.cssText = style;
    containing.appendChild(document.createElement('slot'));
    const root = host.appendChild(document.createElement('div'));
    root.style.position = 'absolute';
    // Browsers can report the light-tree ancestor as offsetParent.
    Object.defineProperty(root, 'offsetParent', { value: wrapper });
    document.body.append(wrapper);
    try {
      vi.spyOn(root, 'getClientRects').mockReturnValue([new DOMRect()] as unknown as DOMRectList);
      vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 504.5, 304.25));
      vi.spyOn(containing, 'getBoundingClientRect').mockReturnValue(new DOMRect(32, 42, 200, 100));
      expect(measureZoomFrame(wrapper, root, asNodeId('zoom'))).toMatchObject({
        x: -30,
        y: -40,
        w: 500.5,
        h: 300.25,
      });
    } finally {
      wrapper.remove();
    }
  },
);

const SIDE = asNodeId('side');
const MAIN = asNodeId('main');

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FRAME: Box = { x: 10, y: 20, w: 800, h: 400 };
const BOXES: Record<string, Box> = {
  side: { x: 10, y: 20, w: 200, h: 400 },
  main: { x: 218, y: 20, w: 592, h: 400 },
  alternate: { x: 218, y: 20, w: 592, h: 400 },
};

/** jsdom lays nothing out, so each root answers with the box its id names, or
 *  with none while the workspace has it out of view. */
function stubRects(nestedFrame?: Box, boxes = BOXES, mapBox?: (el: HTMLElement, box: Box) => Box) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const id = this.getAttribute('data-workspace-root');
    const shown = this.getAttribute('data-workspace-state') === 'placed';
    const box = this.classList.contains('windease-workspace')
      ? FRAME
      : this.classList.contains('nested-frame') && nestedFrame
        ? nestedFrame
        : id && shown
          ? (boxes[id] ?? { x: 0, y: 0, w: 0, h: 0 })
          : { x: 0, y: 0, w: 0, h: 0 };
    const b = mapBox?.(this, box) ?? box;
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

function build(s = new Store()): Store {
  for (const [id, title] of [
    [SIDE, 'Sidebar'],
    [MAIN, 'Main'],
  ] as const) {
    s.registerNode(
      createNode({
        kind: 'zone',
        id,
        container: { strategyId: 'strip', config: {} },
        meta: { title },
        hints: { minSize: { w: 120, h: 0 } },
      }),
    );
    s.showNode(id);
  }
  return s;
}

const SEAMS: WorkspaceSeam[] = [{ before: SIDE, after: MAIN, axis: 'x', overshoot: 'hide' }];

function mount(store: Store, zoom?: NodeId) {
  stubRects();
  return render(
    <Provider store={store}>
      <Workspace seams={SEAMS} {...(zoom ? { zoom } : {})}>
        <WorkspaceRoot id={SIDE} className="side">
          side
        </WorkspaceRoot>
        <WorkspaceRoot id={MAIN}>main</WorkspaceRoot>
      </Workspace>
    </Provider>,
  );
}

const rootEl = (c: HTMLElement, id: string) =>
  c.querySelector<HTMLElement>(`[data-workspace-root="${id}"]`)!;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('<Workspace>', () => {
  it('waits for a wrapped root to register before treating its absence as fill', async () => {
    const store = build();
    store.unregisterNode(MAIN);
    store.setHints(SIDE, { size: { w: 260 } });
    const { container } = mount(store);
    const side = rootEl(container, SIDE);
    expect(side.getAttribute('data-workspace-fill')).toBeNull();
    await act(async () => {
      store.registerNode(createNode({ id: MAIN, kind: 'zone' }));
      store.showNode(MAIN);
    });
    expect(side.style.width).toBe('260px');
    await act(async () => store.hideNode(MAIN));
    expect(side.getAttribute('data-workspace-fill')).toBe('w');
    await act(async () => store.unregisterNode(MAIN));
    expect(side.getAttribute('data-workspace-fill')).toBe('w');
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('hidden');
    await act(async () => {
      store.registerNode(createNode({ id: MAIN, kind: 'zone' }));
      store.showNode(MAIN);
    });
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('placed');
  });

  it('remeasures a sticky root once per frame when the document scrolls', async () => {
    let offset = 0;
    let frame: FrameRequestCallback | undefined;
    const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback;
      return 1;
    });
    stubRects(FRAME, BOXES, (el, box) =>
      el.dataset.workspaceRoot === SIDE ? { ...box, y: box.y - offset } : box,
    );
    const store = build();
    const draw = vi.fn(({ affordance }: AffordanceRenderArgs) => (
      <span data-testid="seam" style={{ height: affordance.rect.h }} />
    ));
    const { getByTestId } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordances={draw}>
          <WorkspaceRoot id={SIDE} style={{ position: 'sticky', top: 0 }} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    await act(async () => store.flushNow());
    expect(getByTestId('seam').style.height).toBe('400px');
    request.mockClear();
    offset = 40;
    fireEvent.scroll(document);
    fireEvent.scroll(document);
    expect(request).toHaveBeenCalledTimes(1);
    act(() => frame?.(0));
    expect(getByTestId('seam').style.height).toBe('360px');
    draw.mockClear();
    fireEvent.scroll(document);
    act(() => frame?.(0));
    expect(draw).not.toHaveBeenCalled();
  });

  it('follows a shadow frame’s scroll and observes clips across its host', async () => {
    const store = build();
    const observed = new Set<Element>();
    let resize!: () => void;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe(element: Element) {
          observed.add(element);
        }
        disconnect() {}
      },
    );
    let outerWidth = FRAME.w;
    let scroll = 0;
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('nested-frame') ? outerWidth : 0;
    });
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const scroller = shadow.appendChild(document.createElement('div'));
    stubRects(FRAME, BOXES, (element, box) => {
      if (element.classList.contains('nested-frame')) return { ...box, w: outerWidth };
      if (element.dataset.workspaceRoot) return { ...box, y: box.y - scroll };
      return box;
    });
    const { getByRole, getByTestId, queryByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div className="nested-frame" data-testid="outer" style={{ overflowX: 'hidden' }}>
            <div
              ref={(element) => {
                element?.append(host);
              }}
            />
          </div>
          {createPortal(
            <>
              <WorkspaceRoot id={SIDE} />
              <WorkspaceRoot id={MAIN} />
            </>,
            scroller,
          )}
        </Workspace>
      </Provider>,
    );
    await waitFor(() => expect(getByRole('separator').style.height).toBe('400px'));
    expect(observed.has(getByTestId('outer'))).toBe(true);
    scroll = 40;
    fireEvent.scroll(scroller);
    await waitFor(() => expect(getByRole('separator').style.height).toBe('360px'));
    outerWidth = 120;
    act(resize);
    expect(queryByRole('separator')).toBeNull();
  });

  it('retains the previous intrinsic footprint while preserving the authored minimum', () => {
    const store = build();
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
    let notifyWorkspace: (() => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private notify: () => void) {}
        observe(element: Element) {
          if (element.classList.contains('windease-workspace')) notifyWorkspace = this.notify;
        }
        disconnect() {}
      },
    );
    const { container } = render(
      <Provider store={store}>
        <Workspace style={{ minHeight: 'min-content', contain: 'layout paint' }}>
          <WorkspaceRoot id={SIDE} style={{ transform: 'translateX(24px)' }} />
        </Workspace>
      </Provider>,
    );
    const element = container.firstElementChild as HTMLElement;
    expect(element.style.minHeight).toBe('min-content');
    const side = rootEl(container, SIDE);
    expect(side.style.transform).toBe('translateX(24px)');
    height.mockReturnValue(360);
    act(() => {
      if (!notifyWorkspace) throw new Error('Expected the workspace to be observed');
      notifyWorkspace();
    });
    act(() => {
      store.setHints(SIDE, { zoom: true });
      store.flushNow();
    });
    expect(element.style.minHeight).toBe('min-content');
    expect(element.style.containIntrinsicSize).toBe('800px 360px');
    expect(element.style.contain).toBe('size layout paint');
    expect(side.style.transform).toBe('none');
    act(() => {
      store.setHints(SIDE, { zoom: false });
      store.flushNow();
    });
    expect(element.style.contain).toBe('layout paint');
    expect(side.style.transform).toBe('translateX(24px)');
  });

  it('dispatches a visible seam against its committed options during a suspended update', () => {
    const store = build();
    const attempted = vi.fn();
    const pending = new Promise<void>(() => {});
    stubRects();

    function Delay({ waiting }: { waiting: boolean }) {
      if (waiting) {
        attempted();
        throw pending;
      }
      return null;
    }

    function Fixture() {
      const [swap, setSwap] = useState(false);
      return (
        <Provider store={store}>
          <button type="button" onClick={() => startTransition(() => setSwap(true))}>
            Change sizing
          </button>
          <Suspense fallback={null}>
            <Workspace
              seams={[{ before: SIDE, after: MAIN, axis: 'x', sizes: swap ? 'after' : 'before' }]}
              affordances={({ affordance, dispatch }) => (
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ affordanceId: affordance.id, kind: 'drag', payload: { dx: 10 } })
                  }
                >
                  Move seam
                </button>
              )}
            >
              <WorkspaceRoot id={SIDE} />
              <WorkspaceRoot id={MAIN} />
              <Delay waiting={swap} />
            </Workspace>
          </Suspense>
        </Provider>
      );
    }

    const { getByRole } = render(<Fixture />);
    fireEvent.click(getByRole('button', { name: 'Change sizing' }));
    expect(attempted).toHaveBeenCalled();
    fireEvent.click(getByRole('button', { name: 'Move seam' }));
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 210 });
    expect(store.truth.getNode(MAIN)?.hints?.size).toBeUndefined();
  });

  it('renders server markup without DOM measurement', () => {
    const markup = renderToString(
      <Provider store={build()}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE}>side</WorkspaceRoot>
          <WorkspaceRoot id={MAIN}>main</WorkspaceRoot>
        </Workspace>
      </Provider>,
    );
    expect(markup).toContain('data-workspace-root="side"');
    expect(markup).toContain('data-workspace-root="main"');
  });

  it('draws the seam between two measured roots, in its own coordinates', () => {
    const { container } = mount(build());
    const seam = container.querySelector<HTMLElement>('[role="separator"]')!;
    expect(seam.getAttribute('aria-label')).toBe('resize Sidebar and Main');
    expect(seam.getAttribute('aria-valuenow')).toBe('200');
    expect(seam.getAttribute('aria-valuemin')).toBe('120');
    expect(seam.getAttribute('aria-valuemax')).toBe('672');
    const line = seam.querySelector<HTMLElement>('[data-affordance]')!;
    expect(line.getAttribute('data-affordance')).toBe('workspace-seam-side-main');
    expect(seam.style.left).toBe('198px');
    expect(seam.style.height).toBe('400px');
  });

  it.each([
    { overflowX: 'visible', shown: true },
    { overflowX: 'hidden', shown: false },
  ] as const)(
    'keeps the seam at the real boundary with overflow-x: $overflowX',
    ({ overflowX, shown }) => {
      const store = build();
      stubRects({ ...FRAME, w: 160 });
      const { queryByRole } = render(
        <Provider store={store}>
          <Workspace seams={SEAMS} affordanceHitPad={0}>
            <div className="nested-frame" style={{ overflowX }}>
              <WorkspaceRoot id={SIDE} />
            </div>
            <WorkspaceRoot id={MAIN} />
          </Workspace>
        </Provider>,
      );
      const seam = queryByRole('separator');
      if (shown) {
        expect(seam?.getAttribute('aria-valuenow')).toBe('200');
        expect(seam?.style.left).toBe('202px');
      } else {
        expect(seam).toBeNull();
      }
    },
  );

  it('updates the seam name when a root title changes without moving', () => {
    const store = build();
    const { getByRole } = mount(store);
    const seam = getByRole('separator', { name: 'resize Sidebar and Main' });
    act(() => {
      store.setMeta(SIDE, { title: 'Explorer' });
      store.flushNow();
    });
    expect(getByRole('separator', { name: 'resize Explorer and Main' })).toBe(seam);
  });

  it('clears held custom dispatch and resize mode when the workspace store is replaced', () => {
    const first = build();
    const second = build();
    let move!: () => void;
    let start!: () => void;
    stubRects();
    const view = (store: Store) => (
      <Context.Provider value={store}>
        <Workspace
          seams={SEAMS}
          affordances={({ affordance, dispatch, onActive, onArm }) => {
            move = () =>
              dispatch({ affordanceId: affordance.id, kind: 'drag', payload: { dx: 10 } });
            start = () => {
              onActive(true);
              onArm(SIDE);
            };
            return null;
          }}
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Context.Provider>
    );
    const { container, rerender } = render(view(first));
    const held = move;
    const heldStart = start;
    const resize = () => container.querySelector('[data-workspace-dragging]');
    const armed = () => container.querySelector('[data-workspace-root="side"][data-bury-armed]');
    act(start);
    expect(resize()).not.toBeNull();
    expect(armed()).not.toBeNull();
    rerender(view(second));
    act(held);
    act(heldStart);
    expect(resize()).toBeNull();
    expect(armed()).toBeNull();
    expect(second.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
    act(move);
    expect(second.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 210 });
  });

  it('lets a custom renderer veto a live workspace drag sample', () => {
    const store = build();
    const permits = vi.fn(() => false);
    const completed = vi.fn(() => store.truth.getNode(SIDE)?.hints?.size?.w);
    stubRects();
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace
          seams={SEAMS}
          affordances={({ affordance, dispatch }) => (
            <button
              type="button"
              onClick={() => {
                dispatch(
                  { affordanceId: affordance.id, kind: 'drag', payload: { dx: 10 } },
                  undefined,
                  undefined,
                  permits,
                  completed,
                );
              }}
            >
              Move seam
            </button>
          )}
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const button = getByRole('button', { name: 'Move seam' });
    fireEvent.click(button);
    expect(permits).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'resize-x',
        bounds: expect.objectContaining({ valueNow: 200 }),
      }),
    );
    expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
    expect(completed).not.toHaveBeenCalled();
    permits.mockReturnValue(true);
    fireEvent.click(button);
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 210 });
    expect(completed).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        kind: 'resize-x',
        bounds: expect.objectContaining({ valueNow: 200 }),
      }),
    );
    expect(completed.mock.results[0]?.value).toBe(210);
  });

  it('keeps the seam beside a viewport-fixed root that escapes an overflow frame', () => {
    const store = build();
    stubRects({ ...FRAME, w: 100 });
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div className="nested-frame" style={{ overflow: 'hidden' }}>
            <WorkspaceRoot id={SIDE} style={{ position: 'fixed' }} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    expect(getByRole('separator').getAttribute('aria-valuenow')).toBe('200');
  });

  it('lets absolute roots escape the overflow their fixed ancestor escapes', () => {
    const store = build();
    stubRects({ ...FRAME, h: 100 });
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div className="nested-frame" style={{ position: 'relative', overflowY: 'hidden' }}>
            <div style={{ position: 'fixed' }}>
              <WorkspaceRoot id={SIDE} style={{ position: 'absolute' }} />
              <WorkspaceRoot id={MAIN} style={{ position: 'absolute' }} />
            </div>
          </div>
        </Workspace>
      </Provider>,
    );
    expect(getByRole('separator').style.height).toBe('400px');
  });

  it('clips the resize handle to a root’s own clip-path', () => {
    const store = build();
    stubRects();
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} style={{ clipPath: 'inset(0 0 50% 0)' }} />
        </Workspace>
      </Provider>,
    );
    expect(getByRole('separator').style.height).toBe('200px');
  });

  it('clips the seam again when a root’s clip changes by any attribute or finishes a transition', async () => {
    const store = build();
    let clip = 'inset(0px)';
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      if (!(el as HTMLElement).dataset.testid) return style;
      return new Proxy(style, {
        get(target, key) {
          if (key === 'clipPath') return clip;
          const value = Reflect.get(target, key, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    });
    const shadow = document.createElement('div').attachShadow({ mode: 'open' });
    document.body.append(shadow.host);
    const tree = (
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div data-testid="frame">
            <WorkspaceRoot id={SIDE} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    stubRects(undefined, BOXES, (el, box) => (el.dataset.testid ? BOXES.side! : box));
    try {
      for (const container of [document.body, shadow]) {
        clip = 'inset(0px)';
        const at = container.appendChild(document.createElement('div'));
        const { unmount } = render(tree, { container: at });
        const frame = at.querySelector<HTMLElement>('[data-testid]')!;
        const height = () => at.querySelector<HTMLElement>('[role="separator"]')!.style.height;
        await act(async () => {});
        expect(height()).toBe('400px');
        clip = 'inset(0px 0px 50%)';
        await act(async () => frame.setAttribute('data-covered', ''));
        expect(height()).toBe('200px');
        clip = 'inset(0px 0px 75%)';
        fireEvent.transitionEnd(frame);
        expect(height()).toBe('100px');
        unmount();
      }
    } finally {
      shadow.host.remove();
    }
  });

  it('remeasures when a stylesheet’s text changes inside a shadow tree', async () => {
    const store = build();
    stubRects();
    const shadow = document.createElement('div').attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    document.body.append(shadow.host);
    const { unmount } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <style>{'.clip { clip-path: none }'}</style>
          <p>Pane text</p>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} className="clip" />
        </Workspace>
      </Provider>,
      { container },
    );
    try {
      const measured = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
      await act(async () => {});
      measured.mockClear();
      await act(async () => {
        shadow.querySelector('p')!.firstChild!.nodeValue = 'New text';
      });
      expect(measured).not.toHaveBeenCalled();
      await act(async () => {
        shadow.querySelector('style')!.firstChild!.nodeValue =
          '.clip { clip-path: inset(0 0 50% 0) }';
      });
      expect(measured).toHaveBeenCalled();
    } finally {
      unmount();
      shadow.host.remove();
    }
  });

  it('clips the resize handle at an outer overflow frame around both workspace roots', () => {
    const store = build();
    stubRects({ ...FRAME, h: 100 });
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div className="nested-frame" style={{ overflowY: 'hidden' }}>
            <div>
              <WorkspaceRoot id={SIDE} />
              <WorkspaceRoot id={MAIN} />
            </div>
          </div>
        </Workspace>
      </Provider>,
    );
    expect(getByRole('separator').style.height).toBe('100px');
  });

  it('keeps a fixed intermediate frame outside a static overflow clip', () => {
    const store = build();
    stubRects({ ...FRAME, w: 100, h: 100 });
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div className="nested-frame" style={{ overflow: 'hidden' }}>
            <div style={{ position: 'fixed' }}>
              <WorkspaceRoot id={SIDE} />
              <WorkspaceRoot id={MAIN} />
            </div>
          </div>
        </Workspace>
      </Provider>,
    );
    expect(getByRole('separator').style.height).toBe('400px');
  });

  it.each([
    ['inset(0 0 70% 0)', '120px'],
    ['polygon(0 0, 100% 0, 100% 25%, 0 25%)', '100px'],
    ['inset(0 0 calc(10px + (2 * max(30%, 5px))) 0)', '150px'],
    ['path("M 0 0 H 800 V 120 H 0 Z")', '120px'],
  ])('clips the seam to the ancestor’s %s while retaining its size budget', (clipPath, height) => {
    const store = build();
    stubRects(FRAME);
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div className="nested-frame" style={{ clipPath }}>
            <WorkspaceRoot id={SIDE} />
            <WorkspaceRoot id={MAIN} />
          </div>
        </Workspace>
      </Provider>,
    );
    const seam = getByRole('separator');
    expect(seam.style.height).toBe(height);
    expect(seam.getAttribute('aria-valuenow')).toBe('200');
  });

  it('measures a directly nested root to the overflow frame’s padding edge', () => {
    const store = build();
    stubRects(
      { x: 10, y: 20, w: 240, h: 400 },
      {
        ...BOXES,
        side: { x: 30, y: 20, w: 220, h: 400 },
        main: { x: 250, y: 20, w: 540, h: 400 },
      },
    );
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div
            className="nested-frame"
            style={{ width: 200, paddingInline: 20, overflowX: 'hidden' }}
          >
            <WorkspaceRoot id={SIDE} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const seam = getByRole('separator');
    expect(seam.style.left).toBe('238px');
    expect(seam.style.width).toBe('4px');
    expect(seam.getAttribute('aria-valuenow')).toBe('220');
  });

  it('clips a reflected frame on the physical side of the reflected border', () => {
    const store = build();
    stubRects(
      { x: 10, y: 20, w: 240, h: 400 },
      {
        ...BOXES,
        side: { x: 22, y: 20, w: 220, h: 400 },
        main: { x: 240, y: 20, w: 540, h: 400 },
      },
    );
    for (const [prop, value] of [
      ['offsetWidth', 240],
      ['clientWidth', 230],
      ['clientLeft', 8],
    ] as const) {
      vi.spyOn(HTMLElement.prototype, prop, 'get').mockImplementation(function (this: HTMLElement) {
        return this.classList.contains('nested-frame') ? value : 0;
      });
    }
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div
            className="nested-frame"
            style={{
              width: 230,
              borderLeft: '8px solid transparent',
              borderRight: '2px solid transparent',
              overflowX: 'hidden',
              scale: '-1 1',
            }}
          >
            <WorkspaceRoot id={SIDE} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const seam = getByRole('separator');
    expect(seam.style.left).toBe('229px');
    expect(seam.style.width).toBe('3px');
    expect(seam.getAttribute('aria-valuenow')).toBe('220');
  });

  it('resizes from the full pane width after an overflow frame scrolls', () => {
    const store = build();
    stubRects(
      { x: 110, y: 20, w: 500, h: 400 },
      {
        side: { x: 110, y: 20, w: 240, h: 400 },
        main: { x: 350, y: 20, w: 420, h: 400 },
      },
      (el, box) =>
        el.dataset.workspaceRoot ? { ...box, x: box.x - (el.parentElement?.scrollLeft ?? 0) } : box,
    );
    const { container, getByRole, getByTestId } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div className="nested-frame" data-testid="scroller" style={{ overflowX: 'auto' }}>
            <WorkspaceRoot id={SIDE} />
            <WorkspaceRoot id={MAIN} />
          </div>
        </Workspace>
      </Provider>,
    );
    const scroller = getByTestId('scroller');
    scroller.scrollLeft = 80;
    fireEvent.scroll(scroller);
    const seam = getByRole('separator');
    expect(seam.getAttribute('aria-valuenow')).toBe('240');
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 270, clientY: 30 });
    fireEvent.pointerMove(seam, { pointerId: 1, clientX: 278, clientY: 30 });
    fireEvent.pointerUp(seam, { pointerId: 1, clientX: 278, clientY: 30 });
    act(() => store.flushNow());
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 248 });
    expect(rootEl(container, SIDE).style.width).toBe('248px');
  });

  it.each([0, 8])('keeps a seam operable between clipped frames with a %ipx gap', (gap) => {
    const store = build();
    const boxes = {
      side: { ...FRAME, w: 240 },
      main: { ...FRAME, x: FRAME.x + 240 + gap, w: 560 - gap },
    };
    stubRects(FRAME, boxes, (el, box) =>
      el.dataset.clipFrame ? boxes[el.dataset.clipFrame as keyof typeof boxes] : box,
    );
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0}>
          <div data-clip-frame="side" style={{ overflow: 'hidden' }}>
            <WorkspaceRoot id={SIDE} />
          </div>
          <div data-clip-frame="main" style={{ overflow: 'hidden' }}>
            <WorkspaceRoot id={MAIN} />
          </div>
        </Workspace>
      </Provider>,
    );
    const seam = getByRole('separator');
    expect(seam.style.left).toBe(`${238 + gap / 2}px`);
    expect(seam.style.width).toBe('4px');
  });

  it('uses the full pane width when the workspace is the scrolling frame', () => {
    const store = build();
    stubRects(
      undefined,
      {
        side: { ...FRAME, w: 240 },
        main: { ...FRAME, x: FRAME.x + 240, w: 680 },
      },
      (el, box) =>
        el.dataset.workspaceRoot ? { ...box, x: box.x - (el.parentElement?.scrollLeft ?? 0) } : box,
    );
    const { container, getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} style={{ overflowX: 'auto' }}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const wrapper = container.firstElementChild!;
    wrapper.scrollLeft = 80;
    fireEvent.scroll(wrapper);
    const seam = getByRole('separator');
    expect(seam.getAttribute('aria-valuenow')).toBe('240');
    fireEvent.keyDown(seam, { key: 'ArrowRight' });
    act(() => store.flushNow());
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 248 });
  });

  it('reveals a seam beyond the initial workspace viewport when scrolled into view', () => {
    const store = build();
    stubRects(
      undefined,
      {
        side: { ...FRAME, w: 400 },
        main: { ...FRAME, x: FRAME.x + 400, w: 400 },
      },
      (el, box) => {
        if (el.classList.contains('windease-workspace')) return { ...box, w: 300 };
        if (el.dataset.workspaceRoot)
          return { ...box, x: box.x - (el.parentElement?.scrollLeft ?? 0) };
        return box;
      },
    );
    const { container, getByRole, queryByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS} affordanceHitPad={0} style={{ overflowX: 'auto' }}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const wrapper = container.firstElementChild!;
    expect(queryByRole('separator')).toBeNull();
    wrapper.scrollLeft = 250;
    fireEvent.scroll(wrapper);
    const gutter = getByRole('separator');
    expect(gutter.style.left).toBe('398px');
    expect(gutter.getAttribute('aria-valuenow')).toBe('400');
  });

  it('draws no seam at a root clipped by a zero-width overflow frame', () => {
    const store = build();
    stubRects({ ...FRAME, w: 0 });
    const { queryByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div className="nested-frame" style={{ width: 0, overflowX: 'hidden' }}>
            <WorkspaceRoot id={SIDE} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    expect(queryByRole('separator')).toBeNull();
  });

  it('requires a fresh press when the same seam starts sizing the other root', () => {
    const store = build();
    stubRects();
    const view = (sizes: 'before' | 'after') => (
      <Provider store={store}>
        <Workspace seams={[{ before: SIDE, after: MAIN, axis: 'x', sizes }]}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { getByRole, container, rerender } = render(view('before'));
    const seam = getByRole('separator');
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 200, clientY: 20 });
    expect(container.querySelector('[data-workspace-dragging]')).not.toBeNull();
    rerender(view('after'));
    expect(getByRole('separator')).not.toBe(seam);
    expect(container.querySelector('[data-workspace-dragging]')).toBeNull();
    const placement = store.truth.getNode(MAIN)?.membership?.placement;
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 240, clientY: 20 });
    expect(store.truth.getNode(MAIN)?.membership?.placement).toEqual(placement);
  });

  it('writes an arrow key on the seam to the store and sizes the root from it', () => {
    const store = build();
    const { container } = mount(store);
    const seam = container.querySelector<HTMLElement>('[role="separator"]')!;
    act(() => {
      fireEvent.keyDown(seam, { key: 'ArrowRight' });
      store.flushNow();
    });
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 208 });
    expect(rootEl(container, 'side').style.width).toBe('208px');
    expect(rootEl(container, 'main').style.width).toBe('');
    expect(rootEl(container, 'side').className).toBe('windease-workspace-root side');
  });

  it('updates the seam minimum when a child’s natural size changes', async () => {
    const store = build();
    const child = asNodeId('content');
    store.registerNode(
      createNode({ id: child, parentId: SIDE, hints: { sizing: { w: 'content' } } }),
    );
    store.showNode(child);
    stubRects();
    const host = new ContainerHost(
      store,
      SIDE,
      new Map([
        [
          'strip',
          {
            ...stripStrategy,
            limits: ({ items }) => ({ min: { w: items[0]?.natural?.w ?? 0 } }),
          },
        ],
      ]),
    );
    try {
      host.setNaturalSize(child, { w: 130, h: 40 });
      const { getByRole } = mount(store);
      await act(async () => store.flushNow());
      expect(getByRole('separator').getAttribute('aria-valuemin')).toBe('130');
      await act(async () => host.setNaturalSize(child, { w: 180, h: 40 }));
      const seam = getByRole('separator');
      expect(seam.getAttribute('aria-valuemin')).toBe('180');
      act(() => {
        fireEvent.keyDown(seam, { key: 'Home' });
        store.flushNow();
      });
      expect(store.getNode(SIDE)?.hints?.size?.w).toBe(180);
    } finally {
      host.destroy();
    }
  });

  it('follows the size limits of a strategy swapped in at any depth of a root', async () => {
    const store = build();
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({ id: inner, parentId: SIDE, container: { strategyId: 'inner', config: {} } }),
    );
    store.showNode(inner);
    stubRects();
    const floor = (w: number) => ({ ...stripStrategy, limits: () => ({ min: { w } }) });
    const tight = { strip: stripStrategy as never, inner: floor(130) as never };
    const wide = { strip: stripStrategy as never, inner: floor(180) as never };
    let swap!: (registry: typeof tight) => void;
    function Side() {
      const [strategies, setStrategies] = useState(tight);
      swap = setStrategies;
      return (
        <StrategyRegistryProvider strategies={strategies}>
          <Container
            parentId={SIDE}
            viewport={{ w: 200, h: 400 }}
            chrome={({ node }) => (
              <Container parentId={node.id} viewport={{ w: 200, h: 400 }} chrome={() => null} />
            )}
          />
        </StrategyRegistryProvider>
      );
    }
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE}>
            <Side />
          </WorkspaceRoot>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    await act(async () => store.flushNow());
    expect(getByRole('separator').getAttribute('aria-valuemin')).toBe('130');
    await act(async () => swap(wide));
    expect(getByRole('separator').getAttribute('aria-valuemin')).toBe('180');
  });

  it.each([
    ['x', 'content-box', 'horizontal-tb', 'width', 'inlineSize', 178],
    ['x', 'border-box', 'horizontal-tb', 'width', 'inlineSize', 208],
    ['x', 'content-box', 'vertical-rl', 'width', 'blockSize', 178],
    ['y', 'content-box', 'horizontal-tb', 'height', 'blockSize', 188],
    ['y', 'border-box', 'vertical-lr', 'height', 'inlineSize', 208],
  ] as const)(
    'writes only the %s axis of a %s root in %s',
    (axis, boxSizing, writingMode, physical, logical, expected) => {
      const store = build();
      stubRects(undefined, {
        side: { x: 10, y: 20, w: 200, h: 200 },
        main: axis === 'x' ? { x: 210, y: 20, w: 400, h: 200 } : { x: 10, y: 220, w: 200, h: 200 },
      });
      const other = physical === 'width' ? 'height' : 'width';
      const otherLogical = logical === 'inlineSize' ? 'blockSize' : 'inlineSize';
      const { container, getByRole } = render(
        <Provider store={store}>
          <Workspace seams={[{ before: SIDE, after: MAIN, axis }]}>
            <WorkspaceRoot
              id={SIDE}
              style={{
                [physical]: 200,
                [logical]: 200,
                [other]: 100,
                [otherLogical]: 100,
                boxSizing,
                writingMode,
                padding: '8px 13px',
                border: '2px solid',
              }}
            />
            <WorkspaceRoot id={MAIN} />
          </Workspace>
        </Provider>,
      );
      act(() => {
        fireEvent.keyDown(getByRole('separator'), {
          key: axis === 'x' ? 'ArrowRight' : 'ArrowDown',
        });
        store.flushNow();
      });
      expect(store.getNode(SIDE)?.hints?.size).toEqual({ [axis === 'x' ? 'w' : 'h']: 208 });
      const { style } = rootEl(container, SIDE);
      expect(style[physical]).toBe(`${expected}px`);
      expect(style[logical]).toBe('');
      expect(style[other]).toBe('100px');
      expect(style[otherLogical]).toBe('100px');
      expect(style.boxSizing).toBe(boxSizing);
    },
  );

  it('converts a measured seam resize to the scaled root’s CSS width', () => {
    const store = build();
    store.setHints(SIDE, { minSize: { w: 80, h: 0 } });
    const cssWidth = (el: HTMLElement) => Number.parseFloat(el.style.width) || 200;
    stubRects(undefined, BOXES, (el, box) =>
      el.dataset.workspaceRoot === 'side' ? { ...box, w: cssWidth(el) / 2 } : box,
    );
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.workspaceRoot === 'side' ? Math.round(cssWidth(this)) : 0;
    });
    const { container, getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div style={{ transform: 'scale(0.5)' }}>
            <WorkspaceRoot id={SIDE} />
          </div>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    act(() => {
      fireEvent.keyDown(getByRole('separator'), { key: 'ArrowRight' });
      store.flushNow();
    });
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 108 });
    expect(rootEl(container, 'side').style.width).toBe('216px');
  });

  it.each([
    { shape: 'skewed', a: 1, b: Math.tan((55 * Math.PI) / 180), c: 0, d: 1 },
    { shape: 'turned', a: Math.sqrt(3) / 2, b: 0.5, c: -0.5, d: Math.sqrt(3) / 2 },
  ])('holds both stored extents on a $shape root', ({ a, b, c, d }) => {
    const store = build();
    const below = asNodeId('below');
    store.registerNode(createNode({ id: below, kind: 'zone' }));
    store.showNode(below);
    vi.stubGlobal(
      'DOMMatrixReadOnly',
      class {
        a = a;
        b = b;
        c = c;
        d = d;
        e = 0;
        f = 0;
      },
    );
    const w = a * 180 + Math.abs(c) * 110;
    const h = b * 180 + d * 110;
    store.setHints(SIDE, { size: { w, h } });
    stubRects(undefined, {
      side: { ...BOXES.side!, w, h },
      main: { ...BOXES.main!, x: FRAME.x + w + 8, w: FRAME.w - w - 8 },
      below: { x: FRAME.x, y: FRAME.y + h + 8, w, h: FRAME.h - h - 8 },
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.workspaceRoot === SIDE ? Number.parseFloat(this.style.width) || 200 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.workspaceRoot === SIDE ? Number.parseFloat(this.style.height) || 100 : 0;
    });
    const { container, getAllByRole } = render(
      <Provider store={store}>
        <Workspace seams={[...SEAMS, { before: SIDE, after: below, axis: 'y' }]}>
          <WorkspaceRoot id={SIDE} style={{ transform: `matrix(${a}, ${b}, ${c}, ${d}, 0, 0)` }} />
          <WorkspaceRoot id={MAIN} />
          <WorkspaceRoot id={below} />
        </Workspace>
      </Provider>,
    );
    const { style } = rootEl(container, SIDE);
    expect(Number.parseFloat(style.width)).toBeCloseTo(180);
    expect(Number.parseFloat(style.height)).toBeCloseTo(110);
    const horizontal = getAllByRole('separator').find(
      (el) => el.getAttribute('aria-orientation') === 'vertical',
    )!;
    act(() => {
      fireEvent.keyDown(horizontal, { key: 'ArrowRight' });
      store.flushNow();
    });
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBeCloseTo(w + 8);
    expect(b * Number.parseFloat(style.width) + d * Number.parseFloat(style.height)).toBeCloseTo(h);
  });

  it.each([
    { angle: 90, w: 100, h: 200, dimension: 'height', size: 108 },
    {
      angle: 30,
      w: (200 * Math.sqrt(3)) / 2 + 50,
      h: 100 + 50 * Math.sqrt(3),
      dimension: 'width',
      size: 200 + 16 / Math.sqrt(3),
    },
  ] as const)('resizes a root turned $angle degrees', ({ angle, w, h, dimension, size }) => {
    const store = build();
    store.setHints(SIDE, { minSize: { w: 10, h: 0 } });
    const boxes = {
      ...BOXES,
      side: { ...BOXES.side!, w, h },
      main: { ...BOXES.main!, x: FRAME.x + w + 8 },
    };
    const radians = (angle * Math.PI) / 180;
    const across = Math.abs(Math.cos(radians));
    const down = Math.abs(Math.sin(radians));
    stubRects(undefined, boxes, (el, box) => {
      if (el.dataset.workspaceRoot !== SIDE || box.w === 0) return box;
      const width = Number.parseFloat(el.style.width) || 200;
      const height = Number.parseFloat(el.style.height) || 100;
      return { ...box, w: across * width + down * height, h: down * width + across * height };
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.workspaceRoot === SIDE ? 200 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.workspaceRoot === SIDE ? 100 : 0;
    });
    const { container, getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} style={{ width: 200, height: 100, rotate: `${angle}deg` }} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    act(() => {
      fireEvent.keyDown(getByRole('separator'), { key: 'ArrowRight' });
      store.flushNow();
    });
    expect(Number.parseFloat(rootEl(container, SIDE).style[dimension])).toBeCloseTo(size);
  });

  it('gives reveal handles on one edge a pointer target each', () => {
    const store = build();
    const alternate = asNodeId('alternate');
    store.registerNode(
      createNode({ id: alternate, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(alternate);
    store.hideNode(SIDE);
    store.hideNode(alternate);
    stubRects();
    const { container } = render(
      <Provider store={store}>
        <Workspace
          seams={[...SEAMS, { before: alternate, after: MAIN, axis: 'x', overshoot: 'hide' }]}
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={alternate} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const handles = [SIDE, alternate].map(
      (id) =>
        container.querySelector<HTMLButtonElement>(
          `[data-affordance-hit="workspace-reveal-${id}"]`,
        )!,
    );
    expect(handles.map((handle) => handle.tabIndex)).toEqual([0, 0]);
    const [upper, lower] = handles.map(({ style }) => {
      const top = Number.parseFloat(style.top);
      return { top, bottom: top + Number.parseFloat(style.height) };
    });
    expect(upper!.bottom).toBeGreaterThan(upper!.top);
    expect(lower!.bottom).toBeGreaterThan(lower!.top);
    expect(upper!.bottom).toBeLessThanOrEqual(lower!.top);
  });

  it('checks the adjacent root resize lock when activating an already rendered reveal', () => {
    const store = build();
    const { container } = mount(store);
    act(() => {
      store.hideNode(SIDE);
      store.flushNow();
    });
    const handle = container.querySelector<HTMLButtonElement>(
      '[data-affordance-hit="workspace-reveal-side"]',
    )!;
    act(() => {
      store.setLock(MAIN, { resize: true });
      fireEvent.keyDown(handle, { key: 'Enter' });
    });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('takes a hidden root out of view and shows it again from its handle', () => {
    const store = build();
    const { container } = mount(store);
    act(() => {
      store.hideNode(SIDE);
      store.flushNow();
    });
    expect(rootEl(container, 'side').getAttribute('data-workspace-state')).toBe('hidden');
    expect(container.querySelector('[role="separator"]')).toBeNull();
    const handle = container.querySelector<HTMLElement>(
      '[data-affordance-hit="workspace-reveal-side"]',
    )!;
    expect(handle.getAttribute('aria-label')).toBe('show Sidebar');
    act(() => {
      fireEvent.keyDown(handle, { key: 'Enter' });
      store.flushNow();
    });
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('visible');
    expect(rootEl(container, 'side').getAttribute('data-workspace-state')).toBe('placed');
    expect(container.querySelector('[role="separator"]')).not.toBeNull();
  });

  it('moves keyboard focus from the reveal handle to a revealed descendant', async () => {
    const store = build();
    const editor = asNodeId('side-editor');
    store.registerNode(createNode({ id: editor, kind: 'panel', focus: true, parentId: SIDE }));
    store.showNode(editor);
    store.hideNode(SIDE);
    stubRects();
    const { getByRole, getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <Workspace seams={SEAMS}>
              <WorkspaceRoot id={SIDE}>
                <div data-node={editor} tabIndex={-1} data-testid="editor" />
              </WorkspaceRoot>
              <WorkspaceRoot id={MAIN} />
            </Workspace>
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const handle = getByRole('button', { name: 'show Sidebar' });
    handle.focus();
    fireEvent.keyDown(handle, { key: 'Enter' });
    await waitFor(() => expect(document.activeElement).toBe(getByTestId('editor')));
    expect(store.truth.focusedId).toBe(editor);
  });

  it('focuses the revealed root without a focus provider even with a focusable child', async () => {
    const store = build();
    const editor = asNodeId('side-editor');
    store.registerNode(createNode({ id: editor, kind: 'panel', focus: true, parentId: SIDE }));
    store.showNode(editor);
    store.hideNode(SIDE);
    stubRects();
    const { container, getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE}>
            <div data-node={editor} tabIndex={-1} />
          </WorkspaceRoot>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const handle = getByRole('button', { name: 'show Sidebar' });
    handle.focus();
    fireEvent.keyDown(handle, { key: 'Enter' });
    await waitFor(() => expect(document.activeElement).toBe(rootEl(container, SIDE)));
    expect(store.truth.focusedId).toBe(editor);
  });

  it('holds the caret on a revealed grid root until its measured viewport can place a cell', async () => {
    const store = build();
    const cell = asNodeId('sidebar-cell');
    store.setStrategy(SIDE, 'grid');
    store.updateContainerConfig(SIDE, {
      cols: 1,
      cell: { w: 60, h: 60 },
      overflowMode: 'unplaced',
    });
    store.registerNode(createNode({ id: cell, focus: true, parentId: SIDE }));
    store.showNode(cell);
    store.hideNode(SIDE);
    stubRects();
    const view = (extent: number) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <GeometryProvider>
            <FocusProvider>
              <Workspace seams={SEAMS}>
                <WorkspaceRoot id={SIDE}>
                  <Container
                    parentId={SIDE}
                    viewport={{ w: extent, h: extent }}
                    chrome={() => null}
                  />
                </WorkspaceRoot>
                <WorkspaceRoot id={MAIN} />
              </Workspace>
            </FocusProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { container, getByRole, rerender } = render(view(0));
    const handle = getByRole('button', { name: 'show Sidebar' });
    handle.focus();
    fireEvent.keyDown(handle, { key: 'Enter' });
    await waitFor(() => expect(document.activeElement).toBe(rootEl(container, 'side')));
    expect(store.truth.focusedId).toBeNull();
    rerender(view(100));
    await waitFor(() => expect(store.truth.focusedId).toBe(cell));
    expect(document.activeElement).toBe(container.querySelector('[data-node="sidebar-cell"]'));
  });

  it.each(['off', 'removed'])('clears workspace dragging when a custom handle is %s', (mode) => {
    const store = build();
    stubRects();
    const view = (active: boolean) => (
      <Provider store={store}>
        <Workspace
          seams={!active && mode === 'removed' ? [] : SEAMS}
          affordances={
            active || mode === 'removed'
              ? ({ onActive }) => (
                  <button type="button" onPointerDown={() => onActive(true)}>
                    Grip
                  </button>
                )
              : false
          }
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { container, getByRole, rerender } = render(view(true));
    fireEvent.pointerDown(getByRole('button', { name: 'Grip' }));
    expect(container.querySelector('[data-workspace-dragging]')).not.toBeNull();
    rerender(view(false));
    expect(container.querySelector('[data-workspace-dragging]')).toBeNull();
  });

  it('clears the old arm and rejects queued reports and dispatch after seam replacement', () => {
    const store = build();
    stubRects();
    let held: AffordanceRenderArgs | undefined;
    const view = (sizes: 'before' | 'after') => (
      <Provider store={store}>
        <Workspace
          seams={[{ ...SEAMS[0]!, sizes }]}
          affordances={(args) => (
            <button
              type="button"
              onPointerDown={() => {
                held = args;
                args.onActive(true);
                args.onArm(SIDE);
              }}
            >
              Grip
            </button>
          )}
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { container, getByRole, rerender } = render(view('before'));
    fireEvent.pointerDown(getByRole('button', { name: 'Grip' }));
    expect(rootEl(container, SIDE).dataset.buryArmed).toBe('true');
    rerender(view('after'));
    expect(rootEl(container, SIDE).dataset.buryArmed).toBeUndefined();
    const old = held!;
    act(() => {
      old.onActive(true);
      old.onArm(SIDE);
      old.dispatch({ affordanceId: old.affordance.id, kind: 'drag', payload: { dx: 10 } });
    });
    expect(container.querySelector('[data-workspace-dragging]')).toBeNull();
    expect(rootEl(container, SIDE).dataset.buryArmed).toBeUndefined();
    expect(store.truth.getNode(MAIN)?.hints?.size).toBeUndefined();
  });

  it('refuses a custom seam callback retained across endpoint replacement', () => {
    const store = build();
    stubRects();
    let held: AffordanceRenderArgs | undefined;
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace
          seams={SEAMS}
          affordances={(args) => (
            <button
              type="button"
              onClick={() => {
                held = args;
              }}
            >
              Hold seam
            </button>
          )}
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const dispatch = () => {
      held!.dispatch({ affordanceId: held!.affordance.id, kind: 'drag', payload: { dx: 10 } });
    };
    fireEvent.click(getByRole('button', { name: 'Hold seam' }));
    act(() => {
      store.transact(() => {
        store.unregisterNode(SIDE);
        store.registerNode(
          createNode({
            id: SIDE,
            container: { strategyId: 'strip', config: {} },
            hints: { minSize: { w: 120, h: 0 } },
          }),
        );
        store.showNode(SIDE);
      });
      // A sample can be sent before React has retired the first renderer.
      dispatch();
      store.flushNow();
    });
    act(dispatch);
    expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();

    fireEvent.click(getByRole('button', { name: 'Hold seam' }));
    act(dispatch);
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 210 });
  });

  it('refuses a reveal drawn before the visible neighbor publishes', () => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    store.hideNode(SIDE);
    store.flushNow();
    stubRects();
    const tree = () => (
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { getByRole, rerender } = render(tree());
    act(() => {
      store.unregisterNode(MAIN);
      store.registerNode(createNode({ kind: 'zone', id: MAIN }));
      store.showNode(MAIN);
    });
    rerender(tree());
    fireEvent.click(getByRole('button', { name: 'show Sidebar' }));
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    act(() => store.flushNow());
    fireEvent.click(getByRole('button', { name: 'show Sidebar' }));
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
  });

  it('refuses seam resizing and burying until a replaced neighbor publishes', () => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    store.flushNow();
    stubRects();
    const tree = () => (
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { getByRole, rerender } = render(tree());
    act(() => {
      store.unregisterNode(MAIN);
      store.registerNode(createNode({ id: MAIN, kind: 'zone' }));
      store.showNode(MAIN);
    });
    rerender(tree());
    const press = (key: string) => fireEvent.keyDown(getByRole('separator'), { key });
    press('Home');
    for (let i = 0; i < 4; i++) press('ArrowLeft');
    press('Enter');
    expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');

    act(() => store.flushNow());
    press('Home');
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 120 });
    act(() => store.flushNow());
    for (let i = 0; i < 4; i++) press('ArrowLeft');
    press('Enter');
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it.each([
    [-50, 'hidden'],
    [0, 'hidden'],
    [1, 'hidden'],
    [50, 'visible'],
  ])('checks pointer travel %s before opening a workspace reveal', (clientX, state) => {
    const store = build();
    store.hideNode(SIDE);
    stubRects();
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const handle = getByRole('button', { name: 'show Sidebar' });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 0 });
    fireEvent.pointerUp(document.body, { pointerId: 1, clientX });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe(state);
  });

  it('refuses a held reveal once the visible root beside it is replaced', () => {
    const store = build();
    store.hideNode(SIDE);
    stubRects();
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const handle = getByRole('button', { name: 'show Sidebar' });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 0 });
    fireEvent.pointerMove(document.body, { pointerId: 1, clientX: 50 });
    expect(handle.getAttribute('data-reveal-armed')).toBe('true');
    act(() => {
      store.unregisterNode(MAIN);
      store.registerNode(
        createNode({ kind: 'zone', id: MAIN, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(MAIN);
      fireEvent.pointerUp(document.body, { pointerId: 1, clientX: 50 });
    });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('gives custom reveal renderers a guarded action', () => {
    const store = build();
    store.hideNode(SIDE);
    stubRects();
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace
          seams={SEAMS}
          affordances={({ reveal }) =>
            reveal && (
              <button type="button" onClick={reveal}>
                Show sidebar
              </button>
            )
          }
        >
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    const button = getByRole('button', { name: 'Show sidebar' });
    act(() => {
      store.setLock(MAIN, { resize: true });
      fireEvent.click(button);
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
      store.setLock(MAIN, { resize: false });
      fireEvent.click(button);
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
    });
  });

  it('cancels held reveal travel when the same hidden pane gets a replacement seam', () => {
    const store = build();
    const alternate = asNodeId('alternate');
    store.registerNode(createNode({ id: alternate, kind: 'zone' }));
    store.showNode(alternate);
    store.hideNode(SIDE);
    stubRects();
    function tree(after: NodeId) {
      return (
        <Provider store={store}>
          <Workspace seams={[{ before: SIDE, after, axis: 'x', overshoot: 'hide' }]}>
            <WorkspaceRoot id={SIDE} />
            <WorkspaceRoot id={MAIN} />
            <WorkspaceRoot id={alternate} />
          </Workspace>
        </Provider>
      );
    }
    const { getByRole, rerender } = render(tree(MAIN));
    const handle = getByRole('button', { name: 'show Sidebar' });
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 0 });
    fireEvent.pointerMove(document.body, { pointerId: 1, clientX: 50 });
    expect(handle.getAttribute('data-reveal-armed')).toBe('true');
    rerender(tree(alternate));
    const replacement = getByRole('button', { name: 'show Sidebar' });
    expect(replacement).not.toBe(handle);
    expect(replacement.getAttribute('data-reveal-armed')).toBeNull();
    fireEvent.pointerUp(document.body, { pointerId: 1, clientX: 50 });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('focuses a revealed pane nested in a workspace without a FocusProvider', async () => {
    const store = build();
    const child = asNodeId('nested-pane');
    const sibling = asNodeId('nested-sibling');
    store.updateContainerConfig(MAIN, {
      axis: 'x',
      fill: true,
      resizeMode: 'neighbor',
      overshoot: 'hide',
    });
    for (const id of [child, sibling]) {
      store.registerNode(createNode({ id, parentId: MAIN, focus: true }));
      store.showNode(id);
    }
    store.hideNode(child);
    stubRects();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Workspace>
            <WorkspaceRoot id={MAIN}>
              <Container
                parentId={MAIN}
                viewport={{ w: 400, h: 100 }}
                chrome={() => null}
                affordances
              />
            </WorkspaceRoot>
          </Workspace>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const handle = container.querySelector<HTMLElement>(
      '[data-affordance-hit="reveal-x-nested-pane"]',
    )!;
    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(store.truth.getNode(child)?.lifecycle.state).toBe('visible');
    await waitFor(() => expect(store.truth.focusedId).toBe(child));
  });

  it.each(['the root element is replaced', 'the first pane registers late'])(
    'finishes a root reveal when %s',
    async (change) => {
      const store = build();
      const editor = asNodeId('side-editor');
      const register = () => {
        store.registerNode(createNode({ id: editor, kind: 'panel', focus: true, parentId: SIDE }));
        store.showNode(editor);
      };
      const replaced = change === 'the root element is replaced';
      if (replaced) register();
      store.hideNode(SIDE);
      stubRects();
      const tree = (loaded: boolean) => (
        <Provider store={store}>
          <Workspace seams={SEAMS}>
            <WorkspaceRoot id={SIDE} key={replaced && loaded ? 'loaded' : 'shell'}>
              {loaded && <div data-node={editor} tabIndex={-1} />}
            </WorkspaceRoot>
            <WorkspaceRoot id={MAIN} />
          </Workspace>
        </Provider>
      );
      const { container, getByRole, rerender } = render(tree(false));
      const handle = getByRole('button', { name: 'show Sidebar' });
      handle.focus();
      fireEvent.keyDown(handle, { key: 'Enter' });
      await waitFor(() => expect(document.activeElement).toBe(rootEl(container, SIDE)));
      expect(store.truth.focusedId).toBeNull();
      await act(async () => {
        if (!replaced) register();
        rerender(tree(true));
      });
      await waitFor(() => expect(store.truth.focusedId).toBe(editor));
      expect(document.activeElement).toBe(rootEl(container, SIDE));
    },
  );

  it('focuses the root revealed into an open shadow tree without a FocusProvider', async () => {
    const store = build();
    store.hideNode(SIDE);
    stubRects();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const { getByRole } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <div
            ref={(el) => {
              el?.append(host);
            }}
          />
          {createPortal(<WorkspaceRoot id={SIDE} />, shadow)}
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    fireEvent.keyDown(getByRole('button', { name: 'show Sidebar' }), { key: 'Enter' });
    await waitFor(() =>
      expect(shadow.activeElement).toBe(shadow.querySelector('[data-workspace-root="side"]')),
    );
  });

  it('skips a CSS-concealed child when keyboard reveal enters a nested focus binding', async () => {
    const store = build();
    store.updateContainerConfig(SIDE, { fill: true });
    const hidden = asNodeId('hidden-during-reveal');
    const visible = asNodeId('visible-after-reveal');
    for (const id of [hidden, visible]) {
      store.registerNode(createNode({ id, parentId: SIDE, focus: true }));
      store.showNode(id);
    }
    store.hideNode(SIDE);
    stubRects();
    const { getByRole, container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Workspace seams={SEAMS}>
            <style>{'[data-node="hidden-during-reveal"] { display: none }'}</style>
            <WorkspaceRoot id={SIDE}>
              <GeometryProvider>
                <FocusProvider>
                  <Container parentId={SIDE} viewport={{ w: 200, h: 100 }} chrome={() => null} />
                </FocusProvider>
              </GeometryProvider>
            </WorkspaceRoot>
            <WorkspaceRoot id={MAIN} />
          </Workspace>
        </StrategyRegistryProvider>
      </Provider>,
    );
    fireEvent.keyDown(getByRole('button', { name: 'show Sidebar' }), { key: 'Enter' });
    await waitFor(() => expect(store.truth.focusedId).toBe(visible));
    await waitFor(() =>
      expect(document.activeElement).toBe(container.querySelector(`[data-node="${visible}"]`)),
    );
  });

  it('lets new focus inside the same shadow tree cancel a throttled reveal handoff', async () => {
    const clock = new FakeClock();
    const store = build(new Store({ clock, throttle: { notifyMs: 100 } }));
    store.hideNode(SIDE);
    store.flushNow();
    stubRects();
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const container = shadow.appendChild(document.createElement('div'));
    const { unmount } = render(
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
          <button type="button">Stay here</button>
        </Workspace>
      </Provider>,
      { container },
    );
    try {
      const handle = container.querySelector<HTMLButtonElement>(
        '[data-affordance-hit="workspace-reveal-side"]',
      )!;
      const outside = container.querySelector<HTMLButtonElement>(
        'button:not([data-affordance-hit])',
      )!;
      handle.focus();
      fireEvent.keyDown(handle, { key: 'Enter' });
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
      expect(store.getNode(SIDE)?.lifecycle.state).toBe('hidden');
      outside.focus();
      await act(async () => store.flushNow());
      expect(shadow.activeElement).toBe(outside);
    } finally {
      unmount();
      host.remove();
    }
  });

  it('releases the pending keyboard reveal subscription when the workspace unmounts', async () => {
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    store.hideNode(SIDE);
    store.flushNow();
    const original = store.subscribe.bind(store);
    const subscriptions: ReturnType<typeof vi.fn>[] = [];
    vi.spyOn(store, 'subscribe').mockImplementation((listener) => {
      const off = vi.fn(original(listener));
      subscriptions.push(off);
      return off;
    });
    const { getByRole, unmount } = mount(store);
    const before = subscriptions.length;
    fireEvent.keyDown(getByRole('button', { name: 'show Sidebar' }), { key: 'Enter' });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    const pending = subscriptions[before];
    expect(pending).toBeDefined();
    expect(pending).not.toHaveBeenCalled();
    unmount();
    await waitFor(() => expect(pending).toHaveBeenCalled());
  });

  it('hides the root a seam is pushed past its floor into, on Enter', () => {
    const store = build();
    const { container } = mount(store);
    const press = (key: string) =>
      act(() => {
        fireEvent.keyDown(container.querySelector<HTMLElement>('[role="separator"]')!, { key });
        store.flushNow();
      });
    press('Home');
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 120 });
    for (let i = 0; i < 4; i++) press('ArrowLeft');
    expect(rootEl(container, 'side').getAttribute('data-bury-armed')).toBe('true');
    press('Enter');
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    expect(store.getNode(SIDE)?.hints?.size).toBeUndefined();
  });

  it.each(['pointer', 'keyboard'] as const)(
    'restores a sidebar shown during a held %s hide',
    async (method) => {
      const store = build();
      const dock = asNodeId('dock');
      store.registerNode(createNode({ kind: 'zone', id: dock, hints: { size: { w: 200 } } }));
      store.showNode(dock);
      store.hideNode(dock);
      store.setHints(SIDE, { size: { w: 200 }, maxSize: { w: 200, h: 400 } });
      store.setHints(MAIN, { minSize: { w: 100, h: 0 } });
      const boxes = {
        side: { x: 10, y: 20, w: 200, h: 100 },
        main: { x: 210, y: 20, w: 200, h: 100 },
        dock: { x: 260, y: 20, w: 150, h: 100 },
      };
      stubRects(undefined, boxes);
      const { container, getByRole, getAllByRole } = render(
        <Provider store={store}>
          <Workspace seams={[...SEAMS, { before: MAIN, after: dock, axis: 'x', sizes: 'after' }]}>
            <WorkspaceRoot id={SIDE} />
            <WorkspaceRoot id={MAIN} />
            <WorkspaceRoot id={dock} />
          </Workspace>
        </Provider>,
      );
      const seam = getByRole('separator');
      const press = (key: string) => {
        act(() => {
          fireEvent.keyDown(seam, { key });
          store.flushNow();
        });
      };
      if (method === 'pointer') fireEvent.pointerDown(seam, { pointerId: 1, clientX: 210 });
      else press('ArrowRight');

      boxes.side.w = 150;
      boxes.main.x = 160;
      boxes.main.w = 100;
      act(() => {
        store.showNode(dock);
        store.flushNow();
      });
      await waitFor(() => expect(getAllByRole('separator')).toHaveLength(2));
      if (method === 'pointer') {
        fireEvent.pointerMove(seam, { pointerId: 1, clientX: 80 });
      } else {
        for (let i = 0; i < 9; i++) press('ArrowLeft');
      }
      expect(store.truth.getNode(dock)?.hints?.size?.w).toBe(150);
      expect(rootEl(container, SIDE).getAttribute('data-bury-armed')).toBe('true');
      if (method === 'pointer') {
        fireEvent.pointerUp(seam, { pointerId: 1, clientX: 80 });
      } else {
        press('Enter');
      }
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
      expect(store.truth.getNode(dock)?.hints?.size?.w).toBe(200);
    },
  );

  it('counts successive pointer moves past a workspace floor before size publication', () => {
    const clock = new FakeClock();
    const store = build(new Store({ clock, throttle: { notifyMs: 100 } }));
    store.setHints(SIDE, { size: { w: 140 } });
    store.flushNow();
    const { getByRole, container } = mount(store);
    const seam = getByRole('separator');
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 150 });
    for (const clientX of [130, 115, 100]) fireEvent.pointerMove(seam, { pointerId: 1, clientX });

    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(140);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(120);
    expect(rootEl(container, 'side').getAttribute('data-bury-armed')).toBe('true');
    fireEvent.pointerUp(seam, { pointerId: 1, clientX: 100 });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('keeps a dragged size when a root zone re-declares its other hints', () => {
    const store = new Store();
    stubRects();
    const tree = (
      <Provider store={store}>
        <Workspace seams={SEAMS}>
          <WorkspaceRoot id={SIDE}>
            <Zone id={SIDE} strategyId="strip" hints={{ minSize: { w: 120, h: 0 } }} />
          </WorkspaceRoot>
          <WorkspaceRoot id={MAIN}>
            <Zone id={MAIN} strategyId="strip" />
          </WorkspaceRoot>
        </Workspace>
      </Provider>
    );
    const { container, rerender } = render(tree);
    act(() => store.flushNow());
    act(() => {
      fireEvent.keyDown(container.querySelector<HTMLElement>('[role="separator"]')!, {
        key: 'ArrowRight',
      });
      store.flushNow();
    });
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 208 });
    rerender(tree);
    act(() => store.flushNow());
    expect(store.getNode(SIDE)?.hints).toEqual({ minSize: { w: 120, h: 0 }, size: { w: 208 } });
  });

  it('clears the focus geometry of mounted roots while a different root is zoomed', async () => {
    const store = build();
    const other = asNodeId('alternate');
    store.registerNode(
      createNode({ id: other, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(other);
    const roots = [SIDE, MAIN, other];
    const panes = roots.map((root) => asNodeId(`${root}-pane`));
    for (const [index, parentId] of roots.entries()) {
      store.registerNode(createNode({ id: panes[index]!, parentId, focus: true }));
      store.showNode(panes[index]!);
    }
    let registry: GeometryRegistry | null = null;
    function Probe() {
      registry = useGeometryRegistry();
      return null;
    }
    const view = (zoom: NodeId | null) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Workspace zoom={zoom}>
              {roots.map((root) => (
                <WorkspaceRoot key={root} id={root}>
                  <Container parentId={root} viewport={{ w: 200, h: 120 }} chrome={() => null} />
                </WorkspaceRoot>
              ))}
            </Workspace>
            <Probe />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    stubRects();
    const { rerender, container } = render(view(null));
    const renderedMain = container.querySelector('[data-node-container="main"]');
    for (const id of [...roots, ...panes]) expect(registry!.rects.has(id)).toBe(true);

    rerender(view(SIDE));
    await act(async () => registry!.refreshFlowGeometry());
    expect(container.querySelector('[data-node-container="main"]')).toBe(renderedMain);
    expect(store.truth.getNode(MAIN)?.lifecycle.state).toBe('visible');
    expect(registry!.rects.has(panes[0]!)).toBe(true);
    for (const id of [MAIN, other, panes[1]!, panes[2]!])
      expect(registry!.rects.has(id)).toBe(false);
    expect(registry!.unplaced.has(MAIN)).toBe(false);

    rerender(view(null));
    for (const id of [...roots, ...panes]) expect(registry!.rects.has(id)).toBe(true);
  });

  it('lays a zoomed root over the rest and draws no seams', async () => {
    const store = build();
    const { container } = mount(store, MAIN);
    expect(rootEl(container, 'main').getAttribute('data-workspace-state')).toBe('zoomed');
    expect(rootEl(container, 'main').style.position).toBe('absolute');
    expect(rootEl(container, 'side').getAttribute('data-workspace-state')).toBe('withheld');
    expect(container.querySelector('[role="separator"]')).toBeNull();
    await act(async () => store.unregisterNode(MAIN));
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('hidden');
    expect(rootEl(container, SIDE).dataset.workspaceState).toBe('placed');
  });

  it('keeps the footprint of a root shown straight into zoom', () => {
    const store = build();
    store.hideNode(MAIN);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.querySelector('[data-workspace-state="placed"]') ? 300 : 0;
    });
    const { container } = render(
      <Provider store={store}>
        <Workspace zoom={MAIN}>
          <WorkspaceRoot id={MAIN} style={{ height: 300 }} />
        </Workspace>
      </Provider>,
    );
    act(() => {
      store.showNode(MAIN);
      store.flushNow();
    });
    expect(rootEl(container, MAIN).getAttribute('data-workspace-state')).toBe('zoomed');
    const workspace = container.firstElementChild as HTMLElement;
    expect(workspace.style.containIntrinsicSize).toBe('800px 300px');
  });

  it('measures the footprint again when the store or a zoomed root is replaced', () => {
    let height = 300;
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.querySelector('[data-workspace-state="placed"]') ? height : 0;
    });
    const tree = (store: Store, key: string) => (
      <Context.Provider value={store}>
        <Workspace zoom={MAIN}>
          <WorkspaceRoot key={key} id={MAIN} />
        </Workspace>
      </Context.Provider>
    );
    const first = build();
    const { container, rerender } = render(tree(first, 'a'));
    const workspace = container.firstElementChild as HTMLElement;
    const footprint = () => {
      expect(rootEl(container, MAIN).getAttribute('data-workspace-state')).toBe('zoomed');
      return workspace.style.containIntrinsicSize;
    };
    expect(footprint()).toBe('800px 300px');
    const second = build();
    height = 200;
    rerender(tree(second, 'a'));
    expect(footprint()).toBe('800px 200px');
    height = 150;
    rerender(tree(second, 'b'));
    expect(footprint()).toBe('800px 150px');
  });

  it('waits for a box before zooming a workspace that was hidden', () => {
    const store = build();
    const shown = (el: HTMLElement) => !el.closest('[style*="display: none"]');
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return shown(this) ? 800 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return shown(this) && this.querySelector('[data-workspace-state="placed"]') ? 300 : 0;
    });
    let notify!: () => void;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private report: () => void) {}
        observe(element: Element) {
          if (element.classList.contains('windease-workspace')) notify = this.report;
        }
        disconnect() {}
      },
    );
    const tree = (display: string, zoom: NodeId | null) => (
      <div style={{ display }}>
        <Provider store={store}>
          <Workspace zoom={zoom}>
            <WorkspaceRoot id={MAIN} />
          </Workspace>
        </Provider>
      </div>
    );
    const { container, rerender, unmount } = render(tree('none', null));
    const footprint = () =>
      container.querySelector<HTMLElement>('.windease-workspace')!.style.containIntrinsicSize;
    // Shown and zoomed by one update.
    rerender(tree('block', MAIN));
    expect(rootEl(container, MAIN).getAttribute('data-workspace-state')).toBe('zoomed');
    expect(footprint()).toBe('800px 300px');
    unmount();

    // Zoomed while hidden, and shown by a class the workspace never renders for.
    const hidden = render(tree('none', MAIN));
    expect(rootEl(hidden.container, MAIN).getAttribute('data-workspace-state')).toBe('placed');
    (hidden.container.firstElementChild as HTMLElement).style.display = 'block';
    act(() => notify());
    expect(rootEl(hidden.container, MAIN).getAttribute('data-workspace-state')).toBe('zoomed');
    expect(
      hidden.container.querySelector<HTMLElement>('.windease-workspace')!.style
        .containIntrinsicSize,
    ).toBe('800px 300px');
  });

  it('leaves a root in flow while its workspace has display contents', () => {
    const store = build();
    const tree = (display: string) => (
      <Provider store={store}>
        <Workspace style={{ display }} zoom={MAIN}>
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { container, rerender } = render(tree('contents'));
    expect(rootEl(container, MAIN).getAttribute('data-workspace-state')).toBe('placed');
    rerender(tree('block'));
    expect(rootEl(container, MAIN).getAttribute('data-workspace-state')).toBe('zoomed');
  });

  it('returns a zoomed root to flow when the wrapper loses its box', () => {
    const store = build();
    const tree = (display: string) => (
      <Provider store={store}>
        <Workspace style={{ display }} zoom={MAIN}>
          <WorkspaceRoot id={MAIN} />
          <WorkspaceRoot id={SIDE} />
        </Workspace>
      </Provider>
    );
    const { container, rerender } = render(tree('block'));
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('zoomed');
    rerender(tree('contents'));
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('placed');
    expect(rootEl(container, SIDE).dataset.workspaceState).toBe('placed');
    rerender(tree('block'));
    expect(rootEl(container, MAIN).dataset.workspaceState).toBe('zoomed');
  });

  it('removes authored logical size limits only while a root is zoomed', () => {
    const store = build();
    const tree = (zoom: NodeId | null) => (
      <Provider store={store}>
        <style>{`.sidebar[data-workspace-root] { max-inline-size: 25rem; min-inline-size: 15rem; }`}</style>
        <Workspace zoom={zoom}>
          <WorkspaceRoot
            id={SIDE}
            className="sidebar"
            style={{ minBlockSize: 70, maxBlockSize: 200 }}
          />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { container, rerender } = render(tree(null));
    const pane = rootEl(container, 'side');
    expect(getComputedStyle(pane).maxInlineSize).toBe('400px');
    rerender(tree(SIDE));
    expect(getComputedStyle(pane).maxInlineSize).toBe('none');
    expect(Number.parseFloat(pane.style.minInlineSize)).toBe(0);
    expect(Number.parseFloat(pane.style.minBlockSize)).toBe(0);
    expect(pane.style.maxBlockSize).toBe('none');
    rerender(tree(null));
    expect(getComputedStyle(pane).maxInlineSize).toBe('400px');
    expect(pane.style.minBlockSize).toBe('70px');
    expect(pane.style.maxBlockSize).toBe('200px');
  });

  it('takes a root with an inline display style out of layout while withheld or hidden', () => {
    const store = build();
    const tree = (zoom: NodeId | null) => (
      <Provider store={store}>
        <Workspace zoom={zoom}>
          <WorkspaceRoot id={SIDE} style={{ display: 'flex' }} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>
    );
    const { container, rerender } = render(tree(MAIN));
    const side = rootEl(container, 'side');
    expect(side.style.display).toBe('none');
    rerender(tree(null));
    expect(side.style.display).toBe('flex');
    act(() => {
      store.hideNode(SIDE);
      store.flushNow();
    });
    expect(side.style.display).toBe('none');
  });

  it('draws nothing with affordances off', () => {
    stubRects();
    const { container } = render(
      <Provider store={build()}>
        <Workspace seams={SEAMS} affordances={false}>
          <WorkspaceRoot id={SIDE} />
          <WorkspaceRoot id={MAIN} />
        </Workspace>
      </Provider>,
    );
    expect(container.querySelector('[role="separator"]')).toBeNull();
  });

  it('refuses a root outside a workspace', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Provider store={build()}>
          <WorkspaceRoot id={SIDE} />
        </Provider>,
      ),
    ).toThrow('<WorkspaceRoot> must be used inside <Workspace>');
    quiet.mockRestore();
  });
});

describe('<Workspace> seam drag that ends without a pointerup', () => {
  const dragging = (c: HTMLElement) =>
    c.querySelector('.windease-workspace')?.getAttribute('data-workspace-dragging');

  it('clears data-workspace-dragging when the seam unmounts mid-drag', async () => {
    const store = build();
    const { container } = mount(store);
    const seam = container.querySelector<HTMLElement>('[role="separator"]')!;
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 200, clientY: 0 });
    expect(dragging(container)).toBe('true');
    await act(async () => store.hideNode(SIDE));
    expect(container.querySelector('[role="separator"]')).toBeNull();
    expect(dragging(container)).toBeNull();
  });

  it('clears it when the seam loses pointer capture', () => {
    const { container } = mount(build());
    const seam = container.querySelector<HTMLElement>('[role="separator"]')!;
    // jsdom has no pointer capture, so there would be none to lose.
    seam.setPointerCapture = () => {};
    fireEvent.pointerDown(seam, { pointerId: 1, clientX: 200, clientY: 0 });
    fireEvent.lostPointerCapture(seam, { pointerId: 1 });
    expect(dragging(container)).toBeNull();
  });
});
