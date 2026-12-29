import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import type { LayoutResult, LayoutStrategy } from './layout-types.js';
import { asNodeId } from './node.js';
import { serialize } from './snapshot/index.js';
import { Store } from './store/index.js';

/** Reports the pointer it was handed as the first child's position, so a test
 *  can read the input back out of a layout. */
const probe: LayoutStrategy<void, string> = {
  name: 'probe',
  layout({ items, pointer }): LayoutResult<string> {
    const placements = new Map<string, { x: number; y: number; z: number; w: number; h: number }>();
    for (const item of items) {
      placements.set(item.id, { x: pointer?.x ?? -1, y: pointer?.y ?? -1, z: 0, w: 10, h: 10 });
    }
    return { placements, affordances: [] };
  },
};

const Z = asNodeId('z');
const C1 = asNodeId('c1');
const REGISTRY = new Map([['probe', probe as never]]);

function host(): { host: ContainerHost; store: Store } {
  const store = new Store();
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'probe', config: {} }, id: Z }),
  );
  store.registerNode(createNode({ kind: 'panel', id: C1, parentId: Z }));
  store.showNode(C1);
  const h = new ContainerHost(store, Z, REGISTRY);
  h.setViewport({ w: 200, h: 100 });
  return { host: h, store };
}

const seen = (h: ContainerHost) => h.layout().placements.get(C1)!;

describe('ContainerHost pointer input', () => {
  it('removes pointer bindings from a host destroyed before attachment', () => {
    const { store } = host();
    const h = new ContainerHost(store, Z, REGISTRY, { detached: true });
    const el = new EventTarget();
    const added = vi.spyOn(el, 'addEventListener');
    const removed = vi.spyOn(el, 'removeEventListener');
    h.observePointer(el as unknown as Element);

    h.destroy();
    h.destroy();

    expect(added).toHaveBeenCalledTimes(5);
    // A listener is removed only by its own capture phase; `passive` plays no part in the match.
    const bindings = (calls: typeof added.mock.calls | typeof removed.mock.calls) =>
      calls.map(([name, handler, options]) => [
        name,
        handler,
        typeof options === 'object' ? !!options.capture : !!options,
      ]);
    expect(bindings(removed.mock.calls)).toEqual(bindings(added.mock.calls));
  });
  it('starts on pointerenter and clears captured movement outside its geometry', () => {
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ left: 30, top: 20, width: 200, height: 100 }),
    });
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointerenter'), { clientX: 50, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 250, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    h.destroy();
  });

  it("keeps feeding a point on a pane drawn past the box only with over: 'panes'", () => {
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      ownerDocument: Object.assign(new EventTarget(), {
        elementFromPoint: (): unknown => hit,
      }),
      getBoundingClientRect: () => ({ left: 30, top: 120, width: 200, height: 100 }),
    });
    const pane = { parentElement: el };
    let hit: unknown = pane;
    const moveTo = (clientY: number) =>
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY }));

    h.observePointer(el as unknown as Element);
    moveTo(80);
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });

    h.observePointer(el as unknown as Element, { over: 'panes' });
    moveTo(80);
    expect(seen(h)).toMatchObject({ x: 20, y: -40 });
    // A captured move still reports here after the pointer has left the pane.
    hit = { parentElement: null };
    moveTo(60);
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    h.destroy();
  });

  it('finds a pane drawn past the box inside a shadow root', () => {
    const { host: h } = host();
    const doc = new EventTarget();
    const shadowHost = { getRootNode: () => doc };
    const root = Object.assign(new EventTarget(), {
      host: shadowHost,
      nodeType: 11,
      elementFromPoint: (): unknown => pane,
    });
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getRootNode: () => root,
      ownerDocument: Object.assign(doc, { elementFromPoint: () => shadowHost }),
      getBoundingClientRect: () => ({ left: 30, top: 120, width: 200, height: 100 }),
    });
    const pane = { parentElement: el };
    h.observePointer(el as unknown as Element, { over: 'panes' });
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 80 }));
    expect(seen(h)).toMatchObject({ x: 20, y: -40 });
    h.destroy();
  });

  it('finds a pane drawn past the box in the element’s own shadow root', () => {
    const { host: h } = host();
    const doc = new EventTarget();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      shadowRoot: { elementFromPoint: (): unknown => hit },
      ownerDocument: Object.assign(doc, { elementFromPoint: () => el }),
      getBoundingClientRect: () => ({ left: 30, top: 120, width: 200, height: 100 }),
    });
    let hit: unknown = { parentElement: null, getRootNode: () => ({ host: el }) };
    h.observePointer(el as unknown as Element, { over: 'panes' });
    const move = () =>
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 80 }));
    move();
    expect(seen(h)).toMatchObject({ x: 20, y: -40 });
    // A root over nothing of its own answers with nothing, or with its host.
    for (hit of [null, el]) {
      move();
      expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    }
    h.destroy();
  });

  it('rejects an AABB corner outside a rotated box during capture', () => {
    const { host: h } = host();
    const extent = Math.sqrt(2) * 100;
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 100,
      offsetHeight: 100,
      ownerDocument: Object.assign(new EventTarget(), {
        defaultView: Object.assign(new EventTarget(), {
          HTMLElement: EventTarget,
          getComputedStyle: () => ({ width: '', height: '', rotate: '45deg' }),
        }),
      }),
      getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: extent, height: extent }),
    });
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(
      Object.assign(new Event('pointermove'), { clientX: extent / 2, clientY: extent / 2 }),
    );
    expect(seen(h).x).toBeCloseTo(50);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 3, clientY: 3 }));
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    h.destroy();
  });

  it('counts a touch once it moves, not when the finger lands', () => {
    // A touch's enter is its contact. Reading it let a swelled hand lift the tapped card,
    // so the click meant for the button under the finger hit the card face instead.
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ left: 30, top: 20, width: 200, height: 100 }),
    });
    h.observePointer(el as unknown as Element);
    const touch = (type: string, x: number) =>
      Object.assign(new Event(type), {
        pointerId: 3,
        pointerType: 'touch',
        clientX: x,
        clientY: 40,
      });
    el.dispatchEvent(touch('pointerenter', 50));
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    el.dispatchEvent(touch('pointermove', 60));
    expect(seen(h)).toMatchObject({ x: 30, y: 20 });
    el.dispatchEvent(touch('pointerleave', 60));
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    el.dispatchEvent(
      Object.assign(new Event('pointerenter'), {
        pointerId: 1,
        pointerType: 'mouse',
        clientX: 50,
        clientY: 40,
      }),
    );
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });
    h.destroy();
  });

  it('restores the mouse point after a later touch has left', () => {
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ left: 30, top: 20, width: 200, height: 100 }),
    });
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(
      Object.assign(new Event('pointerenter'), { pointerId: 1, clientX: 50, clientY: 40 }),
    );
    el.dispatchEvent(
      Object.assign(new Event('pointerenter'), { pointerId: 2, clientX: 60, clientY: 50 }),
    );
    expect(seen(h)).toMatchObject({ x: 30, y: 30 });
    el.dispatchEvent(Object.assign(new Event('pointerleave'), { pointerId: 2 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });
    h.destroy();
  });

  it('reprojects a stationary pointer through same-bounds reflected transforms', () => {
    const { host: h } = host();
    let frame: FrameRequestCallback | undefined;
    let scale = 1;
    const win = Object.assign(new EventTarget(), {
      HTMLElement: EventTarget,
      getComputedStyle: () => ({
        width: '',
        height: '',
        scale: `${scale} 1`,
      }),
      requestAnimationFrame: (cb: FrameRequestCallback) => {
        frame = cb;
        return 1;
      },
      cancelAnimationFrame: vi.fn(),
    });
    const el = Object.assign(new EventTarget(), {
      ownerDocument: Object.assign(new EventTarget(), { defaultView: win }),
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ x: 30, y: 20, left: 30, top: 20, width: 200, height: 100 }),
    });
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });
    scale = -1;
    frame?.(16);
    expect(seen(h)).toMatchObject({ x: 180, y: 20 });
    h.destroy();
  });

  it('does not publish a viewport from a binding torn down during pointer reprojection', () => {
    const { host: h } = host();
    let report: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          report = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    try {
      let left = 30;
      const el = Object.assign(new EventTarget(), {
        offsetWidth: 200,
        offsetHeight: 100,
        getBoundingClientRect: () => ({ left, top: 20, width: 200, height: 100 }),
      });
      const target = el as unknown as Element;
      const off = h.observe(target);
      h.observePointer(target);
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
      expect(seen(h)).toMatchObject({ x: 20, y: 20 });
      const samples: unknown[] = [];
      const unsubscribe = h.subscribe(() => {
        samples.push([h.layout().viewport?.w, seen(h).x]);
        off();
        unsubscribe();
        h.setViewport({ w: 250, h: 125 });
      });
      left = 20;
      report?.(
        [{ target, contentRect: { width: 300, height: 150 } } as ResizeObserverEntry],
        {} as never,
      );

      expect(samples).toEqual([[300, 30]]);
      expect(h.layout().viewport).toEqual({ w: 250, h: 125 });
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('is absent until something sets it', () => {
    expect(seen(host().host).x).toBe(-1);
  });

  it('reaches the strategy', () => {
    const { host: h } = host();
    h.setPointer({ x: 40, y: 12 });
    expect(seen(h)).toMatchObject({ x: 40, y: 12 });
  });

  it('clears an observed pointer when the window blurs', () => {
    const { host: h } = host();
    const cancelAnimationFrame = vi.fn();
    const win = Object.assign(new EventTarget(), {
      HTMLElement: EventTarget,
      getComputedStyle: () => ({ width: '', height: '' }),
      requestAnimationFrame: () => 7,
      cancelAnimationFrame,
    });
    const el = Object.assign(new EventTarget(), {
      ownerDocument: Object.assign(new EventTarget(), { defaultView: win }),
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ x: 30, y: 20, left: 30, top: 20, width: 200, height: 100 }),
    });
    const off = h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 80, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 50, y: 20 });
    win.dispatchEvent(new Event('blur'));
    expect(seen(h).x).toBe(-1);
    expect(cancelAnimationFrame).toHaveBeenCalledWith(7);
    off();
  });

  it('reports pointer movement in layout pixels inside a scaled element', () => {
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ left: 30, top: 20, width: 100, height: 50 }),
    });
    const off = h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 80, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 100, y: 40 });
    off();
  });

  it('reprojects a stationary pointer after the DOM binding applies the view', () => {
    const { host: h } = host();
    let scale = 1;
    const parent = new EventTarget();
    const observe = vi.fn();
    let observeTransform: () => void = () => {};
    const box = vi.fn(() => ({ left: 30, top: 20, width: 200 * scale, height: 100 * scale }));
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(read: () => void) {
          observeTransform = read;
        }
        observe = observe;
        disconnect = vi.fn();
      },
    );
    try {
      const el = Object.assign(new EventTarget(), {
        offsetWidth: 200,
        offsetHeight: 100,
        getBoundingClientRect: box,
        parentElement: parent,
      });
      h.observePointer(el as unknown as Element);
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 110, clientY: 60 }));
      expect(seen(h)).toMatchObject({ x: 80, y: 40 });
      expect(observe).toHaveBeenCalledWith(
        parent,
        expect.objectContaining({ attributes: true, attributeFilter: ['class', 'style', 'slot'] }),
      );
      box.mockClear();
      h.setView({ x: 0, y: 0, scale: 2 });
      expect(h.layout().view.scale).toBe(2);
      expect(seen(h)).toMatchObject({ x: 80, y: 40 });
      expect(box).not.toHaveBeenCalled();
      scale = 2;
      observeTransform();
      expect(seen(h)).toMatchObject({ x: 40, y: 20 });
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('holds a resting pointer through sub-pixel shifts of its element, but not real moves', () => {
    // A layout that reads the pointer can move its own element: a swelled hand's overflow
    // margin, which a whole-pixel scroll only partly absorbs. Re-reading every sub-pixel of
    // that fed the layout its own rounding noise, and a resting pointer flipped between two
    // points in an endless chain of mutation callbacks.
    const { host: h } = host();
    let left = 30;
    let observeTransform: () => void = () => {};
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(read: () => void) {
          observeTransform = read;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    try {
      const el = Object.assign(new EventTarget(), {
        offsetWidth: 200,
        offsetHeight: 100,
        getBoundingClientRect: () => ({ left, top: 20, width: 200, height: 100 }),
        parentElement: new EventTarget(),
      });
      h.observePointer(el as unknown as Element);
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 110, clientY: 60 }));
      expect(seen(h)).toMatchObject({ x: 80, y: 40 });

      left = 30.25;
      observeTransform();
      expect(seen(h)).toMatchObject({ x: 80, y: 40 });

      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 110.25, clientY: 60 }));
      expect(seen(h)).toMatchObject({ x: 80, y: 40 });
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 110.5, clientY: 60 }));
      expect(seen(h)).toMatchObject({ x: 80.25, y: 40 });

      left = 31;
      observeTransform();
      expect(seen(h)).toMatchObject({ x: 79.5, y: 40 });
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('does not carry a headless pointer into the next attachment', () => {
    const { host: h } = host();
    h.setPointer({ x: 25, y: 30 });
    expect(seen(h)).toMatchObject({ x: 25, y: 30 });
    h.destroy();
    h.attach();
    expect(seen(h)).toMatchObject({ x: -1, y: -1 });
    h.destroy();
  });

  it('updates a stationary pointer when the layout element scrolls', () => {
    const { host: h } = host();
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      scrollLeft: 0,
      scrollTop: 120,
      getBoundingClientRect: () => ({ left: 30, top: 20, width: 200, height: 100 }),
    });
    const off = h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 140 });
    el.scrollTop = 175;
    el.dispatchEvent(new Event('scroll'));
    expect(seen(h)).toMatchObject({ x: 20, y: 195 });
    el.dispatchEvent(new Event('pointerleave'));
    el.dispatchEvent(new Event('scroll'));
    expect(seen(h).x).toBe(-1);
    off();
  });

  it('updates a stationary pointer when an external scroll wrapper moves the layout element', () => {
    const { host: h } = host();
    const wrapper = Object.assign(new EventTarget(), { scrollLeft: 0, scrollTop: 0 });
    const el = Object.assign(new EventTarget(), {
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({
        left: 30,
        top: 20 - wrapper.scrollTop,
        width: 200,
        height: 100,
      }),
    });
    h.observeScroll(wrapper as unknown as Element);
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });

    wrapper.scrollTop = 30;
    wrapper.dispatchEvent(new Event('scroll'));

    expect(seen(h)).toMatchObject({ x: 20, y: 50 });
    h.destroy();
  });

  it('reads captured scroll from a parked pointer’s ancestor until cancellation', () => {
    const { host: h } = host();
    const doc = new EventTarget();
    const ancestor = Object.assign(new EventTarget(), { scrollLeft: 0, scrollTop: 0 });
    let top = 20;
    const readBox = vi.fn(() => ({ left: 30, top, width: 200, height: 100 }));
    const el = Object.assign(new EventTarget(), {
      ownerDocument: doc,
      parentElement: ancestor,
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: readBox,
    });
    const scroll = () => {
      const ev = new Event('scroll');
      Object.defineProperty(ev, 'composedPath', { value: () => [ancestor, doc] });
      doc.dispatchEvent(ev);
    };
    h.observeScroll(ancestor as unknown as Element);
    h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });
    const samples: unknown[] = [];
    const unsubscribe = h.subscribe(() => samples.push([h.layout().visible.y, seen(h).y]));
    top = -10;
    ancestor.scrollTop = 30;
    scroll();
    unsubscribe();
    expect(samples).toEqual([[30, 50]]);
    expect(seen(h)).toMatchObject({ x: 20, y: 50 });
    el.dispatchEvent(new Event('pointercancel'));
    readBox.mockClear();
    scroll();
    expect(readBox).not.toHaveBeenCalled();
    expect(seen(h).x).toBe(-1);
    h.destroy();
  });

  it('tracks scroll and style across a shadow root while the pointer is stationary', () => {
    const { host: h } = host();
    const observe = vi.fn();
    let observeTransform = () => {};
    let top = 20;
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(read: () => void) {
          observeTransform = read;
        }
        observe = observe;
        disconnect = vi.fn();
      },
    );
    try {
      const hostElement = new EventTarget();
      const root = Object.assign(new EventTarget(), { host: hostElement, nodeType: 11 });
      const scroller = Object.assign(new EventTarget(), {
        parentNode: root,
        getRootNode: () => root,
      });
      const el = Object.assign(new EventTarget(), {
        parentElement: scroller,
        getRootNode: () => root,
        offsetWidth: 200,
        offsetHeight: 100,
        getBoundingClientRect: () => ({ left: 30, top, width: 200, height: 100 }),
      });
      h.observePointer(el as unknown as Element);
      el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
      expect(seen(h)).toMatchObject({ x: 20, y: 20 });
      expect(observe).toHaveBeenCalledWith(
        hostElement,
        expect.objectContaining({ attributes: true, attributeFilter: ['class', 'style', 'slot'] }),
      );

      top = 0;
      const scroll = new Event('scroll');
      Object.defineProperty(scroll, 'composedPath', { value: () => [scroller, root] });
      root.dispatchEvent(scroll);
      expect(seen(h)).toMatchObject({ x: 20, y: 40 });
      top = -10;
      observeTransform();
      expect(seen(h)).toMatchObject({ x: 20, y: 50 });
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('tracks reflow that moves the element without resizing it', () => {
    const { host: h } = host();
    let frame: FrameRequestCallback | undefined;
    let x = 30;
    const cancelAnimationFrame = vi.fn();
    const win = Object.assign(new EventTarget(), {
      HTMLElement: EventTarget,
      getComputedStyle: () => ({ width: '', height: '' }),
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        frame = callback;
        return 1;
      },
      cancelAnimationFrame,
    });
    const el = Object.assign(new EventTarget(), {
      ownerDocument: Object.assign(new EventTarget(), { defaultView: win }),
      offsetWidth: 200,
      offsetHeight: 100,
      getBoundingClientRect: () => ({ x, y: 20, left: x, top: 20, width: 200, height: 100 }),
    });
    const off = h.observePointer(el as unknown as Element);
    el.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 50, clientY: 40 }));
    frame?.(0);
    expect(seen(h)).toMatchObject({ x: 20, y: 20 });

    x = 10;
    frame?.(16);
    expect(seen(h)).toMatchObject({ x: 40, y: 20 });
    off();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(1);
    h.destroy();
  });

  it('goes absent again when the pointer leaves', () => {
    const { host: h } = host();
    h.setPointer({ x: 40, y: 12 });
    h.setPointer(null);
    expect(seen(h).x).toBe(-1);
  });

  it('captures each position from a reusable pointer input', () => {
    const { host: h } = host();
    const point = { x: 40, y: 12 };
    h.setPointer(point);
    expect(seen(h)).toMatchObject({ x: 40, y: 12 });
    point.x = 65;
    point.y = 18;
    expect(seen(h)).toMatchObject({ x: 40, y: 12 });

    h.setPointer(point);
    expect(seen(h)).toMatchObject({ x: 65, y: 18 });
    h.destroy();
  });

  it('re-runs the layout when it moves', () => {
    const { host: h } = host();
    h.setPointer({ x: 1, y: 1 });
    const before = h.layout();
    h.setPointer({ x: 2, y: 1 });
    expect(h.layout()).not.toBe(before);
    expect(seen(h).x).toBe(2);
  });

  it('does not re-run for the same position', () => {
    const { host: h } = host();
    h.setPointer({ x: 5, y: 5 });
    const before = h.layout();
    h.setPointer({ x: 5, y: 5 });
    expect(h.layout()).toBe(before);
  });

  it('is never written to the store', () => {
    const { host: h, store } = host();
    h.setPointer({ x: 40, y: 12 });
    h.layout();
    expect(JSON.stringify(serialize(store))).not.toContain('pointer');
  });
});
