import { act, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, Store, stripStrategy } from '../index.js';
import { Container } from './Container.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

const Z = asNodeId('z');
const id = asNodeId;

/** a 200 | b 200 | main, in 600, with every event heard. */
function renderRow({ config = {}, w = 600, throttle = false } = {}) {
  const store = new Store(throttle ? { throttle: { notifyMs: 40 } } : {});
  store.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId: 'strip', config: { axis: 'x', resizeMode: 'neighbor', ...config } },
    }),
  );
  store.showNode(Z);
  for (const [name, placement] of [
    ['a', { size: { w: 200 } }],
    ['b', { size: { w: 200 } }],
    ['main', { fill: true }],
  ] as const) {
    store.registerNode(
      createNode({
        kind: 'panel',
        id: id(name),
        parentId: Z,
        placement,
        hints: { minSize: { w: 100, h: 0 } },
      }),
    );
    store.showNode(id(name));
  }
  const parents = new Set<unknown>();
  const heard: { affordanceId: string; resized: readonly string[]; held: readonly string[] }[] = [];
  store.events.on('seam.resized', (e) => {
    parents.add(e.parentId);
    heard.push({ affordanceId: e.affordanceId, resized: [...e.resized].sort(), held: e.held });
  });
  let setAffordances!: (on: boolean) => void;
  function Row() {
    const [affordances, set] = useState(true);
    setAffordances = set;
    return (
      <Container
        parentId={Z}
        chrome={() => null}
        viewport={{ w, h: 100 }}
        affordances={affordances}
      />
    );
  }
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Row />
      </StrategyRegistryProvider>
    </Provider>,
  );
  const seam = (after: string) => {
    const el = view.container.querySelector(
      `[data-affordance-hit="resize-x-${after}"]`,
    ) as HTMLElement;
    el.setPointerCapture = () => {};
    return el;
  };
  return { ...view, store, heard, parents, seam, setAffordances };
}

const at = (clientX: number) => ({
  pointerId: 1,
  pointerType: 'mouse',
  buttons: 1,
  clientX,
  clientY: 0,
});
const width = (store: Store, name: string) =>
  (store.truth.getNode(id(name))?.membership?.placement.size as { w?: number } | undefined)?.w;

describe('seam.resized', () => {
  it('reports a released resize key while another is held', async () => {
    const { heard, seam } = renderRow();
    const el = seam('a');
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowLeft' }));
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowLeft', repeat: true }));
    await act(async () => fireEvent.keyUp(el, { key: 'ArrowLeft' }));
    expect(heard).toHaveLength(1);
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight', repeat: true }));
    await act(async () => fireEvent.keyUp(el, { key: 'ArrowRight' }));
    expect(heard).toHaveLength(2);
  });

  it('claims Escape during a pointer resize', async () => {
    const { seam } = renderRow();
    expect(fireEvent.keyDown(window, { key: 'Escape' })).toBe(true);
    await act(async () => fireEvent.pointerDown(seam('a'), at(200)));
    expect(fireEvent.keyDown(window, { key: 'Escape' })).toBe(false);
  });

  it('leaves a claimed arrow key to its host', () => {
    const { store, seam } = renderRow();
    const el = seam('a');
    el.addEventListener('keydown', (event) => event.preventDefault(), { once: true });
    fireEvent.keyDown(el, { key: 'ArrowRight' });
    expect(width(store, 'a')).toBe(200);
  });

  it.each(['altKey', 'ctrlKey', 'metaKey'])('leaves %s shortcuts to the host', (modifier) => {
    const { store, seam } = renderRow();
    for (const key of ['ArrowRight', 'Home', 'End']) {
      expect(fireEvent.keyDown(seam('a'), { key, [modifier]: true })).toBe(true);
    }
    expect(width(store, 'a')).toBe(200);
  });

  it('reports a pointer drag once, on release, with the panes it resized', async () => {
    const { store, heard, parents, seam } = renderRow();
    const el = seam('b');
    await act(async () => fireEvent.pointerDown(el, at(400)));
    await act(async () => fireEvent.pointerMove(window, at(420)));
    await act(async () => fireEvent.pointerMove(window, at(430)));
    expect(heard).toEqual([]);
    await act(async () => fireEvent.pointerUp(window, { ...at(430), buttons: 0 }));
    expect(heard).toEqual([{ affordanceId: 'resize-x-b', resized: ['b'], held: [] }]);
    expect([...parents]).toEqual([Z]);
    // jsdom never moves the handle, so the exact width is e2e/strip-fill.spec.ts's to check.
    expect(width(store, 'b')).toBeGreaterThan(200);
    expect(width(store, 'main')).toBeUndefined();
  });

  it('lists panes the drag only held in place apart from those it resized', async () => {
    // 400 stored beside a floor of 100, in 400: shrinking b gives main room, so a is pinned.
    const { store, heard, seam } = renderRow({ w: 400 });
    const el = seam('b');
    await act(async () => fireEvent.pointerDown(el, at(300)));
    await act(async () => fireEvent.pointerMove(window, at(280)));
    await act(async () => fireEvent.pointerUp(window, { ...at(280), buttons: 0 }));
    expect(heard).toEqual([{ affordanceId: 'resize-x-b', resized: ['b'], held: ['a'] }]);
    expect(width(store, 'a')).toBeCloseTo(150, 6);
  });

  it.each([
    ['Escape', () => fireEvent.keyDown(window, { key: 'Escape' })],
    ['pointercancel', () => fireEvent.pointerCancel(window, at(430))],
  ])(
    'undoes a drag ended by %s in silence, as it does a press that moves nothing',
    async (_, end) => {
      const { store, heard, seam } = renderRow();
      const el = seam('b');
      await act(async () => fireEvent.pointerDown(el, at(400)));
      await act(async () => fireEvent.pointerMove(window, at(430)));
      expect(width(store, 'b')).toBeGreaterThan(200);
      await act(async () => end());
      expect(width(store, 'b')).toBe(200);
      await act(async () => fireEvent.pointerDown(el, at(400)));
      await act(async () => fireEvent.pointerUp(window, { ...at(400), buttons: 0 }));
      expect(heard).toEqual([]);
    },
  );

  it('reports held-down arrow keys once, on keyup, or on blur when no keyup comes', async () => {
    const { heard, seam } = renderRow();
    const el = seam('a');
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
    expect(heard).toEqual([]);
    await act(async () => fireEvent.keyUp(el, { key: 'ArrowRight' }));
    expect(heard).toEqual([{ affordanceId: 'resize-x-a', resized: ['a', 'b'], held: [] }]);
    await act(async () => fireEvent.keyUp(el, { key: 'Tab' }));
    expect(heard).toHaveLength(1);
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowLeft' }));
    await act(async () => fireEvent.blur(el));
    expect(heard).toHaveLength(2);
  });

  it('waits for the arrow key itself when a modifier comes up first', async () => {
    const { heard, seam } = renderRow();
    const el = seam('a');
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight', shiftKey: true }));
    await act(async () => fireEvent.keyUp(el, { key: 'Shift' }));
    expect(heard).toEqual([]);
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
    await act(async () => fireEvent.keyUp(el, { key: 'ArrowRight' }));
    expect(heard).toHaveLength(1);
  });

  it.each([
    ['Win32', false],
    ['MacIntel', true],
  ])(
    'settles held keys on Meta release only where keyup can be lost (%s)',
    async (platform, lost) => {
      const platformGetter = vi
        .spyOn(window.navigator, 'platform', 'get')
        .mockReturnValue(platform);
      try {
        const { heard, seam } = renderRow();
        const el = seam('a');
        await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
        await act(async () => fireEvent.keyDown(el, { key: 'Meta', metaKey: true }));
        await act(async () => fireEvent.keyUp(el, { key: 'Meta' }));
        expect(heard).toHaveLength(lost ? 1 : 0);
        if (!lost) await act(async () => fireEvent.keyUp(el, { key: 'ArrowRight' }));
        expect(heard).toHaveLength(1);
      } finally {
        platformGetter.mockRestore();
      }
    },
  );

  it('stays silent for a drag that hides a pane, and reports sizes a key bury puts back', async () => {
    const config = { overshoot: 'hide' };
    const pointer = renderRow({ config });
    const el = pointer.seam('b');
    await act(async () => fireEvent.pointerDown(el, at(400)));
    await act(async () => fireEvent.pointerMove(window, at(250)));
    await act(async () => fireEvent.pointerUp(window, { ...at(250), buttons: 0 }));
    expect(pointer.store.truth.getNode(id('b'))?.lifecycle.state).toBe('hidden');
    expect(width(pointer.store, 'b')).toBe(200);
    expect(pointer.heard).toEqual([]);
    pointer.unmount();

    const keys = renderRow({ config });
    const press = async (key: string) => {
      await act(async () => fireEvent.keyDown(keys.seam('b'), { key }));
      await act(async () => fireEvent.keyUp(keys.seam('b'), { key }));
    };
    await press('Home');
    expect(keys.heard).toHaveLength(1);
    for (let i = 0; i < 4; i++) await press('ArrowLeft');
    expect(keys.heard).toHaveLength(1);
    await act(async () => fireEvent.keyDown(keys.seam('b'), { key: 'Enter' }));
    expect(keys.store.truth.getNode(id('b'))?.lifecycle.state).toBe('hidden');
    expect(width(keys.store, 'b')).toBe(200);
    expect(keys.heard).toHaveLength(2);
    expect(keys.heard[1]!.resized).toEqual(['b']);
  });

  it('reports held panes restored by a key hide after later resize steps', async () => {
    const { store, heard, seam } = renderRow({ w: 400, config: { overshoot: 'hide' } });
    const press = async (key: string) => {
      await act(async () => fireEvent.keyDown(seam('b'), { key }));
      await act(async () => fireEvent.keyUp(seam('b'), { key }));
    };
    await press('ArrowLeft');
    expect(heard[0]?.held).toEqual(['a']);
    await press('Home');
    expect(heard[1]?.held).toEqual([]);
    for (let i = 0; i < 4; i++) await press('ArrowLeft');
    await act(async () => fireEvent.keyDown(seam('b'), { key: 'Enter' }));
    expect(store.truth.getNode(id('b'))?.lifecycle.state).toBe('hidden');
    expect(width(store, 'a')).toBe(200);
    expect(heard.at(-1)?.held).toEqual(['a']);
  });

  it('stays silent when a successful pointer hide detaches the seam', async () => {
    const { store, heard, seam, setAffordances } = renderRow({ config: { overshoot: 'hide' } });
    store.events.on('node.transitioned', ({ id: pane, to }) => {
      if (pane === id('b') && to === 'hidden') flushSync(() => setAffordances(false));
    });
    await act(async () => fireEvent.pointerDown(seam('b'), at(400)));
    await act(async () => fireEvent.pointerMove(window, at(250)));
    await act(async () => fireEvent.pointerUp(window, { ...at(250), buttons: 0 }));
    expect(width(store, 'b')).toBe(200);
    expect(heard).toEqual([]);
  });

  it('leaves out a pane registered again under the id of one the drag resized', async () => {
    const { store, heard, seam } = renderRow();
    await act(async () => fireEvent.pointerDown(seam('a'), at(200)));
    await act(async () => fireEvent.pointerMove(window, at(230)));
    await act(async () =>
      store.transact(() => {
        store.unregisterNode(id('b'));
        const placement = { size: { w: 150 } };
        store.registerNode(createNode({ kind: 'panel', id: id('b'), parentId: Z, placement }));
        store.showNode(id('b'));
        store.setChildOrder(Z, ['a', 'b', 'main'].map(id));
      }),
    );
    await act(async () => fireEvent.pointerUp(window, { ...at(230), buttons: 0 }));
    expect(heard).toEqual([{ affordanceId: 'resize-x-a', resized: ['a'], held: [] }]);
  });

  it('reports the step whose own store event takes the handle away', async () => {
    const { container, store, heard, seam, setAffordances } = renderRow();
    await act(async () => fireEvent.pointerDown(seam('b'), at(400)));
    const elFor = (paneId: string) =>
      container.querySelector<HTMLElement>(`[data-node="${paneId}"]`);
    store.events.on('node.placementChanged', () => flushSync(() => setAffordances(false)));
    await act(async () => fireEvent.pointerMove(window, at(430)));
    expect(width(store, 'b')).toBeGreaterThan(200);
    expect(heard).toEqual([{ affordanceId: 'resize-x-b', resized: ['b'], held: [] }]);
    const pane = elFor('b');
    expect(pane?.style.transition).toBe('');
  });

  it('ends a press at once when the report it makes takes the handle away', async () => {
    const { store, seam, setAffordances } = renderRow();
    const el = seam('b');
    await act(async () => fireEvent.keyDown(el, { key: 'ArrowRight' }));
    store.events.on('seam.resized', () => flushSync(() => setAffordances(false)));
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    await act(async () => fireEvent.pointerDown(el, at(400)));
    const listening = (spy: typeof added | typeof removed) =>
      spy.mock.calls.filter(([type]) => type === 'pointermove').length;
    expect(listening(added)).toBeGreaterThan(0);
    expect(listening(removed)).toBe(listening(added));
    vi.restoreAllMocks();
  });

  it('has the final size in truth when it is heard, under a throttle', async () => {
    const { store, seam } = renderRow({ throttle: true });
    let seen: number | undefined;
    store.events.on('seam.resized', () => {
      seen = width(store, 'b');
    });
    await act(async () => new Promise((done) => setTimeout(done, 100)));
    const el = seam('b');
    await act(async () => fireEvent.pointerDown(el, at(400)));
    await act(async () => fireEvent.pointerUp(window, { ...at(430), buttons: 0 }));
    expect(seen).toBeCloseTo(230, 6);
  });
});

it.each([
  ['180deg', 'ArrowLeft'],
  ['90deg', 'ArrowDown'],
])('steps along the screen arrow with a %s turn', async (rotate, key) => {
  const { store, seam } = renderRow();
  const el = seam('a');
  el.style.rotate = rotate;
  await act(async () => {
    expect(fireEvent.keyDown(el, { key })).toBe(false);
    fireEvent.keyUp(el, { key });
  });
  expect(width(store, 'a')).toBeGreaterThan(200);
});
