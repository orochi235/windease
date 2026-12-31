import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type DragController,
  type DropIntent,
  gridStrategy,
  type LayoutStrategy,
  type Rect,
  Store,
  stripStrategy,
  type View,
} from '../index.js';
import { Container, type DropIntentContext, type OverlayRenderer } from './Container.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import {
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
} from './focus/useGeometrySource.js';
import type { Chrome } from './NodeRenderer.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const Z = asNodeId('z');

/** Horizontal strip `z` › panels `a`, `b`. `fill` because strip's own default
 *  sizes hintless children to zero, which would place both panes at 0×0. */
function makeStore(extra: Record<string, unknown> = {}): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true, ...extra } },
      id: Z,
    }),
  );
  s.showNode(Z);
  for (const c of ['a', 'b']) {
    const nid = asNodeId(c);
    s.registerNode(createNode({ kind: 'panel', focus: true, id: nid, parentId: Z }));
    s.showNode(nid);
  }
  return s;
}

function CaptureController({ into }: { into: (c: DragController) => void }) {
  into(useDragController());
  return null;
}

interface TreeProps {
  store: Store;
  chrome?: Chrome;
  capture: (c: DragController) => void;
  splitOnDrop?: boolean;
  stackOnDrop?: boolean;
  splitPreview?: 'none' | 'element' | 'layout';
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
}

function tree({
  store,
  chrome = () => null,
  capture,
  splitOnDrop,
  stackOnDrop,
  splitPreview,
  dropIntent,
}: TreeProps) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider
        strategies={{ strip: stripStrategy as never, grid: gridStrategy as never }}
      >
        <DragProvider>
          <CaptureController into={capture} />
          <Container
            parentId={Z}
            chrome={chrome}
            viewport={{ w: 200, h: 100 }}
            {...(splitOnDrop !== undefined ? { splitOnDrop } : {})}
            {...(stackOnDrop !== undefined ? { stackOnDrop } : {})}
            {...(splitPreview ? { splitPreview } : {})}
            {...(dropIntent ? { dropIntent } : {})}
          />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/**
 * jsdom lays nothing out, so `childRectsForContainer` would read a row of
 * zero-sized boxes and every cursor would land in the same band. Give the two
 * panes the 100×100 halves the strip would have produced.
 */
function stubRects(
  container: HTMLElement,
  rects: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 100, y: 0, z: 0, w: 100, h: 100 },
  },
): void {
  for (const el of Array.from(container.querySelectorAll('[data-node]'))) {
    const id = el.getAttribute('data-node');
    const r = id ? rects[id] : undefined;
    if (!r) continue;
    el.getBoundingClientRect = () =>
      ({
        left: r.x,
        top: r.y,
        right: r.x + r.w,
        bottom: r.y + r.h,
        width: r.w,
        height: r.h,
        x: r.x,
        y: r.y,
        toJSON: () => ({}),
      }) as DOMRect;
  }
  const box = container.querySelector('[data-node-container]');
  if (box) {
    box.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 100,
        width: 200,
        height: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  }
}

/**
 * Re-stub the panes at the geometry a `'layout'` split preview produces: `a`
 * leaves the row so the group takes the whole box, source in the top half.
 * jsdom lays nothing out, so the displacement the real DOM performs has to be
 * staged by hand.
 */
function stubPreviewedRects(container: HTMLElement): void {
  const rects: Record<string, Rect> = {
    a: { x: 0, y: 0, z: 0, w: 200, h: 50 },
    b: { x: 0, y: 50, z: 0, w: 200, h: 50 },
  };
  for (const el of Array.from(container.querySelectorAll('[data-node]'))) {
    const id = el.getAttribute('data-node');
    const r = id ? rects[id] : undefined;
    if (!r) continue;
    el.getBoundingClientRect = () =>
      ({
        left: r.x,
        top: r.y,
        right: r.x + r.w,
        bottom: r.y + r.h,
        width: r.w,
        height: r.h,
        x: r.x,
        y: r.y,
        toJSON: () => ({}),
      }) as DOMRect;
  }
}

/** Drag `a` and hover a point inside `b`, letting the drop target register. */
async function hover(
  c: DragController,
  container: HTMLElement,
  point: { x: number; y: number },
  source = asNodeId('a'),
  rects?: Record<string, Rect>,
): Promise<void> {
  stubRects(container, rects);
  c.tryBegin(source);
  await new Promise((r) => setTimeout(r, 20));
  stubRects(container, rects);
  c.updateHoverByPoint(point.x, point.y);
  await new Promise((r) => setTimeout(r, 20));
}

describe('<Container> drop intent', () => {
  it.each(['zooming', 'scrolling', 'animating'] as const)(
    'updates the strategy preview cursor after %s under a stationary drag',
    async (change) => {
      const store = makeStore();
      let controller!: DragController;
      const cursor = vi.fn();
      const strategy: LayoutStrategy = {
        name: 'cursor preview',
        layout(input) {
          if (input.preview) cursor(input.preview.cursor);
          return stripStrategy.layout({ ...input, state: undefined });
        },
      };
      const strategies = { strip: strategy };
      const renderView = (view: View) => (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={strategies}>
            <DragProvider>
              <CaptureController into={(value) => (controller = value)} />
              <div data-testid="ancestor">
                <Container
                  parentId={Z}
                  chrome={() => null}
                  viewport={{ w: 200, h: 100 }}
                  view={view}
                  dropIntent={() => ({ kind: 'insert', index: 1 })}
                />
              </div>
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>
      );
      const { container, rerender, getByTestId } = render(renderView({ x: 0, y: 0, scale: 1 }));
      stubRects(container);
      const box = container.querySelector<HTMLElement>('[data-node-container]')!;
      Object.defineProperties(box, { offsetWidth: { value: 200 }, offsetHeight: { value: 100 } });
      let scrollTop = 0;
      box.getBoundingClientRect = () => {
        // The box changes only when React commits the new transform.
        const scaled = box.style.transform.includes('scale(2)');
        return scaled ? new DOMRect(20, 10, 400, 200) : new DOMRect(0, -scrollTop, 200, 100);
      };
      await act(async () => {
        expect(controller.tryBegin(asNodeId('a'))).toBe(true);
        controller.updateHoverByPoint(120, 40);
        await new Promise((resolve) => setTimeout(resolve, 80));
      });
      expect(cursor).toHaveBeenLastCalledWith({ x: 120, y: 40 });

      if (change === 'zooming') {
        rerender(renderView({ x: 20, y: 10, scale: 2 }));
        expect(cursor).toHaveBeenLastCalledWith({ x: 50, y: 15 });
      } else {
        scrollTop = 30;
        await act(async () => {
          // A running transition moves the box and reports nothing.
          if (change === 'scrolling') getByTestId('ancestor').dispatchEvent(new Event('scroll'));
          await new Promise((resolve) => setTimeout(resolve, 80));
        });
        expect(cursor).toHaveBeenLastCalledWith({ x: 120, y: 70 });
      }
      expect(controller.state()?.cursor).toEqual({ x: 120, y: 40 });
    },
  );

  it('removes a hidden root’s children and unregisters its drop target', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(tree({ store, capture: (c) => (controller = c) }));
    await hover(controller, container, { x: 150, y: 25 });
    expect(controller.state()?.hover?.targetId).toBe(Z);
    await act(async () => store.hideNode(Z));
    expect(container.querySelector('[data-node="a"]')).toBeNull();
    expect(container.querySelector('[data-node="b"]')).toBeNull();
    await act(async () => {
      controller.updateHoverByPoint(151, 25);
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(controller.state()?.hover?.targetId).toBeUndefined();
    await act(async () => store.showNode(Z));
    expect(container.querySelector('[data-node="a"]')).not.toBeNull();
  });

  it('keeps a flow stack’s pane hover in that container', async () => {
    const store = new Store();
    const outer = asNodeId('outer');
    const source = asNodeId('source');
    store.registerNode(createNode({ id: outer, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: Z,
        parentId: outer,
        container: { strategyId: 'stack', config: {} },
        hints: { render: 'flow' },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: outer }));
    store.registerNode(createNode({ id: asNodeId('a'), parentId: Z }));
    for (const id of [outer, Z, source, asNodeId('a')]) store.showNode(id);

    let controller!: DragController;
    const { container } = render(tree({ store, capture: (c) => (controller = c) }));
    container.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
    const off = controller.registerDropTarget(outer, container, {
      splits: true,
      getDropIntent: () => ({ kind: 'split', ontoId: Z, axis: 'y', edge: 'start' }),
    });
    await hover(controller, container, { x: 40, y: 5 }, source);
    expect(controller.state()?.hover?.targetId).toBe(Z);
    off();
  });

  it('tracks the flow split shade while CSS repositions its pane', async () => {
    const store = makeStore();
    store.setHints(Z, { render: 'flow' });
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        capture: (c) => (controller = c),
        splitPreview: 'element',
        splitOnDrop: true,
      }),
    );
    await hover(controller, container, { x: 150, y: 5 });
    const shade = () => container.querySelector<HTMLElement>('.windease-split-preview')?.style;
    await waitFor(() => expect(shade()?.left).toBe('100px'));
    stubRects(container, { b: { x: 120, y: 2, w: 80, h: 80, z: 0 } });
    await waitFor(() =>
      expect(shade()).toMatchObject({ left: '120px', top: '2px', height: '40px' }),
    );
  });

  it("puts the flow split shade right above its pane, on the pane's own layer", async () => {
    const store = makeStore();
    store.setHints(Z, { render: 'flow' });
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        capture: (c) => (controller = c),
        splitPreview: 'element',
        splitOnDrop: true,
      }),
    );
    const pane = (id: string) => container.querySelector<HTMLElement>(`[data-node="${id}"]`)!;
    pane('a').style.zIndex = '2';
    await hover(controller, container, { x: 50, y: 5 }, asNodeId('b'));
    const shade = () => container.querySelector<HTMLElement>('.windease-split-preview');
    await waitFor(() => expect(shade()?.style.zIndex).toBe('2'));
    expect(shade()?.previousElementSibling).toBe(pane('a'));
    expect(shade()?.nextElementSibling).toBe(pane('b'));
  });

  it('uses the seam in the second CSS row under the pointer', async () => {
    const store = makeStore({ axis: undefined });
    store.setHints(Z, { render: 'flow' });
    const outside = asNodeId('outside');
    const source = asNodeId('p');
    store.registerNode(
      createNode({ id: outside, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: source, parentId: outside, kind: 'panel' }));
    for (const id of ['c', 'd'].map(asNodeId)) {
      store.registerNode(createNode({ id, parentId: Z, kind: 'panel' }));
      store.showNode(id);
    }

    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        capture: (c) => {
          controller = c;
        },
      }),
    );
    const tile = { w: 100, h: 50, z: 0 };
    await hover(controller, container, { x: 110, y: 75 }, source, {
      a: { ...tile, x: 0, y: 0 },
      b: { ...tile, x: 100, y: 0 },
      c: { ...tile, x: 0, y: 50 },
      d: { ...tile, x: 100, y: 50 },
    });
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 3 });
  });

  it('infers the horizontal axis from both measured children before omitting the source', async () => {
    const store = makeStore({ axis: undefined });
    store.setHints(Z, { render: 'flow' });
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        capture: (c) => {
          controller = c;
        },
      }),
    );
    await hover(controller, container, { x: 190, y: 20 });
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  });

  it('reads config.drop when the props are unset', async () => {
    let controller!: DragController;
    const { container } = render(
      tree({ store: makeStore({ drop: { split: true } }), capture: (c) => (controller = c) }),
    );
    await hover(controller, container, { x: 150, y: 5 });
    expect(controller.state()?.hover?.intent?.kind).toBe('split');
  });

  it('stacks from config.drop.stack', async () => {
    let controller!: DragController;
    const { container } = render(
      tree({ store: makeStore({ drop: { stack: true } }), capture: (c) => (controller = c) }),
    );
    await hover(controller, container, { x: 150, y: 50 });
    expect(controller.state()?.hover?.intent?.kind).toBe('stack');
  });

  it('lets an explicit splitOnDrop={false} win over config.drop.split', async () => {
    let controller!: DragController;
    const { container } = render(
      tree({
        store: makeStore({ drop: { split: true } }),
        splitOnDrop: false,
        capture: (c) => (controller = c),
      }),
    );
    await hover(controller, container, { x: 150, y: 5 });
    expect(controller.state()?.hover?.intent?.kind).toBe('insert');
  });

  it('resolves a split in a cross-axis band when splitOnDrop is set', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    // y=5 is the top band of `b`, whose rect is x 100..200.
    await hover(controller, container, { x: 150, y: 5 });

    expect(controller.state()?.hover?.intent).toMatchObject({
      kind: 'split',
      ontoId: 'b',
      edge: 'start',
      axis: 'y',
    });
  });

  it('resolves an insert in the same band when splitOnDrop is not set', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'insert' });
  });

  it('uses a dropIntent prop instead of the built-in resolver', async () => {
    const store = makeStore();
    let controller!: DragController;
    const calls: DropIntentContext[] = [];
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        dropIntent: (ctx) => {
          calls.push(ctx);
          return { kind: 'insert', index: 0 };
        },
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    expect(calls.length).toBeGreaterThan(0);
    const last = calls.at(-1) as DropIntentContext;
    expect(last.axis).toBe('x');
    expect(last.sourceId).toBe(asNodeId('a'));
    // The dragged node is filtered out before the resolver sees the row.
    expect(last.rects.map((r) => r.id)).toEqual(['b']);
    // The built-in would have said `split` here; the prop's answer wins.
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  });

  it('keeps a child without matching chrome out of preview hit rectangles', async () => {
    const store = makeStore();
    const unrendered = asNodeId('empty');
    store.registerNode(createNode({ id: unrendered, kind: 'missing-chrome', parentId: Z }));
    store.showNode(unrendered);
    let controller!: DragController;
    const seen: string[][] = [];
    const { container } = render(
      tree({
        store,
        chrome: { panel: ({ node }) => <div>{node.id}</div> },
        stackOnDrop: true,
        capture: (c) => (controller = c),
        dropIntent: ({ rects }) => {
          seen.push(rects.map(({ id }) => id));
          return { kind: 'insert', index: 2 };
        },
      }),
    );
    expect(container.querySelector('[data-node="empty"]')).toBeNull();
    await act(async () => hover(controller, container, { x: 150, y: 25 }));
    await waitFor(() => expect(container.querySelector('[data-preview="true"]')).not.toBeNull());
    await act(async () => {
      controller.updateHoverByPoint(155, 25);
      await new Promise((resolve) => setTimeout(resolve, 25));
    });

    expect(seen.length).toBeGreaterThan(1);
    expect(seen.at(-1)).toEqual(['b']);
    act(() => controller.cancel());
  });

  it('keeps a raised pane above its sibling in displaced preview hit rectangles', async () => {
    const store = makeStore({ raise: 'click' });
    const outside = asNodeId('outside');
    const source = asNodeId('incoming');
    store.registerNode(
      createNode({
        id: outside,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: outside }));
    store.showNode(source);
    let controller!: DragController;
    const depths: Record<string, number>[] = [];
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => (controller = c),
        dropIntent: ({ rects }) => {
          depths.push(Object.fromEntries(rects.map(({ id, rect }) => [id, rect.z])));
          return { kind: 'insert', index: 0 };
        },
      }),
    );
    fireEvent.click(container.querySelector('[data-node="a"]')!);
    await act(async () => hover(controller, container, { x: 30, y: 25 }, source));
    await waitFor(() => expect(container.querySelector('[data-preview="true"]')).not.toBeNull());
    await act(async () => {
      controller.updateHoverByPoint(33, 25);
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(depths.length).toBeGreaterThan(1);
    expect(depths.at(-1)!.a).toBeGreaterThan(depths.at(-1)!.b!);
    act(() => controller.cancel());
  });

  it("converts a seam among a dropIntent's rects to one among visible children", async () => {
    const store = makeStore();
    const c = asNodeId('c');
    store.registerNode(createNode({ kind: 'panel', focus: true, id: c, parentId: Z }));
    store.showNode(c);
    let controller!: DragController;
    const seams: number[][] = [];
    const { container } = render(
      tree({
        store,
        dropIntent: (ctx) => {
          seams.push([ctx.visibleIndex(0), ctx.visibleIndex(1)]);
          return { kind: 'insert', index: ctx.visibleIndex(0) };
        },
        capture: (cc) => {
          controller = cc;
        },
      }),
    );
    // Stands in for a strategy that withholds `b`, as a paged one does: only
    // `c` is drawn beside the source, while `b` stays visible.
    container.querySelector('[data-node="b"]')?.remove();

    await hover(controller, container, { x: 150, y: 5 }, asNodeId('a'), {
      a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
      c: { x: 100, y: 0, z: 0, w: 100, h: 100 },
    });

    // Before `c` is after `b`; after `c` is the end.
    expect(seams.at(-1)).toEqual([1, 2]);
    expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  });
});

describe('<Container splitPreview>', () => {
  const preview = (container: HTMLElement) =>
    container.querySelector('.windease-split-preview') as HTMLElement | null;
  const paneStyle = (container: HTMLElement, id: string) => {
    const el = container.querySelector(`[data-node="${id}"]`) as HTMLElement | null;
    return el
      ? { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height }
      : null;
  };

  it("draws over the near half of the un-shrunk pane under 'element'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        splitPreview: 'element',
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    const el = preview(container);
    expect(el).not.toBeNull();
    // `b` is placed at x 100..200 across the full 100 height; a 'y' split takes
    // the top half of it.
    expect(el?.style.left).toBe('100px');
    expect(el?.style.width).toBe('100px');
    expect(el?.style.top).toBe('0px');
    expect(el?.style.height).toBe('50px');
  });

  it("draws over the far half for an end-edge intent under 'element'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        splitPreview: 'element',
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 95 });

    expect(preview(container)?.style.top).toBe('50px');
    expect(preview(container)?.style.height).toBe('50px');
  });

  it("leaves the onto-pane at full size under 'element'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        splitPreview: 'element',
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    expect(paneStyle(container, 'b')).toMatchObject({ top: '0px', height: '100px' });
  });

  it("shrinks the onto-pane to its post-drop half under 'layout'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    // `a` moves into the new group, so the group inherits `b`'s slot — which,
    // with `a` gone from the parent, is the whole 200x100 container. `b` takes
    // the bottom half of it because the drop lands on the start edge.
    expect(paneStyle(container, 'b')).toEqual({
      left: '0px',
      top: '50px',
      width: '200px',
      height: '50px',
    });
  });

  it("puts the dragged node in the other half under 'layout'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    expect(paneStyle(container, 'a')).toEqual({
      left: '0px',
      top: '0px',
      width: '200px',
      height: '50px',
    });
    // The drawn element covers that half rather than half the onto-pane.
    expect(preview(container)).toMatchObject({
      style: { left: '0px', top: '0px', width: '200px', height: '50px' },
    });
  });

  it("paints the shade at the incoming pane's depth under 'layout'", async () => {
    const store = makeStore({ raise: 'click' });
    const c = asNodeId('c');
    store.registerNode(createNode({ kind: 'panel', id: c, parentId: Z }));
    store.showNode(c);
    let controller!: DragController;
    const { container } = render(
      tree({ store, splitOnDrop: true, capture: (captured) => (controller = captured) }),
    );

    await hover(controller, container, { x: 50, y: 5 }, c);

    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split', ontoId: 'a' });
    const source = container.querySelector<HTMLElement>('[data-node="c"]')!;
    expect(preview(container)?.previousElementSibling).toBe(source);
    expect(source.style.zIndex).toBe('2');
    expect(preview(container)?.style.zIndex).toBe('2');
  });

  it("swaps which half each pane takes on an end-edge intent under 'layout'", async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 95 });

    expect(paneStyle(container, 'b')).toMatchObject({ top: '0px', height: '50px' });
    expect(paneStyle(container, 'a')).toMatchObject({ top: '50px', height: '50px' });
  });

  it('holds the split once the preview has moved the pane out from under the cursor', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split', ontoId: 'b' });

    // The pane the cursor is over has shrunk to the bottom half, so a hit-test
    // against the live DOM now lands in the source's half and reads the drop
    // as an insert. The intent has to resolve against the un-displaced row.
    stubPreviewedRects(container);
    controller.updateHoverByPoint(150, 5);
    await new Promise((r) => setTimeout(r, 20));

    expect(controller.state()?.hover?.intent).toMatchObject({
      kind: 'split',
      ontoId: 'b',
      edge: 'start',
    });
  });

  it.each(['element', 'layout'] as const)(
    "hits and shades a pane only the overlay draws under '%s'",
    async (splitPreview) => {
      const store = makeStore();
      let controller!: DragController;
      const overlay: OverlayRenderer = ({ placements }) =>
        [...placements].map(([id, { x, y, w, h }]) => (
          <div
            key={id}
            data-node={id}
            style={{ position: 'absolute', left: x, top: y, width: w, height: h, zIndex: 5 }}
          />
        ));
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <DragProvider>
              <CaptureController into={(c) => (controller = c)} />
              <Container
                parentId={Z}
                viewport={{ w: 200, h: 100 }}
                overlay={overlay}
                splitOnDrop
                splitPreview={splitPreview}
              />
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );

      await hover(controller, container, { x: 150, y: 5 });

      expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split', ontoId: 'b' });
      const el = preview(container);
      expect([el?.style.left, el?.style.top, el?.style.height]).toEqual(
        splitPreview === 'element' ? ['100px', '0px', '50px'] : ['0px', '0px', '50px'],
      );
      // Over the overlay's panes, which are later in the document than the library's own.
      expect(el?.nextElementSibling).toBeNull();
      expect(el?.style.zIndex).toBe('5');
    },
  );

  it('keeps the base slot of an overlay pane displaced past grid capacity', async () => {
    const store = new Store();
    const outside = asNodeId('outside');
    const source = asNodeId('source');
    for (const [id, config] of [
      [Z, { cols: 2, maxItems: 2 }],
      [outside, {}],
    ] as const) {
      store.registerNode(createNode({ id, container: { strategyId: 'grid', config } }));
      store.showNode(id);
    }
    for (const [id, parentId] of [
      [asNodeId('a'), Z],
      [asNodeId('b'), Z],
      [source, outside],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }

    let controller!: DragController;
    const seen: string[][] = [];
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ grid: gridStrategy as never }}>
          <DragProvider>
            <CaptureController into={(c) => (controller = c)} />
            <Container
              parentId={Z}
              viewport={{ w: 200, h: 100 }}
              overlay={({ placements }) =>
                [...placements.keys()].map((id) => <div key={id} data-node={id} />)
              }
              acceptPolicy={() => true}
              dropIntent={({ rects }) => {
                seen.push(rects.map(({ id }) => id));
                return { kind: 'insert', index: 0 };
              }}
            />
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    await hover(controller, container, { x: 150, y: 5 }, source);
    expect(container.querySelector('[data-node="b"]')).toBeNull();
    await act(async () => controller.updateHoverByPoint(150, 6));
    expect(seen.at(-1)).toContain('b');
  });

  it('shades a boxless flow overlay over its contents without remounting the overlay', async () => {
    const store = makeStore();
    store.setHints(Z, { render: 'flow' });
    const createRange = document.createRange.bind(document);
    const range = vi.spyOn(document, 'createRange').mockImplementation(() => {
      const measured = createRange();
      measured.getBoundingClientRect = () => new DOMRect(100, 0, 100, 100);
      return measured;
    });
    let controller!: DragController;
    try {
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <DragProvider>
              <CaptureController into={(c) => (controller = c)} />
              <Container
                parentId={Z}
                viewport={{ w: 200, h: 100 }}
                style={{ display: 'flex' }}
                overlay={
                  <>
                    <div data-node="a" />
                    <div data-node="b" style={{ display: 'contents' }}>
                      <div>Card B</div>
                    </div>
                  </>
                }
                splitOnDrop
              />
            </DragProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      const pane = container.querySelector('[data-node="b"]');
      await hover(controller, container, { x: 150, y: 5 });
      expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split', ontoId: 'b' });
      await waitFor(() => expect(preview(container)?.style.height).toBe('50px'));
      expect(preview(container)?.previousElementSibling).toBe(pane);
      expect(container.querySelector('[data-node="b"]')).toBe(pane);
    } finally {
      range.mockRestore();
    }
  });

  it('only publishes and targets the panes an overlay marks', async () => {
    const store = makeStore();
    const source = asNodeId('source');
    store.registerNode(createNode({ id: source, parentId: Z, focus: true }));
    store.showNode(source);
    let controller!: DragController;
    let geometry!: GeometryRegistry;
    function CaptureGeometry() {
      const registry = useGeometryRegistry();
      if (registry) geometry = registry;
      return null;
    }
    let mark!: (marked: boolean) => void;
    function OverlayPane() {
      const [marked, setMarked] = useState(true);
      mark = setMarked;
      return (
        <button type="button" data-node={marked ? 'b' : undefined}>
          B
        </button>
      );
    }
    const overlay: OverlayRenderer = ({ placements }) =>
      placements.has(asNodeId('b')) ? <OverlayPane /> : null;
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <GeometryProvider>
            <CaptureGeometry />
            <DragProvider>
              <CaptureController into={(c) => (controller = c)} />
              <Container parentId={Z} viewport={{ w: 200, h: 100 }} overlay={overlay} splitOnDrop />
            </DragProvider>
          </GeometryProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    stubRects(container);
    await act(async () => geometry.refreshFlowGeometry());
    expect(geometry.rects.has('b')).toBe(true);
    expect(geometry.rects.has('a')).toBe(false);
    await act(async () => mark(false));
    await waitFor(() => expect(geometry.rects.has('b')).toBe(false));
    await act(async () => mark(true));
    await waitFor(() => expect(geometry.rects.has('b')).toBe(true));
    await hover(controller, container, { x: 100, y: 5 }, source, {
      b: { x: 200 / 3, y: 0, w: 200 / 3, h: 100, z: 0 },
    });
    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split', ontoId: 'b' });
    stubPreviewedRects(container);
    await act(async () => controller.updateHoverByPoint(50, 5));
    await waitFor(() =>
      expect(controller.state()?.hover?.intent).not.toMatchObject({ kind: 'split', ontoId: 'a' }),
    );
  });

  it('draws nothing when splitPreview is none', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        splitPreview: 'none',
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 5 });

    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'split' });
    expect(preview(container)).toBeNull();
  });

  it.each(['layout', 'none'] as const)(
    'draws a split in a nested %s container as the resolving container asks',
    async (nestedPreview) => {
      const store = makeStore();
      const inner = asNodeId('b');
      const pane = asNodeId('nested');
      store.ensureContainer(inner, 'strip', { fill: true });
      store.registerNode(createNode({ id: pane, parentId: inner }));
      store.showNode(pane);
      let controller!: DragController;
      const capture = (c: DragController) => {
        controller = c;
      };
      const chrome: Chrome = ({ node }) =>
        node.id === inner ? (
          <Container
            parentId={inner}
            viewport={{ w: 100, h: 100 }}
            chrome={() => null}
            splitPreview={nestedPreview}
          />
        ) : null;
      const dropIntent = (): DropIntent => ({
        kind: 'split',
        ontoId: pane,
        axis: 'y',
        edge: 'start',
      });
      const view = (splitPreview: 'layout' | 'element' | 'none') =>
        tree({ store, chrome, capture, dropIntent, splitPreview });
      const { container, rerender } = render(view('none'));

      await hover(controller, container, { x: 150, y: 5 });
      expect(controller.state()?.hover).toMatchObject({
        targetId: Z,
        accepted: true,
        intent: { kind: 'split', ontoId: pane },
      });
      expect(preview(container)).toBeNull();
      expect(paneStyle(container, pane)).toMatchObject({ height: '100px' });

      rerender(view('layout'));
      await waitFor(() => expect(preview(container)).not.toBeNull());
      expect(paneStyle(container, pane)).toMatchObject({ height: '50px' });
      rerender(view('element'));
      await waitFor(() => expect(paneStyle(container, pane)).toMatchObject({ height: '100px' }));
      expect(preview(container)).not.toBeNull();
      rerender(view('none'));
      await waitFor(() => expect(preview(container)).toBeNull());
      expect(paneStyle(container, pane)).toMatchObject({ height: '100px' });
    },
  );

  it('draws nothing for an insert hover', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    // Centre of `b`: no stacking, so the centre falls through to an insert.
    await hover(controller, container, { x: 150, y: 50 });

    expect(preview(container)).toBeNull();
  });

  // The discriminating case for the intent-kind check. An insert carries no
  // `ontoId`, so it draws nothing whether or not the kind is tested; a stack
  // carries one, and without the check would draw a split preview over it.
  it('draws nothing for a stack hover, which also names an onto-child', async () => {
    const store = makeStore();
    let controller!: DragController;
    const { container } = render(
      tree({
        store,
        splitOnDrop: true,
        stackOnDrop: true,
        capture: (c) => {
          controller = c;
        },
      }),
    );

    await hover(controller, container, { x: 150, y: 50 });

    expect(controller.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: 'b' });
    expect(preview(container)).toBeNull();
  });
});

it('refuses a non-fitting strict cell drop on an existing grid child', async () => {
  const store = makeStore();
  const source = asNodeId('a');
  const cell = { col: 0, row: 0 };
  store.unregisterNode(asNodeId('b'));
  store.setStrategy(Z, 'grid');
  store.updateContainerConfig(Z, { cols: 2, rows: 1, drop: { cell: true, fit: 'refuse' } });
  store.patchPlacement(source, { cell, span: { cols: 2, rows: 1 } });
  let controller!: DragController;
  const rendered = render(
    tree({
      store,
      capture: (c) => {
        controller = c;
      },
    }),
  );
  stubRects(rendered.container, { a: { x: 0, y: 0, z: 0, w: 200, h: 100 } });

  act(() => {
    controller.tryBegin(source);
    controller.updateHoverByPoint(175, 50);
  });
  await waitFor(() => expect(controller.state()?.hover).toMatchObject({ accepted: false }));
  act(() => controller.drop());
  expect(store.getPlacement(source).cell).toEqual(cell);
});

it('hands a custom dropIntent the cell a strict grid finds, or none over an occupant', async () => {
  const store = makeStore();
  store.setStrategy(Z, 'grid');
  store.updateContainerConfig(Z, { cols: 2, rows: 1, drop: { cell: true, fit: 'refuse' } });
  store.patchPlacement(asNodeId('a'), { cell: { col: 0, row: 0 } });
  store.patchPlacement(asNodeId('b'), { cell: { col: 1, row: 0 } });
  const seen: { x: number; cell: DropIntentContext['cell'] }[] = [];
  const cellAt = (x: number) => [...seen].reverse().find((call) => call.x === x)?.cell;
  let controller!: DragController;
  const rendered = render(
    tree({
      store,
      dropIntent: ({ cell, point }) => {
        seen.push({ x: point.x, cell });
        return { kind: 'insert', index: 0 };
      },
      capture: (c) => {
        controller = c;
      },
    }),
  );
  stubRects(rendered.container);

  act(() => {
    controller.tryBegin(asNodeId('a'));
    controller.updateHoverByPoint(50, 50);
  });
  await waitFor(() => expect(cellAt(50)).toEqual({ col: 0, row: 0 }));
  act(() => controller.updateHoverByPoint(150, 50));
  // Over b the built-in would refuse; the callback decides instead.
  await waitFor(() => expect(seen.some(({ x }) => x === 150)).toBe(true));
  expect(cellAt(150)).toBeUndefined();
  expect(controller.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  act(() => controller.cancel());
});
