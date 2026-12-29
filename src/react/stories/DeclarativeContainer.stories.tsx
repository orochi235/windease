export default { title: 'Declarative container' };

import type { Story } from '@ladle/react';
import { useState, useSyncExternalStore } from 'react';
import { asNodeId, createNode, Store } from '../../index.js';
import {
  Container,
  FocusProvider,
  GeometryProvider,
  Panel,
  Provider,
  preserveStoreOrder,
  StrategyRegistryProvider,
} from '../index.js';
import '../styles.css';
import './capabilities.css';

const SHELF = asNodeId('shelf');
const BOOKS = ['atlas', 'botany', 'chess'].map(asNodeId);

/** The app registers the container; the panes in it are declared as JSX. */
function makeStore(): Store {
  const store = new Store();
  store.registerNode(
    createNode({
      id: SHELF,
      hints: { render: 'flow' },
      container: { strategyId: 'flow', config: {} },
    }),
  );
  store.showNode(SHELF);
  return store;
}

function ShelfControls({ store }: { store: Store }) {
  const shelf = useSyncExternalStore(
    (changed) => store.subscribe(changed),
    () => store.getNode(SHELF),
  );
  const order = shelf?.container?.childOrder ?? [];
  const hidden = shelf?.lifecycle.state === 'hidden';
  return (
    <>
      <button
        type="button"
        onClick={() => {
          const first = order[0];
          if (first) store.reorderInParent(first, order.length - 1);
        }}
      >
        Move first to end
      </button>{' '}
      <button
        type="button"
        onClick={() => (hidden ? store.showNode(SHELF) : store.hideNode(SHELF, { force: true }))}
      >
        {hidden ? 'Show shelf' : 'Hide shelf'}
      </button>
      <p className="cap-readout">store order: [{order.join(', ')}]</p>
    </>
  );
}

export const SiblingOrder: Story = () => {
  const [store] = useState(makeStore);
  const [books, setBooks] = useState(BOOKS);
  const [userArranges, setUserArranges] = useState(false);
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{}}>
        <GeometryProvider>
          <FocusProvider>
            <Container
              parentId={SHELF}
              viewport={{ w: 600, h: 160 }}
              style={{ display: 'flex', gap: 8 }}
              {...(userArranges ? { sort: preserveStoreOrder } : {})}
            >
              {books.map((id) => (
                <Panel
                  key={id}
                  id={id}
                  title={id}
                  meta={{ title: id }}
                  className="cap-pane"
                  style={{ flex: 1 }}
                />
              ))}
            </Container>
            <p className="cap-hint">
              Arrow keys move between the panes. The store follows the order they are declared in,
              until the user arranges them: then a move, or <kbd>Shift</kbd> plus an arrow, stays.
            </p>
            <label>
              <input
                type="checkbox"
                checked={userArranges}
                onChange={(event) => setUserArranges(event.target.checked)}
              />{' '}
              User arranges
            </label>{' '}
            <button type="button" onClick={() => setBooks((prior) => [...prior].reverse())}>
              Reverse JSX
            </button>{' '}
            <ShelfControls store={store} />
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};
