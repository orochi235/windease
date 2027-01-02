import { act, cleanup, render, renderHook } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  createNode,
  deserialize,
  LockedError,
  type NodeId,
  Store,
  serialize,
} from '../index.js';
import type { LifecycleCap } from '../node.js';
import { useChildRegistry } from './ParentContext.js';
import { Context, Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { hasJSXOwner, JSX_OWNER_META_KEY, useNodeBinding } from './useNodeBinding.js';

afterEach(cleanup);

function TestPanel(props: {
  id?: string;
  parentId: string; // required for these tests
  meta?: Record<string, unknown>;
}) {
  useNodeBinding({
    ...(props.id ? { id: asNodeId(props.id) } : {}),
    parentId: asNodeId(props.parentId),
    kindHintForAutoId: 'panel',
    factory: (id, parentId) =>
      createNode({
        kind: 'panel',
        focus: true,
        id,
        parentId: parentId ?? asNodeId(props.parentId),
        ...(props.meta !== undefined ? { meta: props.meta } : {}),
      }),
    reconcile: (store, id) => {
      if (props.meta !== undefined) store.setMeta(id, props.meta);
    },
  });
  return null;
}

function setupStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: {} },
      id: asNodeId('root'),
    }),
  );
  return s;
}

describe('useNodeBinding', () => {
  it.each([false, true])(
    'stops reconciling after a registration listener removes the pane (replacement=%s)',
    (replace) => {
      const store = setupStore();
      const pane = asNodeId('a');
      let displaced = false;
      store.events.on('node.registered', ({ id }) => {
        if (id !== pane || displaced) return;
        displaced = true;
        store.unregisterNode(pane);
        if (replace) {
          store.registerNode(
            createNode({
              id: pane,
              parentId: asNodeId('root'),
              meta: { title: 'Host replacement' },
            }),
          );
        }
      });
      const { unmount } = render(
        <Provider store={store}>
          <TestPanel id="a" parentId="root" meta={{ title: 'JSX' }} />
        </Provider>,
      );
      expect(store.truth.getNode(pane)?.meta?.title).toBe(replace ? 'Host replacement' : undefined);
      unmount();
      expect(store.truth.getNode(pane)?.meta?.title).toBe(replace ? 'Host replacement' : undefined);
    },
  );

  it('recovers a retained pane before its layout effect reads the replacement parent', () => {
    const store = setupStore();
    const pane = asNodeId('retained');
    const parent = asNodeId('keyed-zone');
    const seen: (LifecycleCap | undefined)[] = [];
    function Reader({ revision }: { revision: number }) {
      useLayoutEffect(() => {
        seen[revision] = store.truth.getNode(pane)?.lifecycle;
      }, [revision]);
      return null;
    }
    const view = (revision: number) => (
      <Provider store={store}>
        <Panel id={pane} parentId={parent}>
          <Reader revision={revision} />
        </Panel>
        <Zone key={revision} id={parent} strategyId="strip" />
      </Provider>
    );
    const { rerender } = render(view(0));
    expect(seen[0]).toBeDefined();
    rerender(view(1));
    expect(seen[1]).toBeDefined();
    expect(seen[1]).not.toBe(seen[0]);
    expect(seen[1]).toBe(store.truth.getNode(pane)?.lifecycle);
  });

  it('reconciles and unregisters an owned record restored into the same Store', () => {
    const store = setupStore();
    const pane = asNodeId('owned');
    const view = (hidden: boolean) => (
      <Provider store={store}>
        <Panel id={pane} parentId={asNodeId('root')} hidden={hidden} />
      </Provider>
    );
    const { rerender, unmount } = render(view(false));
    const old = store.truth.getNode(pane)!;
    act(() => deserialize(store, serialize(store)));
    const restored = store.truth.getNode(pane)!;
    expect(restored.lifecycle).not.toBe(old.lifecycle);
    expect(hasJSXOwner(store, restored)).toBe(true);
    rerender(view(true));
    expect(store.truth.getNode(pane)?.lifecycle.state).toBe('hidden');
    unmount();
    expect(store.truth.getNode(pane)).toBeUndefined();
  });

  it.each(['neither', 'omission', 'return'])(
    'keeps preset ownership across an omitted snapshot with %s rolled back',
    (rollback) => {
      const store = setupStore();
      const pane = asNodeId('owned');
      const root = asNodeId('root');
      const view = (hidden: boolean) => (
        <Provider store={store}>
          <Panel id={pane} parentId={root} hidden={hidden} />
        </Provider>
      );
      const { rerender, unmount } = render(view(false));
      const full = serialize(store);
      const empty = serialize(store);
      empty.nodes = empty.nodes.filter(({ id }) => id !== pane);
      empty.nodes.find(({ id }) => id === root)!.container!.childOrder = [];
      const abort = (snapshot: typeof full) => {
        expect(() =>
          store.transact(() => {
            deserialize(store, snapshot);
            throw new Error('rollback');
          }),
        ).toThrow('rollback');
      };
      act(() => {
        if (rollback === 'omission') {
          const original = store.truth.getNode(pane)?.lifecycle;
          abort(empty);
          expect(store.truth.getNode(pane)?.lifecycle).toBe(original);
        }
        deserialize(store, empty);
        if (rollback === 'return') {
          abort(full);
          expect(store.truth.getNode(pane)).toBeUndefined();
        }
        deserialize(store, full);
      });
      rerender(view(true));
      expect(store.truth.getNode(pane)?.lifecycle.state).toBe('hidden');
      unmount();
      expect(store.truth.getNode(pane)).toBeUndefined();
    },
  );

  it.each(['unregister', 'replacement'] as const)(
    'reclaims a restored panel after %s and a rolled-back removal',
    (scenario) => {
      const store = setupStore();
      const pane = asNodeId('owned');
      const root = asNodeId('root');
      const view = (hidden: boolean) => (
        <Provider store={store}>
          <Panel id={pane} parentId={root} hidden={hidden} />
        </Provider>
      );
      const { rerender, unmount } = render(view(false));
      const full = serialize(store);
      const remove = () => {
        if (scenario === 'unregister') {
          store.unregisterNode(pane);
        } else {
          const empty = serialize(store);
          empty.nodes = empty.nodes.filter(({ id }) => id !== pane);
          empty.nodes.find(({ id }) => id === root)!.container!.childOrder = [];
          deserialize(store, empty);
          store.registerNode(createNode({ id: pane, parentId: root }));
        }
      };
      act(() => {
        expect(() =>
          store.transact(() => {
            remove();
            throw new Error('rollback');
          }),
        ).toThrow('rollback');
        remove();
        deserialize(store, full);
      });
      rerender(view(true));
      expect(store.truth.getNode(pane)?.lifecycle.state).toBe('hidden');
      unmount();
      expect(store.truth.getNode(pane)).toBeUndefined();
    },
  );

  it.each(['begin listener', 'many restores', 'rollback', 'different owner'])(
    'resolves preset ownership after %s',
    (scenario) => {
      const store = setupStore();
      const pane = asNodeId('owned');
      const { unmount } = render(
        <Provider store={store}>
          <Panel id={pane} parentId={asNodeId('root')} />
        </Provider>,
      );
      const snapshot = serialize(store);
      const old = store.truth.getNode(pane)!;
      if (scenario === 'begin listener') {
        const off = store.events.on('transaction.begin', () => {
          off();
          flushSync(unmount);
        });
        act(() => deserialize(store, snapshot));
      } else if (scenario === 'rollback') {
        expect(() =>
          store.transact(() => {
            deserialize(store, snapshot);
            expect(hasJSXOwner(store, store.truth.getNode(pane)!)).toBe(true);
            throw new Error('rollback');
          }),
        ).toThrow('rollback');
        expect(store.truth.getNode(pane)?.lifecycle).toBe(old.lifecycle);
        unmount();
      } else if (scenario === 'different owner') {
        snapshot.nodes.find(({ id }) => id === pane)!.meta = {
          [JSX_OWNER_META_KEY]: 'another owner',
        };
        act(() => deserialize(store, snapshot));
        expect(hasJSXOwner(store, store.truth.getNode(pane)!)).toBe(false);
        unmount();
      } else {
        act(() => {
          for (let i = 0; i < 40; i += 1) deserialize(store, snapshot);
        });
        expect(hasJSXOwner(store, store.truth.getNode(pane)!)).toBe(true);
        unmount();
      }
      expect(store.truth.getNode(pane) !== undefined).toBe(scenario === 'different owner');
    },
  );

  it('enforces a declared placement lock in the registration notification', () => {
    const store = setupStore();
    const pane = asNodeId('locked');
    const tray = asNodeId('tray');
    const blocked = vi.fn();
    store.registerNode(createNode({ id: tray, container: { strategyId: 'strip', config: {} } }));
    store.events.on('node.registered', ({ id }) => {
      if (id !== pane) return;
      try {
        store.moveNode(pane, tray);
      } catch (error) {
        blocked(error);
      }
    });
    render(
      <Provider store={store}>
        <Panel id={pane} parentId={asNodeId('root')} lock={{ move: true }} />
      </Provider>,
    );
    expect(blocked).toHaveBeenCalledExactlyOnceWith(expect.any(LockedError));
    expect(store.truth.getParent(pane)?.id).toBe('root');
  });

  it.each([false, true])(
    'recovers with the retained JSX pane’s new visibility and parent (retarget=%s)',
    (retarget) => {
      const store = new Store();
      const previous = asNodeId('previous');
      const next = asNodeId('next');
      const pane = asNodeId('retained');
      const view = (revision: number) => (
        <Provider store={store}>
          <Zone key={revision} id={previous} strategyId="strip" />
          <Zone id={next} strategyId="strip" />
          <Panel
            id={pane}
            parentId={revision && retarget ? next : previous}
            {...(revision === 0 ? { hidden: true } : {})}
          />
        </Provider>
      );
      const { rerender } = render(view(0));
      expect(store.truth.getNode(pane)?.lifecycle.state).toBe('hidden');
      rerender(view(1));
      expect(store.truth.getNode(pane)?.lifecycle.state).toBe('visible');
      expect(store.truth.getNode(pane)?.membership?.parentId).toBe(retarget ? next : previous);
    },
  );

  it('registers on mount, unregisters on unmount', () => {
    const store = setupStore();
    const { unmount } = render(
      <Provider store={store}>
        <TestPanel id="a" parentId="root" />
      </Provider>,
    );
    expect(store.getNode(asNodeId('a'))).toBeTruthy();
    unmount();
    expect(store.getNode(asNodeId('a'))).toBeUndefined();
  });

  it('reconciles meta on re-render', () => {
    const store = setupStore();
    const { rerender } = render(
      <Provider store={store}>
        <TestPanel id="a" parentId="root" meta={{ title: 'A1' }} />
      </Provider>,
    );
    expect((store.getNode(asNodeId('a'))!.meta as Record<string, unknown>).title).toBe('A1');
    rerender(
      <Provider store={store}>
        <TestPanel id="a" parentId="root" meta={{ title: 'A2' }} />
      </Provider>,
    );
    expect((store.getNode(asNodeId('a'))!.meta as Record<string, unknown>).title).toBe('A2');
  });

  it('mints a stable id when none is provided', () => {
    const store = setupStore();
    render(
      <Provider store={store}>
        <TestPanel parentId="root" />
      </Provider>,
    );
    const childOrder = store.getContainerView(asNodeId('root'))?.childOrder ?? [];
    expect(childOrder.length).toBe(1);
    expect(childOrder[0]).toMatch(/^panel-/);
  });

  it('is idempotent under StrictMode double-mount', () => {
    const store = setupStore();
    render(
      <StrictMode>
        <Provider store={store}>
          <TestPanel id="a" parentId="root" />
        </Provider>
      </StrictMode>,
    );
    expect(store.getNode(asNodeId('a'))).toBeTruthy();
    const childOrder = store.getContainerView(asNodeId('root'))?.childOrder ?? [];
    expect(childOrder.filter((id) => id === asNodeId('a')).length).toBe(1);
  });

  it('throws when id prop changes without a key', () => {
    const store = setupStore();
    const Tree = ({ id }: { id: string }) => (
      <Provider store={store}>
        <TestPanel id={id} parentId="root" />
      </Provider>
    );
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(<Tree id="a" />);
    expect(() => rerender(<Tree id="b" />)).toThrow(/id changed.*without a key/);
    spy.mockRestore();
  });

  it('moves a JSX ID between sibling branches in one commit', () => {
    const store = setupStore();
    const panel = asNodeId('moving');
    const root = asNodeId('root');
    const tree = (first: boolean) => (
      <Provider store={store}>
        <div>{first && <Panel id={panel} parentId={root} meta={{ title: 'first' }} />}</div>
        <div>{!first && <Panel id={panel} parentId={root} meta={{ title: 'second' }} />}</div>
      </Provider>
    );
    const { rerender } = render(tree(false));
    const original = store.truth.getNode(panel)?.meta?.__windease_jsxOwner;
    rerender(tree(true));
    expect(store.getContainerView(root)?.childOrder).toEqual([panel]);
    expect(store.truth.getNode(panel)?.meta?.title).toBe('first');
    expect(store.truth.getNode(panel)?.meta?.__windease_jsxOwner).not.toBe(original);
  });

  it('hands off a zone and its nested JSX child between branches in one commit', () => {
    const store = setupStore();
    const parent = asNodeId('moving-zone');
    const child = asNodeId('nested-pane');
    const zone = (title: string) => (
      <Zone id={parent} parentId={asNodeId('root')} strategyId="strip">
        <Panel id={child} meta={{ title }} />
      </Zone>
    );
    const tree = (first: boolean) => (
      <Provider store={store}>
        <div>{first && zone('first')}</div>
        <div>{!first && zone('second')}</div>
      </Provider>
    );
    const { rerender } = render(tree(false));
    rerender(tree(true));
    expect(store.getContainerView(parent)?.childOrder).toEqual([child]);
    expect(store.truth.getNode(child)?.meta?.title).toBe('first');
  });

  it('reattaches a mounted explicit child after its separately rendered zone is replaced', () => {
    const store = new Store();
    const root = asNodeId('parent-zone');
    const first = asNodeId('first-retained');
    const second = asNodeId('second-retained');
    const tree = (version: string) => (
      <Provider store={store}>
        <Zone key={version} id={root} strategyId="stack" />
        <Panel id={first} parentId={root} />
        <Panel id={second} parentId={root} />
      </Provider>
    );
    const { rerender } = render(tree('first'));
    const owner = store.truth.getNode(first)?.meta?.__windease_jsxOwner;
    expect(store.getContainerView(root)?.childOrder).toEqual([first, second]);

    rerender(tree('second'));
    expect(store.getContainerView(root)?.childOrder).toEqual([first, second]);
    expect(store.truth.getNode(first)?.meta?.__windease_jsxOwner).toBe(owner);
    expect(store.truth.getNode(first)?.lifecycle.state).toBe('visible');
  });

  it.each(['register', 'promote'] as const)(
    'reattaches retained JSX children when the Store imperatively %ss their parent',
    async (mode) => {
      const store = new Store();
      const parent = asNodeId('parent');
      const first = asNodeId('first');
      const second = asNodeId('second');
      const tree = (showParent: boolean) => (
        <Provider store={store}>
          {showParent && <Zone id={parent} strategyId="stack" />}
          <Panel id={first} parentId={parent} pinned={1} />
          <Panel id={second} parentId={parent} />
        </Provider>
      );
      const { rerender } = render(tree(true));
      const token = store.truth.getNode(first)?.meta?.__windease_jsxOwner;
      rerender(tree(false));
      expect(store.truth.getNode(first)).toBeUndefined();

      const container = { strategyId: 'stack', config: {}, allowsPinning: true };
      await act(async () => {
        store.registerNode(
          createNode({ id: parent, ...(mode === 'register' ? { container } : {}) }),
        );
        if (mode === 'promote') store.ensureContainer(parent, 'stack', {});
      });

      expect(store.truth.getNode(first)?.meta?.__windease_jsxOwner).toBe(token);
      expect(store.truth.getNode(first)?.lifecycle.state).toBe('visible');
      expect(store.truth.getNode(second)?.lifecycle.state).toBe('visible');
      expect(store.getContainerView(parent)?.childOrder).toEqual([second, first]);
    },
  );

  it('recovers explicitly parented grandchildren after the root is replaced', () => {
    const store = new Store();
    const root = asNodeId('root');
    const middle = asNodeId('middle');
    const leaf = asNodeId('leaf');
    const tree = (key: string) => (
      <Provider store={store}>
        <Zone key={key} id={root} strategyId="stack" />
        <Zone id={middle} parentId={root} strategyId="stack" />
        <Panel id={leaf} parentId={middle} />
      </Provider>
    );
    const { rerender } = render(tree('before'));
    const initial = store.truth.getNode(leaf);
    expect(initial?.membership?.parentId).toBe(middle);
    rerender(tree('after'));
    expect(store.truth.getNode(leaf)?.meta?.__windease_jsxOwner).toBe(
      initial?.meta?.__windease_jsxOwner,
    );
    expect(store.truth.getNode(leaf)?.lifecycle.state).toBe('visible');
    expect(store.getContainerView(middle)?.childOrder).toEqual([leaf]);
  });

  it.each([false, true])(
    'reattaches a retained Panel that changes its missing parent (container = %s)',
    (hostsChildren) => {
      const store = setupStore();
      const dropped = asNodeId('dropped');
      const replacement = asNodeId('root');
      const panel = asNodeId('retained');
      const view = (showOld: boolean, parentId: typeof dropped) => (
        <Provider store={store}>
          {showOld && <Zone id={dropped} strategyId="strip" />}
          <Panel
            id={panel}
            parentId={parentId}
            lock={{ resize: true }}
            {...(hostsChildren ? { container: { strategyId: 'strip' } } : {})}
          />
        </Provider>
      );
      const { rerender } = render(view(true, dropped));
      const owner = store.truth.getNode(panel)?.meta?.__windease_jsxOwner;
      rerender(view(false, dropped));
      expect(store.truth.getNode(panel)).toBeUndefined();
      rerender(view(false, replacement));
      expect(store.truth.getNode(panel)?.membership?.parentId).toBe(replacement);
      expect(store.truth.getNode(panel)?.meta?.__windease_jsxOwner).toBe(owner);
      expect(store.truth.getNode(panel)?.lifecycle.state).toBe('visible');
      expect(store.truth.getNode(panel)?.container !== undefined).toBe(hostsChildren);
      expect(store.isLocked(panel, 'resize')).toBe(true);
    },
  );

  it('applies a numeric pin after every sibling in the commit has registered', () => {
    const store = new Store();
    const root = asNodeId('root');
    const a = asNodeId('a');
    const b = asNodeId('b');
    render(
      <Provider store={store}>
        <Zone id={root} strategyId="stack">
          <Panel id={a} pinned={1} />
          <Panel id={b} />
        </Zone>
      </Provider>,
    );
    expect(store.getPinnedIndex(a)).toBe(1);
    expect(store.getContainerView(root)?.childOrder).toEqual([b, a]);
  });

  it('applies an existing parent’s new arrange lock before pinning an arriving pane', () => {
    const store = new Store();
    const root = asNodeId('root');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const c = asNodeId('c');
    const view = (arrange: boolean, arrives: boolean) => (
      <Provider store={store}>
        <Zone id={root} strategyId="stack" lock={{ arrange }}>
          <Panel id={a} />
          <Panel id={b} />
          {arrives && <Panel id={c} pinned={0} />}
        </Zone>
      </Provider>
    );
    const { rerender } = render(view(false, false));
    rerender(view(true, true));
    expect(store.getPinnedIndex(c)).toBeNull();
    expect(store.getContainerView(root)?.childOrder).toEqual([a, b, c]);
    rerender(view(false, true));
    expect(store.getPinnedIndex(c)).toBe(0);
    expect(store.getContainerView(root)?.childOrder).toEqual([c, a, b]);
  });

  it('mounts under delayed and separately cloned publication without rerendering in a loop', () => {
    const store = new Store({ throttle: { notifyMs: 1000 } });
    const root = asNodeId('throttled');
    render(
      <Provider store={store}>
        <Zone id={root} strategyId="stack">
          <Panel id={asNodeId('child')} />
        </Zone>
      </Provider>,
    );
    expect(store.truth.getNode(root)?.lifecycle.state).toBe('visible');
    expect(store.getChildren(root)).toEqual([]);
    expect(store.truth.getChildren(root).map(({ id }) => id)).toEqual(['child']);
  });

  it('reconciles current props on the StrictMode recovery remount', () => {
    // After StrictMode's mount→cleanup→remount cycle, the reconcile callback
    // should run against the *current* meta — not stale closure values.
    const store = setupStore();
    render(
      <StrictMode>
        <Provider store={store}>
          <TestPanel id="a" parentId="root" meta={{ title: 'initial' }} />
        </Provider>
      </StrictMode>,
    );
    expect((store.getNode(asNodeId('a'))!.meta as Record<string, unknown>).title).toBe('initial');
  });

  describe('unmount cleanup forces past lock.destroy', () => {
    it('unmounting a destroy-locked Panel does not throw and removes the node', () => {
      const store = setupStore();
      const { unmount } = render(
        <Provider store={store}>
          <Panel id={asNodeId('p')} parentId={asNodeId('root')} lock={{ destroy: true }} />
        </Provider>,
      );
      expect(store.getNode(asNodeId('p'))).toBeTruthy();
      expect(() => unmount()).not.toThrow();
      expect(store.getNode(asNodeId('p'))).toBeUndefined();
    });

    it('remounting a destroy-locked Panel at the same id after unmount works', () => {
      const store = new Store();
      const Tree = ({ mounted }: { mounted: boolean }) => (
        <Provider store={store}>
          <Zone id={asNodeId('root')} strategyId="stack" config={{}}>
            {mounted && <Panel id={asNodeId('p')} lock={{ destroy: true }} />}
          </Zone>
        </Provider>
      );
      const { rerender } = render(<Tree mounted={true} />);
      rerender(<Tree mounted={false} />);
      expect(store.getNode(asNodeId('p'))).toBeUndefined();
      expect(() => rerender(<Tree mounted={true} />)).not.toThrow();
      expect(store.getNode(asNodeId('p'))).toBeTruthy();
    });

    it('a direct user-path store.unregisterNode is still blocked under lock.destroy', () => {
      const store = setupStore();
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('p'),
          parentId: asNodeId('root'),
        }),
      );
      store.setLock(asNodeId('p'), { destroy: true });
      expect(() => store.unregisterNode(asNodeId('p'))).toThrow(LockedError);
    });
  });
});

it.each([false, true])(
  'rehomes only surviving panes when JSX removes an auto-unsplitting Zone (explicit child = %s)',
  (explicit) => {
    const store = setupStore();
    const root = asNodeId('root');
    const nested = asNodeId('nested');
    const destination = asNodeId('destination');
    const owned = asNodeId('owned');
    const foreign = asNodeId('foreign');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    const tree = (shown: boolean) => (
      <Provider store={store}>
        {shown && explicit && <Panel id={owned} parentId={nested} />}
        {shown && (
          <Zone id={nested} parentId={root} strategyId="strip" autoUnsplit rehome={destination}>
            {!explicit && <Panel id={owned} />}
          </Zone>
        )}
      </Provider>
    );
    const { rerender } = render(tree(true));
    store.registerNode(createNode({ id: foreign, parentId: nested }));
    const arrivals: string[] = [];
    store.events.on('node.moved', ({ id, toParentId }) => {
      if (toParentId === destination) arrivals.push(id);
    });

    rerender(tree(false));

    expect(store.truth.getNode(owned)).toBeUndefined();
    expect(store.truth.getNode(nested)).toBeUndefined();
    expect(store.truth.getNode(foreign)?.membership?.parentId).toBe(destination);
    expect(arrivals).toEqual([foreign]);
  },
);

it('cascades unmount when its rehome destination is destroyed but still registered', () => {
  const store = setupStore();
  const nested = asNodeId('nested');
  const destination = asNodeId('destination');
  const child = asNodeId('imperative-child');
  store.registerNode(
    createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
  );
  const tree = (shown: boolean) => (
    <Provider store={store}>
      {shown && (
        <Zone id={nested} parentId={asNodeId('root')} strategyId="strip" rehome={destination} />
      )}
    </Provider>
  );
  const { rerender } = render(tree(true));
  store.registerNode(createNode({ id: child, parentId: nested }));
  act(() => {
    store.truth.getNode(destination)?.lifecycle.send('destroy');
    store.flushNow();
  });

  expect(() => rerender(tree(false))).not.toThrow();
  expect(store.truth.getNode(destination)?.lifecycle.state).toBe('destroyed');
  expect(store.truth.getNode(nested)).toBeUndefined();
  expect(store.truth.getNode(child)).toBeUndefined();
});

it.each([false, true])(
  'skips rehome for a separately rendered pane deleted with its Zone (pane first = %s)',
  async (paneFirst) => {
    const store = setupStore();
    const zone = asNodeId('zone');
    const pane = asNodeId('pane');
    const archive = asNodeId('archive');
    const moved = vi.fn();
    store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
    const view = (show: boolean) => {
      const child = <Panel key="pane" id={pane} parentId={zone} />;
      const parent = <Zone key="zone" id={zone} strategyId="strip" rehome={archive} />;
      return (
        <Provider store={store}>{show && (paneFirst ? [child, parent] : [parent, child])}</Provider>
      );
    };
    const { rerender } = render(view(true));
    const survivor = asNodeId('survivor');
    store.registerNode(createNode({ id: survivor, parentId: zone }));
    store.events.on('node.moved', ({ id }) => moved(id));
    await act(async () => rerender(view(false)));
    expect(store.truth.getNode(pane)).toBeUndefined();
    expect(store.truth.getNode(zone)).toBeUndefined();
    expect(store.truth.getParent(survivor)?.id).toBe(archive);
    expect(moved.mock.calls).toEqual([[survivor]]);
  },
);

it.each([false, true])(
  'registers a rekeyed Zone as the old one rehomes past a pane deleted with it (pane first = %s)',
  async (paneFirst) => {
    const store = setupStore();
    const zone = asNodeId('zone');
    const pane = asNodeId('pane');
    const inner = asNodeId('inner');
    const archive = asNodeId('archive');
    const survivor = asNodeId('survivor');
    store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
    const view = (next: boolean) => {
      const parent = (
        <Zone key={next ? 'new' : 'old'} id={zone} strategyId="strip" rehome={archive}>
          {next && <Panel id={inner} />}
        </Zone>
      );
      const child = !next && <Panel key="pane" id={pane} parentId={zone} />;
      return <Provider store={store}>{paneFirst ? [child, parent] : [parent, child]}</Provider>;
    };
    const { rerender, unmount } = render(view(false));
    store.registerNode(createNode({ id: survivor, parentId: zone }));
    const before = store.truth.getNode(zone)?.lifecycle;
    await act(async () => rerender(view(true)));
    expect(store.truth.getNode(zone)?.lifecycle).not.toBe(before);
    expect(store.truth.getNode(zone)?.lifecycle.state).toBe('visible');
    expect(store.truth.getNode(zone)?.container?.childOrder).toEqual([inner]);
    expect(store.truth.getNode(pane)).toBeUndefined();
    expect(store.truth.getParent(survivor)?.id).toBe(archive);
    unmount();
    expect(store.truth.getNode(zone)).toBeUndefined();
  },
);

it.each([false, true])(
  'attaches a new explicit pane to the replacement Zone (pane first = %s)',
  async (paneFirst) => {
    const store = setupStore();
    const zone = asNodeId('zone');
    const retained = asNodeId('retained');
    const added = asNodeId('added');
    const archive = asNodeId('archive');
    store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
    const view = (next: boolean) => {
      const parent = <Zone key={String(next)} id={zone} strategyId="strip" rehome={archive} />;
      const existing = <Panel key="retained" id={retained} parentId={zone} />;
      const child = next && <Panel key="added" id={added} parentId={zone} />;
      return (
        <Provider store={store}>
          {paneFirst ? [existing, child, parent] : [parent, existing, child]}
        </Provider>
      );
    };
    const { rerender } = render(view(false));
    await act(async () => rerender(view(true)));
    expect(store.truth.getParent(added)?.id).toBe(zone);
    expect(store.truth.getParent(retained)?.id).toBe(archive);
  },
);

it.each([false, true])(
  'rehomes a new explicit pane when its departing Zone has no replacement (retained pane: %s)',
  async (keep) => {
    const store = setupStore();
    const zone = asNodeId('zone');
    const retained = asNodeId('retained');
    const added = asNodeId('added');
    const archive = asNodeId('archive');
    store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
    const view = (next: boolean) => (
      <Provider store={store}>
        {!next && <Zone id={zone} strategyId="strip" rehome={archive} />}
        {keep && <Panel id={retained} parentId={zone} />}
        {next && <Panel id={added} parentId={zone} />}
      </Provider>
    );
    const { rerender } = render(view(false));
    await act(async () => rerender(view(true)));
    expect(store.truth.getNode(zone)).toBeUndefined();
    if (keep) expect(store.truth.getParent(retained)?.id).toBe(archive);
    expect(store.truth.getParent(added)?.id).toBe(archive);
  },
);

it('publishes a replacement Zone to descendant layout effects after deferred teardown', async () => {
  const store = setupStore();
  const zone = asNodeId('zone');
  const retained = asNodeId('retained');
  const archive = asNodeId('archive');
  const read = vi.fn();
  store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
  function ReadZone() {
    useLayoutEffect(() => {
      read(store.truth.getNode(zone));
    }, []);
    return null;
  }
  const view = (next: boolean) => (
    <StrictMode>
      <Provider store={store}>
        <Zone key={String(next)} id={zone} strategyId="strip" rehome={archive}>
          {next && <ReadZone />}
        </Zone>
        <Panel id={retained} parentId={zone} />
      </Provider>
    </StrictMode>
  );
  const { rerender } = render(view(false));
  const before = store.truth.getNode(zone)?.lifecycle;
  await act(async () => rerender(view(true)));
  expect(read).toHaveBeenCalled();
  for (const [node] of read.mock.calls) {
    expect(node?.lifecycle).toBe(store.truth.getNode(zone)?.lifecycle);
    expect(node?.lifecycle).not.toBe(before);
    expect(node?.container?.childOrder).toEqual([]);
  }
});

it('rehomes a group’s last pane when the auto-pruning group in it unmounts first', async () => {
  const store = setupStore();
  const outer = asNodeId('outer');
  const inner = asNodeId('inner');
  const destination = asNodeId('destination');
  store.registerNode(
    createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
  );
  const flags = { strategyId: 'strip', rehome: destination };
  const tree = (show: boolean) => (
    <Provider store={store}>
      {show && <Zone id={inner} parentId={outer} autoPrune {...flags} />}
      {show && <Zone id={outer} parentId={asNodeId('root')} autoUnsplit {...flags} />}
    </Provider>
  );
  const { rerender } = render(tree(true));
  const kid = asNodeId('kid');
  const pane = asNodeId('pane');
  store.registerNode(createNode({ id: kid, parentId: inner }));
  store.registerNode(createNode({ id: pane, parentId: outer }));

  await act(async () => rerender(tree(false)));

  expect(store.truth.getNode(outer)).toBeUndefined();
  expect(store.truth.getNode(inner)).toBeUndefined();
  expect(store.truth.getContainerView(destination)?.childOrder).toEqual([kid, pane]);
});

it('records JSX child removal and its mounted parent unsplit in a single transaction', async () => {
  const store = setupStore();
  const root = asNodeId('root');
  const nested = asNodeId('nested');
  const destination = asNodeId('destination');
  const removed = asNodeId('removed');
  const survivor = asNodeId('survivor');
  store.registerNode(
    createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
  );
  const tree = (show: boolean) => (
    <Provider store={store}>
      <Zone id={nested} parentId={root} strategyId="strip" autoUnsplit rehome={destination}>
        {show && <Panel id={removed} />}
      </Zone>
    </Provider>
  );
  const { rerender } = render(tree(true));
  store.registerNode(createNode({ id: survivor, parentId: nested }));
  const snapshots: (string | undefined)[] = [];
  const off = store.events.on('transaction.end', () => {
    snapshots.push(store.truth.getNode(survivor)?.membership?.parentId);
  });
  await act(async () => rerender(tree(false)));
  off();
  expect(store.truth.getNode(removed)).toBeUndefined();
  expect(store.truth.getNode(nested)).toBeUndefined();
  expect(snapshots).toEqual([root]);
});

it.each([false, true])(
  'rehomes the inner binding’s surviving panes (imperative replacement: %s)',
  async (replace) => {
    const store = setupStore();
    const outer = asNodeId('outer');
    const inner = asNodeId('inner');
    const owned = asNodeId('owned');
    const window = asNodeId('window');
    const side = asNodeId('side');
    const destination = asNodeId('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    const tree = (show: boolean) => (
      <Provider store={store}>
        {show && (
          <Zone id={outer} strategyId="strip" parentId={asNodeId('root')} autoUnsplit>
            <Zone id={inner} strategyId="strip" autoUnsplit={!replace} rehome={destination}>
              <Panel id={owned} />
            </Zone>
          </Zone>
        )}
      </Provider>
    );
    const { rerender } = render(tree(true));
    store.registerNode(createNode({ id: window, parentId: inner }));
    store.registerNode(createNode({ id: side, parentId: outer }));
    const replacement = createNode({ id: owned, parentId: inner });
    if (replace) {
      store.unregisterNode(owned);
      store.registerNode(replacement);
    }
    const ends = vi.fn();
    const off = store.events.on('transaction.end', ends);
    await act(async () => rerender(tree(false)));
    off();
    expect(store.truth.getNode(outer)).toBeUndefined();
    expect(store.truth.getNode(inner)).toBeUndefined();
    expect(store.truth.getNode(owned)?.lifecycle).toBe(replace ? replacement.lifecycle : undefined);
    expect(store.truth.getNode(side)).toBeUndefined();
    expect(store.getContainerView(destination)?.childOrder).toEqual(
      replace ? [window, owned] : [window],
    );
    expect(ends).toHaveBeenCalledTimes(1);
  },
);

it.each([false, true])(
  'routes a separately mounted JSX pane from a nested departing parent (new: %s)',
  async (newPane) => {
    const store = setupStore();
    const outer = asNodeId('outer');
    const inner = asNodeId('inner');
    const editor = asNodeId('editor');
    const destination = asNodeId('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    const tree = (show: boolean) => (
      <Provider store={store}>
        {show && (
          <Zone id={outer} parentId={asNodeId('root')} strategyId="strip">
            <Zone id={inner} strategyId="strip" rehome={destination} />
          </Zone>
        )}
        {(!newPane || !show) && <Panel id={editor} parentId={inner} />}
      </Provider>
    );
    const { rerender } = render(tree(true));
    const owner = store.truth.getNode(editor)?.meta?.__windease_jsxOwner;
    await act(async () => rerender(tree(false)));
    expect(store.truth.getNode(editor)?.membership?.parentId).toBe(destination);
    if (!newPane) expect(store.truth.getNode(editor)?.meta?.__windease_jsxOwner).toBe(owner);
  },
);

it('settles a store swap for a rehoming zone and a pane that names it from outside', async () => {
  const zone = asNodeId('zone');
  const pane = asNodeId('pane');
  const [before, after] = ['shelf-before', 'shelf-after'].map(asNodeId) as [NodeId, NodeId];
  const build = () => {
    const store = setupStore();
    for (const id of [before, after])
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
    return store;
  };
  const tree = (store: Store, mounted: boolean, rehome: NodeId, title: string) => (
    <Context.Provider value={store}>
      {mounted && (
        <Zone
          id={zone}
          parentId={asNodeId('root')}
          strategyId="strip"
          rehome={rehome}
          meta={{ title }}
        />
      )}
      {mounted && <Panel id={pane} parentId={zone} />}
    </Context.Provider>
  );
  const [old, next] = [build(), build()];
  const loose = asNodeId('loose');
  const { rerender } = render(tree(old, true, before, 'One'));
  old.registerNode(createNode({ id: loose, parentId: zone }));
  await act(async () => rerender(tree(next, true, after, 'One')));
  expect(old.truth.getNode(zone)).toBeUndefined();
  expect(old.truth.getNode(pane)).toBeUndefined();
  expect(old.truth.getNode(loose)?.membership?.parentId).toBe(before);

  await act(async () => rerender(tree(next, true, after, 'Two')));
  expect(next.truth.getNode(zone)?.meta?.title).toBe('Two');
  await act(async () => rerender(tree(next, false, after, 'Two')));
  expect(next.truth.getNode(zone)).toBeUndefined();
  expect(next.truth.getNode(pane)).toBeUndefined();
});

it('rehomes nested panes into a tray that moves out with the outer rehome', async () => {
  const store = setupStore();
  const outer = asNodeId('outer');
  const inner = asNodeId('inner');
  const tray = asNodeId('tray');
  const archive = asNodeId('archive');
  const pane = asNodeId('pane');
  store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
  const tree = (show: boolean) => (
    <Provider store={store}>
      {show && (
        <Zone id={outer} parentId={asNodeId('root')} strategyId="strip" rehome={archive}>
          <Zone id={inner} strategyId="strip" rehome={tray} />
        </Zone>
      )}
    </Provider>
  );
  const { rerender } = render(tree(true));
  store.registerNode(
    createNode({ id: tray, parentId: outer, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(createNode({ id: pane, parentId: inner }));
  await act(async () => rerender(tree(false)));
  expect(store.truth.getNode(inner)).toBeUndefined();
  expect(store.truth.getNode(tray)?.membership?.parentId).toBe(archive);
  expect(store.truth.getNode(pane)?.membership?.parentId).toBe(tray);
});

it.each([false, true])(
  'rehomes into a tray rescued by a sibling binding (rescuer first = %s)',
  async (rescuerFirst) => {
    const store = setupStore();
    const outer = asNodeId('outer');
    const first = asNodeId('first');
    const rescuer = asNodeId('rescuer');
    const tray = asNodeId('tray');
    const archive = asNodeId('archive');
    const pane = asNodeId('pane');
    const strip = { strategyId: 'strip', config: {} };
    store.registerNode(createNode({ id: archive, container: strip }));
    const a = <Zone key="first" id={first} strategyId="strip" rehome={tray} />;
    const b = <Zone key="rescuer" id={rescuer} strategyId="strip" rehome={archive} />;
    const tree = (show: boolean) => (
      <Provider store={store}>
        {show && (
          <Zone id={outer} parentId={asNodeId('root')} strategyId="strip">
            {rescuerFirst ? [b, a] : [a, b]}
          </Zone>
        )}
      </Provider>
    );
    const { rerender } = render(tree(true));
    store.registerNode(createNode({ id: tray, parentId: rescuer, container: strip }));
    store.registerNode(createNode({ id: pane, parentId: first }));
    await act(async () => rerender(tree(false)));

    expect(store.truth.getNode(outer)).toBeUndefined();
    expect(store.truth.getParent(tray)?.id).toBe(archive);
    expect(store.truth.getParent(pane)?.id).toBe(tray);
  },
);

it.each([true, false])(
  'recovers an explicit child pointed elsewhere during parent teardown (child first = %s)',
  async (childFirst) => {
    const store = setupStore();
    const source = asNodeId('source');
    const target = asNodeId('target');
    const editor = asNodeId('editor');
    store.registerNode(createNode({ id: target, container: { strategyId: 'strip', config: {} } }));
    const tree = (initial: boolean) => {
      const child = (
        <Panel key="editor" id={editor} parentId={initial ? source : target}>
          <input aria-label="Editor" />
        </Panel>
      );
      const zone = initial && (
        <Zone key="source" id={source} parentId={asNodeId('root')} strategyId="strip" />
      );
      return <Provider store={store}>{childFirst ? [child, zone] : [zone, child]}</Provider>;
    };
    const { rerender, getByRole } = render(tree(true));
    const input = getByRole('textbox', { name: 'Editor' });
    await act(async () => rerender(tree(false)));
    expect(store.truth.getNode(source)).toBeUndefined();
    expect(store.truth.getNode(editor)?.membership?.parentId).toBe(target);
    expect(getByRole('textbox', { name: 'Editor' })).toBe(input);
  },
);

it('keeps memoized siblings in their slots while reordering observed children', () => {
  const a = asNodeId('a');
  const b = asNodeId('b');
  const c = asNodeId('c');
  const d = asNodeId('d');
  const e = asNodeId('e');
  const { result } = renderHook(() => useChildRegistry(() => {}));
  const registry = result.current;
  for (const id of [a, b, c, d]) {
    registry.observe(id);
    registry.report({ id, order: undefined });
  }
  expect(registry.snapshot().map(({ id }) => id)).toEqual([a, b, c, d]);
  registry.reset();
  registry.observe(d);
  registry.observe(e);
  registry.report({ id: e, order: undefined });
  registry.observe(b);
  expect(registry.snapshot().map(({ id }) => id)).toEqual([a, d, e, c, b]);
});

it('does not carry render-only order observations across an unbind', () => {
  const { result } = renderHook(() => useChildRegistry(() => {}));
  const registry = result.current;
  const host = document.createElement('div');
  const a = asNodeId('a');
  const b = asNodeId('b');
  const off = registry.bind(host);
  for (const id of [a, b]) {
    const element = host.appendChild(document.createElement('div'));
    registry.report({ id, element, order: undefined });
  }
  expect(registry.snapshot().map(({ id }) => id)).toEqual([a, b]);
  registry.observe(b);
  registry.observe(a);
  registry.observe(asNodeId('abandoned'));
  off();
  expect(registry.snapshot().map(({ id }) => id)).toEqual([a, b]);
  const rebind = registry.bind(host);
  expect(registry.snapshot().map(({ id }) => id)).toEqual([a, b]);
  rebind();
});

it.each([false, true])(
  'discovers a late shadow root on interaction (filled later: %s)',
  async (later) => {
    const changed = vi.fn();
    const { result } = renderHook(() => useChildRegistry(changed));
    const registry = result.current;
    const host = document.createElement('div');
    const wrapper = host.appendChild(document.createElement('div'));
    const a = asNodeId('a');
    const b = asNodeId('b');
    const off = registry.bind(host);
    try {
      for (const id of [a, b]) {
        const element = wrapper.appendChild(document.createElement('div'));
        element.slot = id;
        registry.report({ id, element, order: undefined });
      }
      expect(registry.snapshot().map(({ id }) => id)).toEqual([a, b]);
      await act(async () => {});
      const root = wrapper.attachShadow({ mode: 'open' });
      if (later) {
        host.dispatchEvent(new Event('pointerdown'));
        await act(async () => {});
      }
      changed.mockClear();
      for (const id of [b, a]) root.appendChild(document.createElement('slot')).name = id;
      host.dispatchEvent(new Event('keydown'));
      expect(changed).toHaveBeenCalled();
      expect(registry.snapshot().map(({ id }) => id)).toEqual([b, a]);
    } finally {
      off();
    }
  },
);

it('reports changes in which registered shells are drawn through a slot', async () => {
  const changed = vi.fn();
  const { result } = renderHook(() => useChildRegistry(changed));
  const registry = result.current;
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const slot = shadow.appendChild(document.createElement('slot'));
  slot.name = 'pane';
  const shell = host.appendChild(document.createElement('div'));
  shell.slot = 'pane';
  const id = asNodeId('slotted');
  const off = registry.bind(host);
  try {
    registry.report({ id, element: shell, order: undefined });
    expect(registry.drawsHere(id)).toBe(true);
    changed.mockClear();
    await act(async () => {
      shell.slot = 'missing';
    });
    expect(registry.drawsHere(id)).toBe(false);
    expect(changed).toHaveBeenCalled();
    await act(async () => {
      shell.slot = 'pane';
    });
    expect(registry.drawsHere(id)).toBe(true);
  } finally {
    off();
  }
});

it('notifies the host when a drawn child disconnects its registration', () => {
  const changed = vi.fn();
  const { result } = renderHook(() => useChildRegistry(changed));
  const registry = result.current;
  const host = document.createElement('div');
  const off = registry.bind(host);
  try {
    const id = asNodeId('disconnected');
    registry.report({
      id,
      order: undefined,
      element: host.appendChild(document.createElement('div')),
    });
    changed.mockClear();
    registry.forget(id);
    expect(registry.drawsHere(id)).toBe(false);
    expect(changed).toHaveBeenCalledOnce();
  } finally {
    off();
  }
});

it.each([true, false])(
  'reconciles a React commit after store rollback (mount: %s)',
  async (mount) => {
    const store = setupStore();
    const zone = asNodeId('rollback-zone');
    const nested = asNodeId('rollback-nested');
    const pane = asNodeId('rollback-pane');
    const archive = asNodeId('rollback-archive');
    const imperative = asNodeId('rollback-imperative');
    store.registerNode(createNode({ id: archive, container: { strategyId: 'strip', config: {} } }));
    const tree = (shown: boolean) => (
      <Provider store={store}>
        {shown && (
          <Zone id={zone} parentId={asNodeId('root')} strategyId="strip">
            <Zone id={nested} strategyId="strip" rehome={archive}>
              <Panel id={pane} pinned={0} />
            </Zone>
          </Zone>
        )}
      </Provider>
    );
    const { rerender } = render(tree(!mount));
    if (!mount) store.registerNode(createNode({ id: imperative, parentId: nested }));
    await act(async () => {
      expect(() =>
        store.transact(() => {
          flushSync(() => rerender(tree(mount)));
          expect(store.truth.getNode(pane) !== undefined).toBe(mount);
          throw new Error('rollback');
        }),
      ).toThrow('rollback');
    });
    expect(store.truth.getNode(zone) !== undefined).toBe(mount);
    expect(store.truth.getNode(pane)?.membership?.parentId).toBe(mount ? nested : undefined);
    if (mount) expect(store.getPinnedIndex(pane)).toBe(0);
    else expect(store.truth.getNode(imperative)?.membership?.parentId).toBe(archive);
  },
);
