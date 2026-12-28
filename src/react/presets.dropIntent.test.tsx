import { act, cleanup, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { childRectsForContainer } from '../dnd/insertionIndex.js';
import {
  asNodeId,
  createNode,
  type DragController,
  type Rect,
  Store,
  stripStrategy,
} from '../index.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { Panel, Provider, StrategyRegistryProvider, Zone } from './index.js';

const STRATEGIES = { strip: stripStrategy as never };

afterEach(cleanup);

describe('preset DOM contract', () => {
  it('does not harvest panes from another store using the same parent ID', () => {
    const makeTree = (store: Store, name: string) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone id={asNodeId('workspace')} strategyId="strip" viewport={{ w: 200, h: 100 }}>
            <Panel id={asNodeId(name)} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const { container } = render(makeTree(new Store(), 'outer'));
    const mount = document.createElement('div');
    container.querySelector('[data-node="outer"]')!.append(mount);
    render(makeTree(new Store(), 'nested'), { container: mount });
    const outer = container.querySelector('[data-node="workspace"]')!;
    expect(childRectsForContainer(outer).map((row) => row.id)).toEqual(['outer']);
  });

  it('harvests a zone’s own panes, not its grandchildren', () => {
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('outer')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 200, h: 100 }}
          >
            <Panel id={asNodeId('a')} />
            <Zone id={asNodeId('inner')} strategyId="strip" config={{ axis: 'y', fill: true }}>
              <Panel id={asNodeId('deep')} />
            </Zone>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const outer = container.querySelector('[data-node="outer"]') as HTMLElement;
    expect(childRectsForContainer(outer).map((r) => r.id)).toEqual(['a', 'inner']);
  });
});

function CaptureController({ into }: { into: (c: DragController) => void }) {
  into(useDragController());
  return null;
}

/** jsdom lays nothing out, so every pane would report a zero box and every
 *  cursor would land in the same band. Give `a` and `b` the 100×100 halves the
 *  strip would have produced, and `z` the box that contains them — a target
 *  whose own rect is empty is never hovered. */
function stubRects(container: HTMLElement, overrides?: Record<string, Rect>): void {
  const rects: Record<string, Rect> = {
    z: { x: 0, y: 0, z: 0, w: 200, h: 100 },
    a: { x: 0, y: 0, z: 0, w: 100, h: 100 },
    b: { x: 100, y: 0, z: 0, w: 100, h: 100 },
    ...overrides,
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

function presetTree(
  store: Store,
  capture: (c: DragController) => void,
  extra: { stackOnDrop?: boolean; splitOnDrop?: boolean },
  drop?: { stack?: boolean; split?: boolean },
) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <CaptureController into={capture} />
          <Zone
            id={asNodeId('z')}
            strategyId="strip"
            config={{ axis: 'x', fill: true, ...(drop ? { drop } : {}) }}
            viewport={{ w: 200, h: 100 }}
            acceptsDrops
            {...extra}
          >
            <Panel id={asNodeId('a')} />
            <Panel id={asNodeId('b')} />
          </Zone>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

/** Drag `a`, then hover a point. Rects are stubbed on both sides of the begin:
 *  the drag re-renders, and a fresh element carries jsdom's zero box again. */
async function hoverAt(
  c: DragController,
  container: HTMLElement,
  point: { x: number; y: number },
  bounds?: Record<string, Rect>,
): Promise<void> {
  stubRects(container, bounds);
  c.tryBegin(asNodeId('a'));
  await new Promise((r) => setTimeout(r, 20));
  stubRects(container, bounds);
  c.updateHoverByPoint(point.x, point.y);
  // The sample is frame-scheduled, so the hover is not resolved on return.
  await new Promise((r) => setTimeout(r, 20));
}

describe('preset DOM contract, imperative children', () => {
  it('harvests a child the zone rendered imperatively', async () => {
    const store = new Store();
    const zoneId = asNodeId('shelf');
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={zoneId}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 200, h: 100 }}
            renderImperative={(node) => <div className={`imp-${node.id}`} />}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    // The zone is JSX-owned, its child is not — the provenance a drop that
    // restructures the tree forces, since a preset cannot adopt a node the
    // store made.
    await act(async () => {
      const impId = asNodeId('imp');
      store.registerNode(createNode({ id: impId, kind: 'panel', focus: true, parentId: zoneId }));
      store.showNode(impId);
    });
    const shelf = container.querySelector('[data-node="shelf"]') as HTMLElement;
    expect(childRectsForContainer(shelf).map((r) => r.id)).toEqual(['imp']);
  });
});

describe('a preset resolves a drop intent', () => {
  it('passes an explicit axis for a flow-only Zone even when its panes line up vertically', async () => {
    let c!: DragController;
    let dropAxis: 'x' | 'y' | undefined;
    const { container } = render(
      <Provider store={new Store()}>
        <DragProvider>
          <CaptureController into={(ctl) => (c = ctl)} />
          <Zone
            id={asNodeId('z')}
            hints={{ render: 'flow' }}
            config={{ axis: 'x' }}
            style={{ display: 'block' }}
            acceptsDrops
            dropIntent={({ axis }) => {
              dropAxis = axis;
              return { kind: 'insert', index: 0 };
            }}
          >
            <Panel id={asNodeId('a')} />
            <Panel id={asNodeId('b')} />
            <Panel id={asNodeId('c')} />
          </Zone>
        </DragProvider>
      </Provider>,
    );
    await hoverAt(
      c,
      container,
      { x: 30, y: 110 },
      {
        z: { x: 0, y: 0, z: 0, w: 100, h: 300 },
        b: { x: 0, y: 100, z: 0, w: 100, h: 100 },
        c: { x: 0, y: 200, z: 0, w: 100, h: 100 },
      },
    );
    expect(dropAxis).toBe('x');
  });

  it('hits the fitted frame that paints above its overlapping peer', async () => {
    const store = new Store();
    let c!: DragController;
    const { container } = render(
      <Provider store={store}>
        <DragProvider>
          <CaptureController into={(ctl) => (c = ctl)} />
          <Zone
            id={asNodeId('z')}
            hints={{ render: 'flow' }}
            config={{ raise: 'click' }}
            style={{ display: 'flex' }}
            acceptsDrops
            stackOnDrop
          >
            <Panel id={asNodeId('a')} />
            {['b', 'c'].map((id) => (
              <Zone
                key={id}
                id={asNodeId(id)}
                hints={{ render: 'flow' }}
                viewport={{ w: 100, h: 100 }}
                fit="contain"
              />
            ))}
          </Zone>
        </DragProvider>
      </Provider>,
    );
    await act(async () => store.raise(asNodeId('b')));
    const frame = (id: string) =>
      container.querySelector<HTMLElement>(`[data-view-frame="${id}"]`)!;
    expect(Number(frame('b').style.zIndex)).toBeGreaterThan(Number(frame('c').style.zIndex));
    await hoverAt(
      c,
      container,
      { x: 150, y: 50 },
      {
        c: { x: 100, y: 0, z: 0, w: 100, h: 100 },
      },
    );
    expect(c.state()?.hover?.intent).toMatchObject({ kind: 'stack', ontoId: 'b' });
  });

  it('uses the CSS flow axis when a dormant strip has the opposite axis', async () => {
    let c!: DragController;
    const { container } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <DragProvider>
            <CaptureController into={(ctl) => (c = ctl)} />
            <Zone
              id={asNodeId('z')}
              strategyId="strip"
              config={{ axis: 'y', fill: true }}
              hints={{ render: 'flow' }}
              style={{ display: 'flex', flexDirection: 'row' }}
              acceptsDrops
            >
              <Panel id={asNodeId('a')} />
              <Panel id={asNodeId('b')} />
            </Zone>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );

    await hoverAt(c, container, { x: 120, y: 25 });
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
    c.updateHoverByPoint(180, 25);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
  });

  it('reports the insertion index the cursor is nearest', async () => {
    const store = new Store();
    let c!: DragController;
    const { container } = render(
      presetTree(
        store,
        (ctl) => {
          c = ctl;
        },
        {},
      ),
    );
    // `a` is in flight, so `b` is the only rect left: a cursor left of its
    // midpoint inserts before it rather than appending after it.
    await hoverAt(c, container, { x: 120, y: 50 });
    expect(c.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  });

  it('stacks on a centre drop when stackOnDrop is on', async () => {
    const store = new Store();
    let c!: DragController;
    const { container } = render(
      presetTree(
        store,
        (ctl) => {
          c = ctl;
        },
        { stackOnDrop: true },
      ),
    );
    await hoverAt(c, container, { x: 150, y: 50 });
    expect(c.state()?.hover?.intent?.kind).toBe('stack');
  });

  it('splits on a cross-axis edge drop when splitOnDrop is on', async () => {
    const store = new Store();
    let c!: DragController;
    const { container } = render(
      presetTree(
        store,
        (ctl) => {
          c = ctl;
        },
        { splitOnDrop: true },
      ),
    );
    // The top edge of `b` is the cross axis of a horizontal strip.
    await hoverAt(c, container, { x: 150, y: 4 });
    expect(c.state()?.hover?.intent?.kind).toBe('split');
  });

  it('stacks on a centre drop when config.drop.stack is on', async () => {
    let c!: DragController;
    const { container } = render(presetTree(new Store(), (ctl) => (c = ctl), {}, { stack: true }));
    await hoverAt(c, container, { x: 150, y: 50 });
    expect(c.state()?.hover?.intent?.kind).toBe('stack');
  });

  it('splits on a cross-axis edge drop when config.drop.split is on', async () => {
    let c!: DragController;
    const { container } = render(presetTree(new Store(), (ctl) => (c = ctl), {}, { split: true }));
    await hoverAt(c, container, { x: 150, y: 4 });
    expect(c.state()?.hover?.intent?.kind).toBe('split');
  });

  it('lets an explicit stackOnDrop={false} win over config.drop.stack', async () => {
    let c!: DragController;
    const { container } = render(
      presetTree(new Store(), (ctl) => (c = ctl), { stackOnDrop: false }, { stack: true }),
    );
    await hoverAt(c, container, { x: 150, y: 50 });
    expect(c.state()?.hover?.intent?.kind).toBe('insert');
  });

  it('offers no drop onto the slot of a pane portaled out, while a preview displaces the rest', async () => {
    const store = new Store();
    let c!: DragController;
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <DragProvider>
            <CaptureController into={(ctl) => (c = ctl)} />
            <Zone
              id={asNodeId('z')}
              strategyId="strip"
              config={{ axis: 'x', fill: true }}
              viewport={{ w: 300, h: 100 }}
              acceptsDrops
              stackOnDrop
            >
              <Panel id={asNodeId('a')} />
              {createPortal(<Panel id={asNodeId('b')} />, document.body)}
              <Panel id={asNodeId('c')} />
            </Zone>
          </DragProvider>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const bounds = {
      z: { x: 0, y: 0, z: 0, w: 300, h: 100 },
      c: { x: 200, y: 0, z: 0, w: 100, h: 100 },
    };
    await hoverAt(c, container, { x: 298, y: 50 }, bounds);
    expect(container.querySelector('[data-node="z"]')?.getAttribute('data-preview')).toBe('true');
    await act(async () => {
      c.updateHoverByPoint(150, 50);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(c.state()?.hover?.intent?.kind).toBe('insert');
  });
});
