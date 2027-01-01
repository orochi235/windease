// @vitest-environment jsdom

import { describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  type PointerPress,
  type PointerSessionOptions,
  startPointerSession,
  watchRelease,
} from './gesture-dom.js';

describe('watchRelease', () => {
  it.each(['pointerup', 'pointercancel'] as const)(
    'sees %s before a descendant stops propagation',
    (type) => {
      const target = document.createElement('button');
      document.body.append(target);
      onTestFinished(() => target.remove());
      target.addEventListener(type, (event) => event.stopPropagation());
      const handlers = { up: vi.fn(), cancel: vi.fn() };
      const observed = type === 'pointerup' ? handlers.up : handlers.cancel;

      const stop = watchRelease({ pointerId: 7 }, handlers);
      onTestFinished(stop);
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9 }));
      expect(observed).not.toHaveBeenCalled();

      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7 }));
      expect(observed).toHaveBeenCalledTimes(1);

      stop();
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7 }));
      expect(observed).toHaveBeenCalledTimes(1);
    },
  );

  it('tracks the initiating pointer in a wrapped native press', () => {
    const up = vi.fn();
    const nativeEvent = new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'touch' });
    const stop = watchRelease({ nativeEvent }, { up, cancel: vi.fn() });
    onTestFinished(stop);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, pointerType: 'touch' }));
    expect(up).not.toHaveBeenCalled();
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'touch' }));
    expect(up).toHaveBeenCalledOnce();
  });

  it('supports explicitly listening during bubbling', () => {
    const target = document.createElement('button');
    document.body.append(target);
    onTestFinished(() => target.remove());
    target.addEventListener('pointerup', (event) => event.stopPropagation());
    const up = vi.fn();
    const stop = watchRelease({ pointerId: 7 }, { up, cancel: vi.fn() }, { capture: false });
    onTestFinished(stop);

    target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    expect(up).not.toHaveBeenCalled();
  });
});

describe('startPointerSession', () => {
  const mouse = { pointerId: 7, pointerType: 'mouse' };

  function session(options: Partial<PointerSessionOptions> = {}, press: PointerPress = mouse) {
    const on = { move: vi.fn(), release: vi.fn(), cancel: vi.fn() };
    const held = startPointerSession(press, { ...on, ...options });
    onTestFinished(() => held.end());
    return { ...on, held };
  }
  const send = (type: string, init: PointerEventInit = {}) =>
    window.dispatchEvent(new PointerEvent(type, { ...mouse, buttons: 1, ...init }));
  const ended = (on: { release: unknown; cancel: unknown; move: ReturnType<typeof vi.fn> }) => {
    on.move.mockClear();
    send('pointermove');
    send('pointerup');
    window.dispatchEvent(new Event('blur'));
    expect(on.move).not.toHaveBeenCalled();
  };

  it('removes the window move and release handlers before notifying release', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    onTestFinished(() => remove.mockRestore());
    let detached: string[] = [];
    session({
      release: () => {
        detached = remove.mock.calls.map(([type]) => type);
        send('pointermove');
        send('pointerup');
      },
    });
    send('pointerup');
    expect(detached).toEqual(expect.arrayContaining(['pointermove', 'pointerup']));
  });

  it('watches mouseup for an ID-only press until it learns the pointer type', () => {
    const mouseUp = () =>
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0, buttons: 2 }));
    const chord = session({}, { pointerId: 7 });
    mouseUp();
    expect(chord.release).toHaveBeenCalledOnce();
    const touch = session({}, { pointerId: 7 });
    send('pointermove', { pointerType: 'touch' });
    mouseUp();
    expect(touch.held.active).toBe(true);
  });

  it.each([false, true])(
    'attributes legacy chord release to the right pointer (late %s)',
    (late) => {
      const mouseUp = () =>
        window.dispatchEvent(new MouseEvent('mouseup', { button: 0, buttons: 2 }));
      const unidentified = session({}, { pointerId: 9 });
      const heldMouse = session();
      const afterUnidentified = vi.fn();
      const afterMouse = vi.fn();
      if (late) {
        unidentified.held.end(afterUnidentified);
        heldMouse.held.end(afterMouse);
      }

      send('pointermove', { pointerId: 8, pointerType: 'pen', button: 0, buttons: 2 });
      mouseUp();
      expect(late ? afterMouse : heldMouse.release).not.toHaveBeenCalled();
      expect(late ? afterUnidentified : unidentified.release).not.toHaveBeenCalled();

      send('pointermove', { button: 0, buttons: 2 });
      mouseUp();
      expect(late ? afterMouse : heldMouse.release).toHaveBeenCalledOnce();
      expect(late ? afterUnidentified : unidentified.release).not.toHaveBeenCalled();
    },
  );

  it.each([0, 2])('accepts identified mouseup with buttons %s after a pen release', (buttons) => {
    const on = session();
    send('pointermove', { pointerId: 8, pointerType: 'pen', button: 0, buttons: 2 });
    send('mouseup', { button: 0, buttons });
    expect(on.release).toHaveBeenCalledOnce();
  });

  it('cancels a type-only session on a new primary mouse press', () => {
    const on = session({}, { pointerType: 'mouse' });
    send('pointerdown', { pointerType: 'pen', isPrimary: true });
    expect(on.held.active).toBe(true);
    send('pointerdown', { isPrimary: true });
    expect(on.cancel).toHaveBeenCalledWith('new pointer press', expect.any(Event));
  });

  it.each([{ pointerType: 'mouse' }, { pointerId: 7, pointerType: 'touch' }])(
    'ends a late release wait when a new primary press replaces %o',
    (press) => {
      const on = session({}, press);
      const after = vi.fn();
      on.held.end(after);
      send('pointerdown', { pointerId: 9, pointerType: 'pen', isPrimary: true });
      send('pointerdown', { pointerId: 9, pointerType: press.pointerType, isPrimary: false });
      send('pointerdown', { pointerId: 9, pointerType: press.pointerType, isPrimary: true });
      send('pointerup', { ...press, buttons: 0 });
      expect(after).not.toHaveBeenCalled();
    },
  );

  it('cancels when the document becomes hidden', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    onTestFinished(() => visibility.mockRestore());
    const on = session();
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(on.held.active).toBe(true);
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(on.cancel).toHaveBeenCalledWith('page hidden', expect.any(Event));
  });

  it.each(['dragstart', 'selectstart'])('refuses %s only during the active press', (type) => {
    const dispatch = (target: EventTarget) =>
      target.dispatchEvent(new Event(type, { cancelable: true }));
    expect(dispatch(window)).toBe(true);
    const on = session();
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => host.remove());
    const shadow = host.attachShadow({ mode: 'closed' });
    const grip = shadow.appendChild(document.createElement('div'));
    grip.setPointerCapture = vi.fn();
    grip.hasPointerCapture = () => true;
    grip.releasePointerCapture = vi.fn();
    expect(on.held.capture(grip)).toBe(true);
    expect(dispatch(window)).toBe(false);
    expect(dispatch(shadow)).toBe(false);
    on.held.end(vi.fn());
    expect(dispatch(window)).toBe(true);
    expect(dispatch(shadow)).toBe(true);
  });

  it.each(['open', 'closed'] as const)(
    'guards a press in a %s shadow root through capture transfers',
    (mode) => {
      const host = document.body.appendChild(document.createElement('div'));
      onTestFinished(() => host.remove());
      const grip = host.attachShadow({ mode }).appendChild(document.createElement('div'));
      const replacement = grip
        .appendChild(document.createElement('div'))
        .attachShadow({ mode: 'closed' })
        .appendChild(document.createElement('div'));
      const check = (target: Element, prevented: boolean) => {
        for (const type of ['dragstart', 'selectstart'])
          expect(target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))).toBe(
            !prevented,
          );
      };
      const press = new PointerEvent('pointerdown', mouse);
      let on!: ReturnType<typeof session>;
      grip.addEventListener(
        'pointerdown',
        () => {
          on = session({}, press);
        },
        { once: true },
      );
      grip.dispatchEvent(press);
      const detached = document.createElement('div');
      const before = ['dragstart', 'selectstart'].map((type) =>
        grip.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })),
      );
      grip.setPointerCapture = vi.fn();
      expect(on.held.capture(grip)).toBe(true);
      expect(on.held.capture(detached)).toBe(false);
      const after = ['dragstart', 'selectstart'].map((type) =>
        grip.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })),
      );
      replacement.setPointerCapture = vi.fn();
      expect(on.held.capture(replacement)).toBe(true);
      check(grip, true);
      check(replacement, true);
      on.held.end();
      check(grip, false);
      check(replacement, false);
      expect([before, after]).toEqual([
        [false, false],
        [false, false],
      ]);
    },
  );

  it('guards the nested shadow roots that enclose a slotted capture target', () => {
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => host.remove());
    const outer = host.attachShadow({ mode: 'open' });
    const innerHost = outer.appendChild(document.createElement('div'));
    const inner = innerHost.attachShadow({ mode: 'open' });
    inner.appendChild(document.createElement('slot'));
    const grip = innerHost.appendChild(document.createElement('div'));
    grip.setPointerCapture = vi.fn();
    const on = session();
    expect(on.held.capture(grip)).toBe(true);
    const check = (guarded: boolean) => {
      for (const root of [inner, outer]) {
        for (const type of ['selectstart', 'dragstart']) {
          expect(root.dispatchEvent(new Event(type, { cancelable: true }))).toBe(!guarded);
        }
      }
    };
    check(true);
    on.held.end();
    check(false);
  });

  it.each([undefined, 7])('guards only successful capture roots for pointer %s', (pointerId) => {
    const grip = (succeeds: boolean) => {
      const host = document.body.appendChild(document.createElement('div'));
      onTestFinished(() => host.remove());
      const element = host
        .attachShadow({ mode: 'open' })
        .appendChild(document.createElement('div'));
      element.setPointerCapture = vi.fn();
      element.hasPointerCapture = () => succeeds;
      return element;
    };
    const guarded = (el: Element) =>
      !el.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
    const first = grip(true);
    const refused = grip(false);
    const last = grip(true);
    const on = session({}, { pointerId });
    expect(on.held.capture(first)).toBe(pointerId !== undefined);
    expect(guarded(first)).toBe(pointerId !== undefined);
    expect(on.held.capture(refused)).toBe(false);
    expect(guarded(refused)).toBe(false);
    expect(guarded(first)).toBe(pointerId !== undefined);
    expect(on.held.capture(last)).toBe(pointerId !== undefined);
    expect(guarded(first)).toBe(false);
    expect(guarded(last)).toBe(pointerId !== undefined);
    on.held.end();
    expect(guarded(last)).toBe(false);
  });

  it('reports a silently refused capture and still follows the window', () => {
    const el = document.createElement('div');
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => false;
    const on = session();
    expect(on.held.capture(el)).toBe(false);
    send('pointerup');
    expect(on.release).toHaveBeenCalledOnce();
  });

  it.each(['mouseup', 'pointermove'])('releases an unbound mouse chord on %s', (type) => {
    const on = session({}, {});
    send(type, { button: 0, buttons: 2 });
    expect(on.release).toHaveBeenCalledOnce();
    send('pointerup', { button: 2, buttons: 0 });
    expect(on.cancel).not.toHaveBeenCalled();
  });

  it('checks for button loss on a type-only press and ignores unbound hover', () => {
    const typed = session({}, { pointerType: 'mouse' });
    const unbound = session({}, {});
    send('pointermove', { button: -1, buttons: 0 });
    expect(typed.cancel).toHaveBeenCalledExactlyOnceWith('primary button lost', expect.any(Event));
    expect(unbound.move).toHaveBeenCalledOnce();
  });

  it('follows the pointer and button of a wrapped press', () => {
    const nativeEvent = new PointerEvent('pointerdown', { ...mouse, button: 2 });
    const on = session({}, { nativeEvent });
    const el = document.createElement('div');
    el.setPointerCapture = vi.fn();
    expect(on.held.capture(el)).toBe(true);
    expect(el.setPointerCapture).toHaveBeenCalledWith(7);
    send('pointerup', { pointerId: 9, button: 2 });
    expect(on.held.active).toBe(true);
    send('pointerup', { button: 2 });
    expect(on.release).toHaveBeenCalledOnce();
  });

  it.each([false, true])(
    'recognizes document capture loss after reparenting (adopt=%s)',
    (adopt) => {
      const el = document.body.appendChild(document.createElement('div'));
      onTestFinished(() => el.remove());
      el.setPointerCapture = vi.fn();
      let holdsCapture = true;
      el.hasPointerCapture = () => holdsCapture;
      const on = session();
      expect(on.held.capture(el)).toBe(true);
      const owner = adopt ? document.implementation.createHTMLDocument() : document;
      owner.body.append(el);
      holdsCapture = false;
      window.dispatchEvent(new PointerEvent('lostpointercapture', { ...mouse }));
      expect(on.held.active).toBe(true);
      document.dispatchEvent(new PointerEvent('lostpointercapture', { ...mouse, bubbles: true }));
      expect(on.cancel).toHaveBeenCalledExactlyOnceWith('lost pointer capture', expect.any(Event));
    },
  );

  it('reports its own pointer’s moves and release, then nothing', () => {
    const on = session();
    send('pointermove', { pointerId: 9 });
    send('pointerup', { pointerId: 9 });
    expect(on.move).not.toHaveBeenCalled();
    send('pointermove');
    expect(on.move).toHaveBeenCalledOnce();
    send('pointerup');
    ended(on);
    expect(on.release).toHaveBeenCalledOnce();
    expect(on.cancel).not.toHaveBeenCalled();
    expect(on.held.active).toBe(false);
  });

  it.each([
    ['pointercancel', () => send('pointercancel')],
    ['escape', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['window blur', () => window.dispatchEvent(new Event('blur'))],
    ['page hidden', () => window.dispatchEvent(new Event('pagehide'))],
    ['new pointer press', () => send('pointerdown')],
    ['new pointer press', () => send('pointerdown', { pointerId: 9, isPrimary: true })],
    ['primary button lost', () => send('pointermove', { button: -1, buttons: 0 })],
    ['primary button lost', () => send('pointerup', { button: 2, buttons: 0 })],
  ] as const)('cancels once on %s', (reason, end) => {
    const on = session();
    end();
    ended(on);
    expect(on.cancel).toHaveBeenCalledOnce();
    expect(on.cancel.mock.calls[0]![0]).toBe(reason);
    expect(on.release).not.toHaveBeenCalled();
  });

  it('leaves another kind of pointer’s press alone', () => {
    const on = session();
    send('pointerdown', { pointerId: 9, pointerType: 'touch', isPrimary: true });
    expect(on.held.active).toBe(true);
  });

  it('ignores another type of pointer when the press named only its type', () => {
    const on = session({}, { pointerType: 'mouse' });
    const touch = { pointerId: 9, pointerType: 'touch' };
    send('pointermove', touch);
    send('pointerup', touch);
    send('pointercancel', touch);
    expect(on.move).not.toHaveBeenCalled();
    expect(on.held.active).toBe(true);
    send('pointerup');
    expect(on.release).toHaveBeenCalledOnce();
    expect(on.cancel).not.toHaveBeenCalled();
  });

  it.each([
    ['pointermove', () => send('pointermove', { button: 0, buttons: 2 })],
    ['mouseup', () => window.dispatchEvent(new MouseEvent('mouseup', { button: 0, buttons: 2 }))],
  ] as const)('releases when a chord lets the primary button go, told by %s', (_, end) => {
    const on = session();
    end();
    ended(on);
    expect(on.release).toHaveBeenCalledOnce();
    expect(on.cancel).not.toHaveBeenCalled();
  });

  describe.each([
    ['middle', 1, 4],
    ['right', 2, 2],
  ])('a %s-button press', (_, button, buttons) => {
    const press = { ...mouse, button };

    it('is followed through its moves to its release', () => {
      const on = session({}, press);
      send('pointermove', { button: -1, buttons });
      expect(on.move).toHaveBeenCalledOnce();
      send('pointerup', { button, buttons: 0 });
      expect(on.release).toHaveBeenCalledOnce();
      expect(on.cancel).not.toHaveBeenCalled();
    });

    it.each([
      ['pointermove', () => send('pointermove', { button, buttons: 1 })],
      ['mouseup', () => window.dispatchEvent(new MouseEvent('mouseup', { button, buttons: 1 }))],
    ] as const)('outlives the primary button in a chord, then releases on %s', (_, end) => {
      const on = session({}, press);
      send('pointermove', { button: 0, buttons: buttons | 1 });
      send('pointermove', { button: 0, buttons });
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0, buttons }));
      expect(on.held.active).toBe(true);
      send('pointermove', { button: 0, buttons: buttons | 1 });
      end();
      expect(on.release).toHaveBeenCalledOnce();
      expect(on.cancel).not.toHaveBeenCalled();
    });

    it('hands over a late release, and cancels when its button is found up', () => {
      const after = vi.fn();
      const early = session({}, press);
      early.held.end(after);
      send('pointerup', { button, buttons: 0 });
      expect(after).toHaveBeenCalledOnce();
      const lost = session({}, press);
      send('pointermove', { button: -1, buttons: 0 });
      expect(lost.cancel).toHaveBeenCalledExactlyOnceWith('primary button lost', expect.any(Event));
    });
  });

  it.each([
    ['cancel', 1],
    ['continue', 0],
  ] as const)('can %s on a lost capture', (onLostCapture, cancels) => {
    const el = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => el.remove());
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => true;
    const on = session({ onLostCapture });
    on.held.capture(el);
    el.hasPointerCapture = () => false;
    el.dispatchEvent(new PointerEvent('lostpointercapture', { ...mouse, bubbles: true }));
    expect(on.cancel).toHaveBeenCalledTimes(cancels);
    expect(on.held.active).toBe(cancels === 0);
  });

  it('releases the capture it took, before telling its owner', () => {
    const el = document.createElement('div');
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => true;
    el.releasePointerCapture = vi.fn();
    const on = session({
      release: () => expect(el.releasePointerCapture).toHaveBeenCalledWith(7),
    });
    on.held.capture(el);
    send('pointerup');
    expect(el.releasePointerCapture).toHaveBeenCalledOnce();
  });

  it('has let go of everything when a handler throws', () => {
    const error = new Error('release failed');
    const thrown = vi.fn((event: ErrorEvent) => event.preventDefault());
    window.addEventListener('error', thrown);
    onTestFinished(() => window.removeEventListener('error', thrown));
    const on = session({
      release: () => {
        throw error;
      },
    });
    send('pointerup');
    expect(thrown).toHaveBeenCalledOnce();
    ended(on);
    expect(on.cancel).not.toHaveBeenCalled();
  });

  it('can end without calling its owner', () => {
    const on = session();
    on.held.end();
    ended(on);
    expect(on.release).not.toHaveBeenCalled();
    expect(on.cancel).not.toHaveBeenCalled();
  });

  it('hands over the release that follows an early end, even one already being dispatched', () => {
    const after = vi.fn();
    const first = () => on.held.end(after);
    window.addEventListener('pointerup', first, true);
    onTestFinished(() => window.removeEventListener('pointerup', first, true));
    const on = session();
    send('pointerup');
    expect(after).toHaveBeenCalledOnce();
    send('pointerup');
    expect(after).toHaveBeenCalledOnce();
    expect(on.release).not.toHaveBeenCalled();
  });

  it('hands over a late pen tip release while the barrel button remains held', () => {
    const after = vi.fn();
    const pen = { ...mouse, pointerType: 'pen' };
    const on = session({}, pen);
    on.held.end(after);
    send('pointermove', { ...pen, button: -1, buttons: 3 });
    expect(on.move).not.toHaveBeenCalled();
    send('pointermove', { ...pen, button: 0, buttons: 2 });
    send('pointerup', { ...pen, button: 2, buttons: 0 });
    expect(after).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: 'pointermove', button: 0 }),
    );
  });

  it('detects capture loss retargeted to a shadow host', () => {
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => host.remove());
    const shadow = host.attachShadow({ mode: 'open' });
    const el = shadow.appendChild(document.createElement('div'));
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => true;
    const on = session();
    expect(on.held.capture(el)).toBe(true);
    el.hasPointerCapture = () => false;
    el.dispatchEvent(
      new PointerEvent('lostpointercapture', { ...mouse, bubbles: true, composed: true }),
    );
    expect(on.cancel).toHaveBeenCalledWith('lost pointer capture', expect.any(Event));
    expect(on.held.active).toBe(false);
  });

  it('detects capture loss inside a closed shadow root, but not a descendant’s', () => {
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => host.remove());
    const el = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('div'));
    const child = el.appendChild(document.createElement('span'));
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => true;
    const on = session();
    expect(on.held.capture(el)).toBe(true);
    el.hasPointerCapture = () => false;
    const lose = (target: Element) =>
      target.dispatchEvent(
        new PointerEvent('lostpointercapture', { ...mouse, bubbles: true, composed: true }),
      );
    lose(child);
    expect(on.cancel).not.toHaveBeenCalled();
    lose(el);
    expect(on.cancel).toHaveBeenCalledExactlyOnceWith('lost pointer capture', expect.any(Event));
    expect(on.held.active).toBe(false);
  });

  it('keeps a capture moved from inside a closed shadow root to its host', () => {
    const host = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => host.remove());
    const grip = host.attachShadow({ mode: 'closed' }).appendChild(document.createElement('div'));
    let holder: Element | null = null;
    for (const el of [host, grip]) {
      el.setPointerCapture = () => {
        holder = el;
      };
      el.hasPointerCapture = () => holder === el;
      el.releasePointerCapture = vi.fn();
    }
    const lose = (target: Element) =>
      target.dispatchEvent(
        new PointerEvent('lostpointercapture', { ...mouse, bubbles: true, composed: true }),
      );
    const on = session();
    on.held.capture(grip);
    on.held.capture(host);
    lose(grip);
    expect(on.held.active).toBe(true);
    holder = null;
    lose(host);
    expect(on.cancel).toHaveBeenCalledExactlyOnceWith('lost pointer capture', expect.any(Event));
  });

  it('hands over the release that follows a lost capture', () => {
    const el = document.body.appendChild(document.createElement('div'));
    onTestFinished(() => el.remove());
    el.setPointerCapture = vi.fn();
    el.hasPointerCapture = () => true;
    const after = vi.fn();
    const on = session({ cancel: () => on.held.end(after) });
    on.held.capture(el);
    el.hasPointerCapture = () => false;
    el.dispatchEvent(new PointerEvent('lostpointercapture', { ...mouse, bubbles: true }));
    send('pointerup');
    expect(after).toHaveBeenCalledOnce();
  });

  it('cancels a late release wait when the host tears down', () => {
    const on = session();
    const after = vi.fn();
    on.held.end(after);
    on.held.end();
    send('pointerup', { button: 0 });
    expect(after).not.toHaveBeenCalled();
  });

  it('ignores a release wait registered after the cancellation already settled', () => {
    const timer = vi.spyOn(window, 'setTimeout');
    const on = session();
    send('pointercancel');
    const before = timer.mock.calls.length;
    on.held.end(vi.fn());
    expect(timer).toHaveBeenCalledTimes(before);
    timer.mockRestore();
  });

  it.each([
    ['escape', 1, () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['pointercancel', 0, () => send('pointercancel')],
    ['window blur', 0, () => window.dispatchEvent(new Event('blur'))],
    ['page hidden', 0, () => window.dispatchEvent(new Event('pagehide'))],
    ['new pointer press', 0, () => send('pointerdown')],
    ['primary button lost', 0, () => send('pointermove', { button: -1, buttons: 0 })],
  ] as const)('after a cancel for %s, hands over %i later release', (reason, heard, end) => {
    const after = vi.fn();
    const cancel = vi.fn(() => on.held.end(after));
    const on = session({ cancel });
    end();
    expect(cancel).toHaveBeenCalledExactlyOnceWith(reason, expect.any(Event));
    send('pointerup');
    expect(after).toHaveBeenCalledTimes(heard);
  });

  it.each(['blur', 'pagehide', 'pointerdown', 'pointercancel'])(
    'stops waiting for that release on %s',
    (type) => {
      const after = vi.fn();
      const on = session();
      on.held.end(after);
      send(type);
      send('pointerup');
      expect(after).not.toHaveBeenCalled();
    },
  );
});
