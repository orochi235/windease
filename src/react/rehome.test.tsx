import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, createNode, type NodeId, Store, stripStrategy } from '../index.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const MAIN = asNodeId('main');
const WT = asNodeId('wt');
const TERM = asNodeId('term');

/** `main` always mounted; `wt` mounted while `showWorktree`, declaring
 *  `own` in its JSX. `term` is registered imperatively into `wt`, the way a
 *  panel dragged in from elsewhere arrives. */
function tree(store: Store, showWorktree: boolean, rehome?: NodeId) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
        <Zone id={MAIN} strategyId="strip" viewport={{ w: 300, h: 100 }} />
        {showWorktree ? (
          <Zone
            id={WT}
            strategyId="strip"
            viewport={{ w: 300, h: 100 }}
            {...(rehome ? { rehome } : {})}
          >
            <Panel id={asNodeId('own')} />
          </Zone>
        ) : null}
      </StrategyRegistryProvider>
    </Provider>
  );
}

function mountWithDraggedIn(rehome?: NodeId) {
  const store = new Store();
  const utils = render(tree(store, true, rehome));
  store.registerNode(createNode({ kind: 'panel', id: TERM, parentId: WT }));
  store.showNode(TERM);
  return { store, ...utils };
}

describe('<Zone rehome>', () => {
  it('restores imperative children in order after Strict Mode replays the mounted zone', () => {
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: MAIN, container: { strategyId: 'strip', config: {} } }),
    );
    const second = asNodeId('second');
    function RegisterChildren() {
      useEffect(() => {
        for (const id of [TERM, second]) {
          if (!store.truth.getNode(id)) {
            store.registerNode(createNode({ kind: 'panel', id, parentId: WT }));
          }
        }
      }, []);
      return null;
    }
    const { rerender } = render(
      <StrictMode>
        <Provider store={store}>
          <StrategyRegistryProvider strategies={{ strip: stripStrategy as never }}>
            <Zone id={WT} strategyId="strip" rehome={MAIN}>
              <RegisterChildren />
            </Zone>
          </StrategyRegistryProvider>
        </Provider>
      </StrictMode>,
    );
    expect(store.truth.getNode(WT)?.container?.childOrder).toEqual([TERM, second]);

    rerender(
      <StrictMode>
        <Provider store={store}>{null}</Provider>
      </StrictMode>,
    );
    expect(store.truth.getNode(MAIN)?.container?.childOrder).toEqual([TERM, second]);
  });

  it('moves a dragged-in child to the target when the zone unmounts', () => {
    const { store, rerender } = mountWithDraggedIn(MAIN);
    rerender(tree(store, false, MAIN));
    expect(store.getNode(WT)).toBeUndefined();
    expect(store.getParent(TERM)?.id).toBe(MAIN);
  });

  it('rehomes live children and unregisters an already-destroyed sibling', () => {
    const { store, rerender } = mountWithDraggedIn(MAIN);
    const dead = asNodeId('already-destroyed');
    act(() => {
      store.registerNode(createNode({ id: dead, parentId: WT }));
      store.showNode(dead);
      store.truth.getNode(dead)?.lifecycle.send('destroy');
    });
    expect(store.truth.getNode(dead)?.lifecycle.state).toBe('destroyed');
    rerender(tree(store, false, MAIN));
    expect(store.truth.getNode(WT)).toBeUndefined();
    expect(store.truth.getNode(dead)).toBeUndefined();
    expect(store.truth.getParent(TERM)?.id).toBe(MAIN);
  });

  it("still destroys the children its own JSX declared, which can't outlive it", () => {
    const { store, rerender } = mountWithDraggedIn(MAIN);
    rerender(tree(store, false, MAIN));
    expect(store.getNode(asNodeId('own'))).toBeUndefined();
  });

  it('rehomes an explicitly parented sibling that remains mounted', async () => {
    const store = new Store();
    const own = asNodeId('own');
    const nest = asNodeId('nest');
    const treeWithPanel = (showWorktree: boolean) => (
      <Provider store={store}>
        <Zone id={MAIN} strategyId="strip" />
        {showWorktree && (
          <Zone id={WT} strategyId="strip" rehome={MAIN}>
            <Zone id={nest} strategyId="strip">
              <Panel id={own} parentId={WT} />
            </Zone>
          </Zone>
        )}
        <Panel id={TERM} parentId={WT} />
      </Provider>
    );
    const { rerender } = render(treeWithPanel(true));
    act(() => {
      store.setMeta(TERM, { session: 'connected' });
      store.patchPlacement(TERM, { size: { w: 135 } });
    });
    const unregistered: NodeId[] = [];
    const moved: NodeId[] = [];
    const offUnregistered = store.events.on('node.unregistered', ({ id }) => unregistered.push(id));
    const offMoved = store.events.on('node.moved', ({ id }) => moved.push(id));

    await act(async () => rerender(treeWithPanel(false)));

    expect(store.truth.getNode(MAIN)?.container?.childOrder).toEqual([TERM]);
    expect(store.truth.getNode(TERM)).toMatchObject({
      meta: { session: 'connected' },
      membership: { parentId: MAIN, placement: { size: { w: 135 } } },
      lifecycle: { state: 'visible' },
    });
    expect(store.truth.getNode(own)).toBeUndefined();
    expect(unregistered).toContain(own);
    expect(unregistered).not.toContain(TERM);
    expect(moved).toEqual([TERM]);
    offUnregistered();
    offMoved();
  });

  it('does not recreate a dragged-in JSX panel in its original zone', () => {
    const store = new Store();
    const treeWithPanel = (worktree: boolean) => (
      <Provider store={store}>
        <Zone id={MAIN} strategyId="strip">
          <Panel id={TERM} />
        </Zone>
        {worktree ? <Zone id={WT} strategyId="strip" /> : null}
      </Provider>
    );
    const { rerender } = render(treeWithPanel(true));
    act(() => store.moveNode(TERM, WT));
    expect(store.getParent(TERM)?.id).toBe(WT);
    rerender(treeWithPanel(false));
    expect(store.truth.getNode(TERM)).toBeUndefined();
  });

  it('destroys every child without the prop, as before', () => {
    const { store, rerender } = mountWithDraggedIn();
    rerender(tree(store, false));
    expect(store.getNode(TERM)).toBeUndefined();
  });

  it('falls back to the cascade, without throwing, when the target is gone too', () => {
    const { store, unmount } = mountWithDraggedIn(MAIN);
    expect(() => unmount()).not.toThrow();
    expect(store.getNode(TERM)).toBeUndefined();
  });
});
