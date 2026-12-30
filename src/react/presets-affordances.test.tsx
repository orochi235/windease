import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  deserialize,
  desktopStrategy,
  type NodeId,
  type PlacementCommit,
  Store,
  serialize,
  stripStrategy,
} from '../index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { hitArea } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderArgs } from './affordances.js';
import { type ChromeMap, Container } from './index.js';
import { LayoutScope } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const Z = asNodeId('z');
const A = asNodeId('a');
const B = asNodeId('b');

const CONFIG = {
  axis: 'y' as const,
  fill: true,
  resizable: true,
  resizeMode: 'neighbor' as const,
};

function tree(store: Store, zoneProps: Record<string, unknown> = {}) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone
          id={Z}
          strategyId="strip"
          config={CONFIG}
          viewport={{ w: 200, h: 400 }}
          affordances
          {...zoneProps}
        >
          <Panel id={A} meta={{ title: 'Palette 1' }} />
          <Panel id={B} meta={{ title: 'Palette 2' }} />
        </Zone>
      </StrategyRegistryProvider>
    </Provider>
  );
}

const gutter = (c: HTMLElement) => c.querySelector('[role="separator"]') as HTMLElement;
const sizeH = (s: Store, id: NodeId) =>
  (s.getNode(id)?.membership?.placement?.size as { h?: number } | undefined)?.h;

describe('affordances in the declarative path', () => {
  it.each(['x', 'y'] as const)('keeps both coincident %s seams pointer-reachable', (axis) => {
    const extent = axis === 'x' ? 'w' : 'h';
    const point = axis === 'x' ? 'left' : 'top';
    const { affordances } = stripStrategy.layout({
      items: [120, 0, 120].map((size, i) => ({
        id: String(i),
        placement: { size: { [extent]: size } },
      })),
      container: axis === 'x' ? { w: 240, h: 90 } : { w: 90, h: 240 },
      options: { axis, resizeMode: 'neighbor' },
      state: undefined,
    });
    const [before, after] = affordances;
    expect(before?.rect).toMatchObject({ [axis]: 118, [extent]: 2 });
    expect(after?.rect).toMatchObject({ [axis]: 120, [extent]: 2 });
    const leading = hitArea(before!, 4).outerStyle;
    const trailing = hitArea(after!, 4).outerStyle;
    const dimension = axis === 'x' ? 'width' : 'height';
    expect(leading).toMatchObject({ [point]: 114, [dimension]: 6 });
    expect(trailing).toMatchObject({ [point]: 120, [dimension]: 6 });
  });

  it('paints each overlapping pane’s drag control at its own tied depth', () => {
    const strategy: typeof stripStrategy = {
      ...stripStrategy,
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 80, h: 80 }])),
        affordances: items.map(({ id }) => ({
          id: `grip-${id}`,
          childId: id,
          kind: 'drag-xy',
          rect: { x: 0, y: 0, z: 0, w: 80, h: 12 },
        })),
      }),
    };
    const { container } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={{ overlay: strategy as never }}>
          <Zone id={Z} strategyId="overlay" viewport={{ w: 100, h: 100 }} affordances>
            <Panel id={A} />
            <Panel id={B} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    const layers = [A, B].map((id) => {
      const pane = container.querySelector<HTMLElement>(`[data-placement-box="${id}"]`)!;
      const grip = container.querySelector<HTMLElement>(`[data-affordance-hit="grip-${id}"]`)!;
      expect(grip.style.zIndex).toBe(pane.style.zIndex);
      return Number(grip.style.zIndex);
    });
    expect(layers).toEqual([0, 1]);
  });

  it('withholds controls for reserved windows without an imperative renderer', () => {
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ desktop: desktopStrategy() as never }}>
          <Zone
            id={Z}
            strategyId="desktop"
            config={{ controls: ['close', 'minimize'] }}
            viewport={{ w: 500, h: 300 }}
            affordances
          >
            <Panel id={A} placement={{ x: 0, y: 0, size: { w: 160, h: 100 } }} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => {
      store.registerNode(
        createNode({
          kind: 'panel',
          id: B,
          parentId: Z,
          placement: { x: 180, y: 0, size: { w: 160, h: 100 } },
        }),
      );
      store.showNode(B);
      store.flushNow();
    });
    expect(container.querySelector('[data-affordance="desktop:close:a"]')).toBeTruthy();
    expect(container.querySelector('[data-affordance="desktop:minimize:a"]')).toBeTruthy();
    expect(container.querySelector('[data-affordance="desktop:close:b"]')).toBeNull();
    expect(container.querySelector('[data-affordance="desktop:minimize:b"]')).toBeNull();
  });

  it('renders a seam for a Zone that asked for one', () => {
    const { container } = render(tree(new Store()));
    const g = gutter(container);
    expect(g).not.toBeNull();
    expect(g.getAttribute('aria-orientation')).toBe('horizontal');
    expect(g.getAttribute('aria-valuenow')).toBe('200');
  });

  it('names the seam from the panes it moves, same as Container', () => {
    const { container } = render(tree(new Store()));
    expect(gutter(container).getAttribute('aria-label')).toBe('resize Palette 1 and Palette 2');
  });

  it('renders no seam by default', () => {
    const { container } = render(tree(new Store(), { affordances: undefined }));
    expect(container.querySelector('[role="separator"]')).toBeNull();
  });

  it('takes arrow keys, so a Zone seam is keyboard-resizable', () => {
    const store = new Store();
    const { container } = render(tree(store));
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(sizeH(store, A)).toBe(208);
    expect(sizeH(store, B)).toBe(192);
  });

  it('honors affordanceKeyStep', () => {
    const store = new Store();
    const { container } = render(tree(store, { affordanceKeyStep: 25 }));
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(sizeH(store, A)).toBe(225);
  });

  it('a declared placement with no handler is re-forced, reverting the drag', () => {
    // Documents the collision `onPlacementChange` exists to resolve: declaring
    // `placement` makes the JSX the authority, and reconcile runs every render.
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone id={Z} strategyId="strip" config={CONFIG} viewport={{ w: 200, h: 400 }} affordances>
            <Panel id={A} placement={{ size: { h: 100 } }} />
            <Panel id={B} placement={{ size: { h: 100 } }} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(sizeH(store, A)).toBe(100);
  });

  it('takes a renderer that fully replaces the handle', () => {
    const { container } = render(
      tree(new Store(), {
        affordances: ({ affordance }: { affordance: { id: string } }) => (
          <div data-testid="custom" data-id={affordance.id} />
        ),
      }),
    );
    expect(container.querySelector('[data-testid="custom"]')).not.toBeNull();
    expect(container.querySelector('[role="separator"]')).toBeNull();
  });

  it('renders a seam for a Panel promoted to a container', () => {
    class RO {
      constructor(private cb: ResizeObserverCallback) {}
      observe(el: Element) {
        this.cb(
          [{ target: el, contentRect: { width: 200, height: 400 } } as ResizeObserverEntry],
          this as never,
        );
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', RO);
    const store = new Store();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone id={Z} strategyId="strip" config={{ axis: 'y' }} viewport={{ w: 200, h: 400 }}>
            <Panel id={A} container={{ strategyId: 'strip', config: CONFIG }} affordances>
              <Panel id={asNodeId('a1')} placement={{ size: { h: 50 } }} />
              <Panel id={asNodeId('a2')} placement={{ size: { h: 50 } }} />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(gutter(container)).not.toBeNull();
    vi.unstubAllGlobals();
  });

  it('suppresses the seam a resize lock forbids', () => {
    const store = new Store();
    const { container, rerender } = render(tree(store));
    expect(gutter(container)).not.toBeNull();
    store.setLock(A, { resize: true });
    rerender(tree(store));
    expect(container.querySelector('[role="separator"]')).toBeNull();
  });
});

describe('controlled placement in the declarative path', () => {
  function controlledTree(store: Store, onA?: unknown, onB?: unknown) {
    return (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
          <Zone id={Z} strategyId="strip" config={CONFIG} viewport={{ w: 200, h: 400 }} affordances>
            <Panel id={A} {...(onA ? { onPlacementChange: onA as never } : {})} />
            <Panel id={B} {...(onB ? { onPlacementChange: onB as never } : {})} />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
  }

  it('hands a Panel the placement a seam drag would have written', () => {
    const store = new Store();
    const onA = vi.fn();
    const { container } = render(controlledTree(store, onA));

    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });

    expect(onA).toHaveBeenCalledTimes(1);
    expect(onA.mock.calls[0]?.[0]).toEqual({ size: { h: 208 } });
    expect(onA.mock.calls[0]?.[1]).toEqual({
      affordanceId: 'resize-y-a',
      parentId: Z,
      acknowledge: expect.any(Function),
    });
  });

  it('routes placement changes through the actual parent of an externally declared Panel', () => {
    const store = new Store();
    const other = asNodeId('other');
    for (const id of [Z, other]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: CONFIG } }));
      store.showNode(id);
    }
    const strategies = { strip: stripStrategy as never };
    const chrome: ChromeMap = { panel: () => <span /> };
    const commit = vi.fn();
    const { container } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={strategies}>
          <Panel id={A} parentId={Z} onPlacementChange={commit} placement={{ size: { h: 100 } }} />
          <Panel id={B} parentId={Z} />
          <Panel id={asNodeId('other-child')} parentId={other} />
          <Container parentId={Z} chrome={chrome} viewport={{ w: 200, h: 400 }} affordances />
          <Container parentId={other} chrome={chrome} viewport={{ w: 200, h: 400 }} affordances />
        </StrategyRegistryProvider>
      </Provider>,
    );
    const host = (id: NodeId) =>
      container.querySelector<HTMLElement>(`[data-node-container="${id}"]`)!;
    fireEvent.keyDown(gutter(host(Z)), { key: 'ArrowDown' });
    expect(commit).toHaveBeenLastCalledWith(
      { size: { h: 108 } },
      {
        affordanceId: 'resize-y-a',
        parentId: Z,
        acknowledge: expect.any(Function),
      },
    );
    expect(sizeH(store, A)).toBe(100);

    act(() => store.moveNode(A, other, 0));
    fireEvent.keyDown(gutter(host(other)), { key: 'ArrowDown' });
    expect(commit).toHaveBeenLastCalledWith(
      { size: { h: 108 } },
      { affordanceId: 'resize-y-a', parentId: other, acknowledge: expect.any(Function) },
    );
    expect(commit).toHaveBeenCalledTimes(2);
    expect(sizeH(store, A)).toBe(100);
  });

  it('keeps a mounted placement owner after in-place hydration', () => {
    const store = new Store();
    const onA = vi.fn();
    const { container } = render(controlledTree(store, onA));
    const snapshot = serialize(store);
    act(() => deserialize(store, snapshot));

    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });

    expect(onA).toHaveBeenCalledTimes(1);
    expect(onA.mock.calls[0]?.[0]).toEqual({ size: { h: 208 } });
    expect(sizeH(store, A)).toBeUndefined();
  });

  it('reinstates a mounted placement owner on return to its parent', async () => {
    const store = new Store();
    const outside = asNodeId('outside');
    store.registerNode(
      createNode({ id: outside, container: { strategyId: 'strip', config: CONFIG } }),
    );
    store.showNode(outside);
    const onA = vi.fn();
    const { container } = render(controlledTree(store, onA));
    await act(async () => store.moveNode(A, outside));
    await act(async () => store.moveNode(A, Z, 0));
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(onA.mock.calls[0]?.[0]).toEqual({ size: { h: 208 } });
    expect(sizeH(store, A)).toBeUndefined();
  });

  it('feeds a pinned pane a placement bag it can accept without changing its pin', () => {
    const store = new Store();
    const commit = vi.fn();
    function Host() {
      const [placement, setPlacement] = useState<Readonly<Record<string, unknown>>>({});
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Zone
              id={Z}
              strategyId="strip"
              config={CONFIG}
              viewport={{ w: 200, h: 400 }}
              affordances
            >
              <Panel
                id={A}
                pinned
                placement={placement}
                onPlacementChange={(next) => {
                  commit(next);
                  setPlacement(next);
                }}
              />
              <Panel id={B} />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const { container } = render(<Host />);
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(commit).toHaveBeenCalledWith({ size: { h: 208 } });
    expect(sizeH(store, A)).toBe(208);
    expect(store.getPinnedIndex(A)).toBe(0);
  });

  it('removes the placement fields that disappear from a controlled zoom result', () => {
    const store = new Store();
    const strategies = { desktop: desktopStrategy() as never };
    function Host() {
      const [placement, setPlacement] = useState<Readonly<Record<string, unknown>>>({});
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={strategies}>
            <Zone
              id={Z}
              strategyId="desktop"
              config={{ controls: ['zoom'] }}
              viewport={{ w: 200, h: 150 }}
              affordances
            >
              <Panel
                id={A}
                placement={placement}
                onPlacementChange={setPlacement}
                hints={{ preferredSize: { w: 80, h: 60 } }}
              />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const { container } = render(<Host />);
    const toggle = () => container.querySelector('[data-affordance-hit="desktop:zoom:a"]')!;
    fireEvent.click(toggle());
    expect(store.getPlacement(A)).toMatchObject({ x: 0, y: 0, size: { w: 200, h: 150 } });
    expect(store.getPlacement(A)?.zoomRecord).toBeDefined();
    fireEvent.click(toggle());
    expect(store.getPlacement(A)).toEqual({});
  });

  it.each(['exact', 'cloned', 'edited', 'refused'] as const)(
    'restores an uncontrolled zoom after controlled placement is enabled (%s)',
    (reply) => {
      const store = new Store();
      const strategies = { desktop: desktopStrategy() as never };
      function Host({ controlled, tick }: { controlled: boolean; tick: number }) {
        const [placement, setPlacement] = useState<Readonly<Record<string, unknown>>>({});
        return (
          <Provider store={store}>
            <StrategyRegistryProvider strategies={strategies}>
              <Zone
                id={Z}
                strategyId="desktop"
                config={{ controls: ['zoom'] }}
                viewport={{ w: 200, h: 150 }}
                affordances
              >
                <Panel
                  id={A}
                  meta={{ tick }}
                  hints={{ preferredSize: { w: 80, h: 60 } }}
                  {...(controlled
                    ? {
                        placement: { ...placement },
                        onPlacementChange: (next: Readonly<Record<string, unknown>>) => {
                          if (reply === 'exact') setPlacement(next);
                          if (reply === 'cloned') setPlacement({ ...next });
                          if (reply === 'edited') setPlacement({ ...next, tag: 'accepted' });
                        },
                      }
                    : {})}
                />
              </Zone>
            </StrategyRegistryProvider>
          </Provider>
        );
      }
      const { container, rerender } = render(<Host controlled={false} tick={0} />);
      const toggle = () => container.querySelector('[data-affordance-hit="desktop:zoom:a"]')!;
      fireEvent.click(toggle());
      expect(store.getPlacement(A)).toMatchObject({ size: { w: 200, h: 150 } });

      rerender(<Host controlled tick={0} />);
      expect(store.getPlacement(A)?.zoomRecord).toBeDefined();
      fireEvent.click(toggle());
      rerender(<Host controlled tick={1} />);

      if (reply === 'refused') {
        expect(store.getPlacement(A)?.zoomRecord).toBeDefined();
      } else {
        expect(store.getPlacement(A)).toEqual(reply === 'edited' ? { tag: 'accepted' } : {});
        act(() => store.patchPlacement(A, { unrelated: 9 }));
        rerender(<Host controlled tick={2} />);
        expect(store.getPlacement(A)).toMatchObject({ unrelated: 9 });
      }
    },
  );

  it('leaves the store untouched, so the host is the only writer', () => {
    const store = new Store();
    const { container } = render(
      controlledTree(
        store,
        () => {},
        () => {},
      ),
    );

    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });

    expect(sizeH(store, A)).toBeUndefined();
    expect(sizeH(store, B)).toBeUndefined();
  });

  it('a controlled Panel does not stop its uncontrolled sibling committing', () => {
    const store = new Store();
    const onA = vi.fn();
    const { container } = render(controlledTree(store, onA));

    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });

    expect(onA.mock.calls[0]?.[0]).toEqual({ size: { h: 208 } });
    expect(sizeH(store, A)).toBeUndefined();
    expect(sizeH(store, B)).toBe(192);
  });

  it('a controlled size the host feeds back is what renders', () => {
    // The round trip the pattern exists for: gesture -> host state -> re-render.
    const store = new Store();
    function Host() {
      const [h, setH] = useState(100);
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Zone
              id={Z}
              strategyId="strip"
              config={CONFIG}
              viewport={{ w: 200, h: 400 }}
              affordances
            >
              <Panel
                id={A}
                placement={{ size: { h } }}
                onPlacementChange={(next) => setH((next as { size: { h: number } }).size.h)}
              />
              <Panel id={B} placement={{ size: { h: 100 } }} />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const { container } = render(<Host />);
    fireEvent.keyDown(gutter(container), { key: 'ArrowDown' });
    expect(gutter(container).getAttribute('aria-valuenow')).toBe('108');
  });
});

describe('placement control registration', () => {
  it('keeps the explicit parent controlled in a custom scope when a second view mounts', () => {
    const store = new Store();
    store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: CONFIG } }));
    store.showNode(Z);
    const handlers = new Map<NodeId, PlacementCommit>();
    const onPlacementChange = vi.fn();
    const layout = {
      containerId: Z,
      placements: new Map(),
      unplaced: [],
      settleMs: 0,
      registerPlacementControl(id: NodeId, handler: PlacementCommit) {
        handlers.set(id, handler);
        return () => {
          handlers.delete(id);
        };
      },
    };
    const strategies = { strip: stripStrategy as never };
    const tree = (second: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={strategies}>
          <LayoutScope value={layout}>
            <Panel id={A} parentId={Z} onPlacementChange={onPlacementChange} />
          </LayoutScope>
          {second && <Container parentId={Z} viewport={{ w: 200, h: 400 }} />}
        </StrategyRegistryProvider>
      </Provider>
    );
    const { rerender } = render(tree(false));
    const custom = handlers.get(A);
    expect(custom).toBeDefined();
    rerender(tree(true));
    expect(handlers.get(A)).toBe(custom);
    const proposal = { size: { h: 108 } };
    const change = { parentId: Z, affordanceId: 'custom-gutter' };
    custom?.(proposal, change);
    expect(onPlacementChange).toHaveBeenCalledWith(proposal, change);
  });

  it('keeps omitted fields and removes only explicitly undefined placement fields', () => {
    const store = new Store();
    const onPlacementChange = vi.fn();
    const tree = (placement?: Record<string, unknown>) => (
      <Provider store={store}>
        <Zone id={Z} hints={{ render: 'flow' }}>
          <Panel
            id={A}
            {...(placement ? { placement } : {})}
            onPlacementChange={onPlacementChange}
          />
        </Zone>
      </Provider>
    );
    const { rerender } = render(tree({ size: { h: 100 } }));
    act(() => store.patchPlacement(A, { x: 9 }));
    rerender(tree({}));
    expect(sizeH(store, A)).toBe(100);
    rerender(tree({ size: undefined }));
    expect(store.getPlacement(A)).toEqual({ x: 9 });
  });

  it('does not re-register on every render for an inline handler', () => {
    // An inline arrow is a new function each render; depending on its identity
    // would tear the control down and rebuild it on every one.
    const store = new Store();
    const spy = vi.fn(() => {});
    const register = vi.spyOn(ContainerHost.prototype, 'registerPlacementControl');
    // Hoisted: an inline object rebuilds the registry, and with it every
    // ContainerHost in the tree, which would re-register for its own reasons.
    const strategies = { strip: stripStrategy as never };
    function Tree({ tick }: { tick: number }) {
      return (
        <Provider store={store}>
          <StrategyRegistryProvider strategies={strategies}>
            <Zone
              id={Z}
              strategyId="strip"
              config={CONFIG}
              viewport={{ w: 200, h: 400 }}
              affordances
            >
              <Panel id={A} meta={{ tick }} onPlacementChange={() => spy()} />
              <Panel id={B} />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>
      );
    }
    const { rerender } = render(<Tree tick={0} />);
    const afterMount = register.mock.calls.length;
    rerender(<Tree tick={1} />);
    rerender(<Tree tick={2} />);
    expect(register.mock.calls.length).toBe(afterMount);

    // Still live, and still calling the newest closure.
    fireEvent.keyDown(gutter(document.body), { key: 'ArrowDown' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sizeH(store, A)).toBeUndefined();
    register.mockRestore();
  });
});

it.each([false, true])(
  'reports writes outside the active seam at release (custom %s)',
  (custom) => {
    const store = new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } });
    const side = asNodeId('other-side');
    store.registerNode(createNode({ id: side }));
    store.flushNow();
    const active = vi.fn();
    let args!: AffordanceRenderArgs;
    const resize = vi.fn<AffordanceRenderArgs['dispatch']>((_event, written, _held, permits) => {
      if (permits && !permits(seam)) return;
      written?.add(side);
      store.setHints(side, { size: { w: 24 } });
    });
    const seam = {
      id: 'resize',
      kind: 'resize-x',
      rect: { x: 10, y: 0, z: 0, w: 3, h: 30 },
      bounds: {
        orientation: 'horizontal' as const,
        valueNow: 10,
        valueMin: 0,
        valueMax: 100,
        atMin: false,
        atMax: false,
      },
    };
    const { getByRole } = render(
      <AffordanceLayer
        store={store}
        hitPad={4}
        keyStep={1}
        tabStop
        onActiveChange={active}
        affordances={[seam]}
        render={
          custom
            ? (next) => {
                args = next;
                return null;
              }
            : true
        }
        dispatch={resize}
      />,
    );
    if (custom) {
      args.onActive(true);
      args.dispatch({ affordanceId: seam.id, kind: 'drag', payload: { dx: 8 } });
      args.onActive(false, true);
    } else {
      const handle = getByRole('separator');
      handle.getBoundingClientRect = () => DOMRect.fromRect({ x: 7, width: 11, height: 30 });
      fireEvent.pointerDown(handle, { pointerId: 1, clientX: 11 });
      fireEvent.pointerMove(handle, { pointerId: 1, clientX: 19 });
      fireEvent.pointerUp(handle, { pointerId: 1, clientX: 19 });
    }
    expect(resize).toHaveBeenCalled();
    expect(store.getPending(side)).not.toBeNull();
    expect(active).toHaveBeenLastCalledWith(null, true, [side]);
  },
);

it('refuses a held custom dispatch after a resize participant is replaced before rendering', () => {
  const store = new Store();
  store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: A, parentId: Z }));
  store.showNode(A);
  let custom!: AffordanceRenderArgs;
  const dispatch = vi.fn();
  render(
    <AffordanceLayer
      store={store}
      parentId={Z}
      hitPad={0}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'resize',
          kind: 'resize-x',
          rect: { x: 0, y: 0, z: 0, w: 3, h: 10 },
          resizeParticipants: [A],
        },
      ]}
      render={(args) => {
        custom = args;
        return null;
      }}
      dispatch={dispatch}
    />,
  );
  const held = custom.dispatch;
  const drag = { affordanceId: 'resize', kind: 'drag', payload: { dx: 8 } } as const;
  held(drag);
  expect(dispatch).toHaveBeenCalledTimes(1);
  act(() => {
    store.transact(() => {
      store.unregisterNode(A);
      store.registerNode(createNode({ id: A, parentId: Z }));
      store.showNode(A);
    });
    held(drag);
  });
  expect(dispatch).toHaveBeenCalledTimes(1);
});

it('refuses a held custom drag when its live seam changes participants', () => {
  const store = new Store({ clock: new FakeClock(), throttle: { notifyMs: 100 } });
  store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
  const c = asNodeId('c');
  for (const id of [A, B, c]) {
    store.registerNode(createNode({ id, parentId: Z }));
    store.showNode(id);
  }
  store.flushNow();
  const affordance = {
    id: 'resize',
    kind: 'resize-x',
    rect: { x: 0, y: 0, z: 0, w: 3, h: 10 },
    resizeParticipants: [A, B],
  };
  let custom!: AffordanceRenderArgs;
  const resize = vi.fn();
  const dispatch: AffordanceRenderArgs['dispatch'] = (_event, _written, _held, permits) => {
    const pair = store.truth
      .getChildren(Z)
      .slice(0, 2)
      .map(({ id }) => id);
    if (permits?.({ ...affordance, resizeParticipants: pair }) ?? true) resize();
  };
  render(
    <AffordanceLayer
      store={store}
      parentId={Z}
      hitPad={0}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[affordance]}
      render={(args) => {
        custom = args;
        return null;
      }}
      dispatch={dispatch}
    />,
  );
  const held = custom.dispatch;
  const drag = { affordanceId: affordance.id, kind: 'drag', payload: { dx: 8 } } as const;
  held(drag);
  expect(resize).toHaveBeenCalledOnce();
  act(() => {
    store.setChildOrder(Z, [A, c, B]);
    expect(store.published.getChildren(Z).map(({ id }) => id)).toEqual([A, B, c]);
    held(drag);
  });
  expect(resize).toHaveBeenCalledOnce();
});

it('refuses a held childless click after its strategy is replaced', async () => {
  const store = new Store();
  store.registerNode(createNode({ id: Z, container: { strategyId: 'page-1', config: {} } }));
  const dispatch = vi.fn();
  const { getByRole } = render(
    <AffordanceLayer
      store={store}
      parentId={Z}
      hitPad={0}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[
        { id: 'page:2', kind: 'click', rect: { x: 0, y: 0, z: 0, w: 10, h: 10 }, label: 'Page 2' },
      ]}
      render
      dispatch={dispatch}
    />,
  );
  const button = getByRole('button', { name: 'Page 2' });
  fireEvent.pointerDown(button, { button: 0 });
  act(() => store.setStrategy(Z, 'page-2'));
  fireEvent.click(button, { detail: 1 });
  expect(dispatch).not.toHaveBeenCalled();
  // Drawn for the new strategy once the store has published it.
  await act(async () => {});
  fireEvent.pointerDown(button, { button: 0 });
  fireEvent.click(button, { detail: 1 });
  expect(dispatch).toHaveBeenCalledOnce();
});

it('retires a held custom reveal when its slot offers another hidden pane', async () => {
  const store = new Store();
  store.registerNode(createNode({ id: Z, container: { strategyId: 'strip', config: {} } }));
  for (const id of [A, B]) {
    store.registerNode(createNode({ id, parentId: Z }));
    store.showNode(id);
    store.hideNode(id);
  }
  let custom!: AffordanceRenderArgs;
  const layer = (hidden: NodeId) => (
    <AffordanceLayer
      store={store}
      parentId={Z}
      hitPad={0}
      keyStep={1}
      tabStop
      onActiveChange={() => {}}
      affordances={[
        {
          id: 'slot',
          kind: 'resize-x',
          rect: { x: 0, y: 0, z: 0, w: 4, h: 10 },
          reveal: { id: hidden, threshold: 4, direction: 1 },
        },
      ]}
      render={(args) => {
        custom = args;
        return null;
      }}
      dispatch={() => {}}
    />
  );
  const { rerender } = render(layer(A));
  const held = custom.reveal!;
  await act(async () => store.showNode(A));
  rerender(layer(B));
  act(held);
  expect(store.truth.getNode(B)?.lifecycle.state).toBe('hidden');
  act(custom.reveal!);
  expect(store.truth.getNode(B)?.lifecycle.state).toBe('visible');
});
