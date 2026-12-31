import { act, render, waitFor } from '@testing-library/react';
import { type RefObject, Suspense, useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { asNodeId, ContainerHost, createNode, Store, stripStrategy } from '../index.js';
import { onScreen } from '../space.js';
import { Container } from './Container.js';
import {
  GeometryProvider,
  type GeometryRegistry,
  useGeometryRegistry,
} from './focus/useGeometrySource.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';
import {
  useDropContainerLayout,
  useElementBinding,
  useOverflowOrigin,
} from './useContainerLayout.js';

const Z = asNodeId('z');

it('remaps a held preview through a replaced pointer surface without a new sample', () => {
  const store = makeStore();
  const preview = { screen: { insertId: 'a', cursor: onScreen({ x: 140, y: 12 }) } };
  const set = vi.spyOn(ContainerHost.prototype, 'setPreview');
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return new DOMRect(Number(this.dataset.offset), 0, 200, 100);
    });
  function Surface({ offset }: { offset: number }) {
    const ref = useRef<HTMLDivElement>(null);
    useDropContainerLayout(Z, ref, { w: 200, h: 100 }, preview);
    return <div key={offset} ref={ref} data-offset={offset} />;
  }
  const tree = (offset: number) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Surface offset={offset} />
      </StrategyRegistryProvider>
    </Provider>
  );
  try {
    const { rerender } = render(tree(10));
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 130, y: 12 } }));
    rerender(tree(40));
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 100, y: 12 } }));
  } finally {
    set.mockRestore();
    rect.mockRestore();
  }
});

it('rechecks a resting pointer when the observation criterion changes', () => {
  const store = makeStore();
  const layout = vi.fn(stripStrategy.layout);
  const strategies = { strip: { ...stripStrategy, layout } as never };
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockReturnValue(new DOMRect(0, 0, 200, 100));
  function Surface({ pointer }: { pointer: true | 'panes' }) {
    const ref = useRef<HTMLDivElement>(null);
    useDropContainerLayout(Z, ref, { w: 200, h: 100 }, undefined, pointer);
    return <div ref={ref} data-testid="surface" />;
  }
  const tree = (pointer: true | 'panes') => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <Surface pointer={pointer} />
      </StrategyRegistryProvider>
    </Provider>
  );
  try {
    const { getByTestId, rerender } = render(tree(true));
    act(() => {
      getByTestId('surface').dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: 20,
          clientY: 10,
        }),
      );
    });
    expect(layout.mock.lastCall?.[0].pointer).toEqual({ x: 20, y: 10 });
    layout.mockClear();
    rerender(tree('panes'));
    act(() => store.updateContainerConfig(Z, { gap: 1 }));
    expect(layout).toHaveBeenCalled();
    expect(
      layout.mock.calls.every(([input]) => input.pointer?.x === 20 && input.pointer.y === 10),
    ).toBe(true);
  } finally {
    rect.mockRestore();
  }
});

it.each(['wrapper', 'ancestor'] as const)(
  'remaps a stationary preview when its %s scrolls',
  (which) => {
    const store = makeStore();
    const preview = { screen: { insertId: 'a', cursor: onScreen({ x: 140, y: 12 }) } };
    const set = vi.spyOn(ContainerHost.prototype, 'setPreview');
    let left = 0;
    function Surface({ margin }: { margin: number }) {
      const ref = useRef<HTMLDivElement>(null);
      const scroller = useRef<HTMLDivElement>(null);
      useDropContainerLayout(Z, ref, { w: 200, h: 100 }, preview);
      useOverflowOrigin(scroller, { marginLeft: margin }, undefined, ref);
      return (
        <div data-testid="ancestor">
          <div ref={scroller} data-testid="wrapper">
            <div
              ref={(element) => {
                ref.current = element;
                if (element) element.getBoundingClientRect = () => new DOMRect(left, 0, 200, 100);
              }}
            />
          </div>
        </div>
      );
    }
    const tree = (margin: number) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Surface margin={margin} />
        </StrategyRegistryProvider>
      </Provider>
    );
    const view = render(tree(0));
    try {
      expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 140, y: 12 } }));
      left = -0.25;
      act(() => view.getByTestId(which).dispatchEvent(new Event('scroll')));
      expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 140, y: 12 } }));
      left = -40;
      act(() => view.getByTestId(which).dispatchEvent(new Event('scroll')));
      expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 180, y: 12 } }));
      view.rerender(tree(30));
      const wrapper = view.getByTestId('wrapper');
      expect(wrapper.scrollLeft).toBe(30);
      left = -65;
      act(() => wrapper.dispatchEvent(new Event('scroll')));
      expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 180, y: 12 } }));
      wrapper.scrollLeft = 50;
      act(() => wrapper.dispatchEvent(new Event('scroll')));
      expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 205, y: 12 } }));
    } finally {
      set.mockRestore();
    }
  },
);

it('receives later layout updates after a Suspense hide and reveal', () => {
  const store = makeStore();
  const pending = new Promise<never>(() => {});
  function Blocker({ suspend }: { suspend: boolean }) {
    if (suspend) throw pending;
    return null;
  }
  const tree = (suspend: boolean) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Suspense fallback="loading">
          <Container parentId={Z} viewport={{ w: 200, h: 100 }} chrome={() => null} />
          <Blocker suspend={suspend} />
        </Suspense>
      </StrategyRegistryProvider>
    </Provider>
  );
  const { container, rerender, getByText } = render(tree(false));
  const top = () => container.querySelector<HTMLElement>('[data-node="b"]')?.style.top;
  expect(top()).toBe('50px');
  rerender(tree(true));
  expect(getByText('loading')).toBeDefined();
  rerender(tree(false));
  act(() => store.updateContainerConfig(Z, { gap: 20 }));
  expect(top()).toBe('60px');
});

it('remaps a held preview when a render moves its pointer surface', () => {
  const store = makeStore();
  const preview = { screen: { insertId: 'a', cursor: onScreen({ x: 140, y: 12 }) } };
  const set = vi.spyOn(ContainerHost.prototype, 'setPreview');
  const rect = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      return new DOMRect(Number(this.dataset.offset), 0, 200, 100);
    });
  function Surface({ offset }: { offset: number }) {
    const ref = useRef<HTMLDivElement>(null);
    useDropContainerLayout(Z, ref, { w: 200, h: 100 }, preview);
    return <div ref={ref} data-offset={offset} />;
  }
  const tree = (offset: number) => (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Surface offset={offset} />
      </StrategyRegistryProvider>
    </Provider>
  );
  try {
    const { rerender } = render(tree(10));
    rerender(tree(10));
    rerender(tree(40));
    expect(set).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: { x: 100, y: 12 } }));
  } finally {
    set.mockRestore();
    rect.mockRestore();
  }
});

it('follows a sibling ref attached and replaced in independent commits', async () => {
  const target = { current: null as HTMLDivElement | null };
  const release = vi.fn();
  const bind = vi.fn((_el: Element) => release);
  let show!: (visible: boolean) => void;
  function Binding() {
    useElementBinding(target, bind);
    return null;
  }
  function Sibling() {
    const [visible, setVisible] = useState(false);
    show = setVisible;
    return visible ? <div ref={target} /> : null;
  }
  render(
    <>
      <Binding />
      <Sibling />
    </>,
  );
  await act(async () => show(true));
  const first = target.current;
  expect(bind).toHaveBeenCalledWith(first);
  await act(async () => show(false));
  expect(release).toHaveBeenCalledTimes(1);
  await act(async () => show(true));
  expect(target.current).not.toBe(first);
  expect(bind).toHaveBeenLastCalledWith(target.current);
});

it('binds an enclosing element whose ref attaches after the hook’s own layout effects', () => {
  const bind = vi.fn((_el: Element) => () => {});
  function Inner({ outer }: { outer: RefObject<HTMLDivElement | null> }) {
    useElementBinding(outer, bind);
    return null;
  }
  function Enclosed() {
    const outer = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={outer} data-testid="outer">
        <Inner outer={outer} />
      </div>
    );
  }
  const { getByTestId } = render(<Enclosed />);
  expect(bind.mock.calls).toEqual([[getByTestId('outer')]]);
});

function makeStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId: 'strip', config: { axis: 'y', fill: true } },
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

let captured: GeometryRegistry | null = null;
function Capture() {
  captured = useGeometryRegistry();
  return null;
}

function Scrolling() {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={scrollRef} data-testid="scroller">
      <Container
        parentId={Z}
        chrome={() => null}
        viewport={{ w: 200, h: 100 }}
        scrollRef={scrollRef}
      />
    </div>
  );
}

function tree(store: Store) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <GeometryProvider>
          <Capture />
          <Scrolling />
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

const rectOf = (id: string) => captured?.rects.get(id);

function scrollBy(scroller: HTMLElement, top: number): void {
  const box = scroller.querySelector<HTMLElement>(`[data-node-container="${Z}"]`);
  if (!box) throw new Error('Layout box is missing');
  box.getBoundingClientRect = () => new DOMRect(0, -scroller.scrollTop, 200, 100);
  scroller.scrollTop = top;
  scroller.dispatchEvent(new Event('scroll'));
}

describe('<Container> — geometry under scroll', () => {
  it('reports unscrolled positions before anything scrolls', async () => {
    render(tree(makeStore()));
    await waitFor(() => expect(rectOf('a')).toBeDefined());
    expect(rectOf('a')?.y).toBe(0);
    expect(rectOf('b')?.y).toBe(50);
  });

  it('shifts a pane by the scroll offset, so navigation sees where it is', async () => {
    const { getByTestId } = render(tree(makeStore()));
    await waitFor(() => expect(rectOf('a')).toBeDefined());

    const scroller = getByTestId('scroller');
    scrollBy(scroller, 40);

    await waitFor(() => expect(rectOf('a')?.y).toBe(-40));
    expect(rectOf('b')?.y).toBe(10);
  });

  it('leaves the rendered placement alone — only the reported position moves', async () => {
    const { getByTestId, container } = render(tree(makeStore()));
    await waitFor(() => expect(rectOf('a')).toBeDefined());
    const scroller = getByTestId('scroller');
    scrollBy(scroller, 40);
    await waitFor(() => expect(rectOf('a')?.y).toBe(-40));

    const pane = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(pane.style.top).toBe('0px');
  });
});
