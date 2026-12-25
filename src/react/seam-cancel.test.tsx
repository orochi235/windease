import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  captureSeam,
  createNode,
  desktopStrategy,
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
const strategies = {
  strip: stripStrategy as never,
  grid: gridStrategy as never,
  desktop: desktopStrategy() as never as LayoutStrategy,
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
    expect(restoreSeam(store, before)).toBe(true);
    expect(placement(store, 'b')).toEqual({ size: { w: 200 } });
  });
});
