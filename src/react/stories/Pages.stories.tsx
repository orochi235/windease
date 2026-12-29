export default { title: 'Pages' };

import type { Story } from '@ladle/react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  asNodeId,
  createNode,
  type DropIntent,
  desktopStrategy,
  gridStrategy,
  type NodeId,
  type PageAffordanceMeta,
  pageStrategy,
  Store,
  stripStrategy,
} from '../../index.js';
import {
  type ChromeMap,
  Container,
  DragHandle,
  DragProvider,
  type DropIntentContext,
  FocusProvider,
  GeometryProvider,
  type OverlayContext,
  Provider,
  StrategyRegistryProvider,
  useDragController,
  useStore,
} from '../index.js';
import { PageDots } from './PageDots.js';
import './pages.css';
import {
  focusPageButton,
  isOverPageButton,
  PAGE_BUTTON,
  useDragEndsOnPageSwitch,
} from './usePageSwitch.js';
import './windease.css';

const STRATEGIES = {
  desktops: pageStrategy(desktopStrategy()) as never,
  tiles: pageStrategy(gridStrategy) as never,
  inbox: stripStrategy as never,
};

const BAR = 28;
const PAGES = 4;
const DESK = asNodeId('desk');
const INBOX = asNodeId('inbox');
const TILES = asNodeId('tiles');

/** The switcher's dots, and Page Up / Page Down to flip pages. */
function PageBar({
  layout,
  scope,
}: {
  layout: OverlayContext;
  scope: RefObject<HTMLElement | null>;
}) {
  const current = layout.affordances
    .filter(({ id }) => id.startsWith('page:'))
    .map(({ meta }) => meta as PageAffordanceMeta)
    .find(({ current }) => current);
  const { command } = layout;
  const page = current?.page;
  const count = current?.count;
  const drag = useDragController();
  useDragEndsOnPageSwitch(scope);
  useEffect(() => {
    const story = scope.current;
    if (!story || page === undefined || count === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if ((e.target as Element | null)?.closest?.('select, input, textarea')) return;
      const type = e.key === 'PageDown' ? 'next' : e.key === 'PageUp' ? 'prev' : undefined;
      if (!type || (type === 'prev' ? page === 0 : page + 1 >= count)) return;
      e.preventDefault();
      drag.cancel();
      const pane = story.ownerDocument.activeElement?.closest('[data-node]');
      const pager = story.querySelector(PAGE_BUTTON)?.closest('[data-node-container]');
      // The switch withholds the panes of the page being left, and focus with them.
      if (pane && pager?.contains(pane)) focusPageButton(story);
      command({ type });
    };
    story.addEventListener('keydown', onKey);
    return () => story.removeEventListener('keydown', onKey);
  }, [command, count, drag, page, scope]);
  return <PageDots layout={layout} />;
}

function PageSelect({
  id,
  page,
  scope,
}: {
  id: NodeId;
  page: unknown;
  scope: RefObject<HTMLElement | null>;
}) {
  const store = useStore();
  return (
    <select
      className="pages-move"
      aria-label={`Move ${id} to page`}
      data-testid={`move-${id}`}
      value={typeof page === 'number' ? page : 0}
      onChange={(e) => {
        const next = Number(e.currentTarget.value);
        if (e.currentTarget === e.currentTarget.ownerDocument.activeElement && next !== page) {
          focusPageButton(scope.current);
        }
        store.patchPlacement(id, { page: next });
      }}
    >
      {Array.from({ length: PAGES }, (_, p) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: pages are their index.
        <option key={p} value={p}>
          Page {p + 1}
        </option>
      ))}
    </select>
  );
}

function makeDesktops(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: DESK,
      container: {
        strategyId: 'desktops',
        config: {
          pages: PAGES,
          bar: BAR,
          raise: 'click',
          inner: { drag: true, handleSize: 24, clamp: 'bar' },
        },
      },
    }),
  );
  s.showNode(DESK);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: INBOX,
      container: { strategyId: 'inbox', config: { axis: 'y', fill: true, gap: 8, padding: 8 } },
    }),
  );
  s.showNode(INBOX);
  const add = (id: string, parentId: NodeId, placement: Record<string, unknown>) => {
    s.registerNode(
      createNode({
        kind: 'window',
        focus: true,
        id: asNodeId(id),
        parentId,
        placement,
        hints: { preferredSize: { w: 180, h: 110 } },
        meta: { title: id },
      }),
    );
    s.showNode(asNodeId(id));
  };
  add('mail', DESK, { page: 0, x: 16, y: 16 });
  add('editor', DESK, { page: 0, x: 120, y: 80 });
  add('music', DESK, { page: 1, x: 40, y: 40 });
  add('notes', DESK, { page: 2, x: 200, y: 30 });
  add('photos', INBOX, {});
  add('terminal', INBOX, {});
  return s;
}

/** Four desktops; each window carries its page. Drag one in from the inbox and
 *  it lands on the desktop shown. */
export const Desktops: Story = () => {
  const store = useMemo(() => makeDesktops(), []);
  const scope = useRef<HTMLElement>(null);
  const chrome: ChromeMap = useMemo(
    () => ({
      window: ({ node }) => (
        <div className="pages-window">
          {node.membership?.parentId === DESK ? (
            <div className="pages-window__bar">{String(node.meta?.title ?? node.id)}</div>
          ) : (
            <DragHandle nodeId={node.id} className="pages-window__bar">
              {String(node.meta?.title ?? node.id)}
            </DragHandle>
          )}
          <div className="pages-window__body">
            {node.membership?.parentId === DESK ? (
              <>
                <PageSelect id={node.id} page={node.membership.placement.page} scope={scope} />
                <DragHandle nodeId={node.id} className="pages-transfer">
                  Drag to inbox
                </DragHandle>
              </>
            ) : (
              'Drag me in'
            )}
          </div>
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
            <FocusProvider>
              <div className="pages-frame">
                <section
                  ref={scope}
                  className="pages-row"
                  aria-label="Virtual desktops"
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: The demo has scoped Page Up and Page Down shortcuts.
                  tabIndex={0}
                >
                  <section className="pages-inbox">
                    <Container parentId={INBOX} chrome={chrome} className="pages-fill" />
                  </section>
                  <section className="pages-desk">
                    <Container
                      parentId={DESK}
                      chrome={chrome}
                      className="pages-fill"
                      affordances
                      dropIntent={(ctx) =>
                        isOverPageButton(scope.current, ctx.point)
                          ? { kind: 'reject' }
                          : ctx.resolve()
                      }
                      overlay={(layout) => <PageBar layout={layout} scope={scope} />}
                    />
                  </section>
                </section>
              </div>
              <p className="pages-hint">
                Click a page number, or press <kbd>Page Up</kbd> / <kbd>Page Down</kbd>, to switch
                desktops. Drag a title bar to move a window, or use its menu to send it to another
                desktop. Windows dragged in from the inbox land on the desktop you are looking at.
              </p>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
      </StrategyRegistryProvider>
    </Provider>
  );
};

function makeTiles(count: number): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: TILES,
      container: {
        strategyId: 'tiles',
        config: { mode: 'flowed', bar: BAR, inner: { cell: { w: 96, h: 72 }, gap: 8 } },
      },
    }),
  );
  s.showNode(TILES);
  for (let i = 1; i <= count; i++) addTile(s, i);
  return s;
}

function addTile(s: Store, n: number): void {
  const id = asNodeId(`tile-${n}`);
  s.registerNode(
    createNode({ kind: 'tile', focus: true, id, parentId: TILES, meta: { title: String(n) } }),
  );
  s.showNode(id);
}

/** A launcher drops a tile before the one under the cursor, reading rows and
 *  then columns; the built-in resolver reads one axis only. */
function beforeTileUnder(
  store: Store,
  scope: HTMLElement | null,
  { rects, point, visibleIndex, sourceId }: DropIntentContext,
): DropIntent {
  if (isOverPageButton(scope, point)) return { kind: 'reject' };
  if (rects.length === 0) {
    // Nothing drawn to drop beside: the tile keeps its own seam among the visible tiles.
    const order = store.getNode(TILES)?.container?.childOrder ?? [];
    const index = order.indexOf(sourceId);
    const visible = (id: NodeId) => store.getNode(id)?.lifecycle.state === 'visible';
    return index < 0
      ? { kind: 'reject' }
      : { kind: 'insert', index: order.slice(0, index).filter(visible).length };
  }
  let row = Infinity;
  let distance = Infinity;
  let earlier = 0;
  let inRow = 0;
  let beforePointer = 0;
  for (const { rect } of rects) {
    const gap = Math.max(rect.y - point.y, point.y - (rect.y + rect.h), 0);
    if (gap < distance || (gap === distance && rect.y > row)) {
      earlier += inRow;
      row = rect.y;
      distance = gap;
      inRow = 0;
      beforePointer = 0;
    }
    if (rect.y === row) {
      inRow++;
      if (rect.x + rect.w <= point.x) beforePointer++;
    }
  }
  const seam = earlier + beforePointer;
  return { kind: 'insert', index: visibleIndex(seam) };
}

/** Tiles fill a page in order and spill onto the next, like a launcher's app grid. */
export const Flowed: Story = () => {
  const [store] = useState(() => makeTiles(23));
  const [next, setNext] = useState(24);
  const scope = useRef<HTMLElement>(null);
  const chrome: ChromeMap = useMemo(
    () => ({
      tile: ({ node }) => (
        <DragHandle nodeId={node.id} className="pages-tile">
          {String(node.id).slice(5)}
        </DragHandle>
      ),
    }),
    [],
  );
  return (
    <Provider store={store}>
      <StrategyRegistryProvider strategies={STRATEGIES}>
        <DragProvider>
          <GeometryProvider>
            <FocusProvider>
              <section
                ref={scope}
                aria-label="Paged tiles"
                // biome-ignore lint/a11y/noNoninteractiveTabindex: The demo has scoped Page Up and Page Down shortcuts.
                tabIndex={0}
              >
                <div className="pages-tiles">
                  <Container
                    parentId={TILES}
                    chrome={chrome}
                    className="pages-fill"
                    affordances
                    dropIntent={(context) => beforeTileUnder(store, scope.current, context)}
                    overlay={(layout) => <PageBar layout={layout} scope={scope} />}
                  />
                </div>
                <button
                  type="button"
                  className="pages-add"
                  onClick={() => {
                    addTile(store, next);
                    setNext(next + 1);
                  }}
                >
                  Add a tile
                </button>
              </section>
            </FocusProvider>
          </GeometryProvider>
        </DragProvider>
        <p className="pages-hint">
          Tiles flow onto a new page when this one is full. Click a page number, or press{' '}
          <kbd>Page Up</kbd> / <kbd>Page Down</kbd>, to turn the page. Drag a tile to move it: it
          lands before the tile you drop it on, on whichever page is shown. Use the arrow keys to
          focus tiles.
        </p>
      </StrategyRegistryProvider>
    </Provider>
  );
};
