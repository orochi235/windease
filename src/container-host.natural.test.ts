import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId } from './node.js';
import { serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { withDropOutcome } from './test-utils/drop-outcome.js';
import { FakeClock } from './test-utils/fake-clock.js';

const REGISTRY: StrategyRegistry = new Map([['stack', stripStrategy as never]]);
const Z = asNodeId('z');
const P1 = asNodeId('p1');
const P2 = asNodeId('p2');

/** `p1` asks to be sized by content; `p2` never does. */
function build(s = new Store()): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
      id: Z,
    }),
  );
  s.registerNode(
    createNode({ kind: 'palette', id: P1, parentId: Z, hints: { sizing: { h: 'content' } } }),
  );
  s.registerNode(createNode({ kind: 'panel', id: P2, parentId: Z }));
  s.showNode(P1);
  s.showNode(P2);
  return s;
}

function host(store: Store): ContainerHost {
  const h = new ContainerHost(store, Z, REGISTRY);
  h.setViewport({ w: 200, h: 400 });
  return h;
}

describe('ContainerHost content sizing', () => {
  it('remeasures padding when natural content and chrome share an element', () => {
    const callbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const h = host(build());
    let padding = 4;
    const el = {
      ownerDocument: { defaultView: { getComputedStyle: () => ({ paddingLeft: `${padding}px` }) } },
    } as unknown as Element;
    try {
      h.observeNatural(P1, el, el);
      callbacks[0]?.(
        [{ target: el, contentRect: { width: 100, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
      expect(h.naturalSize(P1)?.w).toBe(104);
      padding = 12;
      callbacks[1]?.([], {} as never);
      expect(h.naturalSize(P1)?.w).toBe(112);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('observes chrome decoration through both of its sizing boxes', () => {
    const observe = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = observe;
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    const h = host(build());
    try {
      const content = {} as Element;
      const chrome = { ownerDocument: { defaultView: null } } as unknown as Element;
      h.observeNatural(P1, content, chrome);
      expect(observe.mock.calls).toEqual([
        [chrome, { box: 'border-box' }],
        [chrome, { box: 'content-box' }],
        [content],
      ]);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('measures past width constraints, restores CSS priority, and observes content attributes', async () => {
    let resized: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resized ??= cb;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    let changed: (() => void) | undefined;
    let unwrapped = 180;
    const saved = new Map([
      ['inline-size', { value: '240px', priority: '' }],
      ['width', { value: '100px', priority: 'important' }],
      ['max-width', { value: '100%', priority: 'important' }],
      ['flex-grow', { value: '1', priority: '' }],
      ['flex-basis', { value: '0px', priority: '' }],
    ]);
    const declarations = new Map(saved);
    const style = {
      getPropertyValue: (key: string) => declarations.get(key)?.value ?? '',
      getPropertyPriority: (key: string) => declarations.get(key)?.priority ?? '',
      setProperty: (key: string, value: string, priority: string) => {
        declarations.set(key, { value, priority });
      },
    };
    const observe = vi.fn();
    const takeRecords = vi.fn(() => []);
    const view = Object.assign(new EventTarget(), {
      getComputedStyle: () => ({
        width:
          style.getPropertyValue('width') === 'max-content' &&
          style.getPropertyValue('max-width') === 'none' &&
          style.getPropertyValue('flex-grow') === '0' &&
          style.getPropertyValue('flex-basis') === 'auto'
            ? `${unwrapped}px`
            : '100px',
      }),
      MutationObserver: class {
        constructor(cb: () => void) {
          changed = cb;
        }
        observe = observe;
        takeRecords = takeRecords;
        disconnect() {}
      },
    });
    const ancestor = {};
    const inline =
      'inline-size: 240px; width: 100px !important; max-width: 100% !important; flex: 1';
    const restore = vi.fn(() => {
      declarations.clear();
      for (const [key, value] of saved) declarations.set(key, value);
    });
    Object.defineProperty(style, 'cssText', { set: restore });
    const el = Object.assign(new EventTarget(), {
      style,
      parentElement: ancestor,
      ownerDocument: { defaultView: view },
      getAttribute: () => inline,

      querySelectorAll: () => [],
    }) as unknown as Element;
    const h = host(build());
    try {
      h.observeNatural(P1, el, undefined, { width: 'max-content' });
      const entry = { target: el, contentRect: { width: 100, height: 40 } };
      resized?.([entry as ResizeObserverEntry], {} as never);
      expect(h.naturalSize(P1)).toEqual({ w: 180, h: 40 });
      expect(declarations.get('width')).toEqual({ value: '100px', priority: 'important' });
      expect(declarations.get('max-width')).toEqual({ value: '100%', priority: 'important' });
      expect(restore).toHaveBeenCalledWith(inline);
      expect(observe).toHaveBeenCalledWith(
        el,
        expect.objectContaining({ attributes: true, subtree: true }),
      );
      expect(takeRecords).toHaveBeenCalledTimes(4);
      expect(observe).toHaveBeenCalledWith(ancestor, {
        childList: true,
        attributes: true,
      });
      unwrapped = 240;
      changed?.();
      await Promise.resolve();
      expect(h.naturalSize(P1)).toEqual({ w: 240, h: 40 });
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('remeasures a genuine nested change without leaking temporary style mutations', async () => {
    const callbacks = new Map<Element, ResizeObserverCallback>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe(target: Element) {
          callbacks.set(target, this.callback);
        }
        unobserve() {}
        disconnect() {}
      },
    );
    const observers: Observer[] = [];
    const contentObservers = new Map<Node, Observer>();
    class Observer {
      records: MutationRecord[] = [];
      constructor() {
        observers.push(this);
      }
      observe(target: Node, options: MutationObserverInit) {
        if (options.subtree) contentObservers.set(target, this);
      }
      disconnect() {}
      takeRecords() {
        return this.records.splice(0);
      }
    }
    const recordMutation = () => {
      for (const observer of observers)
        observer.records.push({ type: 'attributes' } as MutationRecord);
    };
    const view = Object.assign(new EventTarget(), {
      MutationObserver: Observer,
      getComputedStyle: (el: { width: number }) => ({ width: `${el.width}px` }),
    });
    const makeElement = (width: number, parentElement?: Element) =>
      Object.assign(new EventTarget(), {
        ownerDocument: { defaultView: view },
        parentElement,
        width,
        querySelectorAll: () => [],
        style: { setProperty: recordMutation },
        getAttribute: () => null,
        removeAttribute: recordMutation,
      });
    const outer = makeElement(150);
    const inner = makeElement(160, outer as unknown as Element);
    const hosts = [host(build()), host(build())];
    const resize = (el: EventTarget) =>
      callbacks.get(el as Element)?.(
        [{ target: el, contentRect: { width: 100, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
    try {
      hosts[0]!.observeNatural(P1, outer as unknown as Element, undefined, {
        width: 'max-content',
      });
      hosts[1]!.observeNatural(P1, inner as unknown as Element, undefined, {
        width: 'max-content',
      });
      resize(outer);
      resize(inner);
      expect(hosts[1]!.naturalSize(P1)?.w).toBe(160);

      inner.width = 220;
      contentObservers
        .get(inner as unknown as Element)!
        .records.push({ type: 'attributes' } as MutationRecord);
      resize(outer);
      expect(observers.flatMap(({ records }) => records)).toEqual([]);
      await Promise.resolve();
      expect(hosts[1]!.naturalSize(P1)?.w).toBe(220);
      expect(observers.flatMap(({ records }) => records)).toEqual([]);
    } finally {
      for (const h of hosts) h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('clears the final size from a departing observer when the move publishes', () => {
    let resized: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resized = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    store.flushNow();
    const h = host(store);
    const el = {} as Element;
    const report = (height: number) =>
      resized?.(
        [{ target: el, contentRect: { width: 100, height } } as ResizeObserverEntry],
        {} as never,
      );
    try {
      h.observeNatural(P1, el);
      report(30);
      store.moveNode(P1, other);
      expect(store.published.getParent(P1)?.id).toBe(Z);
      report(80);
      expect(h.naturalSize(P1)?.h).toBe(80);
      store.flushNow();
      expect(h.naturalSize(P1)).toBeUndefined();
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('skips a stale resize entry after a synchronous rebind in the same batch', () => {
    let resized: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resized = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const h = host(build());
    const first = {} as Element;
    const second = {} as Element;
    const replacement = asNodeId('replacement');
    const entry = (target: Element, height: number) =>
      ({ target, contentRect: { width: 100, height } }) as ResizeObserverEntry;
    try {
      h.observeNatural(P1, first);
      h.observeNatural(P2, second);
      h.layout();
      const unsubscribe = h.subscribe(() => {
        unsubscribe();
        h.observeNatural(replacement, second);
      });
      resized?.([entry(first, 30), entry(second, 80)], {} as never);
      expect(h.naturalSize(replacement)).toBeUndefined();
      resized?.([entry(second, 115)], {} as never);
      expect(h.naturalSize(replacement)?.h).toBe(115);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it.each([false, true])(
    'restores style attribute presence after observing chrome (%s)',
    (authored) => {
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const h = host(build());
      let present = authored;
      const properties = new Map<string, string>();
      const content = {
        hasAttribute: () => present,
        removeAttribute: () => {
          present = false;
        },
        style: {
          get length() {
            return properties.size;
          },
          getPropertyValue: (name: string) => properties.get(name) ?? '',
          getPropertyPriority: () => '',
          setProperty: (name: string, value: string) => {
            present = true;
            properties.set(name, value);
          },
          removeProperty: (name: string) => properties.delete(name),
        },
      } as unknown as Element;
      const chrome = { ownerDocument: { defaultView: null } } as unknown as Element;
      try {
        const release = h.observeNatural(P1, content, chrome);
        expect(present).toBe(true);
        release();
        expect(present).toBe(authored);
      } finally {
        h.destroy();
        vi.unstubAllGlobals();
      }
    },
  );

  it('accounts for responsive chrome padding reported only by its content box', () => {
    const callbacks: ResizeObserverCallback[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          callbacks.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const h = host(build());
    let padding = 10;
    try {
      const properties = new Map([['--windease-chrome-width', ['3px', 'important']]]);
      const content = {
        hasAttribute: () => true,
        style: {
          getPropertyValue: (name: string) => properties.get(name)?.[0] ?? '',
          getPropertyPriority: (name: string) => properties.get(name)?.[1] ?? '',
          setProperty: (name: string, value: string, priority = '') =>
            properties.set(name, [value, priority]),
          removeProperty: (name: string) => properties.delete(name),
        },
      } as unknown as Element;
      const chrome = {
        ownerDocument: {
          defaultView: { getComputedStyle: () => ({ paddingLeft: `${padding}px` }) },
        },
      } as unknown as Element;
      const release = h.observeNatural(P1, content, chrome);
      callbacks[0]?.(
        [{ target: content, contentRect: { width: 100, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
      expect(h.naturalSize(P1)?.w).toBe(110);

      padding = 30;
      callbacks[2]?.([], {} as never);
      expect(h.naturalSize(P1)?.w).toBe(130);
      expect(properties.get('--windease-chrome-width')).toEqual(['30px', '']);
      release();
      expect([...properties]).toEqual([['--windease-chrome-width', ['3px', 'important']]]);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('uses the latest binding when clearing a measure synchronously replaces it', () => {
    const observe = vi.fn();
    const unobserve = vi.fn();
    let report: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          report = callback;
        }
        observe = observe;
        unobserve = unobserve;
        disconnect() {}
      },
    );
    const h = host(build());
    try {
      const first = {} as Element;
      const second = {} as Element;
      const latest = {} as Element;
      h.observeNatural(P1, first);
      report?.(
        [{ target: first, contentRect: { width: 100, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
      h.layout();
      let removeLatest: (() => void) | undefined;
      h.subscribe(() => {
        if (!removeLatest) removeLatest = h.observeNatural(P1, latest);
      });
      h.observeNatural(P1, second);

      expect(observe.mock.calls).toEqual([[first], [latest]]);
      removeLatest?.();
      expect(unobserve.mock.calls).toEqual([[first], [latest]]);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('does not install a measurement after synchronous destruction during rebinding', () => {
    const observe = vi.fn();
    let report: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          report = callback;
        }
        observe = observe;
        unobserve() {}
        disconnect() {}
      },
    );
    const h = host(build());
    try {
      const first = {} as Element;
      h.observeNatural(P1, first);
      report?.(
        [{ target: first, contentRect: { width: 100, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
      h.layout();
      h.subscribe(() => h.destroy());

      expect(() => h.observeNatural(P1, {} as Element)).not.toThrow();
      expect(observe.mock.calls).toEqual([[first]]);
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('holds the original measurement until a returned size is explicitly set', () => {
    const h = host(build());
    h.setNaturalSize(P1, { w: 200, h: 120 });
    const measured = h.naturalSize(P1)!;
    expect(h.layout().placements.get(P1)?.h).toBe(120);
    measured.h = 140;

    expect(h.naturalSize(P1)?.h).toBe(120);
    h.setNaturalSize(P1, measured);
    expect(h.layout().placements.get(P1)?.h).toBe(140);
    h.destroy();
  });

  it('overrides logical inline width and reports content-box width after intrinsic load events', () => {
    let report: ResizeObserverCallback | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          report ??= callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const h = host(build());
    const fonts = new EventTarget();
    const saved = new Map([
      ['width', { value: '100px', priority: 'important' }],
      ['inline-size', { value: '180px', priority: 'important' }],
    ]);
    const declarations = new Map(saved);
    const style = {
      getPropertyValue: (key: string) => declarations.get(key)?.value ?? '',
      getPropertyPriority: (key: string) => declarations.get(key)?.priority ?? '',
      setProperty: (key: string, value: string, priority: string) => {
        declarations.set(key, { value, priority });
      },
    };
    Object.defineProperty(style, 'cssText', {
      set: () => {
        declarations.clear();
        for (const [key, value] of saved) declarations.set(key, value);
      },
    });
    let width = 120;
    const content = Object.assign(new EventTarget(), {
      style,
      querySelectorAll: () => [],
      getAttribute: () => 'width: 100px !important; inline-size: 180px !important',
      ownerDocument: {
        fonts,
        defaultView: Object.assign(new EventTarget(), {
          getComputedStyle: () => ({
            writingMode: 'horizontal-tb',
            boxSizing: 'border-box',
            paddingLeft: '10px',
            paddingRight: '10px',
            width:
              declarations.get('inline-size')?.value === 'max-content' ? `${width}px` : '180px',
          }),
        }),
      },
    }) as unknown as Element;
    try {
      const release = h.observeNatural(P1, content, undefined, { width: 'max-content' });
      report?.(
        [{ target: content, contentRect: { width: 80, height: 40 } } as ResizeObserverEntry],
        {} as never,
      );
      expect(h.naturalSize(P1)).toEqual({ w: 100, h: 40 });
      expect(declarations.get('inline-size')).toEqual({ value: '180px', priority: 'important' });

      width = 145;
      fonts.dispatchEvent(new Event('loadingdone'));
      expect(h.naturalSize(P1)?.w).toBe(125);

      width = 170;
      content.dispatchEvent(new Event('load'));
      expect(h.naturalSize(P1)?.w).toBe(150);
      release();
      fonts.dispatchEvent(new Event('loadingdone'));
      content.dispatchEvent(new Event('load'));
      expect(h.naturalSize(P1)).toBeUndefined();
    } finally {
      h.destroy();
      vi.unstubAllGlobals();
    }
  });

  it('sizes a pane from a reported measurement, with no DOM', () => {
    const h = host(build());
    h.setNaturalSize(P1, { w: 200, h: 120 });
    expect(h.layout().placements.get(P1)?.h).toBe(120);
    expect(h.layout().placements.get(P2)?.h).toBe(280);
  });

  it('captures each size from a reusable natural measurement', () => {
    const h = host(build());
    const size = { w: 200, h: 120 };
    h.setNaturalSize(P1, size);
    expect(h.layout().placements.get(P1)?.h).toBe(120);
    size.h = 140;
    expect(h.layout().placements.get(P1)?.h).toBe(120);

    h.setNaturalSize(P1, size);
    expect(h.layout().placements.get(P1)?.h).toBe(140);
    h.destroy();
  });

  it('ignores a measurement for a pane that never asked', () => {
    const h = host(build());
    h.setNaturalSize(P2, { w: 200, h: 120 });
    expect(h.layout().placements.get(P2)?.h).toBe(200);
  });

  it('drops a measurement on null and reverts to the share', () => {
    const h = host(build());
    h.setNaturalSize(P1, { w: 200, h: 120 });
    expect(h.layout().placements.get(P1)?.h).toBe(120);
    h.setNaturalSize(P1, null);
    expect(h.layout().placements.get(P1)?.h).toBe(200);
  });

  it('clears measured placements from the snapshot on destruction', () => {
    const h = host(build());
    h.setNaturalSize(P1, { w: 200, h: 120 });
    expect(h.layout().placements.get(P1)?.h).toBe(120);

    h.destroy();

    expect(h.layout().placements.get(P1)?.h).toBe(200);
  });

  it('keeps a measurement when a pane returns before its element unmounts', async () => {
    const store = build();
    const other = asNodeId('other');
    store.registerNode(createNode({ id: other, container: { strategyId: 'stack', config: {} } }));
    const h = host(store);
    h.setNaturalSize(P1, { w: 200, h: 120 });

    store.transact(() => {
      store.moveNode(P1, other);
      store.moveNode(P1, Z, 0);
    });
    await Promise.resolve();

    expect(h.layout().placements.get(P1)?.h).toBe(120);
    h.destroy();
  });

  it('forgets a measurement when a child id is removed and reused', () => {
    const store = build();
    const h = host(store);
    h.setNaturalSize(P1, { w: 200, h: 120 });
    store.unregisterNode(P1);
    store.registerNode(createNode({ id: P1, parentId: Z, hints: { sizing: { h: 'content' } } }));
    store.showNode(P1);
    expect(h.layout().placements.get(P1)?.h).toBe(200);
  });

  it('settles in a bounded number of passes', () => {
    // A measurement invalidates the layout, which resizes the measured
    // element, which measures again. Convergence is the claim, and only a
    // count proves it — asserting the final rect looks right would pass just
    // as happily against a loop that never stopped.
    const h = host(build());
    let notifications = 0;
    h.subscribe(() => {
      notifications++;
    });
    h.layout();

    for (let i = 0; i < 20; i++) {
      // Feed back a measurement that drifts by less than the deadband, which
      // is what float churn across the measure/layout cycle looks like.
      h.setNaturalSize(P1, { w: 200, h: 120 + i * 0.01 });
      h.layout();
    }
    expect(notifications).toBe(1);
    expect(h.layout().placements.get(P1)?.h).toBe(120);
  });

  it('notifies again once a change clears the deadband', () => {
    const h = host(build());
    h.setNaturalSize(P1, { w: 200, h: 120 });
    h.layout();
    let notifications = 0;
    h.subscribe(() => {
      notifications++;
    });
    h.setNaturalSize(P1, { w: 200, h: 121 });
    expect(notifications).toBe(1);
    expect(h.layout().placements.get(P1)?.h).toBe(121);
  });

  it('keeps measurements out of the snapshot', () => {
    // `natural` is measured state, not store state. A v5 snapshot carrying it
    // would freeze one viewport's measurement into every later hydrate.
    const store = build();
    const h = host(store);
    h.setNaturalSize(P1, { w: 200, h: 120 });
    h.layout();
    expect(JSON.stringify(serialize(store))).not.toContain('natural');
  });

  it('still declares the request in the snapshot', () => {
    // The request is node state and must survive; only the measurement doesn't.
    const store = build();
    expect(JSON.stringify(serialize(store))).toContain('"sizing"');
  });
});

describe('ContainerHost content sizing in a drop preview', () => {
  it('lays out an arrival with its source host measurement', () => {
    const store = build();
    const target = asNodeId('target');
    store.registerNode(createNode({ id: target, container: { strategyId: 'probe', config: {} } }));
    store.setHints(P1, { sizing: { h: 'content' } });
    const sourceHost = host(store);
    sourceHost.setNaturalSize(P1, { w: 162, h: 120 });
    const layout = vi.fn<LayoutStrategy['layout']>(() => ({
      placements: new Map(),
      affordances: [],
    }));
    const registry = new Map([['probe', { name: 'probe', layout } as never]]);
    const targetHost = new ContainerHost(store, target, registry);
    targetHost.setViewport({ w: 200, h: 400 });
    const preview = { insertId: P1, insertIndex: 0, cursor: { x: 0, y: 0 } };
    const naturalOf = () => {
      targetHost.setPreview(withDropOutcome(store, target, preview, registry));
      targetHost.layout();
      return layout.mock.lastCall?.[0].items.find((item) => item.id === P1)?.natural;
    };
    expect(naturalOf()).toEqual({ w: 162, h: 120 });
    sourceHost.setNaturalSize(P1, { w: 162, h: 180 });
    expect(naturalOf()).toEqual({ w: 162, h: 180 });
    sourceHost.destroy();
    expect(naturalOf()).toBeUndefined();
    targetHost.destroy();
  });
});

it('releases an old observer without clearing the replacement’s headless report', () => {
  const unobserve = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve = unobserve;
      disconnect() {}
    },
  );
  const store = build();
  const h = host(store);
  try {
    const element = {} as Element;
    h.observeNatural(P1, element);
    h.setNaturalSize(P1, { w: 30, h: 30 });
    store.events.on('node.unregistered', ({ id }) => {
      if (id !== P1) return;
      store.registerNode(createNode({ id, parentId: Z }));
      h.setNaturalSize(id, { w: 30, h: 30 });
    });
    store.unregisterNode(P1);
    expect(h.naturalSize(P1)).toEqual({ w: 30, h: 30 });
    expect(unobserve).toHaveBeenCalledWith(element);
  } finally {
    h.destroy();
    vi.unstubAllGlobals();
  }
});

it('uses the same natural sample across throttled publications', () => {
  const store = build(new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } }));
  store.flushNow();
  const h = host(store);
  h.setNaturalSize(P1, { w: 200, h: 120 });
  expect(h.layout().placements.get(P1)?.h).toBe(120);
  store.patchPlacement(P1, { color: 'blue' });
  store.flushNow();
  expect(h.layout().placements.get(P1)?.h).toBe(120);
  h.destroy();
});

it('restores a seeded natural sample after a detached host rolls back a replacement', () => {
  const store = build();
  const h = new ContainerHost(store, Z, REGISTRY, { detached: true });
  h.setNaturalSize(P1, { w: 80, h: 80 });
  expect(() =>
    store.transact(() => {
      store.unregisterNode(P1);
      store.registerNode(createNode({ id: P1, parentId: Z }));
      h.setNaturalSize(P1, null);
      throw new Error('undo replacement');
    }),
  ).toThrow('undo replacement');
  h.attach();
  expect(h.naturalSize(P1)).toEqual({ w: 80, h: 80 });
  h.setNaturalSize(P1, null);
  expect(h.naturalSize(P1)).toBeUndefined();
  h.destroy();
});
