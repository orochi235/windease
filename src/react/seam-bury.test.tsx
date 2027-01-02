import { act, fireEvent, render } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { stripStrategy } from '../index.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { recordEvents } from '../test-utils/record-events.js';
import { type ChromeMap, Container, Panel, Zone } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

/** Three 200px panes in a 600px strip, each with an 80px floor. */
function seed(lockB = false) {
  const store = new Store();
  store.registerNode(
    createNode({
      id: asNodeId('root'),
      kind: 'zone',
      container: {
        strategyId: 'strip',
        config: {
          axis: 'x',
          gap: 0,
          padding: 0,
          resizeMode: 'neighbor',
          overshoot: 'destroy',
          buryThreshold: 24,
        },
      },
    }),
  );
  for (const id of ['a', 'b', 'c']) {
    store.registerNode(
      createNode({
        id: asNodeId(id),
        kind: 'panel',
        focus: true,
        parentId: asNodeId('root'),
        placement: { size: { w: 200 } },
        hints: { minSize: { w: 80, h: 0 } },
        ...(lockB && id === 'b' ? { lock: { destroy: true } } : {}),
      }),
    );
    store.showNode(asNodeId(id));
  }
  return store;
}

const PANEL_CHROME: ChromeMap = {
  panel: ({ node }) => <div data-testid={`p-${node.id}`}>{String(node.id)}</div>,
};

function withProviders(store: Store, ui: ReactNode) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy } as never}>
        {ui}
      </StrategyRegistryProvider>
    </Provider>
  );
}

function mount(store: Store, viewport = { w: 600, h: 200 }) {
  const { container } = render(
    withProviders(
      store,
      <Container
        parentId={asNodeId('root')}
        chrome={PANEL_CHROME}
        viewport={viewport}
        affordances
      />,
    ),
  );
  const seam = container.querySelector('[data-affordance-hit="resize-x-a"]');
  if (!seam) throw new Error('seam resize-x-a not rendered');
  placeSeam(seam as HTMLElement);
  return { container, seam: seam as HTMLElement };
}

/** Gives the seam the box its style asks for, which jsdom does not lay out. */
function placeSeam(seam: HTMLElement): void {
  seam.getBoundingClientRect = () => {
    const [x, y, w, h] = (['left', 'top', 'width', 'height'] as const).map((key) =>
      Number.parseFloat(seam.style[key]),
    );
    return new DOMRect(x, y, w, h);
  };
}

/** One pointermove of `delta`, the way a fast drag actually arrives. Returns
 *  the clientX it left the pointer at. */
function move(seam: HTMLElement, delta: number, from = 0): number {
  const x = from + delta;
  fireEvent.pointerMove(seam, { pointerId: 1, clientX: x, clientY: 0 });
  return x;
}

/** Travel that takes `a` to its 320px ceiling, leaving the seam pinned. */
const TO_CLAMP = 120;

function down(seam: HTMLElement, at = 0) {
  fireEvent.pointerDown(seam, { pointerId: 1, clientX: at, clientY: 0 });
}

function up(seam: HTMLElement, at: number) {
  fireEvent.pointerUp(seam, { pointerId: 1, clientX: at, clientY: 0 });
}

function armedPane(container: HTMLElement): string | null {
  const el = container.querySelector('[data-node][data-bury-armed]');
  return el ? el.getAttribute('data-node') : null;
}

function widthOf(store: Store, id: string): number | undefined {
  return (store.getPlacement(asNodeId(id)).size as { w?: number } | undefined)?.w;
}

describe('seam bury — arming', () => {
  let store: Store;
  beforeEach(() => {
    store = seed();
  });

  it('a resize inside the neighbor floor does not arm', () => {
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 60);
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('a single move to the floor without excess does not arm', () => {
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, TO_CLAMP);
    expect(armedPane(container)).toBeNull();
    expect(widthOf(store, 'a')).toBe(320);
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('counts the excess when the final sample crosses the floor', () => {
    const { seam } = mount(store);
    down(seam);
    move(seam, TO_CLAMP - 10);
    up(seam, TO_CLAMP + 30);
    expect(store.truth.getNode(asNodeId('b'))).toBeUndefined();
  });

  it('rechecks the container arrangement lock at release', () => {
    const { container, seam } = mount(store);
    const lock = () => store.setLock(asNodeId('root'), { arrange: true });
    window.addEventListener('pointerup', lock, { capture: true, once: true });
    down(seam);
    const x = move(seam, TO_CLAMP + 30);
    expect(armedPane(container)).toBe('b');
    up(seam, x);
    expect(store.truth.getNode(asNodeId('b'))).toBeDefined();
  });

  it('does not bury a pane after either side of the seam becomes resize-locked', () => {
    const { container, seam } = mount(store);
    const lock = () => store.setLock(asNodeId('a'), { resize: true });
    window.addEventListener('pointerup', lock, { capture: true, once: true });
    down(seam);
    const x = move(seam, TO_CLAMP + 30);
    expect(armedPane(container)).toBe('b');
    up(seam, x);
    expect(store.truth.getNode(asNodeId('b'))?.lifecycle.state).toBe('visible');
  });

  it('does not destroy an armed pane that moves before release while the old seam is mounted', () => {
    const { container, seam } = mount(store);
    const victim = asNodeId('b');
    const destination = asNodeId('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    window.addEventListener('pointerup', () => store.moveNode(victim, destination), {
      capture: true,
      once: true,
    });
    down(seam);
    const x = move(seam, TO_CLAMP + 30);
    expect(armedPane(container)).toBe(victim);

    up(seam, x);

    expect(store.truth.getNode(victim)?.membership?.parentId).toBe(destination);
  });

  it('pushing past the floor by more than the threshold arms the victim', () => {
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, TO_CLAMP);
    move(seam, 30, x);
    expect(armedPane(container)).toBe('b');
    expect(container.querySelector('[data-affordance-hit][data-bury-armed]')).not.toBeNull();
  });

  it('releasing while armed destroys the victim and leaves its siblings', () => {
    const { seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeUndefined();
    expect(store.getNode(asNodeId('a'))).toBeDefined();
    expect(store.getNode(asNodeId('c'))).toBeDefined();
  });

  it('backing off under the threshold disarms, and release keeps the pane', () => {
    const { container, seam } = mount(store);
    down(seam);
    let x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    x = move(seam, -10, x);
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('a destroy-locked pane never arms, but the resize still clamps against it', () => {
    const locked = seed(true);
    const { container, seam } = mount(locked);
    down(seam);
    const x = move(seam, 300, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(locked.getNode(asNodeId('b'))).toBeDefined();
    expect(widthOf(locked, 'a')).toBe(320);
  });

  // Once the pointer is back inside the bound the pane leaves its floor, and
  // pushing again must re-earn the overshoot against the clamp.
  it('does not re-arm on a pane the seam has let back off its floor', () => {
    const { container, seam } = mount(store);
    down(seam);
    let x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');

    x = move(seam, -20, x);
    expect(armedPane(container)).toBeNull();
    expect(widthOf(store, 'b')).toBe(80);

    x = move(seam, -35, x);
    expect(armedPane(container)).toBeNull();
    expect(widthOf(store, 'a')).toBe(295);
    expect(widthOf(store, 'b')).toBe(105);

    x = move(seam, 20, x);
    expect(armedPane(container)).toBeNull();
    expect(widthOf(store, 'a')).toBe(315);
    expect(widthOf(store, 'b')).toBe(85);

    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  // The first gesture ends 20px past the floor — under the 24px threshold, but
  // enough that carrying it into the next gesture would arm on the first move.
  it('overshoot resets per gesture', () => {
    const { container, seam } = mount(store);
    down(seam);
    let x = move(seam, 20, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    down(seam, x);
    x = move(seam, 10, x);
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });
});

// Squeeze mode below the sum of the floors leaves every pane under its own,
// so the seam reports both ends pinned with nothing having visibly stopped.
describe('seam bury — a strip too narrow for its floors', () => {
  it('never arms, whichever way the seam is dragged', () => {
    const store = seed();
    const { container, seam } = mount(store, { w: 180, h: 200 });

    down(seam);
    let x = move(seam, 25);
    expect(armedPane(container)).toBeNull();
    up(seam, x);

    down(seam, x);
    x = move(seam, -25, x);
    expect(armedPane(container)).toBeNull();
    up(seam, x);

    expect(store.getNode(asNodeId('a'))).toBeDefined();
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    expect(store.getNode(asNodeId('c'))).toBeDefined();
  });
});

describe('seam bury — abandoning the gesture', () => {
  it('ignores secondary buttons and events from another pointer', () => {
    const store = seed();
    const { seam } = mount(store);
    fireEvent.pointerDown(seam, { pointerId: 1, button: 2, clientX: 0, clientY: 0 });
    move(seam, 60);
    expect(widthOf(store, 'a')).toBe(200);

    down(seam);
    fireEvent.pointerDown(seam, { pointerId: 2, clientX: 40, clientY: 0 });
    fireEvent.pointerMove(seam, { pointerId: 2, clientX: 80, clientY: 0 });
    fireEvent.pointerUp(seam, { pointerId: 2, clientX: 80, clientY: 0 });
    expect(widthOf(store, 'a')).toBe(200);
    up(seam, move(seam, 60));
    expect(widthOf(store, 'a')).toBe(260);
  });

  it('resizes and arms from window pointer moves when the handle cannot capture', () => {
    const store = seed();
    const { seam, container } = mount(store);
    Object.defineProperty(seam, 'setPointerCapture', {
      value: () => {
        throw new Error('capture unavailable');
      },
    });
    const outside = container.querySelector<HTMLElement>('[data-node="b"]')!;
    down(seam);

    fireEvent.pointerMove(outside, { pointerId: 2, clientX: 160, clientY: 0 });
    expect(widthOf(store, 'a')).toBe(200);
    fireEvent.pointerMove(outside, { pointerId: 1, clientX: 60, clientY: 0 });
    expect(widthOf(store, 'a')).toBe(260);
    fireEvent.pointerMove(outside, { pointerId: 1, clientX: 160, clientY: 0 });
    expect(armedPane(container)).toBe('b');
    expect(widthOf(store, 'a')).toBe(320);
    fireEvent.pointerCancel(outside, { pointerId: 1, clientX: 160, clientY: 0 });
    fireEvent.pointerMove(outside, { pointerId: 1, clientX: 175, clientY: 0 });
    expect(widthOf(store, 'a')).toBe(200);
    expect(armedPane(container)).toBeNull();
  });

  it('ends a held seam when its neighbor is replaced', () => {
    const store = seed();
    const { seam, container } = mount(store);
    down(seam);
    move(seam, 20);
    expect(widthOf(store, 'a')).toBe(220);

    act(() => store.hideNode(asNodeId('b')));
    const liveSeam = container.querySelector('[data-affordance-hit="resize-x-a"]') as HTMLElement;
    expect(liveSeam).toBe(seam);
    move(liveSeam, 40, 20);
    up(liveSeam, 60);

    expect(widthOf(store, 'a')).toBe(220);
    expect(widthOf(store, 'c')).toBe(200);
  });

  it('checks the live seam participants before a pending reorder renders', () => {
    const store = seed();
    const { seam } = mount(store);
    down(seam);
    move(seam, 20);
    expect(widthOf(store, 'a')).toBe(220);

    act(() => {
      store.setChildOrder(asNodeId('root'), ['a', 'c', 'b'].map(asNodeId));
      move(seam, 40, 20);
    });

    expect(widthOf(store, 'a')).toBe(220);
    expect(widthOf(store, 'c')).toBe(200);
  });

  it('rechecks a newly locked armed victim at release', () => {
    const store = seed();
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    act(() => store.setLock(asNodeId('b'), { destroy: true }));
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    expect(armedPane(container)).toBeNull();
  });

  it('ends a held seam when its container is registered again around the same panes', () => {
    const store = seed();
    const { seam } = mount(store);
    const root = asNodeId('root');
    const panes = ['a', 'b', 'c'].map(asNodeId);
    down(seam);
    move(seam, 20);
    act(() => {
      store.transact(() => {
        const spare = asNodeId('spare');
        const { strategyId, config } = store.truth.getNode(root)!.container!;
        store.registerNode(createNode({ id: spare, container: { strategyId, config } }));
        for (const id of panes) store.moveNode(id, spare);
        store.unregisterNode(root);
        store.registerNode(
          createNode({ id: root, kind: 'zone', container: { strategyId, config } }),
        );
        for (const id of panes) store.moveNode(id, root);
      });
    });
    expect(store.truth.getNode(root)?.container?.childOrder).toEqual(panes);
    move(seam, 40, 20);
    up(seam, 60);
    expect(widthOf(store, 'a')).toBe(220);
  });

  it.each([
    ['destroy', 'hide'],
    ['hide', 'destroy'],
  ])('ends a held seam when its overshoot changes from %s to %s', (from, to) => {
    const store = seed();
    const root = asNodeId('root');
    store.updateContainerConfig(root, { overshoot: from });
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    act(() => store.updateContainerConfig(root, { overshoot: to }));
    expect(armedPane(container)).toBeNull();
    up(seam, move(seam, 2, x));
    expect(store.truth.getNode(asNodeId('b'))?.lifecycle.state).toBe('visible');
  });

  it('keeps a held seam, and what a hide restores, when hiding is unlocked mid-drag', () => {
    const store = seed();
    store.updateContainerConfig(asNodeId('root'), { overshoot: 'hide' });
    for (const id of ['a', 'b']) store.setLock(asNodeId(id), { hide: true });
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 60);
    act(() => store.setLock(asNodeId('b'), { hide: false }));
    up(seam, move(seam, 90, x));
    expect(store.truth.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(200);
    expect(container.querySelector('[data-bury-armed]')).toBeNull();
  });

  it('pointercancel while armed does not destroy and clears the marking', () => {
    const store = seed();
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    fireEvent.pointerCancel(seam, { pointerId: 1, clientX: x, clientY: 0 });
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    expect(armedPane(container)).toBeNull();
  });

  it('cancels on Escape even when a focused widget stops propagation', () => {
    const store = seed();
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    const widget = document.createElement('textarea');
    document.body.append(widget);
    widget.focus();
    widget.addEventListener('keydown', (ev) => ev.stopPropagation());
    fireEvent.keyDown(widget, { key: 'Escape' });
    widget.remove();
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });
});

describe('seam bury — store consequences', () => {
  it('destroys inside a single transaction', () => {
    const store = seed();
    const { seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    const rec = recordEvents(store, 'transaction.begin', 'transaction.end');
    up(seam, x);
    rec.stop();
    expect(store.getNode(asNodeId('b'))).toBeUndefined();
    expect(rec.of('transaction.begin')).toHaveLength(1);
    expect(rec.of('transaction.end')).toHaveLength(1);
  });

  it('leaves an autoUnsplit root standing — coalesceParent needs a grandparent', () => {
    const store = seed();
    store.setAutoUnsplit(asNodeId('root'), true);
    store.unregisterNode(asNodeId('c'));
    const { seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeUndefined();
    expect(store.getNode(asNodeId('root'))).toBeDefined();
    expect(store.getNode(asNodeId('a'))).toBeDefined();
  });

  it('hands focus on when the focused pane is buried', () => {
    const store = seed();
    store.focusNode(asNodeId('b'));
    expect(store.focusedId).toBe('b');
    const { seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    up(seam, x);
    expect(store.getNode(asNodeId('b'))).toBeUndefined();
    expect(store.focusedId).not.toBe('b');
  });
});

/** ArrowRight presses at the default 8px `affordanceKeyStep`. Fifteen take `a`
 *  from 200 to its 320 ceiling — the last of them still reads the seam as
 *  unpinned, so the first press that counts as overshoot is the sixteenth, and
 *  four of those (32px) clear the 24px threshold. */
const KEYS_TO_CLAMP = 15;
const KEYS_TO_ARM = KEYS_TO_CLAMP + 4;

function press(seam: HTMLElement, key: string, times = 1): boolean {
  let notCanceled = true;
  for (let i = 0; i < times; i++) notCanceled = fireEvent.keyDown(seam, { key });
  return notCanceled;
}

function liveText(container: HTMLElement): string {
  return Array.from(container.querySelectorAll('[data-bury-live]'))
    .map((el) => el.textContent ?? '')
    .join('');
}

describe('seam bury — from the keyboard', () => {
  let store: Store;
  beforeEach(() => {
    store = seed();
  });

  it('arrowing past the floor arms the victim', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM - 1);
    expect(widthOf(store, 'a')).toBe(320);
    expect(armedPane(container)).toBeNull();
    press(seam, 'ArrowRight');
    expect(armedPane(container)).toBe('b');
  });

  it('Enter while armed destroys the victim and leaves its siblings', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe('b');
    expect(press(seam, 'Enter')).toBe(false);
    expect(store.getNode(asNodeId('b'))).toBeUndefined();
    expect(store.getNode(asNodeId('a'))).toBeDefined();
    expect(store.getNode(asNodeId('c'))).toBeDefined();
  });

  it('does not confirm a keyboard bury for a replacement with the same id', () => {
    const { container, seam } = mount(store);
    const root = asNodeId('root');
    const victim = asNodeId('b');
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe(victim);

    act(() => {
      store.unregisterNode(victim);
      store.registerNode(
        createNode({
          id: victim,
          kind: 'panel',
          parentId: root,
          placement: { size: { w: 80 } },
          hints: { minSize: { w: 80, h: 0 } },
        }),
      );
      store.showNode(victim);
      store.reorderInParent(victim, 1);
      store.flushNow();
    });
    expect(Number(seam.getAttribute('aria-valuenow'))).toBe(320);
    press(seam, 'Enter');
    expect(store.truth.getNode(victim)?.lifecycle.state).toBe('visible');
    expect(armedPane(container)).toBeNull();
  });

  it('disarms when a lower floor gives the armed gutter room to move', () => {
    const { container, seam } = mount(store);
    seam.focus();
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe('b');

    act(() => store.setHints(asNodeId('b'), { minSize: { w: 40, h: 0 } }));
    expect(seam.ownerDocument.activeElement).toBe(seam);
    expect(armedPane(container)).toBeNull();
    press(seam, 'Enter');

    expect(store.truth.getNode(asNodeId('b'))).toBeDefined();
  });

  it('rechecks the floor before committing the last pointer sample', () => {
    const { container, seam } = mount(store);
    window.addEventListener(
      'pointerup',
      () => {
        store.setHints(asNodeId('b'), { minSize: { w: 40, h: 0 } });
      },
      { capture: true, once: true },
    );
    down(seam);
    const at = move(seam, TO_CLAMP + 30);
    expect(armedPane(container)).toBe('b');
    up(seam, at);

    expect(store.truth.getNode(asNodeId('b'))).toBeDefined();
    expect(armedPane(container)).toBeNull();
  });

  it('Enter while not armed does nothing and leaves the key to the host', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', 3);
    expect(armedPane(container)).toBeNull();
    expect(press(seam, 'Enter')).toBe(true);
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    expect(widthOf(store, 'a')).toBe(224);
  });

  it('Escape disarms without destroying, and a later Enter does not either', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe('b');
    press(seam, 'Escape');
    expect(armedPane(container)).toBeNull();
    expect(store.getNode(asNodeId('b'))).toBeDefined();
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('arrowing back disarms', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe('b');
    press(seam, 'ArrowLeft');
    expect(armedPane(container)).toBeNull();
    expect(widthOf(store, 'a')).toBe(312);
  });

  // End means "go to valueMax": the travel that gets there is unpinned and
  // cannot accumulate, and once there the delta is zero.
  it('End never arms however often it is pressed', () => {
    const { container, seam } = mount(store);
    press(seam, 'End', 5);
    expect(widthOf(store, 'a')).toBe(320);
    expect(armedPane(container)).toBeNull();
    expect(liveText(container)).toBe('');
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('losing focus drops the accumulation', () => {
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(armedPane(container)).toBe('b');
    fireEvent.blur(seam);
    expect(armedPane(container)).toBeNull();
    press(seam, 'ArrowRight', 2);
    expect(armedPane(container)).toBeNull();
    expect(store.getNode(asNodeId('b'))).toBeDefined();
  });

  it('announces the armed pane in a live region, and nothing when disarmed', () => {
    store.setMeta(asNodeId('b'), { title: 'Preview' });
    const { container, seam } = mount(store);
    const region = container.querySelector('[data-bury-live]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(liveText(container)).toBe('');

    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(liveText(container)).toBe(
      'Preview will close. Press Enter to confirm, Escape to cancel.',
    );

    press(seam, 'Escape');
    expect(liveText(container)).toBe('');
  });

  it('tells a pointer to release, since Enter does nothing while it is down', () => {
    const { container, seam } = mount(store);
    down(seam);
    move(seam, TO_CLAMP + 30);
    expect(liveText(container)).toMatch(/ will close\. Release to confirm, Escape to cancel\.$/);
  });

  it('drops an armed bury when the strategy throws on the next key', () => {
    const failure = new Error('reduce failed');
    const strip: typeof stripStrategy = {
      ...stripStrategy,
      reduce: (_state, event) => {
        if ((event.payload.dx ?? 0) < 0) throw failure;
      },
    };
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip } as never}>
          <Container
            parentId={asNodeId('root')}
            chrome={PANEL_CHROME}
            viewport={{ w: 600, h: 200 }}
            affordances
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const seam = container.querySelector<HTMLElement>('[data-affordance-hit="resize-x-a"]')!;
    const heard = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener('error', heard);
    try {
      press(seam, 'ArrowRight', KEYS_TO_ARM);
      expect(armedPane(container)).toBe('b');
      press(seam, 'ArrowLeft');
    } finally {
      window.removeEventListener('error', heard);
    }
    expect(heard.mock.calls[0]?.[0].error).toBe(failure);
    expect(armedPane(container)).toBeNull();
    press(seam, 'Enter');
    expect(store.truth.getNode(asNodeId('b'))).toBeDefined();
  });

  it('a destroy-locked pane never arms from the keyboard either', () => {
    const locked = seed(true);
    const { container, seam } = mount(locked);
    press(seam, 'ArrowRight', KEYS_TO_ARM + 6);
    expect(armedPane(container)).toBeNull();
    expect(liveText(container)).toBe('');
    press(seam, 'Enter');
    expect(locked.getNode(asNodeId('b'))).toBeDefined();
    expect(widthOf(locked, 'a')).toBe(320);
  });
});

/** The same strip, built from the presets. The 200px start is a `preferredSize`
 *  rather than a declared `placement`, which would be re-forced on every render
 *  and revert the drag; strip writes the size the resize commits over it. */
const PANE_HINTS = { minSize: { w: 80, h: 0 }, preferredSize: { w: 200, h: 200 } };
const STRIP_CONFIG = {
  axis: 'x',
  gap: 0,
  padding: 0,
  resizeMode: 'neighbor',
  overshoot: 'destroy',
  buryThreshold: 24,
};

function mountPresets() {
  const store = new Store();
  const { container } = render(
    withProviders(
      store,
      <Zone
        id={asNodeId('root')}
        strategyId="strip"
        config={STRIP_CONFIG}
        viewport={{ w: 600, h: 200 }}
        affordances
      >
        <Panel id={asNodeId('a')} hints={PANE_HINTS} />
        <Panel id={asNodeId('b')} hints={PANE_HINTS} />
        <Panel id={asNodeId('c')} hints={PANE_HINTS} />
      </Zone>,
    ),
  );
  const seam = container.querySelector('[data-affordance-hit="resize-x-a"]');
  if (!seam) throw new Error('seam resize-x-a not rendered');
  return { store, container, seam: seam as HTMLElement };
}

function paneArmed(container: HTMLElement, id: string): boolean {
  return container.querySelector(`[data-node="${id}"]`)?.hasAttribute('data-bury-armed') ?? false;
}

describe('seam bury — through the presets', () => {
  it('marks the pane whose floor broke, and no sibling', () => {
    const { store, container, seam } = mountPresets();
    down(seam);
    move(seam, 30, move(seam, TO_CLAMP));
    expect(widthOf(store, 'a')).toBe(320);
    expect(armedPane(container)).toBe('b');
    expect(paneArmed(container, 'a')).toBe(false);
    expect(paneArmed(container, 'c')).toBe(false);
  });

  it('clears the marking on disarm', () => {
    const { container, seam } = mountPresets();
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    move(seam, -10, x);
    expect(armedPane(container)).toBeNull();
    expect(paneArmed(container, 'b')).toBe(false);
  });
});

describe("seam bury — overshoot: 'hide'", () => {
  function seedHide(lockB = false) {
    const store = seed(lockB);
    store.updateContainerConfig(asNodeId('root'), {
      overshoot: 'hide',
    });
    return store;
  }

  it('releasing while armed hides the victim instead of destroying it', () => {
    const store = seedHide();
    const { seam } = mount(store);
    down(seam);
    up(seam, move(seam, 30, move(seam, TO_CLAMP)));
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(store.getNode(asNodeId('a'))?.lifecycle.state).toBe('visible');
  });

  it('puts back the sizes the gesture found, so showing the pane restores the row', () => {
    const store = seedHide();
    const { container, seam } = mount(store);
    down(seam);
    up(seam, move(seam, 30, move(seam, TO_CLAMP)));
    expect(widthOf(store, 'a')).toBe(200);
    expect(widthOf(store, 'b')).toBe(200);
    act(() => store.showNode(asNodeId('b')));
    const b = container.querySelector('[data-node="b"]') as HTMLElement;
    expect(b.style.width).toBe('200px');
  });

  it('restores the temporary size of an unrelated resize-locked pane on hide', () => {
    const store = seedHide();
    for (const id of ['a', 'b', 'c'].map(asNodeId)) {
      store.patchPlacement(id, { size: undefined });
      store.setHints(id, { preferredSize: { w: 100, h: 0 } });
    }
    store.setLock(asNodeId('c'), { resize: true });
    const { container, seam } = mount(store, { w: 400, h: 200 });
    down(seam);
    const atFloor = move(seam, -20);
    expect(widthOf(store, 'c')).toBe(100);
    const armed = move(seam, -30, atFloor);
    expect(armedPane(container)).toBe('a');
    up(seam, armed);

    expect(store.truth.getNode(asNodeId('a'))?.lifecycle.state).toBe('hidden');
    expect(store.isLocked(asNodeId('c'), 'resize')).toBe(true);
    expect(widthOf(store, 'c')).toBeUndefined();
    act(() => store.showNode(asNodeId('a')));
    for (const id of ['a', 'b', 'c']) {
      const box = container.querySelector<HTMLElement>(`[data-node="${id}"]`);
      expect(box?.style.width).toBe('100px');
    }
  });

  it('arms on a destroy-locked pane, since nothing is destroyed', () => {
    const store = seedHide(true);
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    up(seam, x);
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
  });

  it('never arms on a pane locked against hiding, and the resize clamps against it', () => {
    const store = seedHide();
    store.setLock(asNodeId('b'), { hide: true });
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 300, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBeNull();
    up(seam, x);
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('visible');
    expect(widthOf(store, 'a')).toBe(320);
  });

  it('hides from the keyboard, and says so', () => {
    const store = seedHide();
    const { container, seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(liveText(container)).toContain('will hide');
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(200);
  });

  it('restores the sizes an app set between two keys, not the ones before them', () => {
    const store = seedHide();
    const { seam } = mount(store);
    press(seam, 'ArrowRight');
    act(() => {
      store.patchPlacement(asNodeId('a'), { size: { w: 240 } });
      store.patchPlacement(asNodeId('b'), { size: { w: 160 } });
    });
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(240);
    expect(widthOf(store, 'b')).toBe(160);
  });

  it('keeps a size the app sets while the pointer holds the seam armed', () => {
    const store = seedHide();
    const { container, seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(armedPane(container)).toBe('b');
    act(() => store.patchPlacement(asNodeId('b'), { size: { w: 60 } }));
    up(seam, x);
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'b')).toBe(60);
    expect(widthOf(store, 'a')).toBe(200);
  });

  it('restores its own axis of a size whose other axis the app changed meanwhile', () => {
    const store = seedHide();
    const { seam } = mount(store);
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    const placed = store.getPlacement(asNodeId('a')).size as { w: number };
    act(() => store.patchPlacement(asNodeId('a'), { size: { ...placed, h: 50 } }));
    up(seam, x);
    expect(store.getPlacement(asNodeId('a')).size).toEqual({ w: 200, h: 50 });
  });

  it('keeps a size the app sets between two keys on a pane the seam only held', () => {
    const store = seedHide();
    for (const id of ['a', 'b', 'c'].map(asNodeId)) {
      store.patchPlacement(id, { size: undefined });
      store.setHints(id, { preferredSize: { w: 100, h: 0 } });
    }
    store.setLock(asNodeId('c'), { resize: true });
    const { container, seam } = mount(store, { w: 400, h: 200 });
    press(seam, 'Home');
    expect(widthOf(store, 'c')).toBe(100);
    act(() => store.patchPlacement(asNodeId('c'), { size: { w: 140 } }, { force: true }));
    press(seam, 'ArrowLeft', 4);
    expect(armedPane(container)).toBe('a');
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('a'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'c')).toBe(140);
  });

  it('keeps a size a seam.resized listener sets as Enter confirms the hide', () => {
    const store = seedHide();
    const { seam } = mount(store);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    const reports: (readonly string[])[] = [];
    store.events.on('seam.resized', ({ resized }) => {
      reports.push(resized);
      if (reports.length === 1) store.patchPlacement(asNodeId('a'), { size: { w: 300 } });
    });
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(300);
    expect(widthOf(store, 'b')).toBe(200);
    expect(reports[1]).toEqual(['b']);
  });

  it('starts over from the sizes it finds after Escape, wherever the seam was', () => {
    const store = seedHide();
    const { seam } = mount(store);
    press(seam, 'ArrowRight', 3);
    expect(press(seam, 'Escape')).toBe(true);
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(224);
  });

  it('captures a replacement sibling’s own size before keyboard hide', () => {
    const store = seedHide();
    const { seam } = mount(store);
    const a = asNodeId('a');
    const root = asNodeId('root');
    press(seam, 'ArrowRight');
    act(() => {
      store.transact(() => {
        store.unregisterNode(a);
        store.registerNode(
          createNode({
            id: a,
            kind: 'panel',
            parentId: root,
            placement: { size: { w: 240 } },
            hints: { minSize: { w: 80, h: 0 } },
          }),
        );
        store.showNode(a);
        store.setChildOrder(root, ['a', 'b', 'c'].map(asNodeId));
      });
    });
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(widthOf(store, 'a')).toBe(240);
  });
});

describe("seam bury — overshoot: 'hide' under controlled placement", () => {
  const CONFIG = { ...STRIP_CONFIG, overshoot: 'hide' };
  const HINTS = { minSize: { w: 80, h: 0 } };

  function mountControlled(
    onResize?: (id: string, width: number | undefined) => void,
    uncontrolled?: string,
    takeAnswer?: (answer: () => void) => void,
  ) {
    const store = new Store();
    const host: { sizes: Record<string, number> } = { sizes: { a: 200, b: 200, c: 200 } };
    function Host() {
      const [sizes, setSizes] = useState(host.sizes);
      host.sizes = sizes;
      return (
        <Zone
          id={asNodeId('root')}
          strategyId="strip"
          config={CONFIG}
          viewport={{ w: 600, h: 200 }}
          affordances
        >
          {['a', 'b', 'c'].map((id) => {
            if (id === uncontrolled) return <Panel key={id} id={asNodeId(id)} hints={HINTS} />;
            return (
              <Panel
                key={id}
                id={asNodeId(id)}
                hints={HINTS}
                placement={{ size: { w: sizes[id] } }}
                onPlacementChange={(next) => {
                  const w = (next.size as { w?: number } | undefined)?.w;
                  onResize?.(id, w);
                  if (w === undefined) return;
                  const answer = () => setSizes((prev) => ({ ...prev, [id]: w }));
                  if (takeAnswer) takeAnswer(answer);
                  else answer();
                }}
              />
            );
          })}
        </Zone>
      );
    }
    const { container } = render(withProviders(store, <Host />));
    const seam = container.querySelector('[data-affordance-hit="resize-x-a"]') as HTMLElement;
    if (uncontrolled)
      act(() => {
        store.patchPlacement(asNodeId(uncontrolled), { size: { w: host.sizes[uncontrolled] } });
      });
    return { store, host, seam };
  }

  it.each(['none', 'blur', 'press', 'rolled-back replacement'])(
    'reports a delayed controlled resize after %s',
    async (end) => {
      const answers: (() => void)[] = [];
      const { store, seam } = mountControlled(undefined, undefined, (answer) =>
        answers.push(answer),
      );
      const reports: (readonly string[])[] = [];
      store.events.on('seam.resized', ({ resized }) => reports.push(resized));
      press(seam, 'ArrowRight');
      fireEvent.keyUp(seam, { key: 'ArrowRight' });
      expect(reports).toEqual([]);
      if (end === 'blur') fireEvent.blur(seam);
      if (end === 'rolled-back replacement') {
        const id = asNodeId('a');
        const parentId = store.truth.getNode(id)?.membership?.parentId;
        act(() => {
          expect(() =>
            store.transact(() => {
              store.unregisterNode(id);
              store.registerNode(createNode({ id, parentId: parentId! }));
              throw new Error('undo replacement');
            }),
          ).toThrow('undo replacement');
        });
      }
      if (end === 'press') {
        down(seam);
        up(seam, 200);
      }
      await act(async () => {
        store.patchPlacement(asNodeId('a'), { size: { w: 200, h: 125 } });
      });
      expect(reports).toEqual([]);
      expect(answers.length).toBeGreaterThan(0);
      await act(async () => {
        for (const answer of answers) answer();
      });
      expect(reports.flat().sort()).toEqual(['a', 'b']);
    },
  );

  it.each(['resize', 'arrange'] as const)(
    'reports a late controlled resize after cancel under a %s lock',
    async (lock) => {
      const answers: (() => void)[] = [];
      const { store, seam } = mountControlled(undefined, undefined, (answer) =>
        answers.push(answer),
      );
      const report = vi.fn();
      store.events.on('seam.resized', report);
      const id = asNodeId(lock === 'resize' ? 'a' : 'root');
      window.addEventListener('pointercancel', () => store.setLock(id, { [lock]: true }), {
        capture: true,
        once: true,
      });
      down(seam);
      const x = move(seam, 30);
      expect(answers.length).toBeGreaterThan(0);
      fireEvent.pointerCancel(seam, { pointerId: 1, clientX: x, clientY: 0 });
      expect(report).not.toHaveBeenCalled();
      await act(async () => {
        store.setLock(id, { [lock]: false });
        for (const answer of answers) answer();
      });
      expect(report.mock.calls.flatMap(([event]) => event.resized).sort()).toEqual(['a', 'b']);
    },
  );

  it('reports a late controlled resize after the cancellation owner throws', async () => {
    const failure = new Error('cancel refused');
    const answers: (() => void)[] = [];
    const { store, seam } = mountControlled(
      (id, width) => {
        if (id === 'a' && width === 200) throw failure;
      },
      undefined,
      (answer) => answers.push(answer),
    );
    const report = vi.fn();
    store.events.on('seam.resized', report);
    const onError = vi.fn((event: ErrorEvent) => {
      if (event.error === failure) event.preventDefault();
    });
    window.addEventListener('error', onError);
    try {
      down(seam);
      const x = move(seam, 30);
      fireEvent.pointerCancel(seam, { pointerId: 1, clientX: x, clientY: 0 });
      expect(onError.mock.calls.some(([event]) => event.error === failure)).toBe(true);
      expect(report).not.toHaveBeenCalled();
      await act(async () => {
        for (const answer of answers) answer();
      });
      expect(report.mock.calls.flatMap(([event]) => event.resized).sort()).toEqual(['a', 'b']);
    } finally {
      window.removeEventListener('error', onError);
    }
  });

  it('reports a restoration when a keyboard hide’s controlled sizes arrive later', async () => {
    const answers: (() => void)[] = [];
    let delay = false;
    const { store, seam } = mountControlled(undefined, undefined, (answer) => {
      if (delay) answers.push(answer);
      else answer();
    });
    const reports: (readonly string[])[] = [];
    store.events.on('seam.resized', ({ resized }) => reports.push(resized));
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    fireEvent.keyUp(seam, { key: 'ArrowRight' });
    reports.length = 0;
    delay = true;
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(reports).toEqual([]);
    await act(async () => {
      for (const answer of answers) answer();
    });
    expect(reports.flat()).toContain('a');
  });

  it('hands the restored sizes to the host, which owns them', () => {
    const { store, host, seam } = mountControlled();
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    expect(host.sizes.a).toBe(320);
    expect(widthOf(store, 'a')).toBe(320);
    expect(widthOf(store, 'b')).toBe(80);
    expect(document.querySelector('[data-node][data-bury-armed]')?.getAttribute('data-node')).toBe(
      'b',
    );
    expect(seam.isConnected).toBe(true);
    act(() => up(seam, x));
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(host.sizes).toEqual({ a: 200, b: 200, c: 200 });
    expect(widthOf(store, 'a')).toBe(200);
  });

  it('reports the resize that stays when a controlled pointer hide fails', () => {
    const failure = new Error('refused restoration');
    const { store, seam } = mountControlled((id, width) => {
      if (id === 'b' && width === 200) throw failure;
    }, 'a');
    const report = vi.fn();
    store.events.on('seam.resized', report);
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      if (event.error !== failure) return;
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    try {
      down(seam);
      const x = move(seam, 30, move(seam, TO_CLAMP));
      act(() => up(seam, x));
      expect(errors).toEqual([failure]);
      expect(store.truth.getNode(asNodeId('b'))?.lifecycle.state).toBe('visible');
      expect(widthOf(store, 'a')).toBe(320);
      expect(report).toHaveBeenCalledWith(
        expect.objectContaining({
          resized: expect.arrayContaining([asNodeId('a')]),
        }),
      );
    } finally {
      window.removeEventListener('error', onError);
    }
  });

  it('restores a controlled row from the keyboard, whose sizes land after each key', () => {
    const { store, host, seam } = mountControlled();
    press(seam, 'ArrowRight', KEYS_TO_ARM);
    expect(host.sizes.a).toBe(320);
    press(seam, 'Enter');
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
    expect(host.sizes).toEqual({ a: 200, b: 200, c: 200 });
  });

  it('ends a press when its controlled resize callback throws', () => {
    const failure = new Error('controlled resize failed');
    let calls = 0;
    const { store, seam } = mountControlled(() => {
      if (++calls === 1) throw failure;
    });
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      if (event.error !== failure) return;
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    try {
      down(seam);
      move(seam, 10);
      move(seam, 40, 10);
      up(seam, 70);
      expect(errors).toEqual([failure]);
      expect(calls).toBe(1);
      expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('visible');
      down(seam);
      move(seam, 20);
      up(seam, 20);
      expect(calls).toBeGreaterThan(1);
    } finally {
      window.removeEventListener('error', onError);
    }
  });
});

describe("seam bury — overshoot: 'hide' through the presets", () => {
  it('keeps the pane hidden through the next render', () => {
    const store = new Store();
    const ui = () =>
      withProviders(
        store,
        <Zone
          id={asNodeId('root')}
          strategyId="strip"
          config={{ ...STRIP_CONFIG, overshoot: 'hide' }}
          viewport={{ w: 600, h: 200 }}
          affordances
        >
          <Panel id={asNodeId('a')} hints={PANE_HINTS} />
          <Panel id={asNodeId('b')} hints={PANE_HINTS} />
          <Panel id={asNodeId('c')} hints={PANE_HINTS} />
        </Zone>,
      );
    const { container, rerender } = render(ui());
    const seam = container.querySelector('[data-affordance-hit="resize-x-a"]') as HTMLElement;
    down(seam);
    const x = move(seam, 30, move(seam, TO_CLAMP));
    act(() => up(seam, x));
    rerender(ui());
    expect(store.getNode(asNodeId('b'))?.lifecycle.state).toBe('hidden');
  });
});
