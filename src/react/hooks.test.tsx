import { act, fireEvent, render } from '@testing-library/react';
import { Suspense, startTransition, useLayoutEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createNode, type Node, Store } from '../index.js';
import { useActivity, useChildren, useRootNodes } from './hooks.js';
import { Provider } from './Provider.js';

function withStore(store: Store, ui: React.ReactNode) {
  return <Provider store={store}>{ui}</Provider>;
}

describe('useActivity', () => {
  it('returns undefined when no activity is set', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    let observed: Record<string, unknown> | undefined = { sentinel: true };
    function Probe() {
      observed = useActivity(asNodeId('p'));
      return null;
    }
    render(withStore(store, <Probe />));
    expect(observed).toBeUndefined();
  });

  it('returns the activity bag and re-renders on change', async () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    const seen: Array<Record<string, unknown> | undefined> = [];
    function Probe() {
      seen.push(useActivity(asNodeId('p')));
      return null;
    }
    render(withStore(store, <Probe />));
    await act(async () => {
      store.patchActivity(asNodeId('p'), { busy: true });
    });
    expect(seen[seen.length - 1]).toEqual({ busy: true });
    await act(async () => {
      store.patchActivity(asNodeId('p'), { busy: undefined });
    });
    expect(seen[seen.length - 1]).toBeUndefined();
  });
});

describe('record identity', () => {
  function seed(): Store {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('z'));
    store.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId('p'), parentId: asNodeId('z') }),
    );
    store.showNode(asNodeId('p'));
    return store;
  }

  it('useChildren hands back the current record after setMeta and hide', async () => {
    const store = seed();
    let seen: readonly Node[] = [];
    function Probe() {
      seen = useChildren(asNodeId('z'));
      return null;
    }
    render(withStore(store, <Probe />));
    await act(async () => store.setMeta(asNodeId('p'), { title: 'new' }));
    expect(seen[0]).toBe(store.getNode(asNodeId('p')));
    expect(seen[0]?.meta).toMatchObject({ title: 'new' });
    await act(async () => store.hideNode(asNodeId('p')));
    expect(seen[0]?.lifecycle.state).toBe('hidden');
  });

  it('useRootNodes hands back the current record after setMeta and hide', async () => {
    const store = seed();
    let seen: readonly Node[] = [];
    function Probe() {
      seen = useRootNodes();
      return null;
    }
    render(withStore(store, <Probe />));
    await act(async () => store.setMeta(asNodeId('z'), { title: 'new' }));
    expect(seen[0]).toBe(store.getNode(asNodeId('z')));
    await act(async () => store.hideNode(asNodeId('z')));
    expect(seen[0]?.lifecycle.state).toBe('hidden');
  });

  it('keeps the array stable while nothing changes', () => {
    const store = seed();
    const seen: Array<readonly Node[]> = [];
    function Probe() {
      seen.push(useChildren(asNodeId('z')));
      return null;
    }
    const { rerender } = render(withStore(store, <Probe />));
    rerender(withStore(store, <Probe />));
    expect(seen.length).toBeGreaterThan(1);
    expect(seen[seen.length - 1]).toBe(seen[0]);
  });

  it('keeps the committed children array during a suspended parent switch', async () => {
    const store = seed();
    const current = asNodeId('z');
    const next = asNodeId('next');
    const nextChild = asNodeId('next-child');
    store.registerNode(createNode({ id: next, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: nextChild, parentId: next }));
    store.flushNow();
    const waiting = new Promise<never>(() => {});
    const committed = vi.fn();
    const pending = vi.fn();
    function Blocked({ active }: { active: boolean }) {
      if (active) {
        pending();
        throw waiting;
      }
      return null;
    }
    function Probe() {
      const [parent, setParent] = useState(current);
      const children = useChildren(parent);
      useLayoutEffect(() => {
        committed(children);
      }, [children]);
      return (
        <>
          <button type="button" onClick={() => startTransition(() => setParent(next))}>
            Change parent
          </button>
          <Blocked active={parent === next} />
        </>
      );
    }
    const { getByRole } = render(
      withStore(
        store,
        <Suspense fallback="waiting">
          <Probe />
        </Suspense>,
      ),
    );
    expect(committed).toHaveBeenCalledOnce();
    await act(async () => fireEvent.click(getByRole('button', { name: 'Change parent' })));
    expect(pending).toHaveBeenCalled();
    await act(async () => store.setMeta(nextChild, { title: 'Changed elsewhere' }));
    expect(committed).toHaveBeenCalledOnce();
  });
});
