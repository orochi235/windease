import { act, fireEvent, render, waitFor } from '@testing-library/react';
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  StrictMode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GeometrySource, PlacedRect } from '../index.js';
import { asNodeId, createNode, type NodeId, type Rect, Store, stripStrategy } from '../index.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { Container } from './Container.js';
import { useFlowGeometry } from './focus/useFlowGeometry.js';
import {
  GeometryOwnership,
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
  useGeometrySource,
} from './focus/useGeometrySource.js';
import { usePublishGeometry } from './focus/usePublishGeometry.js';
import { LayoutScope } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { Panel } from './presets/panel/Panel.js';
import { Zone } from './presets/zone/Zone.js';
import { StrategyRegistryProvider } from './strategies.js';
import { scrollExtentStyle, useContainerLayout } from './useContainerLayout.js';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

let boxes: Record<string, Box | Box[]> = {};
let measures: Record<string, number> = {};
/** Which box of a list a given element answers with — assigned in mount
 *  order, so two containers sharing one id can sit in different places. */
let slots = new WeakMap<HTMLElement, number>();
let nextSlot: Record<string, number> = {};

/** A measure loop would otherwise hang the run instead of failing it. */
const RUNAWAY_MEASURES = 200;

/** jsdom reports every element at the page origin, so each root's box is
 *  stubbed by the `data-node-container` id its own div carries. Call again to
 *  move an element after mount. */
function stubRects(next: Record<string, Box | Box[]>) {
  boxes = next;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const id = this.getAttribute('data-node-container') ?? this.getAttribute('data-node') ?? '';
    if (id) {
      measures[id] = (measures[id] ?? 0) + 1;
      if (measures[id] > RUNAWAY_MEASURES) throw new Error(`runaway measurement of ${id}`);
    }
    const spec = boxes[id];
    let b: Box = { x: 0, y: 0, w: 0, h: 0 };
    if (Array.isArray(spec)) {
      let slot = slots.get(this);
      if (slot === undefined) {
        slot = nextSlot[id] ?? 0;
        nextSlot[id] = slot + 1;
        slots.set(this, slot);
      }
      b = spec[Math.min(slot, spec.length - 1)] ?? b;
    } else if (spec) {
      b = spec;
    }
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

function stubScroll(x: number, y: number) {
  Object.defineProperty(window, 'scrollX', { value: x, configurable: true });
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
}

function makeStore(rootIds: string[], s = new Store()): Store {
  for (const rid of rootIds) {
    const zone = asNodeId(rid);
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
        id: zone,
      }),
    );
    s.showNode(zone);
    for (const suffix of ['a', 'b']) {
      const nid = asNodeId(`${rid}-${suffix}`);
      s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: zone }));
      s.showNode(nid);
    }
  }
  return s;
}

function Probe({ onSource }: { onSource: (g: GeometrySource) => void }) {
  onSource(useGeometrySource());
  return null;
}

interface Mounted {
  geometry: GeometrySource;
  /** Re-render with a fresh element; React bails out of an identical one. */
  rerender: (limit?: number) => void;
  unmount: () => void;
}

function mountStore(
  store: Store,
  containerIds: string[],
  opts: {
    strict?: boolean;
    withoutChrome?: boolean;
    container?: HTMLElement;
    style?: CSSProperties;
  } = {},
): Mounted {
  let geometry: GeometrySource | null = null;
  // Ids can repeat — one root rendered twice is a case under test — so a key
  // needs the occurrence too.
  const entries = containerIds.map((cid, i) => ({ key: `${cid}#${i}`, id: cid }));
  const tree = (limit = entries.length) => {
    const inner = (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            {entries.slice(0, limit).map((entry) => (
              <Container
                key={entry.key}
                parentId={asNodeId(entry.id)}
                {...(opts.withoutChrome ? {} : { chrome: () => null })}
                {...(opts.style === undefined ? {} : { style: opts.style })}
                viewport={{ w: 100, h: 200 }}
              />
            ))}
            <Probe
              onSource={(g) => {
                geometry = g;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>
    );
    return opts.strict ? <StrictMode>{inner}</StrictMode> : inner;
  };
  const view = render(tree(), opts.container ? { container: opts.container } : undefined);
  if (!geometry) throw new Error('Probe never rendered');
  return {
    geometry: geometry as GeometrySource,
    rerender: (limit) => view.rerender(tree(limit)),
    unmount: view.unmount,
  };
}

function mount(rootIds: string[], opts: { strict?: boolean } = {}): Mounted {
  return mountStore(makeStore(rootIds), rootIds, opts);
}

beforeEach(() => {
  measures = {};
  slots = new WeakMap();
  nextSlot = {};
  stubScroll(0, 0);
});

/** The viewport re-measure is coalesced into a frame, which jsdom runs on a
 *  timer. Fake them only around the dispatch so nothing else in the file
 *  has to reason about a faked clock. */
async function inFrame(fire: () => void) {
  vi.useFakeTimers();
  try {
    act(() => {
      fire();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(32);
    });
  } finally {
    vi.useRealTimers();
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('root container origins', () => {
  it('publishes the root own rect in document coordinates', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    stubScroll(20, 30);
    const { geometry } = mount(['left']);
    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 60, y: 40, z: 0, w: 100, h: 200 });
  });

  it('composes a root children against that origin', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);
    expect(geometry.rectOf(asNodeId('left-a'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 100 });
    expect(geometry.rectOf(asNodeId('left-b'))).toEqual({ x: 40, y: 110, z: 0, w: 100, h: 100 });
  });

  it('moves children with a root that moved without resizing', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry, rerender } = mount(['left']);
    expect(geometry.rectOf(asNodeId('left-a'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 100 });

    stubRects({ left: { x: 200, y: 300, w: 100, h: 200 } });
    rerender();

    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 200, y: 300, z: 0, w: 100, h: 200 });
    expect(geometry.rectOf(asNodeId('left-a'))).toEqual({ x: 200, y: 300, z: 0, w: 100, h: 100 });
  });

  it('survives a StrictMode double mount', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left'], { strict: true });
    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 200 });
    expect(geometry.rectOf(asNodeId('left-a'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 100 });
  });

  it('keeps two sibling roots in disjoint coordinate ranges', () => {
    stubRects({
      left: { x: 0, y: 0, w: 100, h: 200 },
      right: { x: 300, y: 0, w: 100, h: 200 },
    });
    const { geometry } = mount(['left', 'right']);

    expect(geometry.rectOf(asNodeId('left-a'))).toEqual({ x: 0, y: 0, z: 0, w: 100, h: 100 });
    expect(geometry.rectOf(asNodeId('left-b'))).toEqual({ x: 0, y: 100, z: 0, w: 100, h: 100 });
    expect(geometry.rectOf(asNodeId('right-a'))).toEqual({ x: 300, y: 0, z: 0, w: 100, h: 100 });
    expect(geometry.rectOf(asNodeId('right-b'))).toEqual({ x: 300, y: 100, z: 0, w: 100, h: 100 });
  });

  it('leaves a parented container unplaced when no one renders its parent', () => {
    const store = new Store();
    const root = asNodeId('root');
    const nested = asNodeId('nested');
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
        id: root,
      }),
    );
    store.showNode(root);
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
        id: nested,
        parentId: root,
      }),
    );
    store.showNode(nested);

    stubRects({ nested: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mountStore(store, ['nested']);

    expect(geometry.rectOf(nested)).toBeNull();
  });

  it('forgets the root rect on unmount', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry, unmount } = mount(['left']);
    expect(geometry.rectOf(asNodeId('left'))).not.toBeNull();
    unmount();
    expect(geometry.rectOf(asNodeId('left'))).toBeNull();
  });

  it('publishes an explicitly reparented preset from its measured shell', async () => {
    const store = new Store();
    const outer = asNodeId('outer');
    const parent = asNodeId('unrendered-parent');
    const nested = asNodeId('nested');
    const panel = asNodeId('panel');
    store.registerNode(
      createNode({ id: parent, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(parent);
    stubRects({
      outer: { x: 40, y: 10, w: 100, h: 200 },
      nested: { x: 70, y: 30, w: 100, h: 200 },
    });
    let geometry: GeometrySource | undefined;
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <Zone id={outer} strategyId="strip" viewport={{ w: 100, h: 200 }}>
              <Zone id={nested} parentId={parent} strategyId="strip" viewport={{ w: 100, h: 200 }}>
                <Panel id={panel} />
              </Zone>
            </Zone>
            <Probe
              onSource={(source) => {
                geometry = source;
              }}
            />
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(store.truth.getNode(nested)?.membership?.parentId).toBe(parent);
    await waitFor(() => expect(geometry?.rectOf(panel)).toMatchObject({ x: 70, y: 30 }));
  });

  it('re-measures a root on a page scroll', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);
    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 200 });

    // A scroll moves the element up in viewport coordinates while its document
    // position holds; the height changes too so a stale entry cannot coincide.
    stubRects({ left: { x: 40, y: -20, w: 100, h: 150 } });
    stubScroll(0, 30);
    await inFrame(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 150 });
  });

  it('re-measures a root on a window resize', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);

    stubRects({ left: { x: 20, y: 5, w: 60, h: 150 } });
    await inFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 20, y: 5, z: 0, w: 60, h: 150 });
  });

  it('updates child geometry when a border moves without moving the root box', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);
    const pane = asNodeId('left-a');
    expect(geometry.rectOf(pane)?.x).toBe(40);
    const root = document.querySelector<HTMLElement>('[data-node-container="left"]')!;
    root.style.borderLeft = '16px solid';
    await inFrame(() => window.dispatchEvent(new Event('resize')));
    expect(geometry.rectOf(asNodeId('left'))?.x).toBe(40);
    expect(geometry.rectOf(pane)?.x).toBe(56);
  });

  it.each([
    { scrollbar: 0, x: 41.5 },
    { scrollbar: 16, x: 57.5 },
  ])(
    'preserves fractional borders with a $scrollbar px left-side scrollbar',
    async ({ scrollbar, x }) => {
      stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
      const { geometry } = mount(['left']);
      const root = document.querySelector<HTMLElement>('[data-node-container="left"]')!;
      root.style.direction = 'rtl';
      root.style.borderLeft = '1.5px solid';
      root.style.borderTop = '1.5px solid';
      Object.defineProperties(root, {
        clientLeft: { value: 2 + scrollbar },
        clientTop: { value: 2 },
      });
      await inFrame(() => window.dispatchEvent(new Event('resize')));
      expect(geometry.rectOf(asNodeId('left-a'))).toMatchObject({ x, y: 11.5 });
    },
  );

  it('does not offer child focus geometry from a layout-only Container', () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mountStore(makeStore(['left']), ['left'], { withoutChrome: true });
    expect(geometry.rectOf(asNodeId('left'))?.x).toBe(40);
    expect(geometry.rectOf(asNodeId('left-a'))).toBeNull();
  });

  it('stops listening once the root unmounts', () => {
    // React nulls the ref on unmount, so a leaked listener would still measure
    // nothing — the removal itself is what has to be asserted.
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { unmount } = mount(['left']);

    const listening = (spy: typeof added) =>
      spy.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize').length;
    expect(listening(added)).toBe(2);
    expect(listening(removed)).toBe(0);

    unmount();
    expect(listening(removed)).toBe(2);
  });

  it('re-measures a root on a scroll in an inner scroller', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);
    // An element's scroll event does not bubble, so only the capture-phase
    // listener sees it.
    const inner = document.createElement('div');
    document.body.appendChild(inner);

    stubRects({ left: { x: 40, y: -20, w: 100, h: 150 } });
    stubScroll(0, 30);
    await inFrame(() => {
      inner.dispatchEvent(new Event('scroll'));
    });

    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 40, y: 10, z: 0, w: 100, h: 150 });
  });

  it('republishes a flow root and its panes when an ancestor scrolls', async () => {
    const store = makeStore(['left']);
    store.setHints(asNodeId('left'), { render: 'flow' });
    const scroller = document.body.appendChild(document.createElement('div'));
    const target = scroller.appendChild(document.createElement('div'));
    const root = { x: 40, y: 100, w: 100, h: 200 };
    const pane = { x: 50, y: 120, w: 60, h: 40 };
    stubRects({ left: root, 'left-a': pane });
    const { geometry, unmount } = mountStore(store, ['left'], { container: target });
    try {
      expect(geometry.rectOf(asNodeId('left-a'))).toMatchObject({ y: 120 });
      scroller.scrollTop = 30;
      stubRects({ left: { ...root, y: 70 }, 'left-a': { ...pane, y: 90 } });
      await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
      expect(geometry.rectOf(asNodeId('left'))).toMatchObject({ y: 70 });
      expect(geometry.rectOf(asNodeId('left-a'))).toMatchObject({ y: 90 });
    } finally {
      unmount();
      scroller.remove();
    }
  });

  it('republishes a root after a scroll in an enclosing shadow root', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const enclosing = host.attachShadow({ mode: 'open' });
    const scroller = enclosing.appendChild(document.createElement('div'));
    const innerHost = scroller.appendChild(document.createElement('div'));
    const target = innerHost
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('div'));
    const root = { x: 40, y: 100, w: 100, h: 200 };
    stubRects({ left: root });
    const { geometry, unmount } = mountStore(makeStore(['left']), ['left'], { container: target });
    try {
      expect(geometry.rectOf(asNodeId('left-a'))).toMatchObject({ y: 100 });
      scroller.scrollTop = 30;
      stubRects({ left: { ...root, y: 70 } });
      await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
      expect(geometry.rectOf(asNodeId('left-a'))).toMatchObject({ y: 70 });
    } finally {
      unmount();
      host.remove();
    }
  });

  it('subtracts native placement shell scroll without a scroll ref', async () => {
    const store = makeStore(['left']);
    stubRects({ left: { x: 40, y: 10, w: 100, h: 100 } });
    const { geometry } = mountStore(store, ['left'], {
      style: { maxHeight: 100, overflow: 'auto' },
    });
    const shell = document.querySelector<HTMLElement>('[data-node-container="left"]')!;
    expect(geometry.rectOf(asNodeId('left-b'))).toMatchObject({ y: 110 });
    shell.scrollTop = 35;
    await inFrame(() => shell.dispatchEvent(new Event('scroll')));
    expect(geometry.rectOf(asNodeId('left-b'))).toMatchObject({ y: 75 });
  });

  it('measures once for a burst of scroll events', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);
    const before = measures.left ?? 0;

    vi.useFakeTimers();
    try {
      act(() => {
        for (let i = 1; i <= 5; i++) {
          stubScroll(0, i);
          window.dispatchEvent(new Event('scroll'));
        }
      });
      // Nothing measured yet: the burst is holding one frame, not five.
      expect(measures.left).toBe(before);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(32);
      });
    } finally {
      vi.useRealTimers();
    }

    // One coalesced measure, plus the re-measure the resulting commit runs.
    expect((measures.left ?? 0) - before).toBeLessThanOrEqual(2);
    expect(geometry.rectOf(asNodeId('left'))).toEqual({ x: 40, y: 15, z: 0, w: 100, h: 200 });
  });

  it('drops a pending frame when the root unmounts', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry, unmount } = mount(['left']);

    vi.useFakeTimers();
    let unmounted = false;
    let ranAfterUnmount = false;
    try {
      const schedule = window.requestAnimationFrame.bind(window);
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) =>
        schedule((t) => {
          if (unmounted) ranAfterUnmount = true;
          cb(t);
        }),
      );
      act(() => {
        stubScroll(0, 30);
        window.dispatchEvent(new Event('scroll'));
      });
      unmount();
      unmounted = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(32);
      });
    } finally {
      vi.useRealTimers();
    }

    expect(ranAfterUnmount).toBe(false);
    expect(geometry.rectOf(asNodeId('left'))).toBeNull();
  });

  it('publishes root geometry through a subpixel change', async () => {
    stubRects({ left: { x: 40, y: 10, w: 100, h: 200 } });
    const { geometry } = mount(['left']);

    stubRects({ left: { x: 40.4, y: 9.7, w: 100.3, h: 199.6 } });
    await inFrame(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    expect(geometry.rectOf(asNodeId('left'))).toEqual({
      x: 40.4,
      y: 9.7,
      z: 0,
      w: 100.3,
      h: 199.6,
    });
  });

  it('stops publishing geometry for a hidden root with a fixed viewport', async () => {
    const store = makeStore(['left']);
    const root = asNodeId('left');
    const child = asNodeId('left-a');
    const { geometry } = mountStore(store, [root]);
    expect(geometry.rectOf(child)).not.toBeNull();
    act(() => store.hideNode(root));
    expect(geometry.rectOf(root)).toBeNull();
    expect(geometry.rectOf(child)).toBeNull();
    act(() => store.showNode(root));
    await waitFor(() => expect(geometry.rectOf(child)).not.toBeNull());
  });

  it('reports collapse only when the placement was measured by a strategy', async () => {
    stubRects({
      left: { x: 0, y: 0, w: 100, h: 200 },
      'left-a': { x: 0, y: 0, w: 100, h: 100 },
      'left-b': { x: 0, y: 100, w: 100, h: 100 },
    });
    const root = asNodeId('left');
    const child = asNodeId('left-a');
    const store = makeStore(['left']);
    const { geometry } = mountStore(store, [root]);
    expect(geometry.isCollapsed?.(child)).toBe(false);
    act(() => store.setHints(root, { render: 'flow' }));
    await waitFor(() => expect(geometry.rectOf(child)).not.toBeNull());
    expect(geometry.isCollapsed?.(child)).toBeUndefined();
  });

  it('restores a surviving root renderer when the most recent publisher unmounts', () => {
    stubRects({
      left: [
        { x: 40, y: 10, w: 100, h: 200 },
        { x: 400, y: 10, w: 100, h: 200 },
      ],
    });
    const { geometry, rerender } = mountStore(makeStore(['left']), ['left', 'left']);
    expect(geometry.rectOf(asNodeId('left'))?.x).toBe(400);
    rerender(1);
    expect(geometry.rectOf(asNodeId('left'))?.x).toBe(40);
    expect(geometry.rectOf(asNodeId('left-a'))?.x).toBe(40);
  });

  it('settles when two containers render the same root id', () => {
    const traces = captureTrace('container');
    // Two elements, two positions, one id: each guards against its own last
    // write, so neither answers the other's. A runaway measure throws out of
    // the render rather than spinning — see RUNAWAY_MEASURES.
    stubRects({
      left: [
        { x: 40, y: 10, w: 100, h: 200 },
        { x: 400, y: 10, w: 100, h: 200 },
      ],
    });
    const { geometry } = mountStore(makeStore(['left']), ['left', 'left']);

    expect(measures.left ?? 0).toBeLessThan(20);
    expect(geometry.rectOf(asNodeId('left'))).not.toBeNull();
    expect(traces.matching(/overwriting another container's rect/).length).toBeGreaterThan(0);
  });
});

function PublishFixture({
  id,
  child,
  place,
  unplaced,
  children,
  style,
}: {
  id: NodeId;
  child: NodeId;
  place?: PlacedRect | undefined;
  unplaced?: readonly NodeId[];
  children?: ReactNode;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const owner = usePublishGeometry(id, ref, {
    placements: new Map(place ? [[child, place]] : []),
    visible: { x: 0, y: 0, w: 0, h: 0 },
    ...(unplaced ? { unplaced } : {}),
  });
  return (
    <div ref={ref} data-node-container={id} style={style}>
      <GeometryOwnership.Provider value={owner}>{children}</GeometryOwnership.Provider>
    </div>
  );
}

it('notifies when published frame inputs change with unchanged pane bounds', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  const place = { x: 10, y: 10, z: 0, w: 20, h: 20 };
  let source!: GeometrySource;
  let registry!: GeometryRegistry;
  function Capture() {
    registry = useGeometryRegistry()!;
    source = useGeometrySource();
    return null;
  }
  const tree = () => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={place} />
        <Capture />
      </GeometryProvider>
    </Provider>
  );
  const view = render(tree());
  await act(async () => {});
  const notify = vi.fn(() => source.isCurrent?.(pane, store.published));
  const unsubscribe = registry.subscribe(notify);
  try {
    view.rerender(tree());
    expect(notify).not.toHaveBeenCalled();
    act(() => {
      store.updateContainerConfig(root, { raise: true });
      store.flushNow();
    });
    expect(notify.mock.results.map(({ value }) => value)).toEqual([true]);
    const bounds = source.rectOf(pane);
    for (const state of [{}, {}]) {
      act(() => {
        store.setContainerState(root, state);
        store.flushNow();
      });
    }
    expect(notify.mock.results.map(({ value }) => value)).toEqual([true, true, true]);
    expect(source.rectOf(pane)).toEqual(bounds);
  } finally {
    unsubscribe();
  }
});

it('knows a moved pane’s still-published rect came from its former parent', async () => {
  const root = asNodeId('root');
  const destination = asNodeId('destination');
  const pane = asNodeId('root-a');
  const store = makeStore([root, destination]);
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 10, y: 0, z: 0, w: 20, h: 20 }} />
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  await act(async () => {});
  expect(source.isCurrent?.(pane, store.truth)).toBe(true);
  act(() => {
    store.moveNode(pane, destination);
    expect(source.rectOf(pane)).not.toBeNull();
    expect(source.isPlaced?.(pane)).toBeUndefined();
    expect(source.isCurrent?.(pane, store.truth)).toBe(false);
  });
});

it('uses the frame of the renderer that excluded a shared pane', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const sibling = asNodeId('root-b');
  const store = makeStore([root]);
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane}>
          <PublishFixture id={root} child={pane} unplaced={[pane]} />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  await act(async () => {});
  expect(source.isPlaced?.(pane)).toBe(false);
  expect(source.isCurrent?.(pane, store.truth)).toBe(true);
  act(() => {
    store.unregisterNode(sibling);
    expect(source.isCurrent?.(pane, store.truth)).toBe(false);
  });
});

it('keeps duplicate children with the root that owns the live origin', () => {
  const root = asNodeId('root');
  const child = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({
    root: [
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 400, y: 0, w: 100, h: 100 },
    ],
  });
  const mountedOwner = (
    <PublishFixture id={root} child={child} place={{ x: 10, y: 0, w: 20, h: 20, z: 0 }} />
  );
  let geometry!: GeometrySource;
  let registry!: GeometryRegistry;
  function Capture() {
    geometry = useGeometrySource();
    registry = useGeometryRegistry()!;
    return null;
  }
  const view = (x: number) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={child} place={{ x, y: 0, w: 20, h: 20, z: 0 }} />
        {mountedOwner}
        <Capture />
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(view(10));
  expect(geometry.rectOf(root)?.x).toBe(400);
  expect(geometry.rectOf(child)?.x).toBe(410);
  rerender(view(40));
  act(() => registry.refreshFlowGeometry());
  expect(geometry.rectOf(root)?.x).toBe(400);
  expect(geometry.rectOf(child)?.x).toBe(410);
});

it('notifies subscribers when the owning renderer changes eligibility without moving', () => {
  const store = makeStore(['root']);
  const id = asNodeId('root');
  const child = asNodeId('root-a');
  const withheld = [child];
  const otherWithheld = [asNodeId('root-b')];
  const other = <PublishFixture id={id} child={child} unplaced={otherWithheld} />;
  let registry!: GeometryRegistry;
  let geometry!: GeometrySource;
  function Capture() {
    registry = useGeometryRegistry()!;
    geometry = useGeometrySource();
    return null;
  }
  const tree = (unplaced: readonly NodeId[]) => (
    <Provider store={store}>
      <GeometryProvider>
        {other}
        <PublishFixture id={id} child={child} unplaced={unplaced} />
        <Capture />
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(tree(otherWithheld));
  expect(geometry.isPlaced?.(child)).toBeUndefined();
  const published = vi.fn(() => geometry.isPlaced?.(child));
  const off = registry.subscribe(published);
  rerender(tree(withheld));
  expect(published.mock.results.map(({ value }) => value)).toEqual([false]);
  off();
});

it('withdraws a suspended root before the fallback commits and restores it on reveal', () => {
  const store = makeStore(['hidden']);
  const id = asNodeId('hidden');
  const child = asNodeId('hidden-a');
  const waiting = new Promise<never>(() => {});
  let geometry!: GeometrySource;
  const readInFallback = vi.fn();
  function MaybeSuspend({ loading }: { loading: boolean }) {
    if (loading) throw waiting;
    return null;
  }
  function Fallback() {
    useLayoutEffect(() => {
      readInFallback(geometry.rectOf(id), geometry.rectOf(child));
    }, []);
    return <div>Loading</div>;
  }
  const tree = (loading: boolean) => (
    <Provider store={store}>
      <GeometryProvider>
        <Probe
          onSource={(next) => {
            geometry = next;
          }}
        />
        <Suspense fallback={<Fallback />}>
          <PublishFixture id={id} child={child} place={{ x: 0, y: 0, w: 50, h: 50, z: 0 }} />
          <MaybeSuspend loading={loading} />
        </Suspense>
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(tree(false));
  expect(geometry.rectOf(child)).not.toBeNull();

  rerender(tree(true));
  expect(readInFallback).toHaveBeenCalledExactlyOnceWith(null, null);

  rerender(tree(false));
  expect(geometry.rectOf(child)).not.toBeNull();
});

it.each(['unmount', 'hide-child'] as const)(
  'restores surviving nested geometry when a duplicate renderer changes by %s',
  async (change) => {
    const root = asNodeId('root');
    const nested = asNodeId('root-a');
    const leaf = asNodeId('leaf');
    const store = makeStore([root]);
    store.ensureContainer(nested, 'strip', {});
    store.registerNode(createNode({ id: leaf, parentId: nested }));
    store.showNode(leaf);
    const slot = { x: 0, y: 0, z: 0, w: 100, h: 100 };
    let geometry: GeometrySource | undefined;
    function ToggleSecond() {
      const [shown, setShown] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setShown(false)}>
            Remove duplicate renderer
          </button>
          {(shown || change === 'hide-child') && (
            <PublishFixture
              id={nested}
              child={leaf}
              place={shown ? { ...slot, w: 40 } : undefined}
            />
          )}
        </>
      );
    }
    const { getByRole } = render(
      <Provider store={store}>
        <GeometryProvider>
          <PublishFixture id={root} child={nested} place={slot} />
          <LayoutScope value={{ placements: new Map(), unplaced: [], settleMs: 0, mode: 'placed' }}>
            <PublishFixture id={nested} child={leaf} place={slot} />
            <ToggleSecond />
          </LayoutScope>
          <Probe
            onSource={(value) => {
              geometry = value;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    expect(geometry?.rectOf(leaf)?.w).toBe(40);

    await act(async () =>
      fireEvent.click(getByRole('button', { name: 'Remove duplicate renderer' })),
    );

    expect(geometry?.rectOf(leaf)?.w).toBe(100);
  },
);

it('keeps fractional updates and rejects foreign drag-preview geometry', () => {
  const source = asNodeId('source');
  const target = asNodeId('target');
  const pane = asNodeId('source-a');
  const store = makeStore([source, target]);
  let geometry: GeometrySource | undefined;
  const tree = (place: Rect, preview = false) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={source} child={pane} place={place} />
        <PublishFixture
          id={target}
          child={pane}
          place={preview ? { x: 200, y: 0, w: 50, h: 50, z: 0 } : undefined}
        />
        <Probe
          onSource={(value) => {
            geometry = value;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const initial = { x: 10, y: 0, w: 1.2, h: 80, z: 0 };
  const { rerender } = render(tree(initial));
  expect(geometry!.rectOf(pane)).toEqual(initial);
  const changed = { ...initial, x: 10.4, w: 0.8 };
  rerender(tree(changed, true));
  expect(geometry!.rectOf(pane)).toEqual(changed);
  rerender(tree(changed));
  expect(geometry!.rectOf(pane)).toEqual(changed);
});

it.each(['document', 'shadow root', 'placed slot with a shadow portal'] as const)(
  'refreshes nested geometry for inset and scroll changes in a %s',
  async (boundary) => {
    const outer = asNodeId('outer');
    const inner = asNodeId('inner');
    const pane = asNodeId('pane');
    const peer = asNodeId('peer');
    const store = new Store();
    store.registerNode(
      createNode({ id: outer, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(
      createNode({
        id: inner,
        kind: 'zone',
        parentId: outer,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: pane, kind: 'panel', parentId: inner, focus: true }));
    store.registerNode(createNode({ id: peer, kind: 'panel', parentId: outer, focus: true }));
    for (const id of [outer, inner, pane, peer]) store.showNode(id);
    const innerPlacement = { x: 25, y: 50, z: 0, w: 100, h: 80 };
    const panePlacement = { x: 5, y: 5, z: 0, w: 30, h: 30 };
    const outerPlacements = new Map([
      [inner, innerPlacement],
      [peer, { ...panePlacement, y: 150 }],
    ]);
    const portalHost = document.createElement('div');
    const portalRoot =
      boundary === 'placed slot with a shadow portal'
        ? portalHost.attachShadow({ mode: 'open' })
        : null;
    let registry: GeometryRegistry | undefined;

    function Inner() {
      const ref = useRef<HTMLDivElement>(null);
      usePublishGeometry(inner, ref, {
        placements: new Map([[pane, panePlacement]]),
        visible: { x: 0, y: 0, w: 0, h: 0 },
      });
      return <div ref={ref} data-node-container={inner} />;
    }

    function Outer() {
      const ref = useRef<HTMLDivElement>(null);
      usePublishGeometry(outer, ref, {
        placements: outerPlacements,
        visible: { x: 0, y: 0, w: 0, h: 0 },
      });
      registry = useGeometryRegistry() ?? undefined;
      return (
        <div ref={ref} data-node-container={outer}>
          <LayoutScope
            value={{ placements: outerPlacements, mode: 'placed', unplaced: [], settleMs: 0 }}
          >
            <div data-testid="inner-scroll">
              <div
                data-node-container="inner-slot"
                data-placement-box={inner}
                ref={(el) => {
                  if (portalRoot) el?.appendChild(portalHost);
                }}
              >
                {portalRoot ? createPortal(<Inner />, portalRoot) : <Inner />}
              </div>
              <div data-placement-box={peer} />
            </div>
          </LayoutScope>
        </div>
      );
    }

    const shell = { x: 25, y: 50, w: 100, h: 80 };
    stubRects({ outer: { x: 0, y: 0, w: 300, h: 300 }, inner: shell, 'inner-slot': shell });
    const host = document.createElement('div');
    document.body.append(host);
    const mountPoint = boundary === 'shadow root' ? host.attachShadow({ mode: 'open' }) : host;
    const target = mountPoint.appendChild(document.createElement('div'));
    const { getByTestId, unmount } = render(
      <Provider store={store}>
        <GeometryProvider>
          <Outer />
        </GeometryProvider>
      </Provider>,
      { container: target },
    );
    try {
      expect(registry!.rects.get(pane)).toMatchObject({ x: 30, y: 55 });

      // A sibling moves the outer root without committing either publisher.
      // The inner slot is still transitioning to the model's new position.
      stubRects({ outer: { x: 100, y: 0, w: 300, h: 300 }, inner: shell, 'inner-slot': shell });
      act(() => registry!.refreshFlowGeometry());
      expect(registry!.rects.get(pane)).toMatchObject({ x: 130, y: 55 });

      // A media query can change the nested shell's inset alone.
      stubRects({
        outer: { x: 100, y: 0, w: 300, h: 300 },
        inner: { ...shell, x: 35 },
        'inner-slot': shell,
      });
      await inFrame(() => window.dispatchEvent(new Event('resize')));
      expect(registry!.rects.get(inner)).toMatchObject({ x: 125, y: 50 });
      expect(registry!.rects.get(pane)).toMatchObject({ x: 140, y: 55 });

      // The host's nested scroller moves the slot without a resize or a Store write.
      const scroller = getByTestId('inner-scroll');
      scroller.scrollTop = 40;
      // The horizontal transition is still under way, independently of the scroll.
      const shifted = { ...shell, y: 10 };
      stubRects({
        outer: { x: 100, y: 0, w: 300, h: 300 },
        inner: shifted,
        'inner-slot': shifted,
      });
      await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
      expect(registry!.rects.get(inner)).toMatchObject({ x: 125, y: 10 });
      expect(registry!.rects.get(peer)).toMatchObject({ y: 110 });
      expect(registry!.rects.get(pane)).toMatchObject({ x: 130, y: 15 });

      // The same scroller has no effect on an absolute slot that is positioned
      // against its containing block outside the scroller.
      const slot = scroller.firstElementChild as HTMLElement;
      slot.style.position = 'absolute';
      Object.defineProperty(slot, 'offsetParent', { value: scroller.parentElement });
      scroller.scrollTop = 80;
      stubRects({
        outer: { x: 100, y: 0, w: 300, h: 300 },
        inner: shell,
        'inner-slot': shell,
      });
      await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
      expect(registry!.rects.get(pane)).toMatchObject({ x: 130, y: 55 });
    } finally {
      unmount();
      host.remove();
    }
  },
);

it('clears the viewport when only the measured descendant unmounts', () => {
  const callbacks: ResizeObserverCallback[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  const store = new Store();
  const id = asNodeId('detached-viewport');
  store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  function Measured({ target }: { target: RefObject<HTMLDivElement | null> }) {
    const [visible, setVisible] = useState(true);
    return (
      <>
        <button type="button" onClick={() => setVisible(false)}>
          Remove measured box
        </button>
        {visible && <div ref={target} />}
      </>
    );
  }
  function Owner() {
    const target = useRef<HTMLDivElement | null>(null);
    const layout = useContainerLayout(id, target);
    return (
      <>
        <output>{layout.viewport?.w ?? 'no viewport'}</output>
        <Measured target={target} />
      </>
    );
  }
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Owner />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const observer = {} as ResizeObserver;
  act(() => {
    for (const callback of [...callbacks]) {
      callback([{ contentRect: { width: 123, height: 80 } } as ResizeObserverEntry], observer);
    }
  });
  expect(view.getByText('123')).toBeTruthy();
  fireEvent.click(view.getByText('Remove measured box'));
  act(() => {
    for (const callback of [...callbacks]) callback([], observer);
  });
  expect(view.getByText('no viewport')).toBeTruthy();
  view.unmount();
  vi.unstubAllGlobals();
});

it('keeps an explicit consumer margin ahead of generated overflow margins', () => {
  const layout = {
    overflow: { left: 40, top: 30, w: 10, h: 0 },
    viewport: { w: 200, h: 100 },
    view: { scale: 1, x: 0, y: 0 },
  };
  expect(scrollExtentStyle(layout, undefined, { margin: 12 })).toEqual({ width: 210 });
  expect(scrollExtentStyle(layout, undefined, { marginLeft: 12 })).toEqual({
    width: 210,
    marginTop: 30,
  });
});

it('publishes the on-screen source pane during a throttled cross-container move', () => {
  const source = asNodeId('source');
  const target = asNodeId('target');
  const pane = asNodeId('source-a');
  const store = makeStore([source, target], new Store({ throttle: { notifyMs: 100 } }));
  store.flushNow();
  const original = { x: 10, y: 0, w: 40, h: 80, z: 0 };
  const destination = { ...original, x: 120 };
  let geometry: GeometrySource | undefined;
  const tree = (moved: boolean) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={source} child={pane} place={moved ? undefined : original} />
        <PublishFixture id={target} child={pane} place={destination} />
        <Probe
          onSource={(value) => {
            geometry = value;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(tree(false));
  expect(geometry!.rectOf(pane)).toEqual(original);
  act(() => store.moveNode(pane, target));
  expect(store.truth.getNode(pane)?.membership?.parentId).toBe(target);
  expect(store.getNode(pane)?.membership?.parentId).toBe(source);
  rerender(tree(false));
  expect(geometry!.rectOf(pane)).toEqual(original);
  act(() => store.flushNow());
  rerender(tree(true));
  expect(geometry!.rectOf(pane)).toEqual(destination);
});

it('keeps a rendered exclusion until the parent change is published', () => {
  const source = asNodeId('source');
  const target = asNodeId('target');
  const pane = asNodeId('source-a');
  const store = makeStore([source, target], new Store({ throttle: { notifyMs: 100 } }));
  store.flushNow();
  let geometry!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={source} child={pane} unplaced={[pane]} />
        <Probe
          onSource={(value) => {
            geometry = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.isPlaced?.(pane)).toBe(false);
  act(() => store.moveNode(pane, target));
  expect(store.truth.getNode(pane)?.membership?.parentId).toBe(target);
  expect(geometry.isPlaced?.(pane)).toBe(false);
  expect(geometry.isCurrent?.(pane, store.truth)).toBe(false);
  act(() => store.flushNow());
  expect(geometry.isPlaced?.(pane)).toBeUndefined();
});

it('keeps a placed slot at its actual position as its CSS sticky frame holds', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 50, y: 50, w: 200, h: 200 } });
  let geometry!: GeometrySource;
  let slotY = 170;
  const { getByTestId } = render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 0, y: 120, z: 0, w: 50, h: 50 }}>
          <div data-testid="scroller">
            <div style={{ position: 'sticky', top: 0 }}>
              <div
                data-placement-box={pane}
                ref={(el) => {
                  if (el) el.getBoundingClientRect = () => new DOMRect(50, slotY, 50, 50);
                }}
              />
            </div>
          </div>
        </PublishFixture>
        <Probe
          onSource={(value) => {
            geometry = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)?.y).toBe(170);
  const scroller = getByTestId('scroller');
  slotY = 80;
  scroller.scrollTop = 140;
  await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
  expect(geometry.rectOf(pane)?.y).toBe(80);
  scroller.scrollTop = 190;
  await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
  expect(geometry.rectOf(pane)?.y).toBe(80);
});

it.each([false, true])('tracks a descendant shadow scroller added after mount=%s', async (late) => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 50, y: 50, w: 200, h: 200 } });
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const scroll = shadow.appendChild(document.createElement('div'));
  const place = { x: 0, y: 120, z: 0, w: 50, h: 50 };
  let geometry!: GeometrySource;
  const { getByTestId } = render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={place}>
          <div
            data-testid="shadow-mount"
            ref={(el) => {
              if (!late) el?.append(host);
            }}
          >
            {createPortal(<div data-placement-box={pane} />, scroll)}
          </div>
        </PublishFixture>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)?.y).toBe(170);
  if (late) {
    scroll.scrollTop = 1;
    await act(async () => {
      getByTestId('shadow-mount').append(host);
    });
    await waitFor(() => expect(geometry.rectOf(pane)?.y).toBe(169));
  }
  scroll.scrollTop = 40;
  scroll.dispatchEvent(new Event('scroll'));
  await waitFor(() => expect(geometry.rectOf(pane)?.y).toBe(130));
});

it('refreshes a separate member when its DOM scroller is outside the store root view', async () => {
  const root = asNodeId('root');
  const member = asNodeId('root-a');
  const pane = asNodeId('pane');
  const store = makeStore([root]);
  store.ensureContainer(member, 'strip', {});
  store.registerNode(createNode({ id: pane, parentId: member }));
  store.showNode(pane);
  const shell = { x: 200, y: 220, w: 100, h: 100 };
  const place = { x: 2, y: 5, z: 0, w: 50, h: 50 };
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 }, [member]: shell });
  let geometry!: GeometrySource;
  const view = render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={member} />
        <div data-testid="member-scroller">
          <PublishFixture id={member} child={pane} place={place} />
        </div>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)?.y).toBe(225);
  const scroller = view.getByTestId('member-scroller');
  scroller.scrollTop = 40;
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 }, [member]: { ...shell, y: 180 } });
  await inFrame(() => scroller.dispatchEvent(new Event('scroll')));
  expect(geometry.rectOf(pane)?.y).toBe(185);
});

it.each([{ display: 'none' }, { visibility: 'hidden' }] as const)(
  'keeps a concealed duplicate (%j) from replacing visible geometry',
  (style) => {
    const root = asNodeId('root');
    const pane = asNodeId('root-a');
    const store = makeStore([root]);
    stubRects({
      root: [
        { x: 80, y: 20, w: 100, h: 100 },
        { x: 300, y: 40, w: 100, h: 100 },
      ],
    });
    const place = { x: 5, y: 10, z: 0, w: 50, h: 50 };
    let geometry!: GeometrySource;
    render(
      <Provider store={store}>
        <GeometryProvider>
          <PublishFixture id={root} child={pane} place={place} />
          <PublishFixture id={root} child={pane} style={style} unplaced={[pane]} />
          <Probe
            onSource={(source) => {
              geometry = source;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    expect(geometry.rectOf(root)?.x).toBe(80);
    expect(geometry.rectOf(pane)?.x).toBe(85);
    expect(geometry.isPlaced?.(pane)).toBe(true);
  },
);

it('withdraws a hidden publisher’s owned exclusion without unregistering the store root', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  let source!: GeometrySource;
  const tree = (state: 'shown' | 'concealed' | 'unmounted') => (
    <Provider store={store}>
      <GeometryProvider>
        {state !== 'unmounted' && (
          <PublishFixture
            id={root}
            child={pane}
            unplaced={[pane]}
            style={state === 'concealed' ? { display: 'none' } : {}}
          />
        )}
        <Probe
          onSource={(next) => {
            source = next;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(tree('shown'));
  expect(source.isPlaced?.(pane)).toBe(false);
  rerender(tree('concealed'));
  expect(source.isPlaced?.(pane)).toBeUndefined();
  rerender(tree('unmounted'));
  expect(source.isPlaced?.(pane)).toBeUndefined();
});

it('keeps member placement and exclusions with one visible publisher', async () => {
  const root = asNodeId('root');
  const group = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(group, 'strip', {});
  store.registerNode(createNode({ id: leaf, parentId: group }));
  store.showNode(leaf);
  const place = { x: 5, y: 5, z: 0, w: 50, h: 50 };
  let source!: GeometrySource;
  const tree = (duplicate: CSSProperties | undefined) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={group} place={place}>
          <PublishFixture id={group} child={leaf} place={place} />
          {duplicate && (
            <PublishFixture id={group} child={leaf} unplaced={[leaf]} style={duplicate} />
          )}
        </PublishFixture>
        <Probe
          onSource={(next) => {
            source = next;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const { rerender } = render(tree({ display: 'none' }));
  expect(source.isPlaced?.(leaf)).toBe(true);
  await act(async () => {
    rerender(tree({}));
  });
  expect(source.rectOf(leaf)).toMatchObject({ x: 10, y: 10 });
  expect(source.isPlaced?.(leaf)).toBe(true);
  await act(async () => {
    rerender(tree(undefined));
  });
  expect(source.isPlaced?.(leaf)).toBe(true);
});

it('keeps a duplicate flow renderer’s scroll from overwriting the active descendant rect', () => {
  const root = asNodeId('root');
  const member = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(member, 'flow', {});
  store.registerNode(createNode({ id: leaf, parentId: member }));
  store.showNode(leaf);
  const place = { x: 0, y: 0, z: 0, w: 100, h: 100 };
  stubRects({
    root: [
      { x: 0, y: 0, w: 100, h: 100 },
      { x: 400, y: 0, w: 100, h: 100 },
    ],
  });
  function FlowView({ x }: { x: number }) {
    const element = useRef<HTMLDivElement>(null);
    useFlowGeometry(member, element, true);
    return (
      <div ref={element} data-node-container={member} data-testid={String(x)}>
        <div
          data-node={leaf}
          ref={(el) => {
            if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 30, 30);
          }}
        />
      </div>
    );
  }
  let source!: GeometrySource;
  const { getByTestId } = render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={member} place={place}>
          <FlowView x={10} />
        </PublishFixture>
        <PublishFixture id={root} child={member} place={place}>
          <FlowView x={410} />
        </PublishFixture>
        <Probe
          onSource={(next) => {
            source = next;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(leaf)?.x).toBe(410);
  fireEvent.scroll(getByTestId('10'));
  expect(source.rectOf(leaf)?.x).toBe(410);
});

it('leaves nested geometry and eligibility with the root that owns their view', async () => {
  const root = asNodeId('root');
  const group = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(group, 'strip', {});
  store.registerNode(createNode({ id: leaf, parentId: group }));
  store.showNode(leaf);
  stubRects({
    root: [
      { x: 10, y: 0, w: 100, h: 100 },
      { x: 400, y: 0, w: 100, h: 100 },
    ],
    [group]: [
      { x: 10, y: 10, w: 100, h: 100 },
      { x: 400, y: 10, w: 100, h: 100 },
    ],
  });
  const place = { x: 5, y: 5, z: 0, w: 50, h: 50 };
  let geometry!: GeometrySource;
  const second = (
    <PublishFixture id={root} child={group} place={place}>
      <PublishFixture id={group} child={leaf} place={place} />
    </PublishFixture>
  );
  const tree = (showLeaf: boolean) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={group} place={place}>
          <PublishFixture
            id={group}
            child={leaf}
            place={showLeaf ? { ...place, w: 20 } : undefined}
            unplaced={showLeaf ? [] : [leaf]}
          />
        </PublishFixture>
        {second}
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const view = render(tree(true));
  await act(async () => {});
  expect(geometry.rectOf(leaf)).toMatchObject({ x: 405, w: 50 });
  view.rerender(tree(false));
  expect(geometry.rectOf(leaf)).toMatchObject({ x: 405, w: 50 });
  expect(geometry.isPlaced?.(leaf)).toBe(true);
});

it('shares one owner across nested renderers of the same root and settles', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({
    root: [
      { x: 50, y: 0, w: 100, h: 100 },
      { x: 15, y: 0, w: 100, h: 100 },
    ],
  });
  let registry!: GeometryRegistry;
  function Capture() {
    registry = useGeometryRegistry()!;
    return null;
  }
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane}>
          <PublishFixture id={root} child={pane} place={{ x: 10, y: 0, z: 2, w: 20, h: 20 }} />
        </PublishFixture>
        <Capture />
      </GeometryProvider>
    </Provider>,
  );
  await inFrame(() => registry.refreshFlowGeometry());
  const owner = registry.owners.get(root);
  const measured = registry.rects.get(pane);
  expect(registry.rects.get(root)?.x).toBe(15);
  expect(measured).toMatchObject({ x: 60, z: 2 });
  await inFrame(() => registry.refreshFlowGeometry());
  expect(registry.owners.get(root)).toBe(owner);
  expect(registry.rects.get(pane)).toBe(measured);
});

it('keeps a layout-only and a closed duplicate from claiming drawn geometry', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({
    root: [
      { x: 10, y: 0, w: 100, h: 100 },
      { x: 100, y: 0, w: 100, h: 100 },
      { x: 300, y: 0, w: 100, h: 100 },
    ],
  });
  const place = { x: 5, y: 0, z: 0, w: 20, h: 20 };
  let source!: GeometrySource;
  const view = render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={place} />
        <PublishFixture id={root} child={pane} />
        <details data-testid="drawer">
          <summary>Drawer</summary>
          <PublishFixture id={root} child={pane} place={place} />
        </details>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(root)?.x).toBe(10);
  expect(source.rectOf(pane)?.x).toBe(15);
  await inFrame(() => view.getByTestId('drawer').setAttribute('open', ''));
  expect(source.rectOf(root)?.x).toBe(300);
  expect(source.rectOf(pane)?.x).toBe(305);
  await inFrame(() => view.getByTestId('drawer').removeAttribute('open'));
  expect(source.rectOf(pane)?.x).toBe(15);
});

it('publishes depth-only changes and withdraws a slot hidden by CSS', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 20, y: 0, w: 100, h: 100 } });
  let source!: GeometrySource;
  const tree = (z: number) => (
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 4, y: 5, z, w: 20, h: 20 }}>
          <div data-placement-box={pane} data-testid="pane" />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>
  );
  const view = render(tree(2));
  expect(source.rectOf(pane)).toMatchObject({ x: 24, z: 2 });
  view.rerender(tree(8));
  expect(source.rectOf(pane)).toMatchObject({ x: 24, z: 8 });
  await inFrame(() => {
    view.getByTestId('pane').style.display = 'none';
  });
  expect(source.rectOf(pane)).toBeNull();
});

it('remeasures a standalone member renderer after window resize', async () => {
  const root = asNodeId('root');
  const member = asNodeId('root-a');
  const pane = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(member, 'strip', {});
  store.registerNode(createNode({ id: pane, parentId: member }));
  store.showNode(pane);
  const memberBox = { x: 10, y: 20, w: 100, h: 100 };
  stubRects({ [member]: memberBox });
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={member} child={pane} place={{ x: 5, y: 5, z: 0, w: 20, h: 20 }} />
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(25);
  stubRects({ [member]: { ...memberBox, y: 44 } });
  await inFrame(() => window.dispatchEvent(new Event('resize')));
  expect(source.rectOf(pane)?.y).toBe(49);
});

it('refreshes the placement when a pane moves to a different shadow scroll region', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  for (const [name, scroll] of [
    ['first', 0],
    ['second', 25],
  ] as const) {
    const region = shadow.appendChild(document.createElement('div'));
    region.scrollTop = scroll;
    region.appendChild(document.createElement('slot')).name = name;
  }
  const slot = host.appendChild(document.createElement('div'));
  slot.dataset.placementBox = pane;
  slot.slot = 'first';
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 0, y: 40, z: 0, w: 20, h: 20 }}>
          <div
            ref={(el) => {
              if (el) el.append(host);
            }}
          />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(40);
  await inFrame(() => {
    slot.slot = 'second';
  });
  expect(source.rectOf(pane)?.y).toBe(15);
});

it.each(['placed', 'flow'] as const)(
  'measures a nested %s container from the pane its parent placed, not same-id chrome inside it',
  (mode) => {
    const root = asNodeId('root');
    const member = asNodeId('root-a');
    const leaf = asNodeId('leaf');
    const store = makeStore([root]);
    store.ensureContainer(member, 'strip', {});
    store.registerNode(createNode({ id: leaf, parentId: member }));
    store.showNode(leaf);
    stubRects({
      root: { x: 0, y: 0, w: 400, h: 400 },
      [member]: { x: 120, y: 20, w: 60, h: 60 },
      [leaf]: { x: 125, y: 20, w: 20, h: 20 },
    });
    const at = (x: number) => (el: HTMLElement | null) => {
      if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 100, 100);
    };
    function FlowView() {
      const element = useRef<HTMLDivElement>(null);
      useFlowGeometry(member, element, true, undefined, true);
      return (
        <div ref={element} data-node-container={member}>
          <div data-node={leaf} />
        </div>
      );
    }
    const place = { x: 100, y: 0, z: 0, w: 100, h: 100 };
    let geometry!: GeometrySource;
    render(
      <Provider store={store}>
        <GeometryProvider>
          <PublishFixture id={root} child={member} place={place}>
            <div data-node={member} ref={at(100)}>
              <div data-node={member} ref={at(120)}>
                <LayoutScope
                  value={{
                    containerId: root,
                    placements: new Map([[member, place]]),
                    unplaced: [],
                    settleMs: 0,
                    mode: 'placed',
                  }}
                >
                  {mode === 'placed' ? (
                    <PublishFixture
                      id={member}
                      child={leaf}
                      place={{ x: 5, y: 0, z: 0, w: 20, h: 20 }}
                    />
                  ) : (
                    <FlowView />
                  )}
                </LayoutScope>
              </div>
            </div>
          </PublishFixture>
          <Probe
            onSource={(source) => {
              geometry = source;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    expect(geometry.rectOf(leaf)?.x).toBe(125);
  },
);

it('projects a placement through a translated, scaled wrapper without sampling the settling slot', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 300, h: 300 } });
  let geometry!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 10, y: 15, z: 0, w: 20, h: 25 }}>
          <div
            style={{ translate: '100px', scale: '2', width: 100, height: 100 }}
            ref={(element) => {
              if (element) element.getBoundingClientRect = () => new DOMRect(100, 20, 200, 200);
            }}
          >
            <div data-placement-box={pane} style={{ position: 'absolute' }} />
          </div>
        </PublishFixture>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)).toMatchObject({ x: 120, y: 50, w: 40, h: 50 });
});

it('projects a fixed placement without adopting an escaped sticky wrapper’s position', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  stubRects({ root: { x: 20, y: 40, w: 300, h: 300 } });
  let geometry!: GeometrySource;
  render(
    <Provider store={makeStore([root])}>
      <GeometryProvider>
        <PublishFixture
          id={root}
          child={pane}
          place={{ x: 10, y: 15, z: 0, w: 20, h: 25 }}
          style={{ translate: '0px' }}
        >
          <div style={{ position: 'sticky', top: 0 }}>
            <div
              data-placement-box={pane}
              style={{ position: 'fixed' }}
              ref={(el) => {
                if (el) el.getBoundingClientRect = () => new DOMRect(0, 100, 20, 25);
              }}
            />
          </div>
        </PublishFixture>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)).toMatchObject({ x: 30, y: 55 });
});

it.each(['inset', 'scroller itself', 'inside scroller'] as const)(
  'projects a positioning basis for %s through shadow chrome',
  (surface) => {
    const root = asNodeId('root');
    const pane = asNodeId('root-a');
    stubRects({ root: { x: 0, y: 0, w: 300, h: 300 } });
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const scroll = shadow.appendChild(document.createElement('div'));
    const basis =
      surface === 'scroller itself' ? scroll : scroll.appendChild(document.createElement('div'));
    const scrolled = surface === 'inset' ? 0 : 30;
    scroll.scrollTop = scrolled;
    basis.style.position = 'relative';
    if (surface !== 'inset') basis.style.translate = '0px';
    basis.getBoundingClientRect = () =>
      new DOMRect(100, surface === 'inside scroller' ? 60 - scrolled : 60, 100, 100);
    const slot = basis.appendChild(document.createElement('div'));
    slot.dataset.placementBox = pane;
    slot.style.position = 'absolute';
    let geometry!: GeometrySource;
    function Layout() {
      const ref = useRef<HTMLDivElement>(null);
      usePublishGeometry(
        root,
        ref,
        {
          placements: new Map([[pane, { x: 10, y: 15, w: 20, h: 25, z: 0 }]]),
          visible: { x: 0, y: scrolled, w: 100, h: 100 },
        },
        scroll,
      );
      return (
        <div ref={ref} data-node-container={root}>
          <div ref={(el) => el?.append(host)} />
        </div>
      );
    }
    render(
      <Provider store={makeStore([root])}>
        <GeometryProvider>
          <Layout />
          <Probe
            onSource={(source) => {
              geometry = source;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    expect(geometry.rectOf(pane)).toMatchObject({ x: 110, y: 75 - scrolled });
  },
);

it('applies a slot’s CSS scale and translation to its destination, including its turn', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  stubRects({ root: { x: 20, y: 40, w: 300, h: 300 } });
  let geometry!: GeometrySource;
  render(
    <Provider store={makeStore([root])}>
      <GeometryProvider>
        <PublishFixture
          id={root}
          child={pane}
          place={{ x: 10, y: 15, z: 0, w: 30, h: 20, turn: { deg: 90, w: 20, h: 30 } }}
        >
          <div
            data-placement-box={pane}
            style={{
              transform: 'matrix(0, 1, -1, 0, 12, -7)',
              scale: '2',
              translate: '50px 25px',
              transformOrigin: '50% 50%',
            }}
            ref={(el) => {
              if (el) el.getBoundingClientRect = () => new DOMRect(0, 100, 2, 5);
            }}
          />
        </PublishFixture>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(geometry.rectOf(pane)).toMatchObject({ x: 89, y: 56, w: 60, h: 40 });
});

it('composes a sticky pane against its moving container’s destination', () => {
  const root = asNodeId('root');
  const member = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(member, 'strip', {});
  store.registerNode(createNode({ id: leaf, parentId: member }));
  store.showNode(leaf);
  stubScroll(0, 7);
  stubRects({
    root: { x: 0, y: 0, w: 400, h: 400 },
    [member]: { x: 0, y: 40, w: 100, h: 100 },
  });
  const place = { x: 30, y: 200, z: 0, w: 100, h: 100 };
  let geometry!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={member} place={place}>
          <div data-node={member}>
            <LayoutScope
              value={{
                containerId: root,
                placements: new Map([[member, place]]),
                unplaced: [],
                settleMs: 0,
                mode: 'placed',
              }}
            >
              <PublishFixture id={member} child={leaf} place={{ x: 5, y: 0, z: 0, w: 20, h: 20 }}>
                <div style={{ position: 'sticky', top: 0 }}>
                  <div
                    data-placement-box={leaf}
                    ref={(el) => {
                      if (el) el.getBoundingClientRect = () => new DOMRect(5, 60, 20, 20);
                    }}
                  />
                </div>
              </PublishFixture>
            </LayoutScope>
          </div>
        </PublishFixture>
        <Probe
          onSource={(source) => {
            geometry = source;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  // The live sticky inset is 20px from the slot, whose page destination is 207.
  expect(geometry.rectOf(leaf)).toMatchObject({ x: 35, y: 227 });
});

it('withdraws a pane whose shadow slot is renamed away, and restores it', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
  const host = document.createElement('div');
  const slot = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('slot'));
  slot.name = 'pane';
  const box = host.appendChild(document.createElement('div'));
  box.dataset.placementBox = pane;
  box.slot = 'pane';
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 0, y: 40, z: 0, w: 20, h: 20 }}>
          <div ref={(el) => el?.append(host)} />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(40);
  await inFrame(() => {
    slot.name = 'other';
  });
  expect(source.rectOf(pane)).toBeNull();
  await inFrame(() => {
    slot.name = 'pane';
  });
  expect(source.rectOf(pane)?.y).toBe(40);
});

it('measures a visible flow wrapper inside a hidden marker with the same ID', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  let source!: GeometrySource;
  function Flow() {
    const element = useRef<HTMLDivElement>(null);
    useFlowGeometry(root, element, true);
    return (
      <div ref={element}>
        <div data-node={pane} style={{ visibility: 'hidden' }}>
          <div
            data-node={pane}
            style={{ visibility: 'visible' }}
            ref={(el) => {
              if (el) el.getBoundingClientRect = () => new DOMRect(25, 30, 40, 45);
            }}
          />
        </div>
      </div>
    );
  }
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Flow />
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)).toMatchObject({ x: 25, y: 30, w: 40, h: 45 });
});

it.each([false, true])(
  'places the visible chrome copy inside its shadow slot (visible first=%s)',
  (visibleFirst) => {
    const root = asNodeId('root');
    const pane = asNodeId('root-a');
    const store = makeStore([root]);
    stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
    const box = document.createElement('div');
    box.dataset.placementBox = pane;
    const shadow = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    for (const shown of [visibleFirst, !visibleFirst]) {
      const chrome = shadow.appendChild(document.createElement('div'));
      chrome.dataset.node = pane;
      chrome.dataset.nodeContainerRoot = '';
      chrome.style.visibility = shown ? 'visible' : 'hidden';
    }
    let source!: GeometrySource;
    render(
      <Provider store={store}>
        <GeometryProvider>
          <PublishFixture id={root} child={pane} place={{ x: 0, y: 40, z: 0, w: 20, h: 20 }}>
            <div ref={(el) => el?.append(box)} />
          </PublishFixture>
          <Probe
            onSource={(value) => {
              source = value;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    expect(source.rectOf(pane)?.y).toBe(40);
  },
);

it('withdraws and restores a pane hidden inside its placement box’s shadow tree', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
  const box = document.createElement('div');
  box.dataset.placementBox = pane;
  const shadow = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  const shell = shadow.appendChild(document.createElement('div'));
  shell.dataset.nodeContainerRoot = '';
  shell.dataset.node = pane;
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture id={root} child={pane} place={{ x: 0, y: 40, z: 0, w: 20, h: 20 }}>
          <div ref={(el) => el?.append(box)} />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(40);
  await inFrame(() => {
    shell.style.visibility = 'hidden';
  });
  expect(source.rectOf(pane)).toBeNull();
  expect(source.isPlaced?.(pane)).toBe(false);
  await inFrame(() => {
    shell.style.visibility = 'visible';
  });
  expect(source.rectOf(pane)?.y).toBe(40);
});

it('publishes a placed pane whose hidden shell has a visible child', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <PublishFixture
          id={root}
          child={pane}
          place={{ x: 5, y: 40, z: 0, w: 20, h: 20 }}
          style={{ visibility: 'hidden' }}
        >
          <div data-placement-box={pane} data-node={pane} style={{ visibility: 'visible' }} />
        </PublishFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(root)).toBeNull();
  expect(source.rectOf(pane)).toMatchObject({ x: 5, y: 40 });
});

it('keeps a boxless flow group unmeasured while its visible child publishes a rect', () => {
  const root = asNodeId('root');
  const group = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(group, 'flow', {});
  store.registerNode(createNode({ id: leaf, parentId: group }));
  store.showNode(leaf);
  function Flow({ id, children }: { id: NodeId; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const owner = usePublishGeometry(id, ref, {
      placements: new Map(),
      visible: { x: 0, y: 0, w: 100, h: 100 },
      mode: 'flow',
    });
    useFlowGeometry(id, ref, true, undefined, false, owner);
    return (
      <div ref={ref} data-node={id} style={{ display: id === group ? 'contents' : 'block' }}>
        <GeometryOwnership.Provider value={owner}>{children}</GeometryOwnership.Provider>
      </div>
    );
  }
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Flow id={root}>
          <Flow id={group}>
            <div
              data-node={leaf}
              ref={(el) => {
                if (el) el.getBoundingClientRect = () => new DOMRect(10, 20, 30, 40);
              }}
            />
          </Flow>
        </Flow>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.isPlaced?.(group)).toBeUndefined();
  expect(source.rectOf(leaf)).toMatchObject({ x: 10, y: 20 });
});

function FlowFixture({ root, children }: { root: NodeId; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const owner = usePublishGeometry(root, ref, {
    placements: new Map(),
    visible: { x: 0, y: 0, w: 100, h: 100 },
    mode: 'flow',
  });
  useFlowGeometry(root, ref, true, undefined, false, owner);
  return (
    <div ref={ref} data-testid="flow-fixture">
      {children}
    </div>
  );
}

it('notifies when detaching a flow renderer withdraws its only exclusion', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  let source!: GeometrySource;
  let registry!: GeometryRegistry;
  function Capture() {
    registry = useGeometryRegistry()!;
    source = useGeometrySource();
    return null;
  }
  const view = render(
    <Provider store={store}>
      <GeometryProvider>
        <FlowFixture root={root}>
          <div data-node={pane} style={{ display: 'none' }} />
        </FlowFixture>
        <Capture />
      </GeometryProvider>
    </Provider>,
  );
  await act(async () => {});
  expect(source.isPlaced?.(pane)).toBe(false);
  expect(source.rectOf(pane)).toBeNull();
  const notify = vi.fn(() => source.isPlaced?.(pane));
  const unsubscribe = registry.subscribe(notify);
  const shell = view.getByTestId('flow-fixture');
  const parent = shell.parentNode!;
  try {
    act(() => {
      shell.remove();
      window.dispatchEvent(new Event('resize'));
    });
    expect(source.isPlaced?.(pane)).toBeUndefined();
    expect(notify.mock.results.map(({ value }) => value)).toContain(undefined);
  } finally {
    unsubscribe();
    parent.appendChild(shell);
  }
});

it('observes a flow marker before its store node registers', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('later');
  const store = makeStore([root]);
  const observers = new Set<{ elements: Set<Element>; run: () => void }>();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      elements = new Set<Element>();
      constructor(read: () => void) {
        observers.add({ elements: this.elements, run: read });
      }
      observe(element: Element) {
        this.elements.add(element);
      }
      unobserve(element: Element) {
        this.elements.delete(element);
      }
      disconnect() {
        this.elements.clear();
      }
    },
  );
  let height = 30;
  let source!: GeometrySource;
  const view = render(
    <Provider store={store}>
      <GeometryProvider>
        <FlowFixture root={root}>
          <div
            data-node={pane}
            data-testid="later"
            ref={(element) => {
              if (element) element.getBoundingClientRect = () => new DOMRect(0, 5, 10, height);
            }}
          />
        </FlowFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)).toBeNull();
  act(() => {
    store.registerNode(createNode({ id: pane, parentId: root }));
    store.showNode(pane);
    store.flushNow();
  });
  expect(source.rectOf(pane)?.h).toBe(30);
  act(() => {
    height = 60;
    const element = view.getByTestId('later');
    for (const observer of observers) if (observer.elements.has(element)) observer.run();
  });
  expect(source.rectOf(pane)?.h).toBe(60);
});

it('reports an empty flow pane ID and excludes it when its slot is renamed', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('');
  const store = makeStore([root]);
  store.registerNode(createNode({ id: pane, kind: 'panel', parentId: root, focus: true }));
  store.showNode(pane);
  const host = document.createElement('div');
  const slot = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('slot'));
  slot.name = 'pane';
  const box = host.appendChild(document.createElement('div'));
  box.dataset.node = pane;
  box.slot = 'pane';
  vi.spyOn(box, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 10, 30, 30));
  function Flow() {
    const ref = useRef<HTMLDivElement>(null);
    const owner = usePublishGeometry(root, ref, {
      placements: new Map(),
      visible: { x: 0, y: 0, w: 100, h: 100 },
      mode: 'flow',
    });
    useFlowGeometry(root, ref, true, undefined, false, owner);
    return (
      <div ref={ref}>
        <div ref={(el) => el?.append(host)} />
      </div>
    );
  }
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <Flow />
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(10);
  await inFrame(() => {
    slot.name = 'other';
  });
  expect(source.isPlaced?.(pane)).toBe(false);
  await inFrame(() => {
    slot.name = 'pane';
  });
  expect(source.rectOf(pane)?.y).toBe(10);
});

it.each(['transitionend', 'animationend'])(
  're-measures a root when an ancestor finishes moving (%s)',
  async (type) => {
    const store = makeStore(['root']);
    const root = asNodeId('root');
    stubRects({ root: { x: 10, y: 0, w: 100, h: 100 } });
    let source!: GeometrySource;
    const { getByTestId } = render(
      <Provider store={store}>
        <GeometryProvider>
          <div data-testid="wrapper">
            <PublishFixture id={root} child={asNodeId('root-a')} />
          </div>
          <Probe
            onSource={(value) => {
              source = value;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    // Let the refresh that follows mounting run, so only the event can report the move.
    await act(async () => {});
    stubRects({ root: { x: 210, y: 0, w: 100, h: 100 } });
    await inFrame(() => getByTestId('wrapper').dispatchEvent(new Event(type, { bubbles: true })));
    expect(source.rectOf(root)?.x).toBe(210);
  },
);

it.each(['flow', 'placed'] as const)(
  'follows a %s shell after adoption into another document',
  async (mode) => {
    const root = asNodeId('root');
    const pane = asNodeId('root-a');
    const store = makeStore([root]);
    const frame = document.body.appendChild(document.createElement('iframe'));
    const target = frame.contentWindow!;
    let x = 10;
    let source!: GeometrySource;
    const content = (
      <div
        data-node={pane}
        ref={(el) => {
          if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 20, 20);
        }}
      />
    );
    const { getByTestId } = render(
      <Provider store={store}>
        <GeometryProvider>
          <div
            data-testid="host"
            ref={(el) => {
              if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 100, 100);
            }}
          >
            {mode === 'flow' ? (
              <FlowFixture root={root}>{content}</FlowFixture>
            ) : (
              <PublishFixture id={root} child={pane} place={{ x: 0, y: 0, z: 0, w: 20, h: 20 }} />
            )}
          </div>
          <Probe
            onSource={(value) => {
              source = value;
            }}
          />
        </GeometryProvider>
      </Provider>,
    );
    const host = getByTestId('host');
    const shell = host.firstElementChild!;
    shell.getBoundingClientRect = () => new DOMRect(x, 0, 100, 100);
    try {
      await inFrame(() => target.document.body.append(shell));
      await inFrame(() => {});
      const before = source.rectOf(pane)?.x;
      x += 100;
      await inFrame(() => target.dispatchEvent(new Event('resize')));
      await inFrame(() => {});
      expect(source.rectOf(pane)?.x).toBe((before ?? NaN) + 100);
      x += 25;
      await inFrame(() => shell.dispatchEvent(new Event('scroll')));
      await inFrame(() => {});
      expect(source.rectOf(pane)?.x).toBe((before ?? NaN) + 125);
    } finally {
      host.append(shell);
      frame.remove();
    }
  },
);

it('remeasures a flow pane when an ancestor finishes animating', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  let x = 10;
  let source!: GeometrySource;
  function Flow({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    useFlowGeometry(root, ref, true);
    return <div ref={ref}>{children}</div>;
  }
  const { getByTestId } = render(
    <Provider store={makeStore([root])}>
      <GeometryProvider>
        <div data-testid="moving">
          <Flow>
            <div
              data-node={pane}
              ref={(el) => {
                if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 20, 20);
              }}
            />
          </Flow>
        </div>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  await inFrame(() => {});
  expect(source.rectOf(pane)?.x).toBe(10);
  x = 110;
  await inFrame(() =>
    getByTestId('moving').dispatchEvent(new Event('animationend', { bubbles: true })),
  );
  expect(source.rectOf(pane)?.x).toBe(110);
});

it('rechecks a boxless flow group when a drawn child changes inside its shadow root', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const leaf = asNodeId('leaf');
  const store = makeStore([root]);
  store.ensureContainer(pane, 'flow', {});
  store.registerNode(createNode({ id: leaf, parentId: pane }));
  store.showNode(leaf);
  const host = document.createElement('div');
  host.dataset.node = pane;
  host.style.display = 'contents';
  const child = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  child.dataset.node = leaf;
  let source!: GeometrySource;
  render(
    <Provider store={store}>
      <GeometryProvider>
        <FlowFixture root={root}>
          <div ref={(el) => el?.append(host)} />
        </FlowFixture>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  await inFrame(() => {});
  expect(source.isPlaced?.(pane)).toBeUndefined();
  await inFrame(() => {
    child.style.visibility = 'hidden';
  });
  expect(source.isPlaced?.(pane)).toBe(false);
});

it('follows a pane hidden by a data attribute and one whose marker moves to another slot', async () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const store = makeStore([root]);
  stubRects({ root: { x: 0, y: 0, w: 100, h: 100 } });
  let source!: GeometrySource;
  const { getByTestId } = render(
    <Provider store={store}>
      <GeometryProvider>
        <style>{'[data-state="closed"] [data-placement-box] { visibility: hidden }'}</style>
        <div data-testid="drawer">
          <PublishFixture id={root} child={pane} place={{ x: 0, y: 40, z: 0, w: 20, h: 20 }}>
            <div data-testid="regular" data-placement-box={pane} />
            <div data-testid="scroller">
              <div data-testid="other" />
            </div>
          </PublishFixture>
        </div>
        <Probe
          onSource={(value) => {
            source = value;
          }}
        />
      </GeometryProvider>
    </Provider>,
  );
  expect(source.rectOf(pane)?.y).toBe(40);
  await inFrame(() => getByTestId('drawer').setAttribute('data-state', 'closed'));
  expect(source.rectOf(pane)).toBeNull();
  await inFrame(() => getByTestId('drawer').setAttribute('data-state', 'open'));
  expect(source.rectOf(pane)?.y).toBe(40);
  getByTestId('scroller').scrollTop = 15;
  await inFrame(() => {
    getByTestId('regular').removeAttribute('data-placement-box');
    getByTestId('other').setAttribute('data-placement-box', pane);
  });
  expect(source.rectOf(pane)?.y).toBe(25);
});

describe('moves that only a resize reveals', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Reports on observe, as browsers do, and again when `resize` is called. */
  function stubResizes() {
    const live = new Set<{ notify: () => void; targets: Set<Element> }>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly targets = new Set<Element>();
        readonly notify: () => void;
        constructor(callback: ResizeObserverCallback) {
          this.notify = () => callback([], this as unknown as ResizeObserver);
          live.add(this);
        }
        observe(el: Element) {
          this.targets.add(el);
          queueMicrotask(this.notify);
        }
        unobserve(el: Element) {
          this.targets.delete(el);
        }
        disconnect() {
          this.targets.clear();
        }
      },
    );
    return (el: Element) => {
      for (const observer of live) if (observer.targets.has(el)) observer.notify();
    };
  }

  it.each(['page', 'shell'])(
    're-measures a standalone container when its %s resizes',
    async (at) => {
      const resize = stubResizes();
      const root = asNodeId('root');
      const member = asNodeId('root-a');
      const leaf = asNodeId('leaf');
      const store = makeStore([root]);
      store.ensureContainer(member, 'strip', {});
      store.registerNode(createNode({ id: leaf, parentId: member }));
      store.showNode(leaf);
      const boxes = (y: number) => ({
        root: { x: 0, y, w: 100, h: 100 },
        [member]: { x: 200, y, w: 100, h: 100 },
      });
      stubRects(boxes(0));
      let source!: GeometrySource;
      let view!: ReturnType<typeof render>;
      await inFrame(() => {
        view = render(
          <Provider store={store}>
            <GeometryProvider>
              <div data-testid="page">
                <PublishFixture id={root} child={member} />
                <PublishFixture
                  id={member}
                  child={leaf}
                  place={{ x: 0, y: 5, z: 0, w: 20, h: 20 }}
                />
              </div>
              <Probe
                onSource={(value) => {
                  source = value;
                }}
              />
            </GeometryProvider>
          </Provider>,
        );
      });
      expect(source.rectOf(leaf)?.y).toBe(5);
      stubRects(boxes(60));
      await inFrame(() =>
        resize(
          at === 'page'
            ? view.getByTestId('page')
            : view.container.querySelector(`[data-node-container="${member}"]`)!,
        ),
      );
      expect(source.rectOf(leaf)?.y).toBe(65);
      expect(source.rectOf(root)?.y).toBe(60);
      const settled = measures.root;
      await inFrame(() => {});
      expect(measures.root).toBe(settled);
    },
  );
});

describe('which of several renderers speaks for a container', () => {
  const root = asNodeId('root');
  const pane = asNodeId('root-a');
  const place = { x: 5, y: 0, z: 0, w: 20, h: 20 };

  function show(content: ReactNode, setup?: (store: Store) => void) {
    const store = makeStore([root]);
    setup?.(store);
    const seen = {} as { source: GeometrySource; registry: GeometryRegistry };
    function Capture() {
      seen.source = useGeometrySource();
      seen.registry = useGeometryRegistry()!;
      return null;
    }
    const tree = (next: ReactNode) => (
      <Provider store={store}>
        <GeometryProvider>
          {next}
          <Capture />
        </GeometryProvider>
      </Provider>
    );
    const view = render(tree(content));
    return { ...view, seen, update: (next: ReactNode) => view.rerender(tree(next)) };
  }

  it('hands a pane hidden by CSS in the owning view to a view that shows it', async () => {
    stubRects({
      root: [
        { x: 10, y: 0, w: 100, h: 100 },
        { x: 300, y: 0, w: 100, h: 100 },
      ],
    });
    const { seen, getByTestId } = show(
      <>
        <PublishFixture id={root} child={pane} place={place}>
          <div data-placement-box={pane} data-testid="first" />
        </PublishFixture>
        <PublishFixture id={root} child={pane} place={place}>
          <div data-placement-box={pane} data-testid="second" />
        </PublishFixture>
      </>,
    );
    await act(async () => {});
    expect(seen.source.rectOf(pane)?.x).toBe(305);
    await inFrame(() => {
      getByTestId('second').style.display = 'none';
    });
    expect(seen.source.rectOf(pane)?.x).toBe(15);
    await inFrame(() => {
      getByTestId('first').style.display = 'none';
      getByTestId('second').style.display = '';
    });
    expect(seen.source.rectOf(pane)?.x).toBe(305);
  });

  it('hands flow panes hidden by CSS in the owning view to a view that shows them', async () => {
    stubRects({});
    function FlowView({ x, name }: { x: number; name: string }) {
      const element = useRef<HTMLDivElement>(null);
      const owner = usePublishGeometry(root, element, {
        placements: new Map(),
        visible: { x: 0, y: 0, w: 0, h: 0 },
        mode: 'flow',
      });
      useFlowGeometry(root, element, true, undefined, false, owner);
      return (
        <div ref={element} data-node-container={root}>
          <div
            data-node={pane}
            data-testid={name}
            ref={(el) => {
              if (el) el.getBoundingClientRect = () => new DOMRect(x, 0, 30, 30);
            }}
          />
        </div>
      );
    }
    const { seen, getByTestId } = show(
      <>
        <FlowView x={10} name="first" />
        <FlowView x={300} name="second" />
      </>,
    );
    await act(async () => {});
    expect(seen.source.rectOf(pane)?.x).toBe(300);
    await inFrame(() => {
      getByTestId('second').style.display = 'none';
    });
    expect(seen.source.rectOf(pane)?.x).toBe(10);
  });

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'cancels an exclusion with a visible empty flow copy (nested=%s, empty first=%s)',
    async (nested, emptyFirst) => {
      function FlowView({ children }: { children: ReactNode }) {
        const element = useRef<HTMLDivElement>(null);
        const owner = usePublishGeometry(root, element, {
          placements: new Map(),
          visible: { x: 0, y: 0, w: 100, h: 100 },
          mode: 'flow',
        });
        useFlowGeometry(root, element, true, undefined, false, owner);
        return (
          <div ref={element} data-node-container-root="">
            <GeometryOwnership.Provider value={owner}>{children}</GeometryOwnership.Provider>
          </div>
        );
      }
      const copies = [
        <div key="empty" data-node={pane} data-testid="empty" />,
        <div key="hidden" data-node={pane} style={{ display: 'none' }} />,
      ];
      if (!emptyFirst) copies.reverse();
      const views = copies.map((copy) => <FlowView key={copy.key}>{copy}</FlowView>);
      const { seen, getByTestId } = show(nested ? <FlowView>{views}</FlowView> : views);
      await act(async () => {});
      expect(seen.source.rectOf(pane)).toBeNull();
      expect(seen.source.isPlaced?.(pane)).toBeUndefined();
      await inFrame(() => {
        getByTestId('empty').style.display = 'none';
      });
      expect(seen.source.isPlaced?.(pane)).toBe(false);
    },
  );

  it('keeps a view that only leaves panes out from displacing one that shows them', async () => {
    const drawing = <PublishFixture key="drawing" id={root} child={pane} place={place} />;
    const excluding = <PublishFixture key="excluding" id={root} child={pane} unplaced={[pane]} />;
    const { seen, update } = show([drawing]);
    await act(async () => update([drawing, excluding]));
    expect(seen.source.rectOf(pane)).not.toBeNull();
    expect(seen.source.isPlaced?.(pane)).toBe(true);
    await act(async () => update([excluding]));
    expect(seen.source.rectOf(pane)).toBeNull();
    expect(seen.source.isPlaced?.(pane)).toBe(false);
    await act(async () => update([excluding, drawing]));
    expect(seen.source.isPlaced?.(pane)).toBe(true);
  });

  it.each([true, false])(
    'publishes each pane that an equal-rank view draws (wide first: %s)',
    async (wideFirst) => {
      const other = asNodeId('root-b');
      const leaf = asNodeId('leaf');
      const wide = (
        <PublishFixture key="wide" id={root} child={pane} place={place}>
          <PublishFixture id={pane} child={leaf} place={place} />
        </PublishFixture>
      );
      const narrow = (
        <PublishFixture key="narrow" id={root} child={other} place={place} unplaced={[pane]} />
      );
      const { seen, update } = show(wideFirst ? [wide, narrow] : [narrow, wide], (store) => {
        store.ensureContainer(pane, 'strip', {});
        store.registerNode(createNode({ id: leaf, parentId: pane }));
        store.showNode(leaf);
      });
      await act(async () => {});
      expect(seen.source.rectOf(pane)).not.toBeNull();
      expect(seen.source.rectOf(other)).not.toBeNull();
      expect(seen.source.isPlaced?.(pane)).toBe(true);
      expect(seen.source.rectOf(leaf)).not.toBeNull();
      await act(async () => update([narrow]));
      expect(seen.source.rectOf(pane)).toBeNull();
      expect(seen.source.rectOf(leaf)).toBeNull();
      expect(seen.source.isPlaced?.(pane)).toBe(false);
    },
  );

  it('counts a pane drawn by a nested renderer as placed, whichever mounts last', async () => {
    const nested = (
      <PublishFixture id={root} child={pane} place={place}>
        <div data-placement-box={pane} data-testid="pane" />
      </PublishFixture>
    );
    const outer = (children: ReactNode) => (
      <PublishFixture id={root} child={pane} unplaced={[pane]}>
        {children}
      </PublishFixture>
    );
    const { seen, update, getByTestId } = show(outer(nested));
    await act(async () => {});
    expect(seen.source.isPlaced?.(pane)).toBe(true);
    await act(async () => seen.registry.refreshFlowGeometry());
    expect(seen.source.isPlaced?.(pane)).toBe(true);
    await inFrame(() => {
      getByTestId('pane').style.display = 'none';
    });
    expect(seen.source.isPlaced?.(pane)).toBe(false);
    await act(async () => update(outer(null)));
    expect(seen.source.isPlaced?.(pane)).toBe(false);
    await act(async () => update(outer(nested)));
    expect(seen.source.isPlaced?.(pane)).toBe(true);
  });
});
