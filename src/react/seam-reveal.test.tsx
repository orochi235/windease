import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Suspense, use } from 'react';
import { createPortal } from 'react-dom';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { type Affordance, stripStrategy } from '../index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { FocusProvider } from './focus/FocusProvider.js';
import { type ChromeMap, Container } from './index.js';
import { Provider } from './Provider.js';
import { bindPress, containerBinding } from './press-binding.js';
import { RevealHandle } from './RevealHandle.js';
import { StrategyRegistryProvider } from './strategies.js';

const SIDE = asNodeId('side');
const AUX = asNodeId('aux');

/** A 600px row of side, editor and aux, with `hidden` already dragged shut. */
function seed(hidden: string[], axis: 'x' | 'y' = 'x', sideStack = false, store = new Store()) {
  store.registerNode(
    createNode({
      id: asNodeId('root'),
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: { axis, resizeMode: 'neighbor', fill: true, overshoot: 'hide' },
      },
    }),
  );
  for (const id of ['side', 'editor', 'aux']) {
    store.registerNode(
      createNode({
        id: asNodeId(id),
        kind: 'panel',
        parentId: asNodeId('root'),
        meta: { title: id === 'side' ? 'Explorer' : id },
        hints: { minSize: { w: 80, h: 80 } },
        ...(id === 'editor' ? {} : { placement: { size: { w: 150, h: 150 } } }),
        ...(id === 'side' && sideStack
          ? { container: { strategyId: 'stack', config: { activeId: 'second' } } }
          : {}),
      }),
    );
    store.showNode(asNodeId(id));
  }
  for (const id of hidden) store.hideNode(asNodeId(id));
  store.flushNow();
  return store;
}

const CHROME: ChromeMap = {
  panel: ({ node }) => <div data-testid={`p-${node.id}`}>{String(node.id)}</div>,
};

function mount(store: Store, id: string, axis: 'x' | 'y' = 'x', width = 600) {
  const { container } = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy } as never}>
        <Container
          parentId={asNodeId('root')}
          chrome={CHROME}
          viewport={{ w: width, h: 600 }}
          affordances
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const handle = container.querySelector(`[data-affordance-hit="reveal-${axis}-${id}"]`);
  if (!handle) throw new Error(`no handle for ${id}`);
  return { container, handle: handle as HTMLElement };
}

const REVEAL_SIDE: Affordance = {
  id: 'reveal-x-side',
  kind: 'resize-x',
  rect: { x: 0, y: 0, z: 0, w: 4, h: 100 },
  reveal: { id: SIDE, threshold: 24, direction: 1 },
};
const bindingOf = (store: Store) =>
  bindPress(
    containerBinding(store, store.published, undefined, null),
    store.published,
    REVEAL_SIDE,
  );

const down = (el: HTMLElement) =>
  fireEvent.pointerDown(el, { pointerId: 1, clientX: 0, clientY: 0 });
const moveTo = (el: HTMLElement, x: number, y = 0) =>
  fireEvent.pointerMove(el, { pointerId: 1, clientX: x, clientY: y });
const up = (el: HTMLElement, x: number, y = 0) =>
  fireEvent.pointerUp(el, { pointerId: 1, clientX: x, clientY: y });
const armed = (el: HTMLElement) => el.getAttribute('data-reveal-armed');
const stateOf = (store: Store, id: typeof SIDE) => store.getNode(id)?.lifecycle.state;

it.each(['release', 'unmount'])(
  'keeps the browser from dragging or selecting text under a held reveal, until %s',
  (end) => {
    const { container, handle } = mount(seed(['side']), 'side');
    const text = document.body.appendChild(document.createElement('p'));
    onTestFinished(() => text.remove());
    const starts = (type: string) =>
      text.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    down(handle);
    expect(starts('dragstart')).toBe(false);
    expect(starts('selectstart')).toBe(false);
    if (end === 'release') up(handle, 0);
    else cleanup();
    expect(container.isConnected).toBe(end === 'release');
    expect(starts('dragstart')).toBe(true);
    expect(starts('selectstart')).toBe(true);
  },
);

it('leaves a covered reveal as a keyboard action', () => {
  const store = seed(['editor']);
  for (const id of [SIDE, AUX]) {
    store.setHints(id, { minSize: undefined });
    store.patchPlacement(id, { size: { w: 2 } });
  }
  const { handle } = mount(store, 'editor', 'x', 4);
  expect(handle.tabIndex).toBe(0);
  expect(handle.style.pointerEvents).toBe('none');
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(store.truth.getNode(asNodeId('editor'))?.lifecycle.state).toBe('visible');
});

it('clips padding on a relocated reveal at the neighboring resize seam', () => {
  const store = seed(['editor']);
  for (const [id, w] of [
    [SIDE, 100],
    [AUX, 4],
  ] as const) {
    store.setHints(id, { minSize: undefined });
    store.patchPlacement(id, { size: { w } });
  }
  const { container, handle } = mount(store, 'editor', 'x', 104);
  const seam = container.querySelector<HTMLElement>('[data-affordance="resize-x-side"]')!;
  expect(Number.parseFloat(handle.style.left) + Number.parseFloat(handle.style.width)).toBe(98);
  expect(seam).toBeDefined();
});

it('keeps the reveal available while an extent-limited strip cannot place the pane', () => {
  const store = seed(['aux']);
  store.updateContainerConfig(asNodeId('root'), { overflowMode: 'unplaced' });
  store.patchPlacement(asNodeId('editor'), { size: { w: 150 } });
  const { handle } = mount(store, 'aux', 'x', 300);
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(stateOf(store, AUX)).toBe('hidden');
  expect(handle.isConnected).toBe(true);
  act(() => {
    store.hideNode(SIDE);
    store.flushNow();
  });
  fireEvent.keyDown(handle, { key: 'Enter' });
  expect(stateOf(store, AUX)).toBe('visible');
});

describe('reveal handle — pointer', () => {
  it('lets the same handle retry after its release sample throws', () => {
    const store = seed(['side']);
    const active = vi.fn();
    const failed = new Error('reveal layout failed');
    const canCommit = vi.fn((travel?: number) => {
      if (travel !== undefined) throw failed;
      return true;
    });
    const heard = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener('error', heard);
    onTestFinished(() => window.removeEventListener('error', heard));
    const { getByRole } = render(
      <RevealHandle
        store={store}
        affordance={REVEAL_SIDE}
        binding={bindingOf(store)}
        hitPad={4}
        label="Show explorer"
        tabStop
        canCommit={canCommit}
        onActiveChange={active}
      />,
    );
    const handle = getByRole('button');
    down(handle);
    up(handle, 50);
    expect(heard).toHaveBeenCalledWith(expect.objectContaining({ error: failed }));
    expect(stateOf(store, SIDE)).toBe('hidden');
    expect(active.mock.calls).toEqual([[true], [false]]);
    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it('does not show a hidden replacement that took the held pane’s ID', () => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 60);
    expect(armed(handle)).toBe('true');
    act(() => {
      store.transact(() => {
        store.unregisterNode(SIDE);
        store.registerNode(createNode({ id: SIDE, parentId: asNodeId('root') }));
        store.showNode(SIDE);
        store.hideNode(SIDE);
      });
    });
    up(handle, 65);
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('cancels the held reveal when the Store is replaced under the same handle', () => {
    const first = seed(['side']);
    const replaced = seed(['side']);
    const renderHandle = (store: Store) => (
      <RevealHandle
        store={store}
        affordance={REVEAL_SIDE}
        binding={bindingOf(store)}
        hitPad={4}
        label="Show explorer"
        tabStop
        onActiveChange={() => {}}
      />
    );
    const { getByRole, rerender } = render(renderHandle(first));
    const handle = getByRole('button');
    down(handle);
    moveTo(handle, 30);
    expect(armed(handle)).toBe('true');

    rerender(renderHandle(replaced));

    expect(getByRole('button')).toBe(handle);
    expect(armed(handle)).toBeNull();
    up(document.body, 30);
    expect(stateOf(first, SIDE)).toBe('hidden');
    expect(stateOf(replaced, SIDE)).toBe('hidden');
    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(stateOf(replaced, SIDE)).toBe('visible');
  });

  it.each([
    ['another definition ends', true, 'hidden'],
    ['the same definition built again keeps', false, 'visible'],
  ])('%s a held reveal', (_name, replaces, state) => {
    const store = seed(['side']);
    const ui = (strategy: typeof stripStrategy) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: strategy as never }}>
          <Container
            parentId={asNodeId('root')}
            chrome={CHROME}
            viewport={{ w: 600, h: 600 }}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>
    );
    const { container, rerender } = render(ui(stripStrategy));
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit="reveal-x-side"]')!;
    down(handle);
    moveTo(handle, 30);
    rerender(ui({ ...stripStrategy, ...(replaces ? { name: 'other' } : {}) }));
    expect(handle.isConnected).toBe(true);
    up(handle, 30);
    expect(stateOf(store, SIDE)).toBe(state);
  });

  let store: Store;
  beforeEach(() => {
    store = seed(['side']);
  });

  it('shows the pane when released past the threshold, at the size it had', () => {
    const { container, handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 30);
    expect(armed(handle)).toBe('true');
    up(handle, 30);
    expect(stateOf(store, SIDE)).toBe('visible');
    expect(container.querySelector('[data-node="side"]')).not.toBeNull();
    expect((store.getPlacement(SIDE).size as { w: number }).w).toBe(150);
  });

  it('shows the pane from the release point alone, when no move arrived and it lands elsewhere', () => {
    // WebKit's overlay scrollbar swallows the moves of a press at the window's edge.
    const { handle } = mount(store, 'side');
    down(handle);
    up(document.body, 30);
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it.each(['release', 'Enter'])(
    'rejects a stale handle after a hidden pane moves (%s)',
    (action) => {
      const destination = asNodeId('destination');
      store.registerNode(
        createNode({
          id: destination,
          kind: 'zone',
          container: { strategyId: 'strip', config: { axis: 'x' } },
        }),
      );
      store.showNode(destination);
      const { handle } = mount(store, 'side');
      if (action === 'release') {
        down(handle);
        moveTo(handle, 30);
        expect(armed(handle)).toBe('true');
      }
      act(() => {
        store.moveNode(SIDE, destination);
        expect(handle.isConnected).toBe(true);
        if (action === 'release') up(handle, 30);
        else fireEvent.keyDown(handle, { key: 'Enter' });
      });
      expect(store.truth.getNode(SIDE)?.membership?.parentId).toBe(destination);
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    },
  );

  it('leaves the pane hidden when released inside the threshold', () => {
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 20);
    expect(armed(handle)).toBeNull();
    up(handle, 20);
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it('checks the latest threshold when releasing without another pointer move', async () => {
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 30);
    expect(armed(handle)).toBe('true');
    await act(async () => store.updateContainerConfig(asNodeId('root'), { buryThreshold: 48 }));
    up(document.body, 30);
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it('checks the live threshold before the updated handle publishes', () => {
    const store = seed(
      ['side'],
      'x',
      false,
      new Store({
        throttle: { notifyMs: 100 },
        clock: new FakeClock(),
      }),
    );
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 30);
    expect(armed(handle)).toBe('true');
    act(() => store.updateContainerConfig(asNodeId('root'), { buryThreshold: 48 }));
    expect(armed(handle)).toBe('true');
    up(document.body, 30);
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
  });

  it('honors capture cancellation of an assistive click', () => {
    const { container, handle } = mount(store, 'side');
    const cancel = (event: MouseEvent) => event.preventDefault();
    container.addEventListener('click', cancel, true);
    fireEvent.click(handle, { detail: 0 });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    container.removeEventListener('click', cancel, true);
    fireEvent.click(handle, { detail: 0 });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
  });

  it('blocks a held reveal if an earlier release listener disables it', () => {
    const { handle } = mount(store, 'side');
    const disable = () => store.updateContainerConfig(asNodeId('root'), { overshoot: 'clamp' });
    window.addEventListener('pointerup', disable, { capture: true, once: true });
    try {
      down(handle);
      moveTo(handle, 30);
      expect(armed(handle)).toBe('true');
      up(document.body, 30);
      expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    } finally {
      window.removeEventListener('pointerup', disable, true);
    }
  });

  /** Give the handle a measurable box, in a container drawn at the returned scale. */
  function drawScaled(container: HTMLElement, handle: HTMLElement) {
    const view = { scale: 1 };
    const box = container.querySelector('[data-node-container]');
    const read = window.getComputedStyle.bind(window);
    const styles = vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const css = read(el, pseudo);
      if (el !== box) return css;
      return new Proxy(css, {
        get: (target, key) => {
          if (key === 'scale') return String(view.scale);
          const value = Reflect.get(target, key, target);
          // A declaration's methods refuse to run on the proxy itself.
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    });
    const width = vi
      .spyOn(handle, 'offsetWidth', 'get')
      .mockReturnValue(Number.parseFloat(handle.style.width));
    handle.getBoundingClientRect = () =>
      new DOMRect(0, 0, handle.offsetWidth * view.scale, 100 * view.scale);
    return { view, width, restore: () => styles.mockRestore() };
  }

  it('keeps reading the scale after the handle is covered and tracks moves outside it', () => {
    const { container, handle } = mount(store, 'side');
    const drawn = drawScaled(container, handle);
    try {
      drawn.view.scale = 2;
      down(handle);
      drawn.width.mockReturnValue(0);
      moveTo(document.body, 30);
      expect(armed(handle)).toBeNull();
      moveTo(document.body, 50);
      expect(armed(handle)).toBe('true');
      up(document.body, 50);
      expect(stateOf(store, SIDE)).toBe('visible');
    } finally {
      drawn.restore();
    }
  });

  it('converts each move at the scale the view has by then', () => {
    const { container, handle } = mount(store, 'side');
    const drawn = drawScaled(container, handle);
    try {
      down(handle);
      moveTo(handle, 10);
      drawn.view.scale = 2;
      // 10 layout pixels so far, and 13 more: short of the threshold of 24.
      moveTo(handle, 36);
      expect(armed(handle)).toBeNull();
      moveTo(handle, 40);
      expect(armed(handle)).toBe('true');
    } finally {
      drawn.restore();
    }
  });

  it('disarms when dragged back, and then shows nothing', () => {
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 60);
    moveTo(handle, 5);
    expect(armed(handle)).toBeNull();
    up(handle, 5);
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it('shows nothing when the gesture is canceled while armed', () => {
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 60);
    fireEvent.pointerCancel(handle, { pointerId: 1 });
    expect(armed(handle)).toBeNull();
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it('shows nothing when Escape is pressed while armed', () => {
    const { handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 60);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(armed(handle)).toBeNull();
    up(handle, 60);
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it('writes no size while it is dragged', () => {
    const { handle } = mount(store, 'side');
    const sizes = () =>
      JSON.stringify(store.getChildren(asNodeId('root')).map((n) => store.getPlacement(n.id)));
    const before = sizes();
    down(handle);
    moveTo(handle, 60);
    expect(sizes()).toBe(before);
    up(handle, 60);
  });

  it('says the pane will show while armed', () => {
    const { container, handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 60);
    expect(container.querySelector('[data-reveal-live]')?.textContent).toBe(
      'Explorer will show. Release to confirm, Escape to cancel.',
    );
    up(handle, 60);
  });
});

describe('reveal handle — direction', () => {
  it('opens a pane hidden at the end of a full row by dragging back from the end', () => {
    const store = seed(['aux']);
    const { handle } = mount(store, 'aux');
    down(handle);
    moveTo(handle, 60);
    expect(armed(handle)).toBeNull();
    moveTo(handle, -30);
    expect(armed(handle)).toBe('true');
    up(handle, -30);
    expect(stateOf(store, AUX)).toBe('visible');
  });

  it('reads vertical travel in a column', () => {
    const store = seed(['side'], 'y');
    const { handle } = mount(store, 'side', 'y');
    down(handle);
    moveTo(handle, 60, 0);
    expect(armed(handle)).toBeNull();
    moveTo(handle, 60, 30);
    expect(armed(handle)).toBe('true');
    up(handle, 60, 30);
    expect(stateOf(store, SIDE)).toBe('visible');
  });
});

describe('reveal handle — hit area', () => {
  // Focusing a box that overhangs the zone scrolls the zone, clipped or not.
  it.each([
    ['side', 'the head'],
    ['aux', 'the end'],
  ])('keeps the handle for %s inside the container at %s of the row', (id) => {
    const { handle } = mount(seed([id]), id);
    const left = Number.parseFloat(handle.style.left);
    const width = Number.parseFloat(handle.style.width);
    expect(width).toBeGreaterThan(4);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(600);
  });
});

describe('reveal handle — keyboard', () => {
  it('shows no replacement of the pane it was drawn for', () => {
    const throttled = new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
    const store = seed(['side'], 'x', false, throttled);
    const { handle } = mount(store, 'side');
    act(() => {
      store.unregisterNode(SIDE);
      store.registerNode(createNode({ id: SIDE, parentId: asNodeId('root') }));
      store.showNode(SIDE);
      store.hideNode(SIDE);
      store.setChildOrder(asNodeId('root'), [SIDE, asNodeId('editor'), AUX]);
    });
    fireEvent.keyDown(handle, { key: 'Enter' });
    fireEvent.click(handle, { detail: 0 });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    act(() => store.flushNow());
    fireEvent.keyDown(document.querySelector('[data-affordance-hit="reveal-x-side"]')!, {
      key: 'Enter',
    });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
  });

  it('is a button named for the pane it shows', () => {
    const { handle } = mount(seed(['side']), 'side');
    expect(handle.tagName).toBe('BUTTON');
    expect(handle.getAttribute('aria-label')).toBe('show Explorer');
    expect(handle.getAttribute('tabindex')).toBe('0');
  });

  it.each(['Enter', ' '])('shows the pane on %j', (key) => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    fireEvent.keyDown(handle, { key });
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it.each([false, true])(
    'releases the focus subscription with no eligible descendants (hidden child=%s)',
    async (hiddenChild) => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const store = seed(['side']);
      if (hiddenChild) {
        const id = asNodeId('hidden-descendant');
        store.ensureContainer(SIDE, 'strip', {});
        store.registerNode(createNode({ id, focus: true, parentId: SIDE }));
        store.showNode(id);
        store.hideNode(id);
      }
      const off = vi.fn();
      const subscribe = vi.spyOn(store, 'subscribe').mockReturnValue(off);
      onTestFinished(() => subscribe.mockRestore());
      const { getByRole } = render(
        <RevealHandle
          affordance={REVEAL_SIDE}
          binding={bindingOf(store)}
          store={store}
          hitPad={0}
          tabStop
          label="Reveal sidebar"
          onActiveChange={() => {}}
        />,
      );
      await act(async () => {
        fireEvent.keyDown(getByRole('button', { name: 'Reveal sidebar' }), { key: 'Enter' });
      });
      expect(stateOf(store, SIDE)).toBe('visible');
      // A container may still be waiting for its first focusable child.
      if (hiddenChild) {
        expect(off).not.toHaveBeenCalled();
        vi.advanceTimersByTime(2000);
      }
      expect(off).toHaveBeenCalledOnce();
    },
  );

  it('focuses the active tab when the revealed pane contains a stack', async () => {
    const store = seed(['side'], 'x', true);
    for (const name of ['first', 'second']) {
      const id = asNodeId(name);
      store.registerNode(createNode({ id, focus: true, parentId: SIDE }));
      store.showNode(id);
    }
    const { container, handle } = mount(store, 'side');
    const wrapper = document.createElement('div');
    wrapper.dataset.node = 'second';
    const first = document.createElement('div');
    first.dataset.node = 'first';
    first.style.display = 'none';
    handle.parentElement?.append(first, wrapper);
    expect(container.contains(wrapper)).toBe(true);
    await act(async () => {
      fireEvent.keyDown(handle, { key: 'Enter' });
    });
    expect(store.truth.focusedId).toBe('second');
  });

  it('focuses a revealed pane as soon as its existing chrome is assigned to a slot', async () => {
    const store = seed(['side'], 'x', true);
    const child = asNodeId('second');
    store.registerNode(createNode({ id: child, parentId: SIDE, focus: true }));
    store.showNode(child);
    const frame = document.createElement('div');
    const shadow = frame.attachShadow({ mode: 'open' });
    const slot = document.createElement('slot');
    slot.name = 'visible';
    shadow.append(slot);
    const pane = document.createElement('div');
    pane.dataset.node = child;
    pane.tabIndex = -1;
    frame.append(pane);
    const { getByRole } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <RevealHandle
              affordance={REVEAL_SIDE}
              binding={bindingOf(store)}
              store={store}
              hitPad={0}
              tabStop
              label="Reveal sidebar"
              onActiveChange={() => {}}
            />
            <div
              ref={(node) => {
                if (node) node.append(frame);
              }}
            />
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    fireEvent.keyDown(getByRole('button', { name: 'Reveal sidebar' }), { key: 'Enter' });
    expect(store.truth.focusedId).toBeNull();
    await act(async () => {
      pane.slot = 'visible';
    });
    expect(store.truth.focusedId).toBe(child);
    expect(document.activeElement).toBe(pane);
  });

  it('keeps focus chosen by a show listener', () => {
    const store = seed(['side'], 'x', true);
    const shown = asNodeId('second');
    const other = asNodeId('selected-by-host');
    for (const [id, parentId] of [
      [shown, SIDE],
      [other, asNodeId('root')],
    ] as const) {
      store.registerNode(createNode({ id, parentId, focus: true }));
      store.showNode(id);
    }
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === SIDE && machine === 'lifecycle' && to === 'visible') store.focusNode(other);
    });
    const { handle } = mount(store, 'side');
    fireEvent.keyDown(handle, { key: 'Enter' });
    expect(stateOf(store, SIDE)).toBe('visible');
    expect(store.truth.focusedId).toBe(other);
  });

  it.each([false, true])('waits for a delayed pane in a shadow tree=%s', async (portal) => {
    const store = seed(['side'], 'x', true);
    const child = asNodeId('second');
    store.registerNode(createNode({ id: child, parentId: SIDE, focus: true }));
    store.showNode(child);
    let mount!: () => void;
    const load = new Promise<void>((resolve) => {
      mount = resolve;
    });
    function LoadedPane() {
      use(load);
      return <div data-node={child} tabIndex={-1} data-testid="late" />;
    }
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const tree = (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <FocusProvider>
            <RevealHandle
              affordance={REVEAL_SIDE}
              binding={bindingOf(store)}
              store={store}
              hitPad={0}
              tabStop
              label="Reveal sidebar"
              onActiveChange={() => {}}
            />
            <div
              ref={(element) => {
                if (portal) element?.append(host);
              }}
            >
              <Suspense fallback={<div>Loading</div>}>
                {portal ? createPortal(<LoadedPane />, shadow) : <LoadedPane />}
              </Suspense>
            </div>
          </FocusProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(tree);
    });
    const button = view.getByRole('button', { name: 'Reveal sidebar' });
    button.focus();
    await act(async () => {
      fireEvent.keyDown(button, { key: 'Enter' });
    });
    expect(store.truth.getNode(SIDE)?.lifecycle.state).toBe('visible');
    for (let i = 0; i < 12; i++) {
      await new Promise<number>(requestAnimationFrame);
    }
    expect(store.truth.focusedId).toBeNull();
    await act(async () => mount());
    await waitFor(() => {
      if (portal) expect(shadow.activeElement).toBe(shadow.querySelector('[data-testid="late"]'));
      else expect(document.activeElement).toBe(view.getByTestId('late'));
    });
    expect(store.truth.focusedId).toBe(child);
  });

  it('does nothing on a pointer click', () => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    fireEvent.click(handle, { detail: 1 });
    expect(stateOf(store, SIDE)).toBe('hidden');
  });

  it.each(['Enter', ' '])('ignores a repeating %s press that began elsewhere', (key) => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    expect(fireEvent.keyDown(handle, { key, repeat: true })).toBe(false);
    expect(stateOf(store, SIDE)).toBe('hidden');
    fireEvent.keyDown(handle, { key });
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it('leaves the reveal unarmed when Space is pressed while the pointer owns it', () => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    down(handle);
    fireEvent.keyDown(handle, { key: ' ' });
    expect(stateOf(store, SIDE)).toBe('hidden');
    up(handle, 0);
    fireEvent.keyDown(handle, { key: ' ' });
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it('shows the pane through its semantic click action', () => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    fireEvent.click(handle, { detail: 0 });
    expect(stateOf(store, SIDE)).toBe('visible');
  });

  it('leaves other keys to the host', () => {
    const store = seed(['side']);
    const { handle } = mount(store, 'side');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(stateOf(store, SIDE)).toBe('hidden');
  });
});

describe('reveal handle — a drag that ends without its pointerup', () => {
  const editor = (c: HTMLElement) => c.querySelector('[data-node="editor"]') as HTMLElement;

  it('restores the settle transition when the handle unmounts mid-drag', async () => {
    const store = seed(['side']);
    const { container, handle } = mount(store, 'side');
    down(handle);
    expect(editor(container).style.transition).toBe('');
    await act(async () => store.showNode(SIDE));
    expect(container.querySelector('[data-affordance-hit="reveal-x-side"]')).toBeNull();
    expect(editor(container).style.transition).toContain('150ms');
  });

  it('ends the drag on a pointercancel that lands elsewhere', () => {
    const store = seed(['side']);
    const { container, handle } = mount(store, 'side');
    down(handle);
    moveTo(handle, 30);
    fireEvent.pointerCancel(document.body, { pointerId: 1 });
    expect(editor(container).style.transition).toContain('150ms');
    expect(armed(handle)).toBeNull();
    expect(stateOf(store, SIDE)).toBe('hidden');
  });
});
