import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, createNode, deserialize, Store, serialize } from '../index.js';
import { Provider } from './Provider.js';
import { Panel, Zone } from './presets/index.js';

afterEach(cleanup);

const ROOT = asNodeId('root');
const ID = asNodeId('pane');

function setupStore(): Store {
  const store = new Store();
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'strip', config: {} } }));
  return store;
}

it('removes a preset that a registration listener restored from a snapshot', async () => {
  const store = setupStore();
  const off = store.events.on('node.registered', ({ id }) => {
    if (id !== ID) return;
    off();
    deserialize(store, serialize(store));
  });
  const view = (show: boolean) => (
    <Provider store={store}>{show && <Panel id={ID} parentId={ROOT} />}</Provider>
  );
  const { rerender } = render(view(true));
  expect(store.truth.getNode(ID)?.lifecycle.state).toBe('visible');
  await act(async () => rerender(view(false)));
  expect(store.truth.getNode(ID)).toBeUndefined();
});

it('leaves a hidden node that a pin listener put in its place hidden', async () => {
  const store = setupStore();
  const view = (pinned: boolean) => (
    <Provider store={store}>
      <Panel id={ID} parentId={ROOT} pinned={pinned} hidden={false} />
    </Provider>
  );
  const { rerender } = render(view(false));
  store.events.on('node.pinnedChanged', () => {
    store.unregisterNode(ID, { force: true });
    store.registerNode(createNode({ id: ID, parentId: ROOT }));
    store.showNode(ID);
    store.hideNode(ID);
  });
  await act(async () => rerender(view(true)));
  expect(store.truth.getNode(ID)?.lifecycle.state).toBe('hidden');
});

it('drops a registration its reconcile refuses, and claims nothing', () => {
  const store = setupStore();
  const refuse = () => {
    throw new Error('no meta');
  };
  store.setMeta = refuse;
  expect(() =>
    render(
      <Provider store={store}>
        <Panel id={ID} parentId={ROOT} meta={{ title: 'a' }} />
      </Provider>,
    ),
  ).toThrow('no meta');
  expect(store.truth.getNode(ID)).toBeUndefined();
});

describe.each([Panel, Zone])('$name', (Preset) => {
  const view = (store: Store, next: boolean) => (
    <Provider store={store}>
      <Preset
        id={ID}
        parentId={ROOT}
        strategyId="strip"
        meta={{ title: next ? 'b' : 'a' }}
        hints={{ minSize: { w: next ? 100 : 50, h: 10 } }}
        kind={next ? 'late' : 'early'}
        lock={next}
      />
    </Provider>
  );

  it.each(['node.metaChanged', 'node.hintsChanged', 'node.kindChanged'] as const)(
    'writes nothing more after a %s listener unregisters it',
    async (event) => {
      const store = setupStore();
      const { rerender } = render(view(store, false));
      store.events.on(event, ({ id }) => {
        if (store.truth.getNode(id)) store.unregisterNode(id, { force: true });
      });
      await act(async () => rerender(view(store, true)));
      expect(store.truth.getNode(ID)).toBeUndefined();
    },
  );

  it.each(['node.metaChanged', 'node.hintsChanged', 'node.kindChanged'] as const)(
    'leaves alone the node a %s listener registers in its place',
    async (event) => {
      const store = setupStore();
      const { rerender } = render(view(store, false));
      const off = store.events.on(event, () => {
        off();
        store.unregisterNode(ID, { force: true });
        store.registerNode(
          createNode({
            id: ID,
            parentId: ROOT,
            kind: 'mine',
            container: { strategyId: 'grid', config: {} },
          }),
        );
      });
      await act(async () => rerender(view(store, true)));
      const node = store.truth.getNode(ID);
      expect(node).toMatchObject({ kind: 'mine', container: { strategyId: 'grid' } });
      expect(node?.meta?.title).toBeUndefined();
      expect(node?.hints?.minSize).toBeUndefined();
      expect(node?.lifecycle.state).toBe('mounted');
      expect(store.truth.isLocked(ID, 'move')).toBe(false);
    },
  );
});
