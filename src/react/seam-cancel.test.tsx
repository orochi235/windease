import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  captureSeam,
  createDragLog,
  createNode,
  desktopStrategy,
  floatingStrategy,
  gridStrategy,
  type LayoutStrategy,
  type Node,
  type NodeId,
  restoreSeam,
  Store,
  stripStrategy,
} from '../index.js';
import { Container, Panel, Workspace, WorkspaceRoot, Zone } from './index.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Z = asNodeId('z');
const id = asNodeId;
const layoutHandle: LayoutStrategy<unknown>['layout'] = () => ({
  placements: new Map(),
  affordances: [
    { id: 'grow', kind: 'resize-x', rect: { x: 0, y: 0, z: 0, w: 10, h: 10 }, affects: [] },
  ],
});
const stateful: LayoutStrategy<unknown> = {
  name: 'stateful',
  layout: layoutHandle,
  dispatchAffordance: ({ store, parentId }) => {
    store.setContainerState(parentId, (store.truth.getContainerState(parentId) as number) + 1);
  },
};
const strategies = {
  stateful,
  reducing: {
    ...stateful,
    reduce: (state: unknown) => (state as number) + 10,
  } satisfies LayoutStrategy<unknown>,
  strip: stripStrategy as never,
  grid: gridStrategy as never,
  desktop: desktopStrategy() as never as LayoutStrategy,
  floating: floatingStrategy(gridStrategy) as never as LayoutStrategy,
  counter: {
    name: 'counter',
    layout: layoutHandle,
    dispatchAffordance: ({ store, parentId }) => {
      const count = store.truth.getNode(parentId)?.container?.config as number;
      store.updateContainerConfig(parentId, count + 1);
    },
  } as LayoutStrategy,
};

const at = (clientX: number, clientY = 0) => ({
  pointerId: 1,
  pointerType: 'mouse',
  buttons: 1,
  clientX,
  clientY,
});

type Child = readonly [string, Record<string, unknown>, Partial<Node>?];

function mount(strategyId: string, config: Record<string, unknown>, children: readonly Child[]) {
  const store = new Store();
  store.registerNode(createNode({ kind: 'zone', id: Z, container: { strategyId, config } }));
  store.showNode(Z);
  for (const [name, placement, extra] of children) {
    store.registerNode(
      createNode({ kind: 'panel', id: id(name), parentId: Z, placement, ...(extra as object) }),
    );
    store.showNode(id(name));
  }
  const heard: string[][] = [];
  store.events.on('seam.resized', (e) => heard.push([...e.resized].sort()));
  const view = render(
    <Provider store={store}>
      <StrategyRegistryProvider strategies={strategies}>
        <Container parentId={Z} chrome={() => null} viewport={{ w: 600, h: 200 }} affordances />
      </StrategyRegistryProvider>
    </Provider>,
  );
  return { ...view, store, heard };
}

const hits = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-affordance-hit]')].map(
    (el) => el.dataset.affordanceHit,
  );

async function drag(root: HTMLElement, hit: string, by: readonly [number, number][]) {
  const el = root.querySelector<HTMLElement>(`[data-affordance-hit="${hit}"]`);
  if (!el) throw new Error(`no ${hit} among ${hits(root)}`);
  el.setPointerCapture = () => {};
  await act(async () => fireEvent.pointerDown(el, at(100, 100)));
  for (const [dx, dy] of by)
    await act(async () => fireEvent.pointerMove(window, at(100 + dx, 100 + dy)));
}
const pressEscape = () => act(async () => void fireEvent.keyDown(window, { key: 'Escape' }));
const release = () => act(async () => void fireEvent.pointerUp(window, { ...at(0), buttons: 0 }));

const placement = (store: Store, name: string) =>
  store.truth.getNode(id(name))?.membership?.placement;
const ROW: readonly Child[] = [
  ['a', { size: { w: 200 } }],
  ['b', { size: { w: 200 } }],
  ['c', {}],
];
const NEIGHBOR = { axis: 'x', resizeMode: 'neighbor' };

describe('canceling a resize drag', () => {
  it('restores a pane that had no size to having none', async () => {
    const { container, store, heard } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-b', [
      [20, 0],
      [35, 0],
    ]);
    expect(placement(store, 'b')).not.toEqual({ size: { w: 200 } });
    await pressEscape();
    expect(ROW.map(([name]) => placement(store, name))).toEqual(ROW.map(([, was]) => was));
    await release();
    expect(ROW.map(([name]) => placement(store, name))).toEqual(ROW.map(([, was]) => was));
    expect(heard).toEqual([]);
  });

  it('puts the row back in one transaction', async () => {
    const { container, store } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-a', [[20, 0]]);
    const labels: (string | undefined)[] = [];
    let placements = 0;
    store.events.on('transaction.end', (e) => labels.push(e.label));
    store.events.on('node.placementChanged', () => {
      placements += 1;
    });
    await pressEscape();
    expect(labels).toEqual(['drag-cancel']);
    expect(placements).toBe(2);
  });

  it('keeps what the app wrote during the drag', async () => {
    const { container, store } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-a', [[20, 0]]);
    await act(async () => store.patchPlacement(id('b'), { size: { w: 123 }, mine: 1 }));
    await pressEscape();
    expect(placement(store, 'a')).toEqual({ size: { w: 200 } });
    expect(placement(store, 'b')).toEqual({ size: { w: 123 }, mine: 1 });
  });

  it('puts back what the app wrote between two steps of the drag', async () => {
    const { container, store } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-a', [[20, 0]]);
    await act(async () => store.patchPlacement(id('a'), { size: { w: 150 } }));
    await act(async () => fireEvent.pointerMove(window, at(130, 100)));
    expect(placement(store, 'a')).not.toEqual({ size: { w: 150 } });
    await pressEscape();
    expect(placement(store, 'a')).toEqual({ size: { w: 150 } });
    expect(placement(store, 'b')).toEqual({ size: { w: 200 } });
  });

  it('keeps the sizes and reports them when a lock taken mid-drag forbids putting them back', async () => {
    const { container, store, heard } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-a', [[20, 0]]);
    const reached = placement(store, 'a');
    await act(async () => {
      store.setLock(id('b'), { resize: true });
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(placement(store, 'a')).toEqual(reached);
    expect(heard).toEqual([['a', 'b']]);
  });

  it('keeps the sizes and reports them when the seam goes away mid-drag', async () => {
    const { container, store, heard, unmount } = mount('strip', NEIGHBOR, ROW);
    await drag(container, 'resize-x-a', [[20, 0]]);
    const reached = placement(store, 'a');
    expect(reached).not.toEqual({ size: { w: 200 } });
    unmount();
    expect(placement(store, 'a')).toEqual(reached);
    expect(heard).toEqual([['a', 'b']]);
  });

  it('reports a surviving neighbor after the first pane disappears', async () => {
    const { container, store, heard } = mount('strip', NEIGHBOR, [
      ['a', {}, { hints: { preferredSize: { w: 200, h: 100 } } }],
      ['b', {}, { hints: { preferredSize: { w: 200, h: 100 } } }],
    ]);
    await drag(container, 'resize-x-a', [[20, 0]]);
    expect(placement(store, 'b')?.size).toBeDefined();
    await act(async () => store.unregisterNode(id('a')));
    expect(heard).toEqual([['b']]);
  });

  it('does not report a grid seam that finishes at its initial track sizes', async () => {
    const tracks = { cols: [100, 100, 100] };
    const { container, store, heard } = mount(
      'grid',
      { cols: 3, resizable: true, tracks },
      ['a', 'b', 'c'].map((name) => [name, {}] as const),
    );
    const seam = container.querySelector<HTMLElement>('[data-affordance-hit="track-x-0"]')!;
    const config = () => store.truth.getNode(Z)?.container?.config as Record<string, unknown>;
    await act(async () => fireEvent.keyDown(seam, { key: 'ArrowLeft' }));
    expect(config().tracks).not.toEqual(tracks);
    await act(async () => fireEvent.keyDown(seam, { key: 'ArrowRight' }));
    expect(config().tracks).toEqual(tracks);
    await act(async () => fireEvent.keyUp(seam, { key: 'ArrowRight' }));
    expect(heard).toEqual([]);
  });

  it("restores a grid's tracks and leaves the rest of its config alone", async () => {
    const tracks = { cols: [100, 100, '1fr'] };
    const { container, store } = mount(
      'grid',
      { cols: 3, resizable: true, tracks },
      ['a', 'b', 'c'].map((name) => [name, {}] as const),
    );
    await drag(container, 'track-x-0', [
      [10, 0],
      [30, 0],
    ]);
    const config = () => store.truth.getNode(Z)?.container?.config as Record<string, unknown>;
    expect(config().tracks).not.toEqual(tracks);
    await act(async () => store.updateContainerConfig(Z, { gap: 4 }));
    await pressEscape();
    expect(config()).toEqual({ cols: 3, resizable: true, tracks, gap: 4 });
  });

  it('puts a desktop window back where it was, moved or resized from its left edge', async () => {
    const was = { x: 100, y: 20, size: { w: 200, h: 100 } };
    const { container, store } = mount('desktop', { drag: true, resizable: true }, [['a', was]]);
    const found = hits(container).filter((h) => /drag:a|resize/.test(h ?? ''));
    expect(found.length).toBeGreaterThan(4);
    for (const hit of found) {
      await drag(container, hit!, [
        [-10, -5],
        [-25, -10],
      ]);
      expect(placement(store, 'a'), hit).not.toMatchObject(was);
      await pressEscape();
      expect(placement(store, 'a'), hit).toMatchObject(was);
    }
  });

  it('hands a controlled pane its old placement', async () => {
    const store = new Store();
    const handed: unknown[] = [];
    const was = { size: { w: 200 } };
    function App() {
      const [a, setA] = useState<Record<string, unknown>>(was);
      return (
        <Zone id={Z} strategyId="strip" config={NEIGHBOR} viewport={{ w: 600, h: 200 }} affordances>
          <Panel
            id={id('a')}
            placement={a}
            onPlacementChange={(next: Record<string, unknown>) => {
              handed.push(next);
              setA(next);
            }}
          />
          <Panel id={id('b')} />
        </Zone>
      );
    }
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={strategies}>
          <App />
        </StrategyRegistryProvider>
      </Provider>,
    );
    await act(async () => {});
    await drag(container, 'resize-x-a', [[20, 0]]);
    expect(handed.at(-1)).not.toEqual(was);
    await pressEscape();
    expect(handed.at(-1)).toEqual(was);
    expect(placement(store, 'a')).toEqual(was);
  });

  describe('with a placement its owner commits', () => {
    const was = { size: { w: 200 } };
    /** `answer` is what the owner makes of each proposal, held back until `flush` when `late`. */
    async function owned(answer: (w: number) => number, late = false) {
      const store = new Store();
      const handed: number[] = [];
      const owed: (() => void)[] = [];
      let set: (w: number) => void = () => {};
      function App() {
        const [w, setW] = useState(200);
        set = setW;
        return (
          <Zone
            id={Z}
            strategyId="strip"
            config={NEIGHBOR}
            viewport={{ w: 600, h: 200 }}
            affordances
          >
            <Panel
              id={id('a')}
              placement={{ size: { w } }}
              onPlacementChange={(next, change) => {
                const { w: asked } = next.size as { w: number };
                handed.push(asked);
                const land = () => {
                  const width = answer(asked);
                  if (width !== asked) change.acknowledge?.({ size: { w: width } });
                  setW(width);
                };
                if (late) owed.push(land);
                else land();
              }}
            />
            <Panel id={id('b')} />
          </Zone>
        );
      }
      const { container } = render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={strategies}>
            <App />
          </StrategyRegistryProvider>
        </Provider>,
      );
      await act(async () => {});
      const flush = () =>
        act(async () => {
          for (const land of owed.splice(0)) land();
        });
      return { store, container, handed, flush, set: (w: number) => act(async () => set(w)) };
    }

    it.each<[string, (w: number) => number]>([
      ['as proposed', (w) => w],
      ['clamped', (w) => Math.min(w, 210)],
    ])('restores what it committed %s', async (_name, answer) => {
      const { store, container, handed } = await owned(answer);
      await drag(container, 'resize-x-a', [
        [20, 0],
        [40, 0],
      ]);
      expect(placement(store, 'a')).toEqual({ size: { w: answer(handed.at(-1)!) } });
      await pressEscape();
      expect(placement(store, 'a')).toEqual(was);
    });

    it('reports the width that stands when the owner throws during cancellation', async () => {
      const failure = new Error('refused original width');
      const { store, container } = await owned((w) => {
        if (w === 200) throw failure;
        return w;
      });
      const report = vi.fn();
      store.events.on('seam.resized', report);
      const errors: unknown[] = [];
      const onError = (event: ErrorEvent) => {
        if (event.error !== failure) return;
        errors.push(event.error);
        event.preventDefault();
      };
      window.addEventListener('error', onError);
      try {
        await drag(container, 'resize-x-a', [[20, 0]]);
        const reached = placement(store, 'a');
        expect(reached).not.toEqual(was);
        await pressEscape();
        expect(errors).toEqual([failure]);
        expect(placement(store, 'a')).toEqual(reached);
        expect(report).toHaveBeenCalledWith(
          expect.objectContaining({ resized: expect.arrayContaining([id('a')]) }),
        );
      } finally {
        window.removeEventListener('error', onError);
      }
    });

    it('restores after two clamped answers arrive after their proposals', async () => {
      const { store, container, handed, flush } = await owned((w) => (w === 200 ? w : w - 5), true);
      await drag(container, 'resize-x-a', [
        [20, 0],
        [40, 0],
      ]);
      await flush();
      expect(placement(store, 'a')).toEqual({ size: { w: handed.at(-1)! - 5 } });
      await pressEscape();
      await flush();
      expect(placement(store, 'a')).toEqual(was);
    });

    it('hands back the old size before it has committed any', async () => {
      const { store, container, handed, flush } = await owned((w) => w, true);
      await drag(container, 'resize-x-a', [
        [20, 0],
        [40, 0],
      ]);
      expect(placement(store, 'a')).toEqual(was);
      await pressEscape();
      expect(handed.at(-1)).toBe(200);
      await flush();
      expect(placement(store, 'a')).toEqual(was);
    });

    it('keeps a size set after its answer', async () => {
      const { store, container, handed, set } = await owned((w) => w);
      await drag(container, 'resize-x-a', [[20, 0]]);
      await set(150);
      const asked = handed.length;
      await pressEscape();
      expect(placement(store, 'a')).toEqual({ size: { w: 150 } });
      expect(handed).toHaveLength(asked);
    });
  });

  it.each(['stateful', 'reducing'])(
    'puts back state the handler wrote straight to the store (%s)',
    async (strategyId) => {
      const { container, store, heard } = mount(strategyId, {}, [['a', {}]]);
      store.setContainerState(Z, 1);
      const state = () => store.truth.getContainerState(Z);
      await drag(container, 'grow', [
        [5, 0],
        [9, 0],
      ]);
      const reached = strategyId === 'reducing' ? 23 : 3;
      expect(state()).toBe(reached);
      await pressEscape();
      expect(state()).toBe(1);
      expect(heard).toEqual([]);

      await drag(container, 'grow', [
        [5, 0],
        [9, 0],
      ]);
      await release();
      expect(state()).toBeGreaterThanOrEqual(reached);
      expect(heard).toHaveLength(1);
    },
  );

  it("puts back a strategy's own number, unless the app changed it", async () => {
    for (const newer of [undefined, 9]) {
      const { container, store, unmount } = mount('counter', 1 as never, [['a', {}]]);
      const config = () => store.truth.getNode(Z)?.container?.config;
      await drag(container, 'grow', [
        [5, 0],
        [9, 0],
      ]);
      expect(config()).toBe(3);
      if (newer !== undefined) await act(async () => store.updateContainerConfig(Z, newer));
      await pressEscape();
      expect(config()).toBe(newer ?? 1);
      unmount();
    }
  });

  it('does not report a resize for floating pointer or keyboard moves', async () => {
    const { container, heard, store } = mount('floating', {}, [
      ['a', { floating: true }, { hints: { preferredSize: { w: 100, h: 80 } } }],
    ]);
    const name = 'floating:drag:a';
    const handle = container.querySelector<HTMLElement>(`[data-affordance-hit="${name}"]`)!;
    const before = store.truth.getContainerState(Z);
    await act(async () => fireEvent.keyDown(handle, { key: 'ArrowRight' }));
    await act(async () => fireEvent.keyUp(handle, { key: 'ArrowRight' }));
    expect(store.truth.getContainerState(Z)).not.toBe(before);
    await drag(container, name, [[10, 0]]);
    await release();
    expect(heard).toEqual([]);
  });

  it('keeps host shortcuts and follows screen arrows on a reflected move handle', async () => {
    const { container, store } = mount('floating', { snapThreshold: 0 }, [
      ['a', { floating: true }, { hints: { preferredSize: { w: 100, h: 80 } } }],
    ]);
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit="floating:drag:a"]')!;
    handle.style.scale = '-1 1';
    const before = { at: { a: { x: 100, y: 40, anchor: null } } };
    await act(async () => store.setContainerState(Z, before));
    const record = store.truth.getContainerState(Z);
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      expect(fireEvent.keyDown(handle, { key: 'ArrowRight', [modifier]: true })).toBe(true);
    }
    expect(store.truth.getContainerState(Z)).toBe(record);
    await act(async () => fireEvent.keyDown(handle, { key: 'ArrowRight' }));
    await act(async () => fireEvent.keyUp(handle, { key: 'ArrowRight' }));
    expect(store.truth.getContainerState(Z)).toMatchObject({ at: { a: { x: 92, y: 40 } } });
  });

  it('announces the floating position written by a key and ignores a later app move', async () => {
    const { container, store } = mount('floating', { snapThreshold: 0 }, [
      ['a', { floating: true }, { hints: { preferredSize: { w: 100, h: 80 } } }],
    ]);
    const handle = container.querySelector<HTMLElement>('[data-affordance-hit="floating:drag:a"]')!;
    const place = (x: number) =>
      act(async () => {
        const state = store.truth.getContainerState(Z) as { inner: unknown };
        store.setContainerState(Z, { ...state, at: { a: { x, y: 40, anchor: null } } });
      });
    const said = () => handle.nextElementSibling?.textContent;
    await place(0);
    await act(async () => fireEvent.keyDown(handle, { key: 'ArrowLeft' }));
    expect(said()).toBe('');
    await place(100);
    expect(said()).toBe('');
    await act(async () => fireEvent.keyDown(handle, { key: 'ArrowRight' }));
    expect(said()).toMatch(/ at 108, 40$/);
  });

  it.each([
    ['grid', (config: object) => config],
    ['floating', (inner: object) => ({ inner })],
  ])('puts back dragged columns and keeps the rows the app set (%s)', async (strategyId, wrap) => {
    const cols = [100, 100, '1fr'];
    const { container, store } = mount(
      strategyId,
      wrap({ cols: 3, resizable: true, tracks: { cols } }) as Record<string, unknown>,
      ['a', 'b', 'c'].map((name) => [name, {}] as const),
    );
    const read = () => {
      const config = store.truth.getNode(Z)?.container?.config as Record<string, unknown>;
      return ((config.inner ?? config) as { tracks: Record<string, unknown> }).tracks;
    };
    await drag(container, 'track-x-0', [[10, 0]]);
    const dragged = read();
    expect(dragged.cols).not.toEqual(cols);
    await act(async () =>
      store.updateContainerConfig(
        Z,
        wrap({ cols: 3, resizable: true, tracks: { ...dragged, rows: [50] } }),
      ),
    );
    await pressEscape();
    expect(read()).toEqual({ cols, rows: [50] });
  });

  it("restores a workspace root's size", async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const root = this.dataset.workspaceRoot;
      if (root === 'main') return new DOMRect(200, 0, 400, 200);
      return new DOMRect(0, 0, root === 'side' ? 200 : 600, 200);
    });
    const store = new Store();
    const [side, main] = [id('side'), id('main')];
    for (const root of [side, main]) {
      store.registerNode(
        createNode({ id: root, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(root);
    }
    const { container } = render(
      <Provider store={store}>
        <Workspace seams={[{ before: side, after: main, axis: 'x', sizes: 'before' }]}>
          <WorkspaceRoot id={side}>side</WorkspaceRoot>
          <WorkspaceRoot id={main}>main</WorkspaceRoot>
        </Workspace>
      </Provider>,
    );
    await act(async () => {});
    await drag(container, hits(container)[0] ?? 'workspace seam', [[20, 0]]);
    expect(store.truth.getNode(side)?.hints?.size?.w).toBeDefined();
    await pressEscape();
    expect(store.truth.getNode(side)?.hints?.size).toBeUndefined();
  });
});

describe('restoreSeam', () => {
  const seam = { id: 's', kind: 'resize-x', rect: { x: 0, y: 0, w: 1, h: 1, z: 0 } } as const;
  const row = () => {
    const { store } = mount('strip', NEIGHBOR, ROW);
    return { store, before: captureSeam(store, { ...seam, affects: ['a', 'b'] }) };
  };
  const resize = (store: Store, name: string, w: number, force = false) =>
    store.patchPlacement(id(name) as NodeId, { size: { w } }, { force });

  it('undoes only a custom seam’s writes when given the gesture log', () => {
    const { store } = row();
    const host = new ContainerHost(store, Z, new Map([['strip', stripStrategy]]));
    host.setViewport({ w: 800, h: 300 });
    const handle = host.layout().affordances[0]!;
    const before = captureSeam(store, handle);
    const log = createDragLog();
    host.dispatchAffordance(
      { affordanceId: handle.id, kind: 'drag', payload: { dx: 30 } },
      undefined,
      undefined,
      undefined,
      undefined,
      log,
    );
    expect(placement(store, 'a')).not.toEqual(ROW[0]![1]);
    resize(store, 'c', 177);
    expect(restoreSeam(store, before, undefined, log)).toBe(true);
    expect(placement(store, 'a')).toEqual(ROW[0]![1]);
    expect(placement(store, 'c')?.size).toEqual({ w: 177 });
    host.destroy();
  });

  it('ignores a newly locked root whose size did not change', () => {
    const store = new Store();
    for (const name of ['a', 'b']) {
      store.registerNode(createNode({ id: id(name), kind: 'zone', hints: { size: { w: 100 } } }));
    }
    const before = captureSeam(store, { ...seam, affects: ['a', 'b'] });
    store.setHints(id('a'), { size: { w: 150 } });
    store.setLock(id('b'), { resize: true });
    expect(restoreSeam(store, before)).toBe(true);
    expect(store.truth.getNode(id('a'))?.hints?.size).toEqual({ w: 100 });
  });

  it.each(['replace', 'move'])('leaves a pane a preceding placement writer can %s', (change) => {
    const { store, before } = row();
    const destination = id('other');
    store.registerNode(
      createNode({ id: destination, kind: 'zone', container: { strategyId: 'strip', config: {} } }),
    );
    resize(store, 'a', 77);
    resize(store, 'b', 88);
    expect(
      restoreSeam(store, before, (pane, patch, options) => {
        store.patchPlacement(pane, patch, options);
        if (pane !== id('a')) return;
        if (change === 'move')
          store.moveNode(id('b'), destination, undefined, {
            arrivalPlacement: { size: { w: 60 } },
          });
        else {
          store.unregisterNode(id('b'));
          store.registerNode(
            createNode({ id: id('b'), parentId: Z, placement: { size: { w: 60 } } }),
          );
        }
      }),
    ).toBe(true);
    expect(placement(store, 'b')?.size).toEqual({ w: 60 });
  });

  it('puts back every captured size, and removes one that was not there', () => {
    const { store, before } = row();
    for (const name of ['a', 'b', 'c']) resize(store, name, 77);
    expect(restoreSeam(store, before)).toBe(true);
    expect(ROW.map(([name]) => placement(store, name))).toEqual(ROW.map(([, was]) => was));
  });

  it('refuses whole when a pane was locked since, and leaves a departed pane alone', () => {
    const { store, before } = row();
    for (const name of ['a', 'b']) resize(store, name, 77);
    store.setLock(id('b'), { resize: true });
    expect(restoreSeam(store, before)).toBe(false);
    expect(placement(store, 'a')).toEqual({ size: { w: 77 } });
    store.unregisterNode(id('b'));
    expect(restoreSeam(store, before)).toBe(true);
    expect(placement(store, 'a')).toEqual({ size: { w: 200 } });
  });

  it('restores a pane that was locked all along and only held in place', () => {
    const { store } = mount('strip', NEIGHBOR, ROW);
    store.setLock(id('b'), { resize: true });
    const before = captureSeam(store, { ...seam, affects: ['a'] });
    resize(store, 'b', 150, true);
    store.setLock(id('b'), { resize: true, hide: true });
    expect(restoreSeam(store, before)).toBe(true);
    expect(placement(store, 'b')).toEqual({ size: { w: 200 } });
  });
});
