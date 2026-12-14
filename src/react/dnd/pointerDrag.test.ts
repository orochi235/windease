import { fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { asNodeId, createNode, DragController, Store } from '../../index.js';
import { trackPress } from './pointerDrag.js';

const A = asNodeId('a');
const B = asNodeId('b');
const Z = asNodeId('z');
const start = { clientX: 0, clientY: 0, pointerType: 'mouse', pointerId: 1 };

function controller() {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', id: Z, container: { strategyId: 'strip', config: {} } }),
  );
  store.showNode(Z);
  for (const id of [A, B]) {
    store.registerNode(createNode({ kind: 'panel', id, parentId: Z }));
    store.showNode(id);
  }
  return new DragController(store);
}

function move(buttons: number) {
  fireEvent.pointerMove(window, { ...start, clientX: 8, buttons });
}

function blocked(type: string): boolean {
  return !window.dispatchEvent(new Event(type, { cancelable: true }));
}

afterEach(() => {
  fireEvent.blur(window);
  vi.useRealTimers();
});

it('consumes the release click of a drag canceled by Escape', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.createElement('button');
  document.body.append(grip);
  try {
    const clicked = vi.fn();
    grip.addEventListener('click', clicked);
    trackPress(drag, A, start, 4);
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(drag.state()).toBeNull();
    fireEvent.pointerUp(grip, start);
    fireEvent.click(grip);
    expect(clicked).not.toHaveBeenCalled();
    vi.runOnlyPendingTimers();
    fireEvent.click(grip);
    expect(clicked).toHaveBeenCalledOnce();
  } finally {
    grip.remove();
  }
});

it('drops a pending press on Escape or return without the primary button', () => {
  const drag = controller();
  trackPress(drag, A, start, 4);
  fireEvent.keyDown(window, { key: 'Escape' });
  move(1);
  expect(drag.state()).toBeNull();
  trackPress(drag, A, start, 4);
  move(0);
  move(1);
  expect(drag.state()).toBeNull();
});

it('drops pending and active presses when the window loses focus', () => {
  const drag = controller();
  trackPress(drag, A, start, 4);
  fireEvent.blur(window);
  move(1);
  expect(drag.state()).toBeNull();
  trackPress(drag, A, start, 4);
  move(1);
  expect(drag.state()?.draggingId).toBe(A);
  fireEvent.blur(window);
  expect(drag.state()).toBeNull();
  expect(blocked('selectstart')).toBe(false);
});

it('releases only the guards belonging to the press that ended', () => {
  vi.useFakeTimers();
  const drag = controller();
  const hold = { touchHold: { delay: 400 } };
  trackPress(drag, A, { ...start, pointerType: 'touch' }, 4, hold);
  trackPress(drag, B, { ...start, pointerType: 'touch', pointerId: 2 }, 4, hold);
  trackPress(drag, B, { ...start, pointerId: 3 }, 4);
  vi.advanceTimersByTime(400);
  expect(drag.state()?.draggingId).toBe(A);
  fireEvent.pointerUp(window, { pointerId: 2 });
  fireEvent.pointerUp(window, { pointerId: 3 });
  expect(blocked('contextmenu')).toBe(true);
  expect(blocked('selectstart')).toBe(true);
  fireEvent.pointerCancel(window, { pointerId: 1 });
  expect(blocked('contextmenu')).toBe(false);
  expect(blocked('selectstart')).toBe(false);
});

it('tracks release and Escape in the pressed element’s window', () => {
  const drag = controller();
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const frameWindow = frame.contentWindow;
    if (!frameWindow) throw new Error('Expected an iframe window');
    const grip = frameWindow.document.createElement('button');
    frameWindow.document.body.append(grip);
    trackPress(drag, A, { ...start, currentTarget: grip }, 0);
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.keyDown(frameWindow, { key: 'Escape' });
    expect(drag.state()).toBeNull();
    fireEvent.pointerCancel(frameWindow, { pointerId: 1 });
    trackPress(drag, A, { ...start, currentTarget: grip }, 0);
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.pointerUp(frameWindow, { ...start, clientX: 15 });
    expect(drag.state()).toBeNull();
  } finally {
    frame.remove();
  }
});
