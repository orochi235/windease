export default { title: 'Paged grid' };

import type { Story } from '@ladle/react';
import { type RefObject, useMemo, useRef } from 'react';
import {
  asNodeId,
  createNode,
  gridStrategy,
  type NodeId,
  pageStrategy,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  GeometryProvider,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
} from '../index.js';
import { PageDots } from './PageDots.js';
import './pages.css';
import { useDragEndsOnPageSwitch } from './usePageSwitch.js';
import './windease.css';

const STRATEGIES = {
  board: pageStrategy(gridStrategy) as never,
  row: pageStrategy(stripStrategy) as never,
  inbox: stripStrategy as never,
};

const BOARD = asNodeId('board');
const INBOX = asNodeId('inbox');

function makeBoard(mode: 'assigned' | 'flowed'): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: BOARD,
      container: {
        strategyId: 'board',
        config: {
          mode,
          pages: 2,
          bar: 28,
          drop: { cell: true, fit: 'refuse' },
          inner: { maxCols: 3, maxRows: 2, fill: false, gap: 8, padding: 8 },
        },
      },
    }),
  );
  s.showNode(BOARD);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: INBOX,
      container: {
        strategyId: 'inbox',
        config: { axis: 'y', gap: 8, padding: 8, overflowMode: 'scroll' },
      },
    }),
  );
  s.showNode(INBOX);
  const add = (id: string, parentId: NodeId, placement: Record<string, unknown>) => {
    s.registerNode(
      createNode({
        kind: 'card',
        id: asNodeId(id),
        parentId,
        placement,
        hints: { preferredSize: { w: 160, h: 60 } },
      }),
    );
    s.showNode(asNodeId(id));
  };
  const assigned = mode === 'assigned';
  for (let i = 0; i < 6; i++) add(`full-${i + 1}`, BOARD, assigned ? { page: 0 } : {});
  add('room-1', BOARD, assigned ? { page: 1, cell: { col: 0, row: 0 } } : {});
  add('room-2', BOARD, assigned ? { page: 1, cell: { col: 2, row: 1 } } : {});
  add('new-1', INBOX, {});
  add('new-2', INBOX, {});
  return s;
}

function DropPageDots({
  layout,
  scope,
}: {
  layout: OverlayContext;
  scope: RefObject<HTMLElement | null>;
}) {
  useDragEndsOnPageSwitch(scope);
  return <PageDots layout={layout} />;
}

/** Two pages of a 3×2 grid. The first starts full, and a full page turns a
 *  drop away; on the second, a card lands in the empty cell it is dropped on. */
export const CellDrop: Story = () => <DropBoard mode="assigned" />;

export const FlowedDrop: Story = () => <DropBoard mode="flowed" />;

function DropBoard({ mode }: { mode: 'assigned' | 'flowed' }) {
  const store = useMemo(() => makeBoard(mode), [mode]);
  const inbox = useRef<HTMLElement>(null);
  const desk = useRef<HTMLElement>(null);
  const chrome: ChromeMap = useMemo(
    () => ({
      card: ({ node }) => (
        <div className="pages-window">
          <DragHandle nodeId={node.id} className="pages-window__bar">
            <span>{String(node.id)}</span>
          </DragHandle>
        </div>
      ),
    }),
    [],
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <div className="pages-frame">
              <div className="pages-row">
                <section
                  ref={inbox}
                  className="pages-inbox"
                  aria-label="Card inbox"
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: The scrollable inbox supports keyboard scrolling.
                  tabIndex={0}
                >
                  <Container parentId={INBOX} chrome={chrome} scrollRef={inbox} />
                </section>
                <section ref={desk} className="pages-desk">
                  <Container
                    parentId={BOARD}
                    chrome={chrome}
                    className="pages-fill"
                    affordances
                    overlay={(layout) => <DropPageDots layout={layout} scope={desk} />}
                  />
                </section>
              </div>
            </div>
            <p className="pages-hint">
              {mode === 'flowed'
                ? 'Drag cards from the inbox or reorder cards on the board. Page breaks follow the card order.'
                : 'Page 1 starts full. Switch to page 2 or drag a card off page 1, then drop a card on an empty cell.'}
            </p>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
}

function makePaged(strategyId: string, inner: Record<string, unknown>, ids: string[]): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: BOARD,
      container: { strategyId, config: { pages: 2, bar: 28, barSide: 'top', inner } },
    }),
  );
  s.showNode(BOARD);
  for (const id of ids) {
    s.registerNode(createNode({ kind: 'card', id: asNodeId(id), parentId: BOARD }));
    s.showNode(asNodeId(id));
  }
  return s;
}

function PagedBoard({ store, chrome }: { store: Store; chrome: ChromeMap }) {
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <div className="pages-row">
          <section className="pages-desk">
            <Container
              parentId={BOARD}
              chrome={chrome}
              className="pages-fill"
              affordances
              overlay={(layout) => <PageDots layout={layout} />}
            />
          </section>
        </div>
      </StrategyRegistryProvider>
    </Provider>
  );
}

const plainCard: ChromeMap = {
  card: ({ node }) => (
    <div className="pages-window">
      <div className="pages-window__bar">{String(node.id)}</div>
    </div>
  ),
};

const HALVES = {
  cols: [{ share: 1 }, { share: 1 }],
  rows: [{ share: 1 }, { share: 1 }],
};

/** A grid under a pager whose bar is on top. Its seams sit below the bar with
 *  the tiles, and drag them. */
export const TopBarSeams: Story = () => {
  const store = useMemo(
    () =>
      makePaged('board', { resizable: true, gap: 8, padding: 8, tracks: HALVES }, [
        'one',
        'two',
        'three',
        'four',
      ]),
    [],
  );
  return (
    <>
      <PagedBoard store={store} chrome={plainCard} />
      <p className="pages-hint">Drag the seams between the tiles.</p>
    </>
  );
};

/** A row under a pager. Splitting a pane adds one to the row, as it does in a
 *  row with no pager around it. */
export const SplitRow: Story = () => {
  const store = useMemo(
    () => makePaged('row', { fill: true, gap: 8, padding: 8 }, ['left', 'right']),
    [],
  );
  const nextId = useRef(1);
  const chrome: ChromeMap = useMemo(() => {
    const splittable: NonNullable<ChromeMap[string]> = ({ node }) => (
      <div className="pages-window">
        <div className="pages-window__bar">{String(node.id)}</div>
        <button
          type="button"
          onClick={() => {
            const n = nextId.current++;
            store.split(node.id, {
              direction: 'x',
              newIds: [asNodeId(`new-${n}`)],
              groupId: asNodeId(`group-${n}`),
            });
          }}
        >
          Split {String(node.id)}
        </button>
      </div>
    );
    return { card: splittable, panel: splittable };
  }, [store]);
  return (
    <>
      <PagedBoard store={store} chrome={chrome} />
      <p className="pages-hint">Split a pane: the new one joins the row beside it.</p>
    </>
  );
};
