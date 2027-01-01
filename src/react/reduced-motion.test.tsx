import { act, render, renderHook } from '@testing-library/react';
import { Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { Container } from './Container.js';
import { useLayoutContext } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { ResizeGestureContext } from './resize-gesture.js';
import { StrategyRegistryProvider } from './strategies.js';
import { useSettle } from './useSettle.js';

function makeStore(): Store {
  const s = new Store();
  const z = asNodeId('z');
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x', fill: true } },
      id: z,
    }),
  );
  s.showNode(z);
  const a = asNodeId('a');
  s.registerNode(createNode({ kind: 'panel', focus: true, id: a, parentId: z }));
  s.showNode(a);
  return s;
}

function renderRow() {
  return render(
    <Provider store={makeStore()}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Container
          parentId={asNodeId('z')}
          chrome={() => null}
          viewport={{ w: 200, h: 100 }}
          settleMs={200}
        />
      </StrategyRegistryProvider>
    </Provider>,
  );
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: reduce && q.includes('prefers-reduced-motion'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('prefers-reduced-motion', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('drops the settle transition', () => {
    stubReducedMotion(true);
    const { container } = renderRow();
    const child = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(child.style.transition).toBe('');
  });

  it('keeps it when motion is not reduced', () => {
    stubReducedMotion(false);
    const { container } = renderRow();
    const child = container.querySelector('[data-node="a"]') as HTMLElement;
    expect(child.style.transition).toContain('200ms');
  });
});

/** A matchMedia whose reduced-motion answer can be flipped after mount. */
function liveReducedMotion(initial: boolean) {
  let reduce = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (q: string) => ({
    get matches() {
      return reduce && q.includes('prefers-reduced-motion');
    },
    media: q,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return (next: boolean) => {
    reduce = next;
    for (const fn of listeners) fn();
  };
}

function SettleProbe({ testId }: { testId: string }) {
  return <output data-testid={testId}>{useLayoutContext().settleMs}</output>;
}

function renderPresets() {
  return render(
    <Provider store={new Store()}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone
          id={asNodeId('z')}
          strategyId="strip"
          config={{ axis: 'x', fill: true }}
          viewport={{ w: 200, h: 100 }}
          settleMs={200}
        >
          <Panel
            id={asNodeId('p')}
            container={{ strategyId: 'strip', config: { axis: 'y', fill: true } }}
            settleMs={300}
          >
            <Panel id={asNodeId('q')} />
            <SettleProbe testId="panel-settle" />
          </Panel>
          <SettleProbe testId="zone-settle" />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>,
  );
}

describe('prefers-reduced-motion, followed live', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('drops a Container transition when the preference turns on after mount', () => {
    const flip = liveReducedMotion(false);
    const { container } = renderRow();
    const child = () => container.querySelector('[data-node="a"]') as HTMLElement;
    expect(child().style.transition).toContain('200ms');
    act(() => flip(true));
    expect(child().style.transition).toBe('');
  });

  it('drops the settle time a Zone and a laid-out Panel hand their children', () => {
    const flip = liveReducedMotion(false);
    const { getByTestId } = renderPresets();
    expect(getByTestId('zone-settle').textContent).toBe('200');
    expect(getByTestId('panel-settle').textContent).toBe('300');
    act(() => flip(true));
    expect(getByTestId('zone-settle').textContent).toBe('0');
    expect(getByTestId('panel-settle').textContent).toBe('0');
  });
});

it('resumes settling after Suspense hides a viewport with a pending resize frame', () => {
  stubReducedMotion(false);
  const never = new Promise<never>(() => {});
  const cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  function Probe({ w, suspend }: { w: number; suspend: boolean }) {
    const { settleMs } = useSettle(200, { w, h: 100 });
    if (suspend) throw never;
    return <output data-testid="settle">{settleMs}</output>;
  }
  const tree = (w: number, suspend = false) => (
    <Suspense fallback="loading">
      <Probe w={w} suspend={suspend} />
    </Suspense>
  );
  try {
    const { rerender, getByTestId, getByText } = render(tree(200));
    rerender(tree(250));
    expect(getByTestId('settle').textContent).toBe('0');
    rerender(tree(250, true));
    expect(getByText('loading')).toBeDefined();
    expect(cancel).toHaveBeenCalledWith(1);
    rerender(tree(250));
    expect(getByTestId('settle').textContent).toBe('200');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('suppresses settle movement until the final resize has painted', () => {
  stubReducedMotion(false);
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  try {
    const viewport = { w: 200, h: 100 };
    const { result } = renderHook(() => useSettle(200, viewport));
    act(() => result.current.setDraggingAffordanceId('resize'));
    expect(result.current.settleMs).toBe(0);

    act(() => result.current.setDraggingAffordanceId(null, true));
    expect(result.current.draggingAffordanceId).toBeNull();
    expect(result.current.settleMs).toBe(0);
    act(() => frames.shift()?.(16));
    expect(result.current.settleMs).toBe(0);
    act(() => frames.shift()?.(32));
    expect(result.current.settleMs).toBe(200);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('waits for the affected pane to publish before starting the final paint frames', () => {
  stubReducedMotion(false);
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const clock = new FakeClock();
  const store = new Store({ throttle: { notifyMs: 100 }, clock });
  const pane = asNodeId('pending');
  store.registerNode(createNode({ id: pane }));
  store.flushNow();
  const viewport = { w: 200, h: 100 };
  try {
    const { result } = renderHook(() => useSettle(200, viewport), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });
    act(() => {
      store.setHints(pane, { size: { w: 220 } });
      result.current.setDraggingAffordanceId(null, true, [pane]);
      clock.advance(50);
    });
    expect(store.getPending(pane)).not.toBeNull();
    expect(result.current.settleMs).toBe(0);
    expect(frames).toHaveLength(0);

    act(() => clock.advance(50));
    expect(store.getPending(pane)).toBeNull();
    expect(result.current.settleMs).toBe(0);
    act(() => frames.shift()?.(116));
    expect(result.current.settleMs).toBe(0);
    act(() => frames.shift()?.(132));
    expect(result.current.settleMs).toBe(200);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('holds a nested layout’s settle time through its ancestor’s final resize paint', () => {
  stubReducedMotion(false);
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const viewport = { w: 200, h: 100 };
  let report!: ReturnType<typeof useSettle>['setDraggingAffordanceId'];
  function Nested() {
    const { settleMs } = useSettle(250, viewport);
    return <output data-testid="nested">{settleMs}</output>;
  }
  function Outer() {
    const { resizing, setDraggingAffordanceId } = useSettle(200, viewport);
    report = setDraggingAffordanceId;
    return (
      <ResizeGestureContext.Provider value={resizing}>
        <Nested />
      </ResizeGestureContext.Provider>
    );
  }
  try {
    const { getByTestId } = render(<Outer />);
    const settle = () => getByTestId('nested').textContent;
    expect(settle()).toBe('250');
    act(() => report('gutter'));
    expect(settle()).toBe('0');
    act(() => report(null, true));
    expect(settle()).toBe('0');
    act(() => frames.shift()?.(16));
    expect(settle()).toBe('0');
    act(() => frames.shift()?.(32));
    expect(settle()).toBe('250');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps final resize suppression across a Suspense reconnect before publication', () => {
  stubReducedMotion(false);
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const clock = new FakeClock();
  const store = new Store({ throttle: { notifyMs: 100 }, clock });
  const pane = asNodeId('pending');
  store.registerNode(createNode({ id: pane }));
  store.flushNow();
  const suspended = new Promise<never>(() => {});
  let settle!: ReturnType<typeof useSettle>;
  function Probe({ hidden }: { hidden: boolean }) {
    settle = useSettle(200, { w: 200, h: 100 });
    if (hidden) throw suspended;
    return <output>{settle.settleMs}</output>;
  }
  const tree = (hidden: boolean) => (
    <Provider store={store}>
      <Suspense fallback={null}>
        <Probe hidden={hidden} />
      </Suspense>
    </Provider>
  );
  try {
    const { rerender, getByRole } = render(tree(false));
    act(() => {
      store.setHints(pane, { size: { w: 220 } });
      settle.setDraggingAffordanceId(null, true, [pane]);
    });
    expect(getByRole('status').textContent).toBe('0');
    rerender(tree(true));
    rerender(tree(false));
    expect(getByRole('status').textContent).toBe('0');
    act(() => clock.advance(100));
    expect(getByRole('status').textContent).toBe('0');
    act(() => frames.shift()?.(116));
    act(() => frames.shift()?.(132));
    expect(getByRole('status').textContent).toBe('200');
  } finally {
    vi.unstubAllGlobals();
  }
});
