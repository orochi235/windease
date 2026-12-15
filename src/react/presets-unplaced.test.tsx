import { act, cleanup, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  type GeometrySource,
  Store,
  stackStrategy,
  stripStrategy,
} from '../index.js';
import { GeometryProvider, useGeometrySource } from './focus/useGeometrySource.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const STRATEGIES = { stack: stackStrategy as never, strip: stripStrategy as never };

/** Whether `el` or an ancestor is taken out of rendering. */
const displayed = (el: HTMLElement | null) => {
  for (let at = el; at; at = at.parentElement) if (at.style.display === 'none') return false;
  return el !== null;
};

describe('a child a strategy withheld', () => {
  it('retains an inactive imperative editor that mounted for offscreen measurement', () => {
    const store = new Store();
    const root = asNodeId('root');
    const inactive = asNodeId('inactive');
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={root}
            strategyId="stack"
            viewport={{ w: 200, h: 150 }}
            renderImperative={(node) => <input data-testid={node.id} />}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => {
      const active = asNodeId('active');
      store.registerNode(createNode({ id: active, parentId: root }));
      store.showNode(active);
      store.registerNode(
        createNode({ id: inactive, parentId: root, hints: { sizing: { h: 'content' } } }),
      );
      store.showNode(inactive);
      store.flushNow();
    });
    const input = getByTestId(inactive) as HTMLInputElement;
    expect(input.closest('[inert]')).not.toBeNull();
    input.value = 'draft';
    act(() => store.hideNode(inactive));
    expect(input.isConnected).toBe(true);
    expect(displayed(input)).toBe(false);
    act(() => store.showNode(inactive));
    expect(getByTestId(inactive)).toBe(input);
    expect(input.value).toBe('draft');
  });

  it('retains an imperative editor when its content sizing is enabled', () => {
    const store = new Store();
    const root = asNodeId('root');
    const editor = asNodeId('editor');
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={root}
            strategyId="strip"
            viewport={{ w: 200, h: 150 }}
            renderImperative={() => <input data-testid="editor" />}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => {
      store.registerNode(createNode({ id: editor, parentId: root }));
      store.showNode(editor);
      store.flushNow();
    });
    const input = getByTestId('editor') as HTMLInputElement;
    input.value = 'draft';
    act(() => store.setHints(editor, { sizing: { h: 'content' } }));
    expect(getByTestId('editor')).toBe(input);
    expect(input.value).toBe('draft');
    expect(input.closest('.windease-measure')).not.toBeNull();
  });

  it('publishes a container Panel’s focus geometry only for children it renders', () => {
    const store = new Store();
    const root = asNodeId('root');
    const tray = asNodeId('tray');
    const shown = asNodeId('shown');
    const undrawn = asNodeId('undrawn');
    let geometry!: GeometrySource;
    function Capture() {
      geometry = useGeometrySource();
      return null;
    }
    class Observer {
      constructor(private callback: ResizeObserverCallback) {}
      observe(element: Element) {
        this.callback(
          [{ target: element, contentRect: new DOMRect(0, 0, 200, 150) } as ResizeObserverEntry],
          this as never,
        );
      }
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', Observer);
    try {
      render(
        <Provider store={store}>
          <StrategyRegistryProvider strategies={STRATEGIES}>
            <GeometryProvider>
              <Capture />
              <Zone id={root} strategyId="strip" viewport={{ w: 204, h: 154 }}>
                <Panel id={tray} container={{ strategyId: 'strip', config: { fill: true } }}>
                  <Panel id={shown} />
                </Panel>
              </Zone>
            </GeometryProvider>
          </StrategyRegistryProvider>
        </Provider>,
      );
      act(() => {
        store.registerNode(createNode({ id: undrawn, parentId: tray, focus: true }));
        store.showNode(undrawn);
        store.flushNow();
      });
      expect(geometry.rectOf(shown)).not.toBeNull();
      expect(geometry.rectOf(undrawn)).toBeNull();
      expect(geometry.isPlaced?.(undrawn)).toBe(false);
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it('keeps a rendered imperative tab mounted when the stack withholds it', () => {
    const store = new Store();
    const root = asNodeId('root');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={root}
            strategyId="stack"
            viewport={{ w: 200, h: 150 }}
            renderImperative={(node) => <input data-testid={node.id} />}
          />
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => {
      for (const id of [a, b]) {
        store.registerNode(createNode({ id, parentId: root }));
        store.showNode(id);
      }
      store.setActiveChild(root, a);
      store.flushNow();
    });
    const editor = getByTestId('a') as HTMLInputElement;
    editor.value = 'draft';

    act(() => {
      store.setActiveChild(root, b);
      store.flushNow();
    });
    expect(displayed(editor)).toBe(false);
    expect(editor.isConnected).toBe(true);
    act(() => {
      store.setActiveChild(root, a);
      store.flushNow();
    });
    expect(getByTestId('a')).toBe(editor);
    expect(editor.value).toBe('draft');
    expect(displayed(editor)).toBe(true);
  });

  it('renders a visible content-sized imperative pane in flow without an offscreen box', () => {
    const store = new Store();
    const root = asNodeId('flow');
    const renderImperative = vi.fn(() => <p data-testid="visible-content">Visible child</p>);
    const { getByTestId } = render(
      <Provider store={store}>
        <Zone id={root} hints={{ render: 'flow' }} renderImperative={renderImperative} />
      </Provider>,
    );
    const child = asNodeId('sized');
    act(() => {
      store.registerNode(
        createNode({ id: child, parentId: root, hints: { sizing: { h: 'content' } } }),
      );
      store.showNode(child);
      store.flushNow();
    });

    const box = getByTestId('visible-content').closest<HTMLElement>('[data-node="sized"]');
    expect(box).toBeTruthy();
    expect(displayed(box)).toBe(true);
    expect(box?.style.position).toBe('');
    expect(box?.hasAttribute('inert')).toBe(false);
  });

  it('keeps imperative chrome and editor state through a switch to CSS flow', () => {
    const store = new Store();
    const root = asNodeId('root');
    const tree = (flow: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={root}
            strategyId="strip"
            config={{ fill: true, reorder: true }}
            hints={flow ? { render: 'flow' } : {}}
            style={{ display: 'grid' }}
            viewport={{ w: 200, h: 150 }}
            renderImperative={(node) => <input data-testid={node.id} />}
          />
        </StrategyRegistryProvider>
      </Provider>
    );
    const { getByTestId, rerender } = render(tree(false));
    act(() => {
      for (const id of [asNodeId('a'), asNodeId('b')]) {
        store.registerNode(createNode({ id, parentId: root }));
        store.showNode(id);
      }
      store.flushNow();
    });
    const input = getByTestId('a') as HTMLInputElement;
    const box = input.closest<HTMLElement>('[data-placement-box]');
    expect(box?.style.position).toBe('absolute');
    input.value = 'draft';

    rerender(tree(true));

    expect(getByTestId('a')).toBe(input);
    expect(input.value).toBe('draft');
    expect(input.closest('[data-placement-box]')).toBe(box);
    expect(box?.getAttribute('data-node')).toBe('a');
    expect(box?.style.position).toBe('');
    expect(box?.style.order).toBe('0');
    act(() => {
      store.reorderInParent(asNodeId('a'), 1);
      store.flushNow();
    });
    expect(box?.style.order).toBe('1');
  });

  it('is not displayed', () => {
    const { queryByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('z')}
            strategyId="stack"
            config={{ activeId: 'b', headerSize: 24 }}
            viewport={{ w: 300, h: 200 }}
          >
            <Panel id={asNodeId('a')} data-testid="a" />
            <Panel id={asNodeId('b')} data-testid="b" />
            <Panel id={asNodeId('c')} data-testid="c" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(displayed(queryByTestId('b'))).toBe(true);
    expect(displayed(queryByTestId('a'))).toBe(false);
    expect(displayed(queryByTestId('c'))).toBe(false);
  });

  it('follows activeId when the store changes it', () => {
    const store = new Store();
    const { queryByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('z')}
            strategyId="stack"
            config={{ activeId: 'a', headerSize: 24 }}
            viewport={{ w: 300, h: 200 }}
          >
            <Panel id={asNodeId('a')} data-testid="a" />
            <Panel id={asNodeId('b')} data-testid="b" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(displayed(queryByTestId('a'))).toBe(true);
    expect(displayed(queryByTestId('b'))).toBe(false);
    act(() => {
      store.updateContainerConfig(asNodeId('z'), { activeId: 'b' });
    });
    expect(displayed(queryByTestId('b'))).toBe(true);
    expect(displayed(queryByTestId('a'))).toBe(false);
  });

  it('keeps its content mounted across a switch away and back', () => {
    const store = new Store();
    const mounts: string[] = [];
    function Probe({ name }: { name: string }) {
      useEffect(() => {
        mounts.push(`mount ${name}`);
        return () => {
          mounts.push(`unmount ${name}`);
        };
      }, [name]);
      return null;
    }
    render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('z')}
            strategyId="stack"
            config={{ activeId: 'a', headerSize: 24 }}
            viewport={{ w: 300, h: 200 }}
          >
            <Panel id={asNodeId('a')}>
              <Probe name="a" />
            </Panel>
            <Panel id={asNodeId('b')}>
              <Probe name="b" />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    act(() => store.updateContainerConfig(asNodeId('z'), { activeId: 'b' }));
    act(() => store.updateContainerConfig(asNodeId('z'), { activeId: 'a' }));
    expect(mounts).toEqual(['mount a', 'mount b']);
  });
});

describe('a hidden child of a laid-out zone', () => {
  function Probe({ onMount }: { onMount: (() => void) | undefined }) {
    // biome-ignore lint/correctness/useExhaustiveDependencies: counts mounts, not prop changes.
    useEffect(() => onMount?.(), []);
    return null;
  }
  function tree(store: Store, hidden: boolean, onMount?: () => void) {
    return (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId('z')}
            strategyId="strip"
            config={{ axis: 'x', fill: true }}
            viewport={{ w: 300, h: 200 }}
          >
            <Panel id={asNodeId('a')} data-testid="a" />
            <Panel id={asNodeId('b')} data-testid="b" hidden={hidden}>
              <Probe onMount={onMount} />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
  }

  it('is not displayed, so it cannot sit in normal flow over the placed panes', () => {
    const { getByTestId } = render(tree(new Store(), true));
    expect(displayed(getByTestId('a'))).toBe(true);
    expect(displayed(getByTestId('b'))).toBe(false);
  });

  it('keeps its content mounted through a hide and a show', () => {
    const store = new Store();
    let mounts = 0;
    const bump = () => {
      mounts++;
    };
    const view = render(tree(store, false, bump));
    view.rerender(tree(store, true, bump));
    view.rerender(tree(store, false, bump));
    expect(displayed(view.getByTestId('b'))).toBe(true);
    expect(mounts).toBe(1);
  });
});

describe('a leaf placed after its first render', () => {
  it('mounts its content once', () => {
    const store = new Store();
    let mounts = 0;
    function Probe() {
      useEffect(() => {
        mounts++;
      }, []);
      return null;
    }
    // A zone measuring its own box has no viewport on the first pass, so the
    // panel renders unplaced and gains its rect on a later one.
    class RO {
      constructor(private cb: ResizeObserverCallback) {}
      observe(el: Element) {
        this.cb(
          [{ target: el, contentRect: { width: 300, height: 200 } } as ResizeObserverEntry],
          this as never,
        );
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', RO);
    const { getByTestId } = render(
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone id={asNodeId('z')} strategyId="strip" config={{ axis: 'x', fill: true }}>
            <Panel id={asNodeId('a')} data-testid="a">
              <Probe />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    vi.unstubAllGlobals();
    expect(getByTestId('a').parentElement?.style.position).toBe('absolute');
    expect(mounts).toBe(1);
  });
});

describe('a hidden child of a flow zone', () => {
  it('stays in its placement wrapper, mounted and not displayed', () => {
    const store = new Store();
    let mounts = 0;
    function Probe() {
      useEffect(() => {
        mounts++;
      }, []);
      return null;
    }
    const tree = (hidden: boolean) => (
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone id={asNodeId('z')} hints={{ render: 'flow' }} data-testid="z">
            <Panel id={asNodeId('a')} data-testid="a" hidden={hidden}>
              <Probe />
            </Panel>
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    );
    const view = render(tree(false));
    const box = view.getByTestId('a').parentElement;
    expect(box?.style.display).toBe('contents');
    expect(box?.parentElement).toBe(view.getByTestId('z'));
    view.rerender(tree(true));
    expect(displayed(view.getByTestId('a'))).toBe(false);
    // Out of the DOM harvests, which find panes by data-node.
    expect(view.getByTestId('a').getAttribute('data-node')).toBeNull();
    view.rerender(tree(false));
    expect(displayed(view.getByTestId('a'))).toBe(true);
    expect(mounts).toBe(1);
  });
});

describe('a child no strategy withheld', () => {
  // These two are why `unplaced` can carry the signal at all: both report an
  // empty list because no strategy ran, so membership means "withheld" and
  // never "nobody placed me".
  it('still renders under flow mode', () => {
    const { queryByTestId } = render(
      <Provider store={new Store()}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone id={asNodeId('z')} hints={{ render: 'flow' }}>
            <Panel id={asNodeId('a')} data-testid="a" />
            <Panel id={asNodeId('b')} data-testid="b" />
          </Zone>
        </StrategyRegistryProvider>
      </Provider>,
    );
    expect(queryByTestId('a')).toBeTruthy();
    expect(queryByTestId('b')).toBeTruthy();
  });

  it('still renders with no strategy registry above it', () => {
    const { queryByTestId } = render(
      <Provider store={new Store()}>
        <Zone id={asNodeId('z')} strategyId="stack">
          <Panel id={asNodeId('a')} data-testid="a" />
          <Panel id={asNodeId('b')} data-testid="b" />
        </Zone>
      </Provider>,
    );
    expect(queryByTestId('a')).toBeTruthy();
    expect(queryByTestId('b')).toBeTruthy();
  });
});
