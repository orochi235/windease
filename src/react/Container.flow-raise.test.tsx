import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type DragController,
  deserialize,
  type NodeId,
  Store,
  serialize,
  stripStrategy,
} from '../index.js';
import { Container } from './Container.js';
import { DragProvider, useDragController } from './dnd/DragProvider.js';
import { GeometryProvider } from './focus/useGeometrySource.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');
const PANE_W = 100;

/** Flow zone `z` laid out as a row of `ids`, with `raise` and `reorder` set. */
function makeStore(raise: 'click' | 'focus', ids: readonly string[] = ['a', 'b', 'c']): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId: 'strip', config: { axis: 'x', reorder: true, raise } },
      hints: { render: 'flow' },
    }),
  );
  s.showNode(Z);
  for (const c of ids) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: asNodeId(c), parentId: Z }));
    s.showNode(asNodeId(c));
  }
  return s;
}

function mount(store: Store) {
  let controller!: DragController;
  function Capture() {
    controller = useDragController();
    return null;
  }
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <DragProvider dragOverlay={null}>
            <Capture />
            <Container
              parentId={Z}
              chrome={() => <button type="button">Press</button>}
              viewport={{ w: 300, h: 100 }}
            />
          </DragProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>,
  );
  return { ...view, controller: () => controller };
}

const panes = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-node]')).map((el) =>
    el.getAttribute('data-node'),
  );
const pane = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`[data-node="${id}"]`)!;

/** jsdom lays nothing out: give each pane a box at its DOM slot in the row. */
function layOutRow(root: HTMLElement) {
  const box = root.querySelector('[data-node-container="z"]')!;
  box.getBoundingClientRect = () => new DOMRect(0, 0, PANE_W * 3, 100);
  root.querySelectorAll<HTMLElement>('[data-node]').forEach((el, slot) => {
    el.getBoundingClientRect = () => new DOMRect(slot * PANE_W, 0, PANE_W, 100);
  });
}

/** Hover sampling is scheduled, so let it run before reading the intent. */
async function hover(controller: DragController, x: number, y: number) {
  await act(async () => {
    controller.updateHoverByPoint(x, y);
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
}

describe('<Container> — raise under flow', () => {
  it('keeps the pressed element in its slot and stacks it by z-index', () => {
    const store = makeStore('focus');
    const { container } = mount(store);
    const pressed = pane(container, 'a');

    act(() => {
      store.focusNode(asNodeId('a'));
      store.flushNow();
    });

    expect(store.getContainerView(Z)?.childOrder).toEqual(['a', 'b', 'c']);
    expect(panes(container)).toEqual(['a', 'b', 'c']);
    expect(pane(container, 'a')).toBe(pressed);
    expect(pressed.style.position).toBe('relative');
    expect(pressed.style.zIndex).toBe('2');
    expect(pane(container, 'b').style.zIndex).toBe('0');
  });

  it.each(['hide', 'replace'])('ignores a click after its pane changes (%s)', (change) => {
    const store = makeStore('click');
    const { container } = mount(store);
    const a = asNodeId('a');
    const pressed = pane(container, a);
    const button = pressed.querySelector('button')!;
    if (change === 'hide') button.addEventListener('click', () => store.hideNode(a));
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    if (change === 'replace') {
      act(() => {
        store.unregisterNode(a);
        store.registerNode(createNode({ kind: 'panel', id: a, parentId: Z }));
        store.showNode(a);
        store.flushNow();
      });
    }
    const targets = vi.spyOn(store, 'raise');
    fireEvent(
      pane(container, a).querySelector('button')!,
      new PointerEvent('click', {
        bubbles: true,
        detail: 1,
        pointerId: 1,
      }),
    );
    expect(targets).not.toHaveBeenCalled();
  });

  it('renders a store reorder after a raise in childOrder, keeping depth', () => {
    const store = makeStore('click');
    const { container } = mount(store);
    fireEvent.click(pane(container, 'a'));
    act(() => store.reorderInParent(asNodeId('c'), 0));
    expect(panes(container)).toEqual(['c', 'a', 'b']);
    expect(pane(container, 'a').style.zIndex).toBe('2');
  });

  it('reorders a drop at the seam before a raised pane', async () => {
    const store = makeStore('click');
    const { container, controller } = mount(store);
    fireEvent.click(pane(container, 'b'));
    expect(pane(container, 'b').style.zIndex).toBe('2');
    layOutRow(container);

    act(() => {
      controller().tryBegin(asNodeId('c'));
    });
    await hover(controller(), PANE_W + 10, 50);
    expect(controller().state()?.hover?.intent).toEqual({ kind: 'insert', index: 1 });
    await act(async () => controller().drop({ x: PANE_W + 10, y: 50 }));

    expect(store.getContainerView(Z)?.childOrder).toEqual(['a', 'c', 'b']);
    await waitFor(() => expect(panes(container)).toEqual(['a', 'c', 'b']));
  });

  it('reorders a raised pane into the last slot', async () => {
    const store = makeStore('click');
    const { container, controller } = mount(store);
    fireEvent.click(pane(container, 'a'));
    layOutRow(container);

    act(() => {
      controller().tryBegin(asNodeId('a'));
    });
    await hover(controller(), PANE_W * 3 - 10, 50);
    expect(controller().state()?.hover?.intent).toEqual({ kind: 'insert', index: 2 });
    await act(async () => controller().drop({ x: PANE_W * 3 - 10, y: 50 }));

    expect(store.getContainerView(Z)?.childOrder).toEqual(['b', 'c', 'a']);
    await waitFor(() => expect(panes(container)).toEqual(['b', 'c', 'a']));
  });

  it('paints a reloaded snapshot in on-screen order, with the raised pane on top', () => {
    const before = makeStore('focus');
    before.focusNode(asNodeId('a'));
    const store = new Store();
    deserialize(store, JSON.parse(JSON.stringify(serialize(before))));
    const { container } = mount(store);
    expect(panes(container)).toEqual(['a', 'b', 'c']);
    expect(pane(container, 'a').style.zIndex).toBe('2');
  });

  it('inserts an arrival at its requested slot', async () => {
    const store = makeStore('click', ['a', 'b']);
    const peer = asNodeId('peer');
    store.registerNode(createNode({ id: peer, container: { strategyId: 'strip', config: {} } }));
    const entering: NodeId[] = ['c', 'd'].map(asNodeId);
    for (const id of entering) {
      store.registerNode(createNode({ id, kind: 'panel', parentId: peer }));
      store.showNode(id);
    }
    const { container } = mount(store);
    fireEvent.click(pane(container, 'a'));
    await act(async () => store.moveNodes(entering, Z, 1));
    expect(panes(container)).toEqual(['a', 'c', 'd', 'b']);
  });
});
