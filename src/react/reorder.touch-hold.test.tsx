import { act, fireEvent, render } from '@testing-library/react';
import { createElement, useState } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  claimTouchMoves,
  createNode,
  type DragController,
  retainTouchMoveGuard,
  Store,
  stripStrategy,
  TOUCH_HOLD_DELAY,
  TOUCH_HOLD_SLOP,
} from '../index.js';
import { Container } from './Container.js';
import { DragHandle } from './dnd/DragHandle.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { trackPress } from './dnd/pointerDrag.js';
import { useDragHandle } from './dnd/useDragHandle.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function makeStore(touchScroll: unknown): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: {
        strategyId: 'strip',
        config: { axis: 'y', fill: true, reorder: true, touchScroll },
      },
    }),
  );
  s.showNode(Z);
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function tree(touchScroll: unknown = 'hold', touchHold?: { delay?: number; slop?: number }) {
  let controller!: DragController;
  function Capture() {
    controller = useDragController();
    return null;
  }
  const store = makeStore(touchScroll);
  const utils = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <DragProvider dragOverlay={null} {...(touchHold ? { touchHold } : {})}>
          <Capture />
          <Container
            parentId={Z}
            chrome={{ panel: ({ node }) => <span data-testid={`row-${node.id}`}>{node.id}</span> }}
            viewport={{ w: 100, h: 200 }}
          />
          <DragHandle nodeId={asNodeId('b')} touchScroll="hold">
            <span data-testid="grip">grip</span>
          </DragHandle>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  return { ...utils, controller: () => controller, store };
}

function down(el: Element, pointerType: string, x = 10, y = 10): void {
  act(() => {
    fireEvent.pointerDown(el, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType });
  });
}

function move(x: number, y: number): void {
  act(() => {
    fireEvent.pointerMove(window, { clientX: x, clientY: y, pointerId: 1 });
  });
}

function wait(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function up(x = 10, y = 10): void {
  act(() => {
    fireEvent.pointerUp(window, { clientX: x, clientY: y, pointerId: 1 });
  });
}

/** Whether a cancelable `touchmove` dispatched now has its default prevented. */
function touchMoveBlocked(): boolean {
  const e = new Event('touchmove', { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
}

it.each([
  { name: 'late-touch-grip', scroll: false, hold: false },
  { name: 'late-scroll-grip', scroll: true, hold: false },
  { name: 'div', scroll: false, hold: false },
  { name: 'div', scroll: false, hold: true },
])(
  'resolves the first touch in a late $name shadow tree (scroller: $scroll, hold: $hold)',
  ({ name, scroll, hold }) => {
    if (name !== 'div') customElements.define(name, class extends HTMLElement {});
    const store = makeStore(hold ? 'hold' : false);
    store.updateContainerConfig(Z, { reorder: 'handle' });
    let controller!: DragController;
    function Capture() {
      controller = useDragController();
      return null;
    }
    const { getByTestId, unmount } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <DragProvider dragOverlay={null}>
            <Capture />
            <Container
              parentId={Z}
              chrome={{
                panel: ({ node }) => createElement(name, { 'data-testid': `host-${node.id}` }),
              }}
              viewport={{ w: 100, h: 200 }}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const root = getByTestId('host-a').attachShadow({ mode: 'open' });
    const grip = root.appendChild(document.createElement('button'));
    grip.setAttribute('data-windease-handle', '');
    expect(grip.getAttribute('data-windease-grip-policy')).toBeNull();
    const pressed = scroll ? grip.appendChild(document.createElement('div')) : grip;
    if (scroll) {
      pressed.style.display = 'block';
      pressed.style.overflowY = 'auto';
    }
    down(pressed, 'touch');
    fireEvent.touchStart(pressed, {
      changedTouches: [{ identifier: 5, clientX: 10, clientY: 10 }],
    });
    expect(fireEvent.touchMove(pressed, { changedTouches: [{ identifier: 5 }] })).toBe(
      scroll || hold,
    );
    if (hold) {
      expect(grip.getAttribute('data-windease-grip-policy')).toBe('hold');
      move(40, 40);
      expect(controller.state()).toBeNull();
      up(40, 40);
      unmount();
      expect(grip.hasAttribute('data-windease-grip-policy')).toBe(false);
      return;
    }
    expect(fireEvent.touchMove(grip, { changedTouches: [{ identifier: 6 }] })).toBe(true);
    expect(grip.getAttribute('data-windease-grip-policy')).toBe('claim');
    move(40, 40);
    expect(controller.state()?.draggingId).toBe('a');
    up(40, 40);
    expect(fireEvent.touchMove(grip, { changedTouches: [{ identifier: 5 }] })).toBe(true);
    down(grip, 'touch');
    move(40, 40);
    expect(controller.state()?.draggingId).toBe('a');
    up(40, 40);
  },
);

function InlineGrip() {
  const grip = useDragHandle(asNodeId('a'));
  return (
    <span className="grip" {...grip}>
      <b data-testid="content" />
    </span>
  );
}

describe('an immediate touch drag', () => {
  it.each([
    {
      name: 'an inline grip',
      display: 'inline',
      touchAction: 'none',
      overflowY: 'visible',
      claims: true,
    },
    {
      name: 'a custom inline grip',
      display: 'inline',
      touchAction: 'none',
      overflowY: 'visible',
      claims: true,
      custom: true,
    },
    {
      name: 'a contents grip that scrolls',
      display: 'contents',
      touchAction: 'none',
      overflowY: 'visible',
      claims: false,
    },
    {
      name: 'a block grip, which CSS covers',
      display: 'block',
      touchAction: 'none',
      overflowY: 'visible',
      claims: false,
    },
    {
      name: 'an inline grip that pans',
      display: 'inline',
      touchAction: 'pan-y',
      overflowY: 'visible',
      claims: false,
    },
    {
      name: 'a scroller in an inline grip',
      display: 'inline',
      touchAction: 'none',
      overflowY: 'auto',
      claims: false,
    },
  ])('claims its touch from scrolling: $name, $claims', ({ claims, overflowY, custom, ...css }) => {
    const store = makeStore(false);
    const { getByTestId } = render(
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          {custom ? (
            <InlineGrip />
          ) : (
            <DragHandle nodeId={asNodeId('a')} className="grip">
              <b data-testid="content" />
            </DragHandle>
          )}
        </DragProvider>
      </Provider>,
    );
    const content = getByTestId('content');
    const read = window.getComputedStyle.bind(window);
    // jsdom knows no touch-action.
    const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = read(element, pseudo);
      const values =
        element === content
          ? { display: 'block', touchAction: 'auto', overflowY }
          : element.classList.contains('grip')
            ? css
            : {};
      for (const [key, value] of Object.entries(values))
        Object.defineProperty(style, key, { value });
      return style;
    });
    const swipe = (identifier: number) =>
      !fireEvent.touchMove(content, { changedTouches: [{ identifier }] });
    try {
      down(content, 'touch');
      fireEvent.touchStart(content, {
        changedTouches: [{ identifier: 5, clientX: 10, clientY: 10 }],
      });
      expect(swipe(5)).toBe(claims);
      expect(swipe(6)).toBe(false);
      up();
      expect(swipe(5)).toBe(false);
    } finally {
      computed.mockRestore();
    }
  });
});

describe("touchScroll: 'hold'", () => {
  it.each(['grip', 'row-a'])(
    'does not let another grip preempt a pending hold from %s',
    (source) => {
      const view = tree('hold', { delay: 50 });
      const other = view.getByTestId(source === 'grip' ? 'row-a' : 'grip');
      down(view.getByTestId(source), 'touch');
      fireEvent.pointerDown(other, {
        clientX: 0,
        clientY: 0,
        pointerId: 2,
        button: 0,
        pointerType: 'mouse',
      });
      fireEvent.pointerMove(window, {
        clientX: 20,
        clientY: 0,
        pointerId: 2,
        button: -1,
        buttons: 1,
        pointerType: 'mouse',
      });
      expect(view.controller().state()).toBeNull();
      wait(50);
      expect(view.controller().state()?.draggingId).toBe(source === 'grip' ? 'b' : 'a');
      up();
    },
  );

  it('leaves the long-press menu alone when the reorder source is move-locked', () => {
    const view = tree('hold', { delay: 50 });
    act(() => view.store.setLock(asNodeId('a'), { move: true }));
    const row = view.getByTestId('row-a');
    expect(row.closest('[data-windease-reorder]')?.hasAttribute('data-windease-touch-scroll')).toBe(
      false,
    );
    down(row, 'touch');
    expect(
      fireEvent(
        row,
        new PointerEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          pointerType: 'touch',
          pointerId: 1,
        }),
      ),
    ).toBe(true);
    wait(50);
    expect(view.controller().state()).toBeNull();
    up();
  });

  it('does not start a toolbar grip’s pending hold from a newly assigned parent', () => {
    const view = tree('hold', { delay: 50 });
    const other = asNodeId('other');
    act(() => {
      view.store.registerNode(
        createNode({ id: other, container: { strategyId: 'strip', config: {} } }),
      );
      view.store.showNode(other);
    });
    const grip = view.getByTestId('grip');
    down(grip, 'touch');
    act(() => view.store.moveNode(asNodeId('b'), other));
    wait(50);
    expect(view.controller().state()).toBeNull();
    up();
    down(grip, 'touch');
    wait(50);
    expect(view.controller().state()?.draggingId).toBe('b');
    up();
  });

  it('keeps a pending hold on the first row after a second touch taps another row', () => {
    const view = tree('hold', { delay: 50 });
    down(view.getByTestId('row-a'), 'touch');
    wait(10);
    fireEvent.pointerDown(view.getByTestId('row-b'), {
      pointerType: 'touch',
      pointerId: 2,
      button: 0,
      clientX: 10,
      clientY: 80,
    });
    fireEvent.pointerUp(window, { pointerType: 'touch', pointerId: 2 });
    wait(40);
    expect(view.controller().state()?.draggingId).toBe('a');
    fireEvent.pointerCancel(window, { pointerType: 'touch', pointerId: 1 });
  });

  it('lets a custom adapter claim moves in its grip window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const target = frame.contentWindow!;
    const release = retainTouchMoveGuard(target);
    const unclaim = claimTouchMoves(7, target);
    try {
      const move = target.document.createEvent('Event');
      move.initEvent('touchmove', true, true);
      Object.defineProperty(move, 'changedTouches', { value: [{ identifier: 7 }] });
      target.dispatchEvent(move);
      expect(move.defaultPrevented).toBe(true);
      expect(touchMoveBlocked()).toBe(false);
    } finally {
      unclaim();
      release();
      frame.remove();
    }
  });

  it('retains, claims and draws the active drag in the grip window', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const target = frame.contentWindow;
    if (!target) throw new Error('Expected a grip window');
    const listen = vi.spyOn(target, 'addEventListener');
    let controller!: DragController;
    function Capture() {
      controller = useDragController();
      return null;
    }
    const view = render(
      <Provider store={makeStore('hold')}>
        <DragProvider>
          <Capture />
          {createPortal(
            <DragHandle nodeId={asNodeId('b')} touchScroll="hold">
              grip
            </DragHandle>,
            target.document.body,
          )}
        </DragProvider>
      </Provider>,
    );
    try {
      const grip = target.document.querySelector('[data-windease-drag-handle]')!;
      expect(listen).toHaveBeenCalledWith('touchmove', expect.any(Function), {
        passive: false,
        capture: true,
      });
      trackPress(
        controller,
        asNodeId('b'),
        {
          clientX: 10,
          clientY: 10,
          pointerId: 1,
          pointerType: 'touch',
          currentTarget: grip,
        },
        4,
        { touchHold: { delay: 50 } },
      );
      wait(50);
      expect(target.document.querySelector('[data-testid="windease-drag-overlay"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="windease-drag-overlay"]')).toBeNull();
      const move = target.document.createEvent('Event');
      move.initEvent('touchmove', true, true);
      target.dispatchEvent(move);
      expect(move.defaultPrevented).toBe(true);
      expect(touchMoveBlocked()).toBe(false);
      act(() => fireEvent.pointerCancel(target, { pointerId: 1 }));
      expect(controller.state()).toBeNull();
    } finally {
      view.unmount();
      listen.mockRestore();
      frame.remove();
    }
  });
  it('leaves the wrapper its touch-action and marks it as a hold source', () => {
    const { getByTestId } = tree();
    const wrapper = getByTestId('row-a').closest('[data-windease-reorder]') as HTMLElement;
    expect(wrapper.style.touchAction).toBe('');
    expect(wrapper.getAttribute('data-windease-touch-scroll')).toBe('hold');
    const handle = getByTestId('grip').parentElement as HTMLElement;
    expect(handle.style.touchAction).toBe('');
    expect(handle.getAttribute('data-windease-touch-scroll')).toBe('hold');
  });

  it('marks a hold-to-drag grip built directly with the hook', () => {
    function Grip() {
      const grip = useDragHandle(asNodeId('a'), { touchScroll: 'hold' });
      return (
        <button type="button" {...grip}>
          Drag tab
        </button>
      );
    }
    const { getByRole } = render(
      <Provider store={makeStore('hold')}>
        <DragProvider>
          <Grip />
        </DragProvider>
      </Provider>,
    );
    expect(getByRole('button').getAttribute('data-windease-touch-scroll')).toBe('hold');
  });

  it('cancels a pending reorder hold when the parent starts leaving touches to scroll', async () => {
    const { getByTestId, controller, store } = tree();
    down(getByTestId('row-a'), 'touch');
    await act(async () => store.updateContainerConfig(Z, { touchScroll: true }));
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()).toBeNull();
    up();
  });

  it('does not start a drag after the pending grip is hidden and unmounted', async () => {
    const { getByTestId, queryByTestId, controller, store } = tree();
    down(getByTestId('row-a'), 'touch');
    await act(async () => store.hideNode(asNodeId('a')));
    expect(queryByTestId('row-a')).toBeNull();
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()).toBeNull();
    up();
  });

  it('cancels a pending custom grip hold when its touch mode changes', () => {
    const store = makeStore('hold');
    let controller!: DragController;
    function Grip({ hold }: { hold: boolean }) {
      controller = useDragController();
      const grip = useDragHandle(asNodeId('a'), { touchScroll: hold ? 'hold' : true });
      return (
        <button type="button" {...grip}>
          Drag tab
        </button>
      );
    }
    const renderGrip = (hold: boolean) => (
      <Provider store={store}>
        <DragProvider dragOverlay={null}>
          <Grip hold={hold} />
        </DragProvider>
      </Provider>
    );
    const { rerender, getByRole } = render(renderGrip(true));
    down(getByRole('button'), 'touch');
    rerender(renderGrip(false));
    wait(TOUCH_HOLD_DELAY);
    expect(controller.state()).toBeNull();
    up();
  });

  it('starts a touch drag once the press holds still, then follows the finger', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('row-a'), 'touch');
    move(10 + TOUCH_HOLD_SLOP / 2, 10);
    wait(TOUCH_HOLD_DELAY - 1);
    expect(controller().state()).toBeNull();
    expect(touchMoveBlocked()).toBe(false);
    wait(1);
    expect(controller().state()?.draggingId).toBe('a');
    expect(touchMoveBlocked()).toBe(true);
    move(10, 150);
    wait(20);
    expect(controller().state()?.cursor).toEqual({ x: 10, y: 150 });
    up(10, 150);
    expect(controller().state()).toBeNull();
    expect(touchMoveBlocked()).toBe(false);
  });

  it('blocks scrolling when child chrome stops a held touch from bubbling', () => {
    const { getByTestId, controller } = tree();
    const row = getByTestId('row-a');
    row.addEventListener('touchmove', (event) => event.stopPropagation());
    down(row, 'touch');
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()?.draggingId).toBe('a');

    const touchmove = new Event('touchmove', { bubbles: true, cancelable: true });
    row.dispatchEvent(touchmove);
    expect(touchmove.defaultPrevented).toBe(true);
    up();
  });

  it('a swipe past the slop before the delay is left to the page and never drags', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('row-a'), 'touch');
    move(10, 10 + TOUCH_HOLD_SLOP + 4);
    wait(TOUCH_HOLD_DELAY * 2);
    expect(controller().state()).toBeNull();
    expect(touchMoveBlocked()).toBe(false);
    up();
  });

  it('a tap before the delay stays a click', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('row-a'), 'touch');
    up();
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()).toBeNull();
  });

  it('the browser taking the pointer cancels the pending hold', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('row-a'), 'touch');
    act(() => {
      fireEvent.pointerCancel(window, { pointerId: 1 });
    });
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()).toBeNull();
  });

  it('holds back the long-press context menu while the press is tracked', () => {
    const { getByTestId } = tree();
    const row = getByTestId('row-a');
    down(row, 'touch');
    const menu = () => fireEvent.contextMenu(row, { clientX: 10, clientY: 10 });
    expect(menu()).toBe(false);
    up();
    expect(menu()).toBe(true);
  });

  it('a mouse still drags on travel, with no hold', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('row-a'), 'mouse');
    move(10, 30);
    expect(controller().state()?.draggingId).toBe('a');
    up(10, 30);
  });

  it('a DragHandle with touchScroll="hold" waits out the hold too', () => {
    const { getByTestId, controller } = tree();
    down(getByTestId('grip'), 'touch');
    move(10, 30);
    expect(controller().state()).toBeNull();
    up();
    down(getByTestId('grip'), 'touch');
    wait(TOUCH_HOLD_DELAY);
    expect(controller().state()?.draggingId).toBe('b');
    up();
  });

  describe('a pressed icon replaced on pointerdown', () => {
    /** Zone children reordered by the whole row or by a handle, and a DragHandle, each with an icon. */
    function icons(reorder: true | 'handle', replaced: 'icon' | 'handle' = 'icon') {
      const store = makeStore('hold');
      store.updateContainerConfig(Z, { reorder });
      let controller!: DragController;
      function Icon({ name }: { name: string }) {
        const [held, setHeld] = useState(false);
        const press = () => setHeld(true);
        const icon = held ? (
          <b key="held" data-testid={`${name}-held`} />
        ) : (
          <i key="idle" data-testid={name} onPointerDown={press} />
        );
        return (
          <span key={held && replaced === 'handle' ? 'b' : 'a'} data-windease-handle="">
            {icon}
          </span>
        );
      }
      function Capture() {
        controller = useDragController();
        return null;
      }
      const view = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <DragProvider dragOverlay={null}>
              <Capture />
              <Container
                parentId={Z}
                chrome={{ panel: ({ node }) => <Icon name={`row-${node.id}`} /> }}
                viewport={{ w: 100, h: 200 }}
              />
              <DragHandle nodeId={asNodeId('b')} touchScroll="hold">
                <Icon name="grip" />
              </DragHandle>
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      const press = (name: string, pointerType: string) => {
        down(view.getByTestId(name), pointerType);
        expect(view.queryByTestId(name)).toBeNull();
        view.getByTestId(`${name}-held`);
        if (pointerType === 'mouse') move(10, 30);
        else wait(TOUCH_HOLD_DELAY);
      };
      return { press, dragging: () => controller.state()?.draggingId };
    }

    it.each([
      ['grip', 'mouse', true, 'b'],
      ['grip', 'touch', true, 'b'],
      ['row-a', 'mouse', true, 'a'],
      ['row-a', 'touch', true, 'a'],
      ['row-a', 'mouse', 'handle', 'a'],
      ['row-a', 'touch', 'handle', 'a'],
    ] as const)('still drags from %s by %s under reorder: %s', (name, type, reorder, id) => {
      const { press, dragging } = icons(reorder);
      press(name, type);
      expect(dragging()).toBe(id);
      up();
    });

    it.each(['mouse', 'touch'])('refuses by %s once the reorder handle itself is gone', (type) => {
      const { press, dragging } = icons('handle', 'handle');
      press('row-a', type);
      expect(dragging()).toBeUndefined();
      up();
    });
  });

  it('touchScroll: true leaves touch input to scrolling and keeps the mouse threshold', () => {
    const { getByTestId, controller } = tree(true);
    down(getByTestId('row-a'), 'touch');
    move(10, 30);
    expect(controller().state()).toBeNull();
    up(10, 30);
    down(getByTestId('row-a'), 'mouse');
    move(10, 30);
    expect(controller().state()?.draggingId).toBe('a');
    up(10, 30);
  });

  it("takes the DragProvider's touchHold delay and slop for a reorder child", () => {
    const { getByTestId, controller } = tree('hold', { delay: 100, slop: 30 });
    down(getByTestId('row-a'), 'touch');
    move(10 + 20, 10);
    wait(99);
    expect(controller().state()).toBeNull();
    wait(1);
    expect(controller().state()?.draggingId).toBe('a');
    up();
  });

  it("takes the DragProvider's touchHold for a DragHandle too", () => {
    const { getByTestId, controller } = tree('hold', { delay: 100, slop: 2 });
    down(getByTestId('grip'), 'touch');
    move(10 + 4, 10);
    wait(TOUCH_HOLD_DELAY + 50);
    expect(controller().state()).toBeNull();
    up();
  });
});
