import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retainTouchMoveGuardFor } from '../../dnd/touchHold-dom.js';
import { asNodeId, createNode, DragController, Store } from '../../index.js';
import { currentGripPath, gripShows, retainPointerPresses, trackPress } from './pointerDrag.js';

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
  fireEvent.pointerMove(window, { ...start, clientX: 8, buttons, button: -1 });
}

function blocked(type: string): boolean {
  return !window.dispatchEvent(new Event(type, { cancelable: true }));
}

afterEach(() => {
  fireEvent.blur(window);
  vi.useRealTimers();
});

it.each([
  { name: 'leaves a contents grip’s swipe to scrolling', inPane: false },
  { name: 'drags by a swipe on a contents handle inside a listening pane', inPane: true },
])('$name while another grip retains the hold guard', ({ inPane }) => {
  const release = retainTouchMoveGuardFor(window);
  const pane = document.body.appendChild(document.createElement('div'));
  const grip = pane.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  Object.defineProperty(grip.style, 'touchAction', { value: 'none' });
  const child = grip.appendChild(document.createElement('button'));
  const computed = window.getComputedStyle.bind(window);
  const style = vi
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((element) => (element === grip ? grip.style : computed(element)));
  const press = {
    ...start,
    pointerType: 'touch',
    currentTarget: inPane ? pane : grip,
    target: child,
    path: inPane ? [child, grip, pane] : [child, grip],
  };
  const touches = { changedTouches: [{ identifier: 1, clientX: 0, clientY: 0 }] };
  try {
    trackPress(controller(), A, press, 4);
    fireEvent.touchStart(child, touches);
    expect(fireEvent.touchMove(child, touches)).toBe(!inPane);
  } finally {
    fireEvent.pointerCancel(child, press);
    style.mockRestore();
    release();
    pane.remove();
  }
});

it('refuses a pending press once the contents of its boxless grip disappear', () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  const button = grip.appendChild(document.createElement('button'));
  const drag = controller();
  const path = [button];
  try {
    expect(gripShows(path, grip)).toBe(true);
    trackPress(drag, A, { ...start, currentTarget: grip, target: button, path }, 4, {
      canBegin: () => gripShows(path, grip),
    });
    button.style.display = 'none';
    move(1);
    expect(drag.state()).toBeNull();
  } finally {
    grip.remove();
  }
});

it('starts a pending press after a boxless grip replaces its icon', () => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  const icon = grip.appendChild(document.createElement('span'));
  const drag = controller();
  const path = [icon];
  try {
    trackPress(drag, A, { ...start, currentTarget: grip, target: icon, path }, 4, {
      canBegin: () => {
        const current = currentGripPath(path, grip);
        return current !== null && gripShows(current, grip);
      },
    });
    icon.replaceWith(document.createElement('span'));
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
  } finally {
    grip.remove();
  }
});

it.each(['pointerup', 'mouseup'] as const)(
  'consumes a delayed release click after Escape via %s',
  (release) => {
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
      vi.advanceTimersByTime(10_000);
      if (release === 'pointerup') fireEvent.pointerUp(grip, start);
      else fireEvent.mouseUp(grip, { ...start, button: 0, buttons: 2 });
      fireEvent.click(grip, { detail: 1 });
      expect(clicked).not.toHaveBeenCalled();
      vi.runOnlyPendingTimers();
      fireEvent.click(grip);
      expect(clicked).toHaveBeenCalledOnce();
    } finally {
      grip.remove();
    }
  },
);

it('consumes the click when a preceding capture listener cancels on pointerup', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.createElement('button');
  const clicked = vi.fn();
  grip.addEventListener('click', clicked);
  document.body.append(grip);
  const cancel = () => drag.cancel();
  window.addEventListener('pointerup', cancel, { capture: true, once: true });
  try {
    trackPress(drag, A, { ...start, currentTarget: grip, target: grip }, 4);
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.pointerUp(grip, start);
    fireEvent.click(grip, { detail: 1 });

    expect(drag.state()).toBeNull();
    expect(clicked).not.toHaveBeenCalled();
  } finally {
    window.removeEventListener('pointerup', cancel, true);
    grip.remove();
  }
});

it.each(['open', 'closed'] as const)('refuses a native drag in a %s shadow root', (mode) => {
  const drag = controller();
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({ mode });
  const grip = document.createElement('div');
  const image = document.createElement('img');
  grip.append(image);
  shadow.append(grip);
  try {
    trackPress(drag, A, { ...start, currentTarget: grip, target: image }, 4);
    const event = new Event('dragstart', { bubbles: true, cancelable: true, composed: true });
    image.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  } finally {
    fireEvent.pointerCancel(window, start);
    host.remove();
  }
});

it('guards native events local to an open root surrounding a slotted grip', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.appendChild(document.createElement('slot'));
  const image = shadow.appendChild(document.createElement('img'));
  const grip = host.appendChild(document.createElement('button'));
  const dispatch = (type: string) =>
    image.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  try {
    const press = trackPress(controller(), A, { ...start, currentTarget: grip, target: grip }, 4);
    expect(dispatch('dragstart')).toBe(false);
    expect(dispatch('selectstart')).toBe(false);
    press.dispose();
    expect(dispatch('dragstart')).toBe(true);
    expect(dispatch('selectstart')).toBe(true);
  } finally {
    host.remove();
  }
});

it('refuses native drags while a mouse holds a grip', () => {
  const drag = controller();
  const card = document.createElement('div');
  const grip = document.createElement('button');
  const image = document.createElement('img');
  document.body.append(card);
  card.append(grip, image);
  const startDrag = (target: Element) =>
    target.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }));
  try {
    expect(startDrag(card)).toBe(true);
    trackPress(drag, A, { ...start, currentTarget: grip, target: grip }, 4);
    expect(startDrag(card)).toBe(false);
    expect(startDrag(image)).toBe(false);
    fireEvent.pointerDown(image, start);
    expect(startDrag(card)).toBe(true);
  } finally {
    card.remove();
  }
});

it('allows a native drag begun by another pointer while a pen holds a grip', () => {
  const grip = document.body.appendChild(document.createElement('button'));
  const image = document.body.appendChild(document.createElement('img'));
  const pen = { ...start, pointerType: 'pen' };
  const mouse = { ...start, pointerId: 2 };
  const nativeDrag = () =>
    image.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }));
  try {
    trackPress(controller(), A, { ...pen, currentTarget: grip, target: grip }, 4);
    expect(nativeDrag()).toBe(false);
    fireEvent.pointerDown(image, mouse);
    expect(nativeDrag()).toBe(true);
    fireEvent.pointerCancel(image, mouse);
    expect(nativeDrag()).toBe(false);
  } finally {
    fireEvent.pointerUp(window, pen);
    grip.remove();
    image.remove();
  }
});

it.each(
  ['dragstart', 'selectstart'].flatMap((type) =>
    [false, true].map((earlier) => ({ type, earlier })),
  ),
)('allows $type from a second pointer (earlier=$earlier)', ({ type, earlier }) => {
  const grip = document.body.appendChild(document.createElement('button'));
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  const content = shadow.appendChild(document.createElement('span'));
  const text = content.appendChild(document.createTextNode('Selectable text'));
  const pen = { ...start, pointerType: 'pen' };
  const mouse = { ...start, pointerId: 2 };
  const release = retainPointerPresses(window);
  try {
    if (earlier) fireEvent.pointerDown(content, mouse);
    trackPress(controller(), A, { ...pen, currentTarget: grip, target: grip }, 4);
    if (!earlier) fireEvent.pointerDown(content, mouse);
    const native = () =>
      (type === 'selectstart' ? text : content).dispatchEvent(
        new Event(type, { bubbles: true, composed: true, cancelable: true }),
      );
    expect(native()).toBe(true);
    fireEvent.pointerCancel(content, mouse);
    expect(native()).toBe(false);
  } finally {
    fireEvent.pointerUp(window, pen);
    release();
    grip.remove();
    host.remove();
  }
});

it.each(['span', 'input'])('handles pending selection on a shadow grip’s %s', (tag) => {
  const host = document.body.appendChild(document.createElement('div'));
  const grip = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('div'));
  const target = grip.appendChild(document.createElement(tag));
  const selection = () =>
    target.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
  try {
    trackPress(controller(), A, { ...start, currentTarget: grip, target, path: [target] }, 12);
    expect(selection()).toBe(tag === 'input');
    fireEvent.pointerCancel(window, start);
    expect(selection()).toBe(true);
  } finally {
    host.remove();
  }
});

it('expires a canceled release guard when the pointer never returns', () => {
  vi.useFakeTimers();
  const drag = controller();
  const removed = vi.spyOn(window, 'removeEventListener');
  try {
    trackPress(drag, A, start, 4);
    move(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(drag.state()).toBeNull();
    removed.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(removed.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['pointerup', 'pointercancel', 'pointerdown', 'mouseup']),
    );
  } finally {
    removed.mockRestore();
  }
});

it('removes release listeners when a canceled drag’s window blurs', () => {
  vi.useFakeTimers();
  const drag = controller();
  const removed = vi.spyOn(window, 'removeEventListener');
  try {
    trackPress(drag, A, start, 4);
    move(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(drag.state()).toBeNull();
    removed.mockClear();

    fireEvent.blur(window);

    expect(removed.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['pointerup', 'pointercancel', 'pointerdown', 'blur']),
    );
  } finally {
    removed.mockRestore();
  }
});

it('ignores compatibility mouseup from a pen during a mouse drag', () => {
  const drag = controller();
  trackPress(drag, A, start, 4);
  move(3);
  expect(drag.state()?.draggingId).toBe(A);
  fireEvent.pointerUp(window, {
    pointerType: 'pen',
    pointerId: 2,
    clientX: 40,
    clientY: 20,
    button: 0,
  });
  fireEvent.mouseUp(window, { button: 0, clientX: 40, clientY: 20 });
  expect(drag.state()?.draggingId).toBe(A);
  fireEvent.mouseUp(window, { button: 0, buttons: 2, clientX: 40, clientY: 20 });
  expect(drag.state()).toBeNull();
});

it.each(['pen', 'touch'] as const)(
  'ignores a legacy %s mouseup while the initiating mouse remains down',
  (pointerType) => {
    vi.useFakeTimers();
    const drag = controller();
    const drop = vi.spyOn(drag, 'drop');
    trackPress(drag, A, start, 4);
    move(1);
    const foreign = { pointerType, pointerId: 2, clientX: 40, clientY: 20, button: 0 };
    if (pointerType === 'pen') fireEvent.pointerMove(window, { ...foreign, buttons: 2 });
    else {
      fireEvent.pointerUp(window, foreign);
      vi.advanceTimersByTime(500);
    }
    fireEvent.mouseUp(window, { button: 0, clientX: 40, clientY: 20 });
    expect(drop).not.toHaveBeenCalled();
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.pointerUp(window, { ...start, clientX: 9 });
    expect(drop).toHaveBeenCalledExactlyOnceWith({ x: 9, y: 0 });
  },
);

it('uses the release position when it first reaches the drag threshold', () => {
  const drag = controller();
  const drop = vi.spyOn(drag, 'drop');
  trackPress(drag, A, start, 4);
  fireEvent.pointerMove(window, { ...start, clientX: 3, buttons: 1 });
  expect(drag.state()).toBeNull();
  fireEvent.pointerUp(window, { ...start, clientX: 6 });
  expect(drop).toHaveBeenCalledExactlyOnceWith({ x: 6, y: 0 });
});

it('abandons a pending press when it leaves the document', () => {
  const drag = controller();
  trackPress(drag, A, start, 4);
  fireEvent.pointerOut(document.documentElement, { ...start, relatedTarget: null, buttons: 1 });
  move(1);
  expect(drag.state()).toBeNull();
});

it('only consumes Escape’s native action once the drag starts', () => {
  const drag = controller();
  const pressEscape = () =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
  trackPress(drag, A, start, 4);
  expect(pressEscape()).toBe(true);
  trackPress(drag, A, start, 4);
  move(1);
  expect(pressEscape()).toBe(false);
  expect(drag.state()).toBeNull();
});

it('suppresses a delayed touch release click without taking keyboard activation', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.createElement('button');
  document.body.append(grip);
  const clicked = vi.fn();
  grip.addEventListener('click', clicked);
  try {
    const touch = { ...start, currentTarget: grip, pointerType: 'touch' };
    trackPress(drag, A, touch, 4, { touchHold: { delay: 50 } });
    vi.advanceTimersByTime(50);
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.pointerUp(grip, touch);
    vi.advanceTimersByTime(250);
    fireEvent.click(grip, { detail: 0 });
    fireEvent.click(grip, { detail: 1 });
    expect(clicked).toHaveBeenCalledOnce();
    fireEvent.pointerDown(grip, touch);
    fireEvent.click(grip, { detail: 1 });
    expect(clicked).toHaveBeenCalledTimes(2);
  } finally {
    grip.remove();
  }
});

it.each(['mouse', 'pen'] as const)(
  'keeps programmatic %s activation and suppresses the real release click',
  (pointerType) => {
    vi.useFakeTimers();
    const drag = controller();
    const grip = document.createElement('button');
    document.body.append(grip);
    const clicked = vi.fn();
    grip.addEventListener('click', clicked);
    try {
      vi.spyOn(drag, 'drop').mockImplementation(() => {
        grip.click();
        drag.cancel();
      });
      const press = { ...start, pointerType, currentTarget: grip };
      trackPress(drag, A, press, 4);
      fireEvent.pointerMove(grip, { ...press, clientX: 8, buttons: 1 });
      fireEvent.pointerUp(grip, { ...press, clientX: 8, buttons: 0 });
      expect(clicked).toHaveBeenCalledOnce();
      fireEvent.click(grip, { detail: 1, clientX: 8 });
      expect(clicked).toHaveBeenCalledOnce();
    } finally {
      grip.remove();
    }
  },
);

it('keeps the delayed touch release guard when a different finger presses', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.createElement('button');
  document.body.append(grip);
  const clicked = vi.fn();
  grip.addEventListener('click', clicked);
  try {
    const press = { ...start, pointerType: 'touch', currentTarget: grip };
    trackPress(drag, A, press, 0);
    fireEvent.pointerUp(grip, press);
    fireEvent.pointerDown(window, { ...press, pointerId: 2, clientX: 48 });
    fireEvent.click(grip, { detail: 1 });
    expect(clicked).not.toHaveBeenCalled();
  } finally {
    grip.remove();
  }
});

it.each(['touch', 'mouse'])(
  'leaves a later legacy %s click at the touch release point',
  (pointerType) => {
    vi.useFakeTimers();
    const drag = controller();
    trackPress(drag, A, { ...start, pointerType: 'touch' }, 0);
    fireEvent.pointerUp(window, { ...start, pointerType: 'touch' });
    const next = { ...start, pointerId: 2, pointerType };
    fireEvent.pointerDown(window, next);
    fireEvent.pointerUp(window, next);
    expect(fireEvent.click(window, { detail: 1 })).toBe(true);
  },
);

it('suppresses a hold menu inside a closed shadow root until the press ends', () => {
  vi.useFakeTimers();
  const drag = controller();
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'closed' });
  const grip = root.appendChild(document.createElement('button'));
  const link = grip.appendChild(document.createElement('a'));
  const press = { ...start, pointerType: 'touch', currentTarget: grip, target: link };
  const menu = () =>
    link.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, composed: true }),
    );
  try {
    trackPress(drag, A, press, 4, { touchHold: { delay: 1_000 } });
    expect(menu()).toBe(false);
    fireEvent.pointerCancel(window, press);
    expect(menu()).toBe(true);
  } finally {
    host.remove();
  }
});

it('keeps an independent mouse menu and a relinquished touch menu available', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.body.appendChild(document.createElement('a'));
  let eligible = true;
  try {
    const touch = { ...start, currentTarget: grip, pointerType: 'touch' };
    trackPress(drag, A, touch, 4, { touchHold: { delay: 1_000 }, canBegin: () => eligible });
    expect(fireEvent.contextMenu(grip, { button: 2 })).toBe(true);
    expect(fireEvent.contextMenu(grip, { button: 0 })).toBe(false);
    eligible = false;
    expect(fireEvent.contextMenu(grip, { button: 0 })).toBe(true);
  } finally {
    grip.remove();
  }
});

it('does not take ownership of a reentrant replacement drag with the same node ID', () => {
  const drag = controller();
  const drop = vi.spyOn(drag, 'drop');
  let replacing = false;
  drag.subscribe((state) => {
    if (!state || replacing) return;
    replacing = true;
    drag.cancel();
    expect(drag.tryBegin(A, { pointerId: 2 })).toBe(true);
  });
  trackPress(drag, A, start, 4);
  move(1);
  const replacement = drag.collapseDrag();
  expect(replacement?.ids).toEqual([A]);
  fireEvent.pointerUp(window, start);
  expect(drag.collapseDrag()).toBe(replacement);
  expect(drop).not.toHaveBeenCalled();
  drag.cancel();
});

it('does not strand selection suppression after the grip is disposed from a start listener', () => {
  const drag = controller();
  const press = trackPress(drag, A, start, 4);
  drag.subscribe((state) => {
    if (state) press.dispose();
  });
  move(1);
  expect(blocked('selectstart')).toBe(true);
  fireEvent.pointerUp(window, start);
  expect(drag.state()).toBeNull();
  expect(blocked('selectstart')).toBe(false);
});

it('suppresses the release after a subscriber vetoes a just-started drag', () => {
  const drag = controller();
  drag.subscribe((state) => {
    if (state) drag.cancel();
  });
  const grip = document.createElement('button');
  document.body.append(grip);
  const clicked = vi.fn();
  grip.addEventListener('click', clicked);
  try {
    trackPress(drag, A, { ...start, currentTarget: grip }, 4);
    move(1);
    expect(drag.state()).toBeNull();
    fireEvent.pointerUp(grip, start);
    fireEvent.click(grip, { detail: 1 });
    expect(clicked).not.toHaveBeenCalled();
  } finally {
    grip.remove();
  }
});

it.each(['pen', 'touch'])('captures %s on the stable document element', (pointerType) => {
  const drag = controller();
  const target = document.documentElement;
  const capture = vi.fn();
  const release = vi.fn();
  const descriptors = Object.getOwnPropertyDescriptors(target);
  Object.defineProperties(target, {
    setPointerCapture: { value: capture, configurable: true },
    hasPointerCapture: { value: () => true, configurable: true },
    releasePointerCapture: { value: release, configurable: true },
  });
  try {
    const press = { ...start, pointerType };
    trackPress(drag, A, press, 0);
    expect(capture).toHaveBeenCalledWith(1);
    fireEvent.pointerUp(window, press);
    expect(release).toHaveBeenCalledWith(1);
  } finally {
    for (const name of [
      'setPointerCapture',
      'hasPointerCapture',
      'releasePointerCapture',
    ] as const) {
      const descriptor = descriptors[name];
      if (descriptor) Object.defineProperty(target, name, descriptor);
      else Reflect.deleteProperty(target, name);
    }
  }
});

it('suppresses the release click even when the drop resolver throws', () => {
  vi.useFakeTimers();
  const drag = controller();
  const grip = document.createElement('button');
  const error = new Error('release resolver failed');
  let releasing = false;
  const resolve = vi.fn(() => {
    if (releasing) throw error;
    return undefined;
  });
  const report = vi.fn((event: ErrorEvent) => event.preventDefault());
  const click = vi.fn();
  document.body.append(grip);
  window.addEventListener('error', report);
  grip.addEventListener('click', click);
  try {
    drag.registerDropTarget(Z, grip, {
      getDropIntent: resolve,
    });
    grip.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    trackPress(drag, A, start, 0);
    releasing = true;
    fireEvent.pointerUp(grip, { ...start, clientX: 20, clientY: 20 });
    fireEvent.click(grip, { detail: 1, clientX: 20, clientY: 20 });
    expect(resolve.mock.results).toContainEqual({ type: 'throw', value: error });
    expect(report).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
    expect(drag.state()).toBeNull();
    vi.runOnlyPendingTimers();
  } finally {
    window.removeEventListener('error', report);
    grip.remove();
  }
});

it('tracks motion in capture when editor chrome stops bubbling moves', () => {
  const drag = controller();
  const editor = document.createElement('div');
  document.body.append(editor);
  editor.addEventListener('pointermove', (event) => event.stopPropagation());
  try {
    trackPress(drag, A, start, 4);
    fireEvent.pointerMove(editor, { ...start, clientX: 8, buttons: 1 });
    expect(drag.state()?.draggingId).toBe(A);
    fireEvent.pointerCancel(editor, start);
  } finally {
    editor.remove();
  }
});

it('drops on the primary mouse release before a chord ends', () => {
  const drag = controller();
  const drop = vi.spyOn(drag, 'drop');
  trackPress(drag, A, start, 4);
  move(1);
  expect(drag.state()?.draggingId).toBe(A);
  fireEvent.mouseDown(window, { button: 2, buttons: 3 });
  fireEvent.mouseUp(window, { clientX: 17, clientY: 12, button: 0, buttons: 2 });
  expect(drag.state()).toBeNull();
  expect(drop).toHaveBeenCalledWith({ x: 17, y: 12 });
  fireEvent.pointerUp(window, { ...start, clientX: 22, button: 2, buttons: 0 });
  expect(drop).toHaveBeenCalledOnce();
});

it('checks the travel threshold on a chord releasing over the drop point', () => {
  const drag = controller();
  const drop = vi.spyOn(drag, 'drop');
  trackPress(drag, A, start, 4);
  fireEvent.pointerMove(window, { ...start, clientX: 17, button: 0, buttons: 2 });
  expect(drop).toHaveBeenCalledExactlyOnceWith({ x: 17, y: 0 });
  expect(drag.state()).toBeNull();
});

it('cancels a drag whose stable element loses capture to another owner', () => {
  const drag = controller();
  const target = document.documentElement;
  const original = Object.getOwnPropertyDescriptor(target, 'setPointerCapture');
  const capture = vi.fn();
  Object.defineProperty(target, 'setPointerCapture', { value: capture, configurable: true });
  try {
    trackPress(drag, A, start, 0);
    expect(drag.state()?.draggingId).toBe(A);
    expect(capture).toHaveBeenCalledWith(1);
    target.dispatchEvent(new PointerEvent('lostpointercapture', { ...start, bubbles: true }));
    expect(drag.state()).toBeNull();
  } finally {
    if (original) Object.defineProperty(target, 'setPointerCapture', original);
    else Reflect.deleteProperty(target, 'setPointerCapture');
  }
});

it('refuses a native drag from the selected text node inside a grip', () => {
  const drag = controller();
  const grip = document.createElement('button');
  const text = document.createTextNode('Selected title');
  document.body.append(grip);
  grip.append(text);
  try {
    trackPress(drag, A, { ...start, target: grip, currentTarget: grip }, 4);
    const dragStart = new Event('dragstart', { bubbles: true, cancelable: true });
    text.dispatchEvent(dragStart);
    expect(dragStart.defaultPrevented).toBe(true);
  } finally {
    grip.remove();
  }
});

it('consumes only one allowed later tap before suppressing the delayed drag click', () => {
  vi.useFakeTimers();
  const drag = controller();
  const touch = { ...start, pointerType: 'touch' };
  trackPress(drag, A, touch, 0);
  fireEvent.pointerUp(window, touch);
  const tap = { ...touch, pointerId: 2 };
  fireEvent.pointerDown(window, tap);
  fireEvent.pointerUp(window, tap);
  const tapClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  expect(document.body.dispatchEvent(tapClick)).toBe(true);
  const delayed = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  expect(document.body.dispatchEvent(delayed)).toBe(false);
});

it.each(['touchstart', 'touchend'])(
  'suppresses the delayed drag click when a later tap prevents its own click on %s',
  (prevented) => {
    vi.useFakeTimers();
    const drag = controller();
    const touch = { ...start, pointerType: 'touch' };
    const prevent = (event: Event) => event.preventDefault();
    const control = document.body.appendChild(document.createElement('button'));
    control.addEventListener(prevented, prevent);
    try {
      trackPress(drag, A, touch, 0);
      fireEvent.pointerUp(control, touch);
      const tap = { ...touch, pointerId: 2 };
      const touches = { changedTouches: [{ identifier: 5, clientX: 0, clientY: 0 }] };
      fireEvent.pointerDown(control, tap);
      fireEvent.touchStart(control, touches);
      fireEvent.pointerUp(control, tap);
      fireEvent.touchEnd(control, touches);
      const delayed = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
      expect(control.dispatchEvent(delayed)).toBe(false);
    } finally {
      control.remove();
    }
  },
);

describe("a touch drag's own touchend", () => {
  const touch = { ...start, pointerType: 'touch' };
  const own = { changedTouches: [{ identifier: 7, clientX: 0, clientY: 0 }] };
  const legacyClick = (control: Element) =>
    control.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  let control: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    control = document.body.appendChild(document.createElement('button'));
  });
  afterEach(() => control.remove());

  it.each(['release', 'late release after Escape'])(
    'is prevented on %s, so a tap at the same point keeps its click',
    (how) => {
      trackPress(controller(), A, touch, 0);
      fireEvent.touchStart(control, own);
      if (how !== 'release') fireEvent.keyDown(window, { key: 'Escape' });
      fireEvent.pointerUp(control, touch);
      const tap = { ...touch, pointerId: 2 };
      const tapTouch = { changedTouches: [{ identifier: 8, clientX: 0, clientY: 0 }] };
      expect(fireEvent.touchEnd(control, own)).toBe(false);
      fireEvent.pointerDown(control, tap);
      fireEvent.touchStart(control, tapTouch);
      fireEvent.pointerUp(control, tap);
      expect(fireEvent.touchEnd(control, tapTouch)).toBe(true);
      expect(legacyClick(control)).toBe(true);
    },
  );

  it.each([true, false])(
    'lets an overlapping mouse press click when touchend cancelable=%s',
    (cancelable) => {
      trackPress(controller(), A, touch, 0);
      fireEvent.touchStart(control, own);
      const mouse = { ...start, pointerId: 2 };
      fireEvent.pointerDown(control, mouse);
      fireEvent.pointerUp(control, touch);
      fireEvent.touchEnd(control, { ...own, cancelable });
      fireEvent.pointerUp(control, mouse);
      expect(legacyClick(control)).toBe(true);
      if (!cancelable) expect(legacyClick(control)).toBe(false);
    },
  );

  it('is left alone by a press that never became a drag', () => {
    trackPress(controller(), A, touch, 4);
    fireEvent.touchStart(control, own);
    fireEvent.pointerUp(control, touch);
    expect(fireEvent.touchEnd(control, own)).toBe(true);
    expect(legacyClick(control)).toBe(true);
  });

  it('leaves the click to be swallowed when it cannot be prevented', () => {
    trackPress(controller(), A, touch, 0);
    fireEvent.touchStart(control, own);
    fireEvent.pointerUp(control, touch);
    fireEvent.touchEnd(control, { ...own, cancelable: false });
    expect(legacyClick(control)).toBe(false);
  });
});

it('drops a press on slot fallback content once the slot is assigned', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const grip = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  const slot = grip.appendChild(document.createElement('slot'));
  const fallback = slot.appendChild(document.createElement('span'));
  try {
    expect(currentGripPath([fallback, slot], grip)).toEqual([fallback, slot]);
    const assigned = host.appendChild(document.createElement('span'));
    expect(currentGripPath([fallback, slot], grip)).toBeNull();
    expect(currentGripPath([assigned, slot], grip)).toEqual([assigned, slot]);
  } finally {
    host.remove();
  }
});

describe('a modal opened over a pending press', () => {
  const dialogs: HTMLElement[] = [];
  afterEach(() => {
    for (const element of dialogs.splice(0)) element.remove();
    Reflect.deleteProperty(document, 'elementFromPoint');
  });
  function modal(parent: Node = document.body): HTMLDialogElement {
    const dialog = document.createElement('dialog');
    const matches = dialog.matches.bind(dialog);
    vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
      selector === 'dialog:modal' ? dialog.open : matches(selector),
    );
    parent.appendChild(dialog);
    dialogs.push(dialog);
    return dialog;
  }
  function grip(parent: Element = document.body): HTMLElement {
    const element = parent.appendChild(document.createElement('button'));
    dialogs.push(element);
    return element;
  }

  it('refuses the drag when a listener that heard the pointerdown first opened it', () => {
    const drag = controller();
    const pressed = grip();
    modal().open = true;
    trackPress(drag, A, { ...start, currentTarget: pressed, target: pressed }, 4);
    move(1);
    expect(drag.state()).toBeNull();
  });

  it('refuses the drag when it opens during a touch hold', () => {
    vi.useFakeTimers();
    const drag = controller();
    const pressed = grip();
    const dialog = modal();
    const press = { ...start, pointerType: 'touch' };
    const source = { ...press, currentTarget: pressed, target: pressed };
    trackPress(drag, A, source, 4, { touchHold: { delay: 100 } });
    dialog.open = true;
    vi.advanceTimersByTime(100);
    expect(drag.state()).toBeNull();
    fireEvent.pointerUp(window, press);
  });

  it('refuses the drag when the page finds it at the press point inside a shadow root', () => {
    const drag = controller();
    const pressed = grip();
    const host = document.body.appendChild(document.createElement('div'));
    dialogs.push(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const dialog = modal(shadow);
    trackPress(drag, A, { ...start, currentTarget: pressed, target: pressed }, 4);
    dialog.open = true;
    const at = { value: () => host, configurable: true };
    Object.defineProperty(document, 'elementFromPoint', at);
    Object.defineProperty(shadow, 'elementFromPoint', { value: () => dialog });
    move(1);
    expect(drag.state()).toBeNull();
  });

  it('refuses a slotted grip when a modal opens in the slot’s root', () => {
    vi.useFakeTimers();
    const drag = controller();
    const host = document.body.appendChild(document.createElement('div'));
    dialogs.push(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.appendChild(document.createElement('slot'));
    const pressed = grip(host);
    const dialog = modal(shadow);
    const press = { ...start, pointerType: 'touch', currentTarget: pressed, target: pressed };
    trackPress(drag, A, press, 4, { touchHold: { delay: 100 } });
    dialog.open = true;
    vi.advanceTimersByTime(100);
    expect(drag.state()).toBeNull();
  });

  it.each([false, true])(
    'checks the shadow grip when a corner overlay expires (modal=%s)',
    (opens) => {
      vi.useFakeTimers();
      const drag = controller();
      const host = document.body.appendChild(document.createElement('div'));
      dialogs.push(host);
      const shadow = host.attachShadow({ mode: 'closed' });
      const pressed = shadow.appendChild(document.createElement('button'));
      const dialog = modal(shadow);
      const notification = document.createElement('aside');
      let expires = false;
      Object.defineProperty(document, 'elementFromPoint', {
        configurable: true,
        value: (x: number, y: number) => (!expires && x === 0 && y === 0 ? notification : host),
      });
      Object.defineProperty(shadow, 'elementFromPoint', {
        value: () => (dialog.open ? dialog : pressed),
      });
      const press = { ...start, clientX: 20, clientY: 20, pointerType: 'touch' };
      trackPress(drag, A, { ...press, currentTarget: pressed, target: pressed }, 4, {
        touchHold: { delay: 100 },
      });
      expires = true;
      dialog.open = opens;
      vi.advanceTimersByTime(100);
      expect(drag.state()?.draggingId).toBe(opens ? undefined : A);
      fireEvent.pointerUp(window, press);
    },
  );

  it.each(['hit', 'no hit'])('refuses a reopened closed-root modal with %s', (hit) => {
    vi.useFakeTimers();
    const drag = controller();
    const host = document.body.appendChild(document.createElement('div'));
    dialogs.push(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const rear = modal(shadow);
    const front = modal(shadow);
    rear.open = front.open = true;
    const pressed = grip(front);
    const press = { ...start, pointerType: 'touch', currentTarget: pressed, target: pressed };
    trackPress(drag, A, press, 4, { touchHold: { delay: 100 } });
    if (hit === 'hit') {
      Object.defineProperty(shadow, 'elementFromPoint', { value: () => rear });
    } else {
      rear.open = false;
      rear.open = true;
    }
    vi.advanceTimersByTime(100);
    expect(drag.state()).toBeNull();
  });

  it('drags a grip inside the front dialog, with another open behind it', () => {
    const drag = controller();
    modal().open = true;
    const front = modal();
    front.open = true;
    const pressed = grip(front);
    trackPress(drag, A, { ...start, currentTarget: pressed, target: pressed }, 4);
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
    drag.cancel();
  });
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

it('cancels an active press when its iframe receives pagehide', () => {
  const drag = controller();
  const iframe = document.body.appendChild(document.createElement('iframe'));
  try {
    const doc = iframe.contentDocument!;
    const grip = doc.body.appendChild(doc.createElement('button'));
    trackPress(drag, A, { ...start, currentTarget: grip }, 0);
    expect(drag.state()?.draggingId).toBe(A);

    iframe.contentWindow!.dispatchEvent(new Event('pagehide'));
    expect(drag.state()).toBeNull();

    trackPress(drag, B, start, 0);
    expect(drag.state()?.draggingId).toBe(B);
    fireEvent.pointerCancel(window, start);
  } finally {
    iframe.remove();
  }
});

it('releases only the guards belonging to the press that ended', () => {
  vi.useFakeTimers();
  const drag = controller();
  const hold = { touchHold: { delay: 400 } };
  const grip = document.createElement('button');
  const other = document.createElement('button');
  document.body.append(grip, other);
  grip.addEventListener('contextmenu', (event) => event.stopPropagation());
  const menu = (target: Element, pointerType: string, pointerId: number) =>
    fireEvent(
      target,
      new PointerEvent('contextmenu', { bubbles: true, cancelable: true, pointerId, pointerType }),
    );
  trackPress(drag, A, { ...start, currentTarget: grip, pointerType: 'touch' }, 4, hold);
  trackPress(
    drag,
    B,
    { ...start, currentTarget: other, pointerType: 'touch', pointerId: 2 },
    4,
    hold,
  );
  expect(menu(other, 'mouse', 3)).toBe(true);
  expect(menu(grip, 'mouse', 3)).toBe(true);
  expect(menu(grip, 'touch', 1)).toBe(false);
  trackPress(drag, B, { ...start, pointerId: 3 }, 4);
  vi.advanceTimersByTime(400);
  expect(drag.state()?.draggingId).toBe(A);
  expect(menu(document.documentElement, 'touch', 1)).toBe(false);
  expect(menu(document.documentElement, 'touch', 2)).toBe(true);
  fireEvent.pointerUp(window, { pointerId: 2 });
  fireEvent.pointerUp(window, { pointerId: 3 });
  expect(menu(grip, 'touch', 1)).toBe(false);
  expect(blocked('selectstart')).toBe(true);
  fireEvent.pointerCancel(window, { pointerId: 1 });
  expect(menu(grip, 'touch', 1)).toBe(true);
  expect(blocked('selectstart')).toBe(false);
  grip.remove();
  other.remove();
});

it.each(['touch', 'mouse'])('samples the initial %s drag at the current pointer', (pointerType) => {
  vi.useFakeTimers();
  const drag = controller();
  const sample = vi.spyOn(drag, 'updateHoverByPoint');
  trackPress(drag, A, { ...start, pointerType }, 0, { touchHold: { delay: 50 } });
  if (pointerType === 'touch') {
    fireEvent.pointerMove(window, { ...start, pointerType, clientX: 7 });
    expect(sample).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
  }
  const x = pointerType === 'touch' ? 7 : 0;
  expect(drag.state()?.cursor).toEqual({ x, y: 0 });
  expect(sample).toHaveBeenCalledExactlyOnceWith(x, 0);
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

it('uses only drop bounds from the document of the pressed grip', () => {
  const store = new Store();
  const outer = asNodeId('outer');
  const inner = asNodeId('inner');
  for (const id of [Z, outer, inner]) {
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    store.showNode(id);
  }
  store.registerNode(createNode({ id: A, parentId: Z }));
  store.showNode(A);
  const drag = new DragController(store);
  const frame = document.createElement('iframe');
  const outerZone = document.createElement('div');
  document.body.append(frame, outerZone);
  try {
    const frameWindow = frame.contentWindow;
    if (!frameWindow) throw new Error('Expected an iframe window');
    const grip = frameWindow.document.createElement('button');
    const innerZone = frameWindow.document.createElement('div');
    frameWindow.document.body.append(grip, innerZone);
    outerZone.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
    innerZone.getBoundingClientRect = () => new DOMRect(120, 0, 100, 100);
    const offOuter = drag.registerDropTarget(outer, outerZone);
    const offInner = drag.registerDropTarget(inner, innerZone);
    try {
      const press = { ...start, clientX: 50, clientY: 50, currentTarget: grip };
      trackPress(drag, A, press, 0);

      expect(drag.state()?.draggingId).toBe(A);
      fireEvent.pointerUp(frameWindow, press);
      expect(store.truth.getNode(A)?.membership?.parentId).toBe(Z);

      trackPress(drag, A, { ...press, clientX: 150 }, 0);
      expect(drag.state()?.draggingId).toBe(A);
      fireEvent.pointerUp(frameWindow, { ...press, clientX: 150 });
      expect(store.truth.getNode(A)?.membership?.parentId).toBe(inner);
    } finally {
      drag.cancel();
      offOuter();
      offInner();
    }
  } finally {
    frame.remove();
    outerZone.remove();
  }
});

it('returns a new grip route when the pressed element survives a rebuild', () => {
  const grip = document.body.appendChild(document.createElement('div'));
  const oldParent = grip.appendChild(document.createElement('div'));
  const pressed = oldParent.appendChild(document.createElement('span'));
  const nested = grip.appendChild(document.createElement('div'));
  nested.append(pressed);
  oldParent.remove();
  try {
    expect(currentGripPath([pressed, oldParent], grip)).toEqual([pressed, nested]);
  } finally {
    grip.remove();
  }
});

it('blocks a pending press when a closed host takes hits across the viewport', () => {
  const host = document.body.appendChild(document.createElement('div'));
  host.attachShadow({ mode: 'closed' }).innerHTML = '<slot></slot><dialog></dialog>';
  const grip = host.appendChild(document.createElement('button'));
  const hit = vi.fn((): Element => grip);
  const previous = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
  vi.spyOn(grip, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 20, 40, 20));
  try {
    const drag = controller();
    trackPress(drag, A, { ...start, currentTarget: grip }, 4);
    hit.mockReturnValue(host);
    move(1);
    expect(drag.state()).toBeNull();
    fireEvent.pointerUp(window, start);
    hit.mockReturnValue(grip);
    trackPress(drag, A, { ...start, currentTarget: grip }, 4);
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
    drag.cancel();
  } finally {
    if (previous) Object.defineProperty(document, 'elementFromPoint', previous);
    else Reflect.deleteProperty(document, 'elementFromPoint');
    host.remove();
  }
});

it.each(['clipped', 'off-center', 'slotted into a modal'])(
  'keeps a press when its %s grip still receives hits',
  (scenario) => {
    const host = document.body.appendChild(document.createElement('div'));
    if (scenario !== 'clipped') {
      const root = host.attachShadow({ mode: 'closed' });
      root.innerHTML =
        scenario === 'off-center' ? '<slot></slot>' : '<dialog open><slot></slot></dialog>';
    }
    const grip = host.appendChild(document.createElement('button'));
    const pressed = grip.appendChild(document.createElement('span'));
    const previous = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: (x: number, y: number) => (x === 20 && y === 20 ? pressed : host),
    });
    vi.spyOn(grip, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 20, 100, 100));
    vi.spyOn(pressed, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 20, 10, 10));
    try {
      const drag = controller();
      trackPress(
        drag,
        A,
        {
          ...start,
          clientX: 20,
          clientY: 20,
          currentTarget: grip,
          path: [pressed],
        },
        4,
      );
      move(1);
      expect(drag.state()?.draggingId).toBe(A);
      drag.cancel();
    } finally {
      if (previous) Object.defineProperty(document, 'elementFromPoint', previous);
      else Reflect.deleteProperty(document, 'elementFromPoint');
      host.remove();
    }
  },
);

it('drags within a closed root whose host takes viewport hits', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = host.attachShadow({ mode: 'closed' });
  const grip = root.appendChild(document.createElement('button'));
  const previous = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => host });
  vi.spyOn(grip, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 20, 40, 20));
  try {
    const drag = controller();
    trackPress(drag, A, { ...start, currentTarget: grip }, 4);
    move(1);
    expect(drag.state()?.draggingId).toBe(A);
    drag.cancel();
  } finally {
    if (previous) Object.defineProperty(document, 'elementFromPoint', previous);
    else Reflect.deleteProperty(document, 'elementFromPoint');
    host.remove();
  }
});

it.each([false, true])('accepts visible text in a boxless grip, nested: %s', (nested) => {
  const grip = document.body.appendChild(document.createElement('div'));
  grip.style.display = 'contents';
  const holder = nested ? grip.appendChild(document.createElement('span')) : grip;
  holder.style.display = 'contents';
  holder.textContent = 'Move pane';
  const range = document.createRange();
  Object.defineProperty(range, 'getClientRects', { value: () => [new DOMRect(0, 0, 60, 10)] });
  const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range);
  try {
    expect(gripShows([], grip)).toBe(true);
    holder.style.visibility = 'hidden';
    expect(gripShows([], grip)).toBe(false);
    holder.style.visibility = 'visible';
    holder.textContent = '';
    expect(gripShows([], grip)).toBe(false);
  } finally {
    createRange.mockRestore();
    grip.remove();
  }
});

it('ignores a visible toolbar above a hidden grip', () => {
  const toolbar = document.body.appendChild(document.createElement('div'));
  const grip = toolbar.appendChild(document.createElement('button'));
  vi.spyOn(toolbar, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 40));
  vi.spyOn(grip, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 40, 40));
  try {
    grip.style.visibility = 'hidden';
    expect(gripShows([grip, toolbar], grip)).toBe(false);
    grip.style.visibility = 'visible';
    expect(gripShows([grip, toolbar], grip)).toBe(true);
  } finally {
    toolbar.remove();
  }
});

it('follows an assigned button to a closed slot used as the grip', () => {
  const host = document.body.appendChild(document.createElement('div'));
  const slot = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('slot'));
  const button = host.appendChild(document.createElement('button'));
  try {
    expect(button.assignedSlot).toBeNull();
    expect(currentGripPath([button], slot)).toEqual([button]);
    button.slot = 'other';
    expect(currentGripPath([button], slot)).toBeNull();
  } finally {
    host.remove();
  }
});

it('leaves mouse selection inside a grip alone while a pen press is pending', () => {
  const grip = document.body.appendChild(document.createElement('div'));
  const title = grip.appendChild(document.createElement('span'));
  const editor = grip.appendChild(document.createElement('div'));
  editor.setAttribute('contenteditable', 'true');
  const pen = { ...start, pointerType: 'pen', buttons: 1 };
  try {
    trackPress(controller(), A, { ...pen, currentTarget: grip, target: title, path: [title] }, 4);
    fireEvent.pointerDown(editor, { ...start, pointerId: 2, buttons: 1 });
    expect(
      editor.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true })),
    ).toBe(true);
  } finally {
    grip.remove();
  }
});

it('removes press guards when drag admission throws on release', () => {
  const drag = controller();
  const error = new Error('source measurement failed');
  vi.spyOn(drag, 'tryBegin').mockImplementationOnce(() => {
    throw error;
  });
  const errors: unknown[] = [];
  const report = (event: ErrorEvent) => {
    errors.push(event.error);
    event.preventDefault();
  };
  window.addEventListener('error', report);
  try {
    trackPress(drag, A, start, 4);
    fireEvent.pointerUp(window, { ...start, clientX: 8 });
    expect(errors).toEqual([error]);
    expect(blocked('selectstart')).toBe(false);
  } finally {
    window.removeEventListener('error', report);
  }
});

it.each(['slotted front', 'sibling modal', 'sibling overlay'] as const)(
  'checks modal inertness using the press hit stack: %s',
  (scenario) => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'closed' });
    const dialog = root.appendChild(document.createElement('dialog'));
    dialog.appendChild(document.createElement('slot'));
    const container = scenario === 'slotted front' ? host : document.body;
    const grip = container.appendChild(document.createElement('button'));
    const rear = document.body.appendChild(document.createElement('dialog'));
    rear.open = scenario === 'slotted front';
    const matches = rear.matches.bind(rear);
    vi.spyOn(rear, 'matches').mockImplementation((selector) =>
      selector === 'dialog:modal' ? rear.open : matches(selector),
    );
    const prior = ['elementFromPoint', 'elementsFromPoint'].map((key) =>
      Object.getOwnPropertyDescriptor(document, key),
    );
    let covered = false;
    const hit = (x: number, y: number) =>
      covered ? host : x === 20 && y === 20 ? grip : document.body;
    Object.defineProperty(document, 'elementFromPoint', { value: hit, configurable: true });
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: (x: number, y: number) =>
        covered && scenario === 'sibling overlay' && x === 20 && y === 20
          ? [host, grip]
          : [hit(x, y)],
    });
    try {
      const drag = controller();
      trackPress(drag, A, { ...start, clientX: 20, clientY: 20, currentTarget: grip }, 4);
      covered = scenario !== 'slotted front';
      fireEvent.pointerMove(window, { ...start, clientX: 30, clientY: 20, buttons: 1 });
      expect(drag.state()?.draggingId).toBe(scenario === 'sibling modal' ? undefined : A);
      if (drag.state()) drag.cancel();
    } finally {
      for (const [i, key] of ['elementFromPoint', 'elementsFromPoint'].entries()) {
        const descriptor = prior[i];
        if (descriptor) Object.defineProperty(document, key, descriptor);
        else Reflect.deleteProperty(document, key);
      }
      grip.remove();
      rear.remove();
      host.remove();
    }
  },
);
