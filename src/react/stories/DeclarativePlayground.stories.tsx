import type { Story } from '@ladle/react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  asNodeId,
  createNode,
  defaultChildSort,
  gridStrategy,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  DragProvider,
  defaultDragOverlay,
  FocusProvider,
  GeometryProvider,
  Panel,
  Provider,
  preserveStoreOrder,
  StrategyRegistryProvider,
  Zone,
} from '../index.js';
import './windease.css';
import './playground.css';
import './declarative-keyboard.css';

export default { title: 'Declarative' };

export const MixedProvenance: Story = () => {
  const store = useMemo(() => new Store(), []);
  const impCount = useRef(2);
  const createdImperative = useRef([asNodeId('imp-1'), asNodeId('imp-2')]);
  const [, refreshDeclaredPanels] = useState(0);
  const canEditImperative = useSyncExternalStore(
    store.subscribe,
    () => store.truth.getNode(asNodeId('imp-1')) !== undefined,
  );

  // Imperatively pre-register two children of "root" once the JSX zone
  // has registered itself. We can't pre-register before the zone exists,
  // so we do it in an effect that fires AFTER the first JSX render.
  useEffect(() => {
    let registered = false;
    if (store.getNode(asNodeId('root')) && !store.getNode(asNodeId('imp-1'))) {
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('imp-1'),
          parentId: asNodeId('root'),
          meta: { title: 'imp-1' },
        }),
      );
      registered = true;
    }
    if (store.getNode(asNodeId('root')) && !store.getNode(asNodeId('imp-2'))) {
      store.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId('imp-2'),
          parentId: asNodeId('root'),
          meta: { title: 'imp-2' },
          order: 15,
        }),
      );
      registered = true;
    }
    store.showNode(asNodeId('imp-1'));
    store.showNode(asNodeId('imp-2'));
    if (registered) {
      const entries = store.getChildren(asNodeId('root')).map(({ id, order }) => ({ id, order }));
      store.setChildOrder(
        asNodeId('root'),
        defaultChildSort(
          entries,
          entries.map(({ id }) => id),
        ),
      );
    }
  }, [store]);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ grid: gridStrategy }}>
        <DragProvider dragOverlay={defaultDragOverlay}>
          <Zone
            id={asNodeId('root')}
            strategyId="grid"
            config={{ cols: 3 }}
            viewport={{ w: 900, h: 540 }}
            acceptsDrops
            sort={preserveStoreOrder}
            renderImperative={(node) => (
              <div className="windease-panel" style={{ background: '#fef3c7', height: '100%' }}>
                <header className="windease-panel__title">
                  {String(node.meta?.title ?? node.id)} (imperative)
                </header>
              </div>
            )}
          >
            <Panel id={asNodeId('jsx-a')} title="jsx-a" meta={{ title: 'jsx-a' }} draggable />
            <Panel
              id={asNodeId('jsx-b')}
              title="jsx-b"
              meta={{ title: 'jsx-b' }}
              order={10}
              draggable
            />
            <Panel id={asNodeId('jsx-c')} title="jsx-c" meta={{ title: 'jsx-c' }} draggable />
          </Zone>
          <ImperativeControls
            onAdd={() => {
              const next = ++impCount.current;
              const id = asNodeId(`imp-${next}`);
              store.registerNode(
                createNode({
                  kind: 'panel',
                  focus: true,
                  id,
                  parentId: asNodeId('root'),
                  meta: { title: `imp-${next}` },
                }),
              );
              createdImperative.current.push(id);
              store.showNode(id);
            }}
            onRemove={() => {
              const created = createdImperative.current;
              while (created.length > 0) {
                const last = created.pop()!;
                if (!store.truth.getNode(last)) continue;
                store.unregisterNode(last);
                break;
              }
            }}
            onAttemptCollision={() => {
              try {
                store.registerNode(
                  createNode({
                    kind: 'panel',
                    focus: true,
                    id: asNodeId('jsx-a'),
                    parentId: asNodeId('root'),
                  }),
                );
                alert('UNEXPECTED: collision did not throw');
              } catch (err) {
                alert(`Collision correctly rejected: ${(err as Error).message}`);
              }
            }}
            onMutateJsxOwned={() => {
              store.setMeta(asNodeId('jsx-b'), { title: 'mutated-from-outside' });
              alert('Set meta on jsx-b. Next render of <Panel> will overwrite it back to "jsx-b".');
              refreshDeclaredPanels((count) => count + 1);
            }}
            canEditImperative={canEditImperative}
            onMutateImperative={() => {
              const id = asNodeId('imp-1');
              if (store.truth.getNode(id)) store.setMeta(id, { title: 'mutated-imp-1' });
            }}
          />
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

function ImperativeControls(props: {
  onAdd: () => void;
  onRemove: () => void;
  onAttemptCollision: () => void;
  onMutateJsxOwned: () => void;
  onMutateImperative: () => void;
  canEditImperative: boolean;
}) {
  return (
    <div
      style={{
        marginTop: 16,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        font: '12px/1.4 system-ui, sans-serif',
      }}
    >
      <button type="button" onClick={props.onAdd}>
        + imperative panel
      </button>
      <button type="button" onClick={props.onRemove}>
        − last imperative
      </button>
      <button type="button" onClick={props.onAttemptCollision}>
        collide with jsx-a (should throw)
      </button>
      <button type="button" onClick={props.onMutateJsxOwned}>
        setMeta(jsx-b) (should revert)
      </button>
      <button type="button" disabled={!props.canEditImperative} onClick={props.onMutateImperative}>
        setMeta(imp-1) (should stick)
      </button>
    </div>
  );
}

/**
 * A tree built only from presets — no `<Container>` anywhere. The panes are
 * reachable by keyboard because `Zone` and `Panel` report their children's
 * rects to the `GeometryProvider`, which is what directional navigation
 * scores. The left column is a nested `<Zone>`, the right a `<Panel>`
 * promoted to a container, so both layout-hosting presets are exercised.
 * `settleMs` sets how long a pane moved with Shift+arrow takes to settle, in
 * both columns.
 */
export const KeyboardNav: Story<{ settleMs: number }> = ({ settleMs }) => {
  const store = useMemo(() => new Store(), []);

  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={{ stack: stripStrategy as never }}>
        <GeometryProvider>
          <FocusProvider>
            <Zone
              id={asNodeId('kb-root')}
              strategyId="stack"
              config={{ axis: 'x', fill: true, gap: 16, padding: 16 }}
              viewport={{ w: 720, h: 400 }}
              className="kb-frame"
            >
              <Zone
                id={asNodeId('kb-left')}
                strategyId="stack"
                config={{ axis: 'y', fill: true, gap: 8, padding: 8, accepts: { max: 3 } }}
                sort={preserveStoreOrder}
                className="kb-col"
                settleMs={settleMs}
              >
                <Panel
                  id={asNodeId('kb-a')}
                  className="kb-pane"
                  title="Alpha"
                  meta={{ title: 'Alpha' }}
                />
                <Panel
                  id={asNodeId('kb-b')}
                  className="kb-pane"
                  title="Bravo"
                  meta={{ title: 'Bravo' }}
                />
                <Panel
                  id={asNodeId('kb-c')}
                  className="kb-pane"
                  title="Charlie"
                  meta={{ title: 'Charlie' }}
                />
              </Zone>
              <Panel
                id={asNodeId('kb-right')}
                className="kb-col"
                settleMs={settleMs}
                container={{
                  strategyId: 'stack',
                  config: {
                    axis: 'y',
                    fill: true,
                    gap: 8,
                    padding: 8,
                    reorder: true,
                    accepts: { max: 2 },
                  },
                }}
              >
                <Panel
                  id={asNodeId('kb-d')}
                  className="kb-pane"
                  title="Delta"
                  meta={{ title: 'Delta' }}
                />
                <Panel
                  id={asNodeId('kb-e')}
                  className="kb-pane"
                  title="Echo"
                  meta={{ title: 'Echo' }}
                />
              </Panel>
            </Zone>
            <p className="kb-hint">
              Click a pane, then use <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> to move the
              caret — the sideways ones cross between the two columns. <kbd>Shift</kbd> plus an
              arrow reorders a pane within either column. Panes stay in the column that renders
              them.
            </p>
          </FocusProvider>
        </GeometryProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

KeyboardNav.args = { settleMs: 150 };

KeyboardNav.argTypes = {
  settleMs: { control: { type: 'range', min: 0, max: 1000, step: 50 } },
};
