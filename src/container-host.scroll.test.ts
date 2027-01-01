import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { asNodeId, Store } from './index.js';
import { stuckRect } from './layout/sticky.js';
import { stripStrategy } from './layout/strip/index.js';

const Z = asNodeId('z');

function seeded() {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
    }),
  );
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    store.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    store.showNode(nid);
  }
  const host = new ContainerHost(store, Z, new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 200, h: 100 });
  return { store, host };
}

describe('ContainerHost — scroll', () => {
  it('copies a reused scroll point and publishes the next offset separately', () => {
    const { host } = seeded();
    const point = { x: 10, y: 20 };
    host.setScroll(point);
    const first = host.layout();
    const updates: unknown[] = [];
    const unsubscribe = host.subscribe(() => updates.push(host.layout().visible));

    point.x = 30;
    expect(first.visible).toEqual(expect.objectContaining({ x: 10, y: 20 }));
    host.setScroll(point);

    expect(host.layout()).not.toBe(first);
    expect(updates).toEqual([{ x: 30, y: 20, w: 200, h: 100 }]);
    expect(first.visible).toEqual(expect.objectContaining({ x: 10, y: 20 }));
    unsubscribe();
    host.destroy();
  });

  it('reports no scroll until told otherwise', () => {
    const { host } = seeded();
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 0 }));
  });

  it('clears a headless scroll offset when the host is reattached', () => {
    const { host } = seeded();
    host.setScroll({ x: 120, y: 0 });

    host.destroy();
    host.attach();

    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 0 }));
    host.destroy();
  });

  it('reports what setScroll was given', () => {
    const { host } = seeded();
    host.setScroll({ x: 0, y: 40 });
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 40 }));
  });

  it('reports what is in view in layout pixels, through the pan and zoom', () => {
    const { host } = seeded();
    host.setView({ x: 0, y: 20, scale: 0.5 });
    host.setScroll({ x: 30, y: 120 });
    expect(host.layout().visible).toEqual({ x: 60, y: 200, w: 200, h: 100 });
    host.setView({ x: 0, y: 0, scale: 1 });
    expect(host.layout().visible).toEqual({ x: 30, y: 120, w: 200, h: 100 });
  });

  it.each([
    [2, { x: 30, y: 20, w: 100, h: 50 }, 10],
    [0.5, { x: 120, y: 80, w: 400, h: 200 }, 220],
  ])(
    'ends the visible rect where a reported frame does at scale %d',
    (scale, visible, trailing) => {
      const { host } = seeded();
      host.setView({ x: 0, y: 0, scale });
      host.setScroll({ x: 60, y: 40 }, { w: 200, h: 100 });
      const { visible: shown } = host.layout();
      expect(shown).toEqual(visible);
      const placed = { x: 1000, y: 1000, z: 0, w: 60, h: 60 };
      // A 60px pane held at the trailing edge stops against the frame's own.
      expect(stuckRect(placed, { y: 0, trailingY: true }, shown).y).toBe(trailing);
    },
  );

  it('drops a frame the next report leaves out', () => {
    const { host } = seeded();
    host.setScroll({ x: 0, y: 0 }, { w: 50, h: 40 });
    expect(host.layout().visible).toEqual({ x: 0, y: 0, w: 50, h: 40 });
    host.setScroll({ x: 0, y: 0 });
    expect(host.layout().visible).toEqual({ x: 0, y: 0, w: 200, h: 100 });
  });

  it('retains scroll measured before the first layout without a strategy', () => {
    const { store } = seeded();
    const host = new ContainerHost(store, Z, new Map());
    host.setViewport({ w: 200, h: 100 });
    host.setScroll({ x: 5, y: 10 });
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 5, y: 10 }));
    host.setScroll({ x: 5, y: 10 });
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 5, y: 10 }));
  });

  it('leaves placements alone — they are unscrolled', () => {
    const { host } = seeded();
    const before = new Map(host.layout().placements);
    host.setScroll({ x: 0, y: 40 });
    expect(host.layout().placements).toEqual(before);
  });

  it('notifies subscribers so a binding recomposes', () => {
    const { host } = seeded();
    host.layout();
    const seen = vi.fn();
    host.subscribe(seen);
    host.setScroll({ x: 0, y: 40 });
    expect(seen).toHaveBeenCalled();
  });

  it('does not re-run the strategy — a scroll arrives per frame', () => {
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'spy', config: {} } }),
    );
    const p = asNodeId('p');
    store.registerNode(createNode({ kind: 'panel', focus: true, id: p, parentId: Z }));
    store.showNode(p);
    const layout = vi.fn(() => ({ placements: new Map(), affordances: [] }));
    const host = new ContainerHost(store, Z, new Map([['spy', { name: 'spy', layout } as never]]));
    host.setViewport({ w: 200, h: 100 });
    host.layout();
    expect(layout).toHaveBeenCalledTimes(1);

    host.setScroll({ x: 0, y: 40 });
    host.layout();
    host.setScroll({ x: 0, y: 80 });
    host.layout();
    expect(layout).toHaveBeenCalledTimes(1);
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 80 }));
  });

  it('ignores a repeated offset', () => {
    const { host } = seeded();
    host.layout();
    const seen = vi.fn();
    host.subscribe(seen);
    host.setScroll({ x: 0, y: 40 });
    host.setScroll({ x: 0, y: 40 });
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('survives a scroll reported before the first layout read', () => {
    const { host } = seeded();
    host.setScroll({ x: 5, y: 10 });
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 5, y: 10 }));
  });
});

describe('ContainerHost — observeScroll', () => {
  function fakeScroller() {
    const listeners = new Set<() => void>();
    const el = {
      scrollLeft: 0,
      scrollTop: 0,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      fire: () => {
        for (const fn of listeners) fn();
      },
      count: () => listeners.size,
    };
    return el;
  }

  it('reads the element on attach and on every scroll', () => {
    const { host } = seeded();
    const el = fakeScroller();
    el.scrollTop = 12;
    const off = host.observeScroll(el as unknown as Element);
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 12 }));

    el.scrollTop = 64;
    el.fire();
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 64 }));
    off();
    expect(host.layout().visible).toEqual(expect.objectContaining({ x: 0, y: 0 }));
  });

  it('reads page scroll events from the document until torn down', () => {
    const { host } = seeded();
    const el = fakeScroller();
    const doc = Object.assign(new EventTarget(), { scrollingElement: el, defaultView: null });
    const off = host.observeScroll(Object.assign(el, { ownerDocument: doc }) as unknown as Element);
    el.scrollTop = 45;
    doc.dispatchEvent(new Event('scroll'));
    expect(host.layout().visible.y).toBe(45);
    off();
    doc.dispatchEvent(new Event('scroll'));
    expect(host.layout().visible.y).toBe(0);
  });

  it('reports the size of the frame the element scrolls in, until torn down', () => {
    const { host } = seeded();
    const resizeByBox = new Map<string, () => void>();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly report: () => void) {}
        observe(_: Element, { box = 'content-box' }: ResizeObserverOptions = {}) {
          resizeByBox.set(box, this.report);
        }
        disconnect = disconnect;
      },
    );
    try {
      host.setView({ x: 0, y: 0, scale: 2 });
      const el = Object.assign(fakeScroller(), { clientWidth: 200, clientHeight: 80 });
      const off = host.observeScroll(el as unknown as Element);
      const { placements, visible } = host.layout();
      expect(visible).toEqual({ x: 0, y: 0, w: 100, h: 40 });

      el.clientWidth = 120;
      resizeByBox.get('border-box')?.();
      expect(host.layout().visible).toEqual({ x: 0, y: 0, w: 60, h: 40 });
      expect(host.layout().placements).toBe(placements);

      off();
      expect(disconnect).toHaveBeenCalledTimes(2);
      expect(host.layout().visible).toEqual({ x: 0, y: 0, w: 200, h: 100 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(['class', 'style'] as const)(
    'samples the clip when a %s change trades border for padding',
    (attribute) => {
      const { host } = seeded();
      const observers: { callback: MutationCallback; targets: Set<Node> }[] = [];
      class Observer {
        private readonly watch: (typeof observers)[number];
        constructor(callback: MutationCallback) {
          this.watch = { callback, targets: new Set() };
          observers.push(this.watch);
        }
        observe(target: Node) {
          this.watch.targets.add(target);
        }
        disconnect() {
          this.watch.targets.clear();
        }
      }
      const doc = Object.assign(new EventTarget(), {
        defaultView: Object.assign(new EventTarget(), { MutationObserver: Observer }),
      });
      const parent = Object.assign(new EventTarget(), {
        ownerDocument: doc,
        parentNode: null,
        parentElement: null,
      });
      const el = Object.assign(new EventTarget(), {
        scrollLeft: 0,
        scrollTop: 0,
        clientWidth: 160,
        clientHeight: 80,
        ownerDocument: doc,
        parentNode: parent,
        parentElement: parent,
      });
      const off = host.observeScroll(el as unknown as Element);
      expect(host.layout().visible).toMatchObject({ w: 160, h: 80 });
      el.clientWidth = 164;
      el.clientHeight = 84;
      const target = (attribute === 'class' ? parent : el) as unknown as Node;
      for (const { callback, targets } of observers)
        if (targets.has(target))
          callback(
            [{ target, type: 'attributes', attributeName: attribute } as MutationRecord],
            {} as MutationObserver,
          );
      expect(host.layout().visible).toMatchObject({ w: 164, h: 84 });
      off();
      expect(observers.every(({ targets }) => targets.size === 0)).toBe(true);
      host.destroy();
    },
  );

  it('detaches on teardown and on destroy', () => {
    const { host } = seeded();
    const el = fakeScroller();
    const off = host.observeScroll(el as unknown as Element);
    expect(el.count()).toBe(1);
    off();
    expect(el.count()).toBe(0);

    host.observeScroll(el as unknown as Element);
    host.destroy();
    expect(el.count()).toBe(0);
  });

  it('replaces a previous subscription rather than stacking', () => {
    const { host } = seeded();
    const first = fakeScroller();
    const second = fakeScroller();
    first.scrollLeft = 2;
    second.scrollLeft = 4;
    const off = host.observeScroll(first as unknown as Element);
    expect(host.layout().visible.x).toBe(2);
    const samples: number[] = [];
    const unsubscribe = host.subscribe(() => samples.push(host.layout().visible.x));
    host.observeScroll(second as unknown as Element);
    off();
    expect(first.count()).toBe(0);
    expect(second.count()).toBe(1);
    expect(samples).toEqual([4]);
    unsubscribe();
  });
});
